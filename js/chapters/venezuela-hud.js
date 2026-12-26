'use strict';
// Fight Soccer — World Tour, Venezuela: what a match of the chapter adds to the
// picture, from m.ven. js/render.js calls m.paint = { under, over, hud }. It only draws.
// Shapes and places carry the meaning, colour only helps.
// docs/legends/venezuela-interface.md, m.ven.
(function () {
  const FS = window.FS;
  const H = (FS.VenezuelaHud = {});
  const TAU = Math.PI * 2;
  const INK = '#1b1030';
  const CREAM = '#fff4de';
  const AMBER = '#ffb02e';
  const BLUE = '#2f9bff';
  const ICE = '#cfeaff';
  const LAMP = '#ffe08a';
  const GOOD = '#7ff0c0';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const frac = (t, of) => (of > 0 ? clamp(t / of, 0, 1) : 0);

  let calm = null;
  const still = () => {
    if (calm === null) calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    return calm;
  };
  const wave = (m, speed) => (still() ? 0.5 : 0.5 + 0.5 * Math.sin((m.time || 0) * speed));

  const at = (x, y, z) => FS.project(x, y, z || 0);
  // A circle on the ground, as the camera sees it: how wide and how deep.
  function radii(x, y, r) {
    const q = at(x, y);
    return { x: q.x, y: q.y, s: q.s, rx: Math.max(0.5, r * q.s), ry: Math.max(0.5, (r * (FS.VIEW.nearY - FS.VIEW.farY)) / FS.PITCH.h) };
  }
  function ring(ctx, o, a0, a1) {
    ctx.beginPath();
    ctx.ellipse(o.x, o.y, o.rx, o.ry, 0, a0 === undefined ? 0 : a0, a1 === undefined ? TAU : a1);
  }
  // A line or a shape with a dark edge under it, so that it reads on any court.
  function inked(ctx, color, width) {
    ctx.strokeStyle = 'rgba(27,16,48,0.75)';
    ctx.lineWidth = width + 4;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function path(ctx, pts, open) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (!open) ctx.closePath();
  }
  // A chevron lying on the ground, pointing along (dx, dy).
  function chevron(ctx, x, y, dx, dy, s, color, width) {
    const n = Math.hypot(dx, dy) || 1;
    const ux = dx / n;
    const uy = dy / n;
    path(ctx, [at(x - ux * s - uy * s, y - uy * s + ux * s), at(x, y), at(x - ux * s + uy * s, y - uy * s - ux * s)], true);
    inked(ctx, color, width);
  }

  // ---------------------------------------------------------------- the press: a trap ring
  function press(ctx, m, q) {
    const b = (m.ball && m.ball.owner) || m.ball;
    if (!b) return;
    const o = radii(b.x, b.y, q.r || 110);
    const phase = q.phase;
    ctx.lineCap = 'round';
    if (phase === 'gap') {
      // broken open: three short arcs that are fading
      ctx.globalAlpha = 0.75 * (1 - 0.6 * frac(q.t, q.of));
      for (let i = 0; i < 3; i++) {
        ring(ctx, o, i * 2.1 + 0.3, i * 2.1 + 1.1);
        inked(ctx, CREAM, 3);
      }
      ctx.globalAlpha = 1;
    } else {
      if (phase === 'on') {
        ctx.fillStyle = 'rgba(255,176,46,0.14)';
        ring(ctx, o);
        ctx.fill();
        ring(ctx, o);
        inked(ctx, AMBER, 5);
      } else {
        ctx.setLineDash([16, 12]);
        ring(ctx, o);
        inked(ctx, AMBER, 3);
        ctx.setLineDash([]);
      }
      // the two who are coming, each with arrows on the ground
      for (const p of q.on || []) {
        if (!p) continue;
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const foot = radii(p.x, p.y, 27);
        ring(ctx, foot);
        inked(ctx, AMBER, phase === 'on' ? 4 : 2.5);
        if (d < 80) continue;
        for (let i = 0; i < 2; i++) {
          const k = (46 + i * 24 + wave(m, 9) * 6) / d;
          if (k < 0.8) chevron(ctx, p.x + dx * k, p.y + dy * k, dx, dy, 13, AMBER, phase === 'on' ? 4 : 3);
        }
      }
    }
    // gap: each of them is pointing the wrong way
    if (phase === 'gap') {
      for (const p of q.on || []) {
        if (!p) continue;
        const foot = radii(p.x, p.y, 34);
        const spin = still() ? 0 : (m.time || 0) * 3;
        ring(ctx, foot, spin, spin + 2.2);
        inked(ctx, CREAM, 3);
        ring(ctx, foot, spin + 3.1, spin + 5.3);
        inked(ctx, CREAM, 3);
      }
    }
    // three marks on the near side of the ring, lit one by one
    const lit = clamp(q.marks || 0, 0, 3);
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + (i - 1) * 0.52;
      const x = o.x + Math.cos(a) * o.rx;
      const y = o.y + Math.sin(a) * o.ry;
      const on = 2 - i < lit;
      const r = on ? 13 : 10;
      path(ctx, [{ x, y: y - r * 0.85 }, { x: x + r, y }, { x, y: y + r * 0.85 }, { x: x - r, y }]);
      ctx.fillStyle = on ? AMBER : 'rgba(27,16,48,0.8)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = on ? INK : AMBER;
      ctx.stroke();
      if (on) {
        ctx.fillStyle = CREAM;
        ctx.fillRect(x - 2, y - 4, 4, 5);
        ctx.fillRect(x - 2, y + 3, 4, 2.5);
      }
    }
  }

  // ---------------------------------------------------------------- the open wing
  function gondola(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 8);
    ctx.stroke();
    path(ctx, [{ x: -12, y: 12 }, { x: -9, y: 8 }, { x: 9, y: 8 }, { x: 12, y: 12 }, { x: 11, y: 26 }, { x: -11, y: 26 }]);
    ctx.fillStyle = '#d0473f';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = LAMP;
    ctx.fillRect(-8, 12, 6, 8);
    ctx.fillRect(2, 12, 6, 8);
    ctx.restore();
  }
  function lane(ctx, m, q) {
    const y0 = q.y0;
    const y1 = q.y1;
    const c = [at(q.x0, y0), at(q.x1, y0), at(q.x1, y1), at(q.x0, y1)];
    path(ctx, c);
    ctx.fillStyle = 'rgba(255,224,138,' + (0.17 + 0.07 * wave(m, 4)).toFixed(3) + ')';
    ctx.fill();
    ctx.setLineDash([22, 10]);
    inked(ctx, LAMP, 3);
    ctx.setLineDash([]);
    // out to the wing first, then back in
    const far = q.side === 'far';
    const out = (far ? -1 : 1) * (q.stage === 'cross' ? -1 : 1);
    const mid = (y0 + y1) / 2;
    const span = q.x1 - q.x0;
    for (let i = 0; i < 4; i++) {
      const x = q.x0 + (span * (i + 0.5)) / 4;
      for (let k = 0; k < 2; k++) {
        const slide = still() ? 0 : ((m.time || 0) * 30) % 20;
        chevron(ctx, x, mid + out * (k * 26 - 18 + slide), 0, out, 17, k ? CREAM : LAMP, 3);
      }
    }
    // the cable car rides the far edge of the lane on a sagging line: the time left
    const edge = far ? y0 : y1;
    const a = at(q.x0, edge, 74);
    const b = at(q.x1, edge, 74);
    const sag = 20;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag * 2, b.x, b.y);
    inked(ctx, CREAM, 2);
    for (const p of [[a, at(q.x0, edge)], [b, at(q.x1, edge)]]) {
      path(ctx, p, true);
      inked(ctx, CREAM, 3);
    }
    const k = frac(q.t, q.of);
    gondola(ctx, FS.lerp(a.x, b.x, k), FS.lerp(a.y, b.y, k) + sag * 4 * k * (1 - k), at(q.x0, edge).s * 1.45);
  }

  // ---------------------------------------------------------------- the wind
  // A papagayo: a diamond with a tail. lean: which way, and how hard the line pulls.
  function papagayo(ctx, x, y, s, lean, tail, c1, c2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.quadraticCurveTo(9 + tail * 5, 30, 1, 37);
    ctx.quadraticCurveTo(-8 - tail * 5, 44, 2, 51);
    inked(ctx, CREAM, 2.5);
    path(ctx, [{ x: 0, y: -24 }, { x: 18, y: -4 }, { x: 0, y: 22 }, { x: -18, y: -4 }]);
    ctx.fillStyle = c1;
    ctx.fill();
    path(ctx, [{ x: 0, y: -24 }, { x: 18, y: -4 }, { x: 0, y: -4 }]);
    ctx.fillStyle = c2;
    ctx.fill();
    path(ctx, [{ x: 0, y: 22 }, { x: -18, y: -4 }, { x: 0, y: -4 }]);
    ctx.fill();
    path(ctx, [{ x: 0, y: -24 }, { x: 18, y: -4 }, { x: 0, y: 22 }, { x: -18, y: -4 }]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }
  const KITE = [['#ff5a36', '#ffd447'], ['#ffd447', '#1b8fb8'], ['#e8357c', '#fff4de']];
  function wind(ctx, m, q) {
    const far = q.side === 'far';
    const span = q.x1 - q.x0;
    const k = frac(q.t, q.of);
    const area = (y0, y1) => path(ctx, [at(q.x0, y0), at(q.x1, y0), at(q.x1, y1), at(q.x0, y1)]);
    if (q.phase !== 'open') {
      // the wing they will crowd: crossed out, the bars coming in from its touchline
      const edge = far ? q.y0 : q.y1;
      const line = far ? q.y1 : q.y0;
      const reach = q.phase === 'tell' ? 0.25 + 0.75 * k : 1;
      const inner = FS.lerp(edge, line, reach);
      area(Math.min(edge, inner), Math.max(edge, inner));
      ctx.fillStyle = 'rgba(255,122,42,0.2)';
      ctx.fill();
      for (let i = 0; i < 9; i++) {
        const x = q.x0 + (span * (i + 0.15)) / 9;
        path(ctx, [at(x, edge), at(x + (span / 9) * 0.7 * reach, inner)], true);
        ctx.strokeStyle = 'rgba(255,176,46,0.7)';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      path(ctx, [at(q.x0, inner), at(q.x1, inner)], true);
      ctx.setLineDash([18, 10]);
      inked(ctx, AMBER, 3);
      ctx.setLineDash([]);
    }
    if (q.phase !== 'tell') {
      // the side they left: arrows across to it, then arrows up it
      const go = q.phase === 'open';
      area(q.o0, q.o1);
      ctx.fillStyle = 'rgba(255,224,138,' + (0.17 + 0.07 * wave(m, 4)).toFixed(3) + ')';
      ctx.fill();
      ctx.setLineDash([22, 10]);
      inked(ctx, go ? GOOD : LAMP, 3);
      ctx.setLineDash([]);
      const out = far ? 1 : -1;
      const mid = (q.o0 + q.o1) / 2;
      const slide = still() ? 0 : ((m.time || 0) * 30) % 20;
      for (let i = 0; i < 4; i++) {
        const x = q.x0 + (span * (i + 0.5)) / 4;
        for (let n = 0; n < 2; n++) chevron(ctx, x + (go ? n * 26 + slide : 0), mid + (go ? 0 : out * (n * 26 - 18 + slide)), go ? 1 : 0, go ? 0 : out, 17, n ? CREAM : go ? GOOD : LAMP, 3);
      }
    }
    // three kites over their touchline, low enough to stay under the shouts. The lines go
    // taut as they set off.
    if (q.phase === 'open') return;
    const edge = far ? q.y0 : q.y1;
    const taut = q.phase === 'tell' ? k : 1;
    for (let i = 0; i < 3; i++) {
      const x = q.x0 + span * (0.24 + i * 0.26);
      const hand = at(x, edge);
      const bob = still() ? 0 : Math.sin((m.time || 0) * (3 + 4 * taut) + i * 2) * (6 - 4 * taut);
      const top = at(x + 34 * taut, edge, 48);
      const y = top.y + bob;
      ctx.beginPath();
      ctx.moveTo(hand.x, hand.y);
      ctx.quadraticCurveTo((hand.x + top.x) / 2 - 24 * (1 - taut), (hand.y + y) / 2 + 20 * (1 - taut), top.x, y);
      inked(ctx, CREAM, 1.8);
      papagayo(ctx, top.x, y, hand.s * 1.2, 0.15 + 0.55 * taut, bob / 6, KITE[i][0], KITE[i][1]);
    }
  }

  // ---------------------------------------------------------------- the photo
  // The lane of his shot, as a picture: a pale strip with a corner at each end of it, and
  // the frame closing in on him while he poses.
  function photo(ctx, m, q) {
    if (q.phase === 'look') return;
    const dx = q.x1 - q.x0;
    const dy = q.y1 - q.y0;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const half = (u) => q.half * (1 + 0.7 * u);
    const pt = (u, w) => at(q.x0 + dx * u + nx * w * half(u), q.y0 + dy * u + ny * w * half(u));
    const k = q.phase === 'pose' ? frac(q.t, q.of) : 1;
    const gone = q.phase === 'flash' ? 1 - frac(q.t, 0.6) : 1;
    if (gone <= 0) return;
    ctx.save();
    ctx.globalAlpha = gone;
    path(ctx, [pt(0, -1), pt(1, -1), pt(1, 1), pt(0, 1)]);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.14 + 0.16 * k).toFixed(3) + ')';
    ctx.fill();
    ctx.setLineDash([16, 11]);
    inked(ctx, '#7fe9ff', 2.6);
    ctx.setLineDash([]);
    // the corners of the picture
    for (const [u, w] of [[0.06, -1], [0.06, 1], [0.94, -1], [0.94, 1]]) {
      const in1 = u < 0.5 ? 0.1 : -0.1;
      path(ctx, [pt(u + in1, w * 1.25), pt(u, w * 1.25), pt(u, w * 0.45)], true);
      inked(ctx, '#ffffff', 5);
    }
    // the shutter: a bar that runs down the lane to the goal
    if (q.phase === 'pose') {
      const e = 0.06 + 0.88 * k;
      path(ctx, [pt(e, -1), pt(e, 1)], true);
      inked(ctx, AMBER, 5);
    }
    // where to stand
    const mid = radii(q.x0 + dx * 0.45, q.y0 + dy * 0.45, 26);
    ring(ctx, mid);
    inked(ctx, GOOD, 3.5);
    ctx.restore();
  }
  // Over his head: a phone while he poses, the photo itself while he looks at it.
  function gadget(ctx, m, q) {
    const p = q.p;
    if (!p) return;
    const o = at(p.x, p.y, 96);
    const s = clamp(o.s, 0.75, 1.1);
    const bob = still() ? 0 : Math.sin((m.time || 0) * 5) * 3;
    ctx.save();
    ctx.translate(o.x, o.y - 20 + bob);
    ctx.scale(s, s);
    if (q.phase === 'look') {
      ctx.rotate(-0.08);
      ctx.fillStyle = INK;
      FS.Render.rr(ctx, -21, -25, 42, 48, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      FS.Render.rr(ctx, -18, -22, 36, 42, 3);
      ctx.fill();
      ctx.fillStyle = '#7fb8e8';
      ctx.fillRect(-14, -18, 28, 26);
      // spoilt: somebody's head in the middle of it
      ctx.fillStyle = q.show ? '#c86a4a' : '#ffd98a';
      ctx.beginPath();
      if (q.show) ctx.ellipse(1, 2, 10, 11, 0, 0, TAU);
      else ctx.arc(0, -4, 6, 0, TAU);
      ctx.fill();
      if (q.show) {
        path(ctx, [{ x: -13, y: -17 }, { x: 13, y: 7 }], true);
        inked(ctx, '#ff5a4a', 3);
      }
    } else {
      ctx.fillStyle = INK;
      FS.Render.rr(ctx, -14, -26, 28, 46, 6);
      ctx.fill();
      ctx.fillStyle = '#7fe9ff';
      FS.Render.rr(ctx, -10, -21, 20, 34, 3);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(0, -4, 6, 0, TAU);
      ctx.fill();
      // what is left before he takes it: three lights going out
      const left = q.phase === 'pose' ? Math.ceil((1 - frac(q.t, q.of)) * 3) : 0;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(-24 + i * 24, -38, 7, 0, TAU);
        ctx.fillStyle = i < left ? AMBER : 'rgba(27,16,48,0.55)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- the last scorer
  // A ring round whoever they are following, and a string from each one who is.
  function mark(ctx, m, q) {
    const p = q.p;
    const mine = m.ball && (m.ball.owner ? m.ball.owner.team === 0 : m.ball.lastTeam === 0);
    if (!p || !mine) return;
    const o = radii(p.x, p.y, 34);
    ring(ctx, o);
    ctx.fillStyle = 'rgba(255,176,46,0.22)';
    ctx.fill();
    ctx.setLineDash([9, 7]);
    ring(ctx, o);
    inked(ctx, AMBER, 3.5);
    ctx.setLineDash([]);
    if (q.phase === 'watch') return;
    for (const f of q.by || []) {
      const a = at(f.x, f.y);
      const b = at(p.x, p.y);
      ctx.setLineDash([5, 9]);
      path(ctx, [a, b], true);
      inked(ctx, q.phase === 'open' ? GOOD : AMBER, 3);
      ctx.setLineDash([]);
    }
  }
  // An eye over the one who is followed.
  function eye(ctx, m, q) {
    const p = q.p;
    const mine = m.ball && (m.ball.owner ? m.ball.owner.team === 0 : m.ball.lastTeam === 0);
    if (!p || !mine) return;
    const o = at(p.x, p.y, 104);
    const s = clamp(o.s, 0.75, 1.1);
    ctx.save();
    ctx.translate(o.x, o.y - 10);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(-17, 0);
    ctx.quadraticCurveTo(0, -17, 17, 0);
    ctx.quadraticCurveTo(0, 17, -17, 0);
    ctx.closePath();
    ctx.lineWidth = 7;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = AMBER;
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(still() ? 0 : Math.sin((m.time || 0) * 2.4) * 4, 0, 5.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------- the waterfall's three passes
  function shot(ctx, m, s) {
    const dx = s.x1 - s.x0;
    const dy = s.y1 - s.y0;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const k = clamp(s.k === undefined ? 1 : s.k, 0, 1);
    const side = (u, w) => [at(s.x0 + dx * u + nx * w, s.y0 + dy * u + ny * w), at(s.x0 + dx * u - nx * w, s.y0 + dy * u - ny * w)];
    const a = side(0, 16);
    const b = side(1, 36);
    path(ctx, [a[0], b[0], b[1], a[1]]);
    ctx.fillStyle = 'rgba(47,155,255,0.2)';
    ctx.fill();
    ctx.setLineDash([18, 12]);
    inked(ctx, ICE, 3);
    ctx.setLineDash([]);
    // she winds up: the lane fills from her feet
    const c = side(k, 16 + 20 * k);
    path(ctx, [a[0], c[0], c[1], a[1]]);
    ctx.fillStyle = 'rgba(47,155,255,0.34)';
    ctx.fill();
    for (let i = 1; i <= 3; i++) {
      const u = i / 3.6;
      chevron(ctx, s.x0 + dx * u, s.y0 + dy * u, dx, dy, 15, u <= k ? '#ffffff' : ICE, u <= k ? 5 : 2.5);
    }
    // where it is going
    const end = radii(s.x1, s.y1, 24);
    ring(ctx, end);
    inked(ctx, ICE, 4);
    if (s.p) {
      ring(ctx, radii(s.p.x, s.p.y, 36));
      inked(ctx, BLUE, 5);
    }
  }
  function gap(ctx, m, g) {
    path(ctx, [at(g.x0, g.y0), at(g.x1, g.y0), at(g.x1, g.y1), at(g.x0, g.y1)]);
    ctx.fillStyle = 'rgba(207,234,255,0.17)';
    ctx.fill();
    ctx.setLineDash([12, 12]);
    inked(ctx, ICE, 3);
    ctx.setLineDash([]);
    // which way you are going: away from your keeper
    let dir = 1;
    for (const p of m.players || []) if (p.team === 0 && p.role === 'gk') dir = p.x < FS.PITCH.w / 2 ? 1 : -1;
    const mid = (g.y0 + g.y1) / 2;
    const span = g.x1 - g.x0;
    for (let i = 0; i < 3; i++) {
      const slide = still() ? 0.5 : ((m.time || 0) * 1.4) % 1;
      const u = (i + slide) / 3;
      const x = dir > 0 ? g.x0 + span * u : g.x1 - span * u;
      chevron(ctx, x, mid, dir, 0, Math.min(34, (g.y1 - g.y0) * 0.3), CREAM, 4);
    }
    // the time it stays open, running out along the near edge
    const left = 1 - frac(g.t, g.of);
    path(ctx, [at(g.x0, g.y1), at(g.x0 + span * left, g.y1)], true);
    inked(ctx, BLUE, 6);
  }
  // The likely next receiver: a ring, and how much of it is left.
  function receiver(s) {
    if (!s.next) return null;
    return radii(s.next.x, s.next.y, 40);
  }

  H.under = function (ctx, m) {
    if (FS.VenezuelaCourts) FS.VenezuelaCourts.live(ctx, m);
    const v = m.ven;
    if (!v || m.pens) return;
    ctx.save();
    if (v.lane) lane(ctx, m, v.lane);
    if (v.wind) wind(ctx, m, v.wind);
    if (v.photo) photo(ctx, m, v.photo);
    if (v.mark) mark(ctx, m, v.mark);
    if (v.press) press(ctx, m, v.press);
    const s = v.seq;
    if (s) {
      if (s.gap) gap(ctx, m, s.gap);
      if (s.shot) shot(ctx, m, s.shot);
      const o = receiver(s);
      if (o) {
        ctx.fillStyle = 'rgba(47,155,255,0.22)';
        ring(ctx, o);
        ctx.fill();
        ring(ctx, o);
        ctx.strokeStyle = 'rgba(27,16,48,0.6)';
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(207,234,255,0.35)';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  H.over = function (ctx, m) {
    const v = m.ven;
    if (!v || m.pens) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const s = v.seq;
    const o = s && receiver(s);
    if (o) {
      // What is left of the ring, from the top and round; over their shins at the front.
      const left = clamp(s.ring === undefined ? 1 : s.ring, 0, 1);
      if (left > 0.01) {
        ring(ctx, o, -Math.PI / 2, -Math.PI / 2 + TAU * left);
        inked(ctx, ICE, 4);
      }
      // corner ticks, so that it is not only a colour
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        path(ctx, [{ x: o.x + Math.cos(a) * o.rx * 1.08, y: o.y + Math.sin(a) * o.ry * 1.08 }, { x: o.x + Math.cos(a) * o.rx * 1.36, y: o.y + Math.sin(a) * o.ry * 1.36 }], true);
        inked(ctx, BLUE, 4);
      }
    }
    if (v.photo) gadget(ctx, m, v.photo);
    if (v.mark) eye(ctx, m, v.mark);
    const p = v.arrow && v.arrow.p;
    if (p) {
      // Just above the head: a fat arrow pointing down at them, low enough to stay
      // under the shouts even at the far touchline.
      const q = at(p.x, p.y, 112 + (still() ? 0 : Math.sin((m.time || 0) * 7) * 6));
      const k = clamp(q.s, 0.75, 1.1);
      ctx.translate(q.x, q.y);
      ctx.scale(k, k);
      path(ctx, [{ x: -9, y: -36 }, { x: 9, y: -36 }, { x: 9, y: -18 }, { x: 21, y: -18 }, { x: 0, y: 6 }, { x: -21, y: -18 }, { x: -9, y: -18 }]);
      ctx.lineWidth = 8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = CREAM;
      ctx.fill();
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- on top of the picture
  const txt = (ctx, s, x, y, size, color, align) => FS.Render.txt(ctx, s, x, y, size, color, { stroke: false, align: align || 'center' });
  const widthOf = (ctx, s, size) => {
    ctx.font = 'italic 900 ' + size + 'px ' + FS.Render.FONT;
    return ctx.measureText(s).width || s.length * size * 0.5;
  };
  // Shrinks until it fits. Gives the size.
  function fit(ctx, s, size, max) {
    while (size > 15 && widthOf(ctx, s, size) > max) size--;
    return size;
  }
  function star(ctx, x, y, r, got) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r * 0.47 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      else ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = got ? '#ffcf3f' : 'rgba(27,16,48,0.18)';
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = got ? '#7a4a12' : '#5a4666';
    ctx.stroke();
  }
  // A strip of sticker paper with a dark back.
  function paper(ctx, x, y, w, h, fill, edge) {
    ctx.fillStyle = 'rgba(20,8,30,0.55)';
    FS.Render.rr(ctx, x + 2, y + 4, w, h, 9);
    ctx.fill();
    ctx.fillStyle = fill;
    FS.Render.rr(ctx, x, y, w, h, 9);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = edge || INK;
    ctx.stroke();
  }

  // Their three passes, as three steps under their badge.
  function steps(ctx, m, s) {
    const right = FS.Render.leftTeam() === 0; // they are team 1
    const x = right ? 749 : 351;
    const y = m.stars ? 100 : 72;
    const n = clamp(s.n || 0, 0, 3);
    paper(ctx, x, y, 180, 40, 'rgba(14,20,48,0.93)', n === 3 ? ICE : '#4a5a9a');
    txt(ctx, n === 3 ? 'SHOT!' : 'PASSES', x + 42, y + 21, 18, n === 3 ? ICE : CREAM);
    for (let i = 0; i < 3; i++) {
      const bx = x + 84 + i * 30;
      const h = 16 + i * 8;
      const by = y + 36 - h;
      const on = i < n;
      ctx.fillStyle = on ? BLUE : 'rgba(207,234,255,0.08)';
      ctx.fillRect(bx, by, 27, h);
      ctx.lineWidth = 2;
      ctx.strokeStyle = on ? '#ffffff' : '#6f86c4';
      if (!on) ctx.setLineDash([4, 3]);
      ctx.strokeRect(bx + 1, by + 1, 25, h - 2);
      ctx.setLineDash([]);
      txt(ctx, String(i + 1), bx + 13.5, y + 28, 15, on ? '#ffffff' : '#8fa4dc');
    }
  }

  function goalChip(ctx, m, q) {
    const text = String(q.text || '');
    const size = fit(ctx, text, 20, 380);
    const w = widthOf(ctx, text, size) + 62;
    const x = 640 - w / 2;
    const y = 142;
    paper(ctx, x, y, w, 32, q.got ? '#fff0b8' : CREAM);
    star(ctx, x + 22, y + 16, 11, q.got);
    txt(ctx, text, x + 42, y + 17, size, INK, 'left');
  }

  const KINDS = {
    tip: { fill: CREAM, ink: INK, edge: INK },
    warn: { fill: AMBER, ink: INK, edge: INK },
    good: { fill: GOOD, ink: INK, edge: INK },
  };
  function call(ctx, m, q) {
    const k = KINDS[q.kind] || KINDS.tip;
    const line = String(q.txt || '');
    const sub = String(q.sub || '');
    const big = fit(ctx, line, 34, 460);
    const small = fit(ctx, sub, 19, 500);
    const w = Math.max(widthOf(ctx, line, big), sub ? widthOf(ctx, sub, small) : 0) + 96;
    const h = sub ? 68 : 48;
    const left = (q.of || 2) - (q.t || 0);
    const pop = still() ? 1 : FS.easeOutBack(clamp((q.t || 0) / 0.2, 0, 1));
    ctx.save();
    ctx.globalAlpha = clamp(left / 0.25, 0, 1);
    ctx.translate(640, 182 + h / 2);
    ctx.scale(pop, pop);
    paper(ctx, -w / 2, -h / 2, w, h, k.fill, k.edge);
    // its sign: a warning triangle, a tick, or a ball
    const sx = -w / 2 + 28;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = k.ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    if (q.kind === 'warn') {
      ctx.moveTo(sx, -15);
      ctx.lineTo(sx + 15, 12);
      ctx.lineTo(sx - 15, 12);
      ctx.closePath();
      ctx.moveTo(sx, -4);
      ctx.lineTo(sx, 3);
      ctx.moveTo(sx, 8);
      ctx.lineTo(sx, 8.5);
    } else if (q.kind === 'good') {
      ctx.moveTo(sx - 12, 1);
      ctx.lineTo(sx - 3, 10);
      ctx.lineTo(sx + 13, -9);
    } else {
      ctx.arc(sx, 0, 13, 0, TAU);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * TAU) / 5;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + Math.cos(a) * 8, Math.sin(a) * 8);
      }
    }
    ctx.stroke();
    txt(ctx, line, 18, sub ? -12 : 1, big, k.ink);
    if (sub) txt(ctx, sub, 18, 19, small, k.ink);
    ctx.restore();
  }

  // All three of the match, along the bottom where the pause menu has nothing.
  function sheet(ctx, v) {
    const list = (v.stars || []).filter(Boolean).slice(0, 3);
    if (!list.length) return;
    paper(ctx, 40, 640, 1200, 68, CREAM);
    list.forEach((s, i) => {
      const x = 58 + i * 396;
      const got = !!(v.got && v.got[s.id]);
      star(ctx, x + 18, 674, 17, got);
      const words = String(s.text || '').split(' ');
      const rows = [''];
      for (const w of words) {
        const t = rows[rows.length - 1] ? rows[rows.length - 1] + ' ' + w : w;
        if (rows[rows.length - 1] && widthOf(ctx, t, 20) > 330) rows.push(w);
        else rows[rows.length - 1] = t;
      }
      rows.slice(0, 2).forEach((r, k) => txt(ctx, r, x + 44, 675 + (k - (Math.min(2, rows.length) - 1) / 2) * 23, fit(ctx, r, 20, 330), INK, 'left'));
    });
  }
  H.sheet = sheet;

  // js/main.js draws the pause menu after the match, dimming all of it. Ours goes on
  // top of that once the frame is done and before the screen shows it.
  let queued = false;
  function afterPause(ctx, v) {
    if (queued) return;
    const later = typeof queueMicrotask === 'function' ? queueMicrotask : null;
    const t = ctx.getTransform && ctx.getTransform();
    if (!later || !t) return sheet(ctx, v);
    queued = true;
    later(() => {
      queued = false;
      ctx.save();
      ctx.setTransform(t);
      sheet(ctx, v);
      ctx.restore();
    });
  }

  H.hud = function (ctx, m) {
    const v = m.ven;
    if (!v) return;
    if (FS.App && FS.App.paused) return afterPause(ctx, v);
    if (m.pens) return;
    ctx.save();
    if (v.seq) steps(ctx, m, v.seq);
    const playing = m.phase === undefined || m.phase === 'play' || m.phase === 'kickoff';
    if (v.goal && v.goal.text && playing && !m.banner) goalChip(ctx, m, v.goal);
    if (v.call && v.call.txt && playing) call(ctx, m, v.call);
    ctx.restore();
  };
})();
