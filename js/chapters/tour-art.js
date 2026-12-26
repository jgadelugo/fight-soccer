'use strict';
// Fight Soccer — the Legend Tour: drawing pieces for its screens. Paint only, all
// of it drawn here in code. docs/legends/legend-tour.md
(function () {
  const FS = window.FS;
  const A = (FS.TourArt = {});
  const TAU = Math.PI * 2;
  const SANS = 'Arial, sans-serif';
  const LOUD = 'Impact, "Arial Black", "Helvetica Neue", sans-serif';
  const MIN = 20; // nothing on these screens is smaller
  const C = { gold: '#ffc531', yellow: '#ffe600', green: '#6dfc9a', red: '#ff6b5a', ink: '#140a24', plate: 'rgba(24,12,44,0.94)', soft: '#d9cdf0', night: '#1b0f33', cream: '#fff4da' };
  A.C = C;
  A.SANS = SANS;
  const R = () => FS.Render;

  function box(ctx, x, y, w, h, fill, stroke, lw, r) {
    R().rr(ctx, x, y, w, h, r === undefined ? 14 : r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 3;
      ctx.stroke();
    }
  }
  const fontOf = (size, o) => (o.italic ? 'italic ' : '') + size + 'px ' + (o.font || LOUD);
  // One line. It shrinks to fit, and is squeezed once it cannot shrink any more.
  function say(ctx, s, x, y, size, color, max, o) {
    o = Object.assign({ stroke: false }, o);
    s = String(s === undefined || s === null ? '' : s);
    size = Math.max(MIN, size);
    ctx.font = fontOf(size, o);
    let w = ctx.measureText(s).width;
    if (max && w > max) {
      size = Math.max(MIN, Math.floor((size * max) / w));
      ctx.font = fontOf(size, o);
      w = ctx.measureText(s).width;
    }
    if (max && w > max) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(max / w, 1);
      R().txt(ctx, s, 0, 0, size, color, o);
      ctx.restore();
    } else R().txt(ctx, s, x, y, size, color, o);
  }
  function breaks(ctx, s, size, max, o) {
    ctx.font = fontOf(size, o);
    const out = [''];
    for (const word of String(s || '').split(' ')) {
      const last = out[out.length - 1];
      const t = last ? last + ' ' + word : word;
      if (last && ctx.measureText(t).width > max) out.push(word);
      else out[out.length - 1] = t;
    }
    return out;
  }
  // Wrapped words, at most `rows` of them. o.mid: the block is centred on y.
  function wrap(ctx, s, x, y, size, color, max, rows, o) {
    o = Object.assign({ stroke: false, font: SANS }, o);
    let out = breaks(ctx, s, size, max, o);
    while (out.length > rows && size > MIN) out = breaks(ctx, s, --size, max, o);
    if (out.length > rows) out.splice(rows - 1, out.length, out.slice(rows - 1).join(' '));
    if (o.mid) y -= ((out.length - 1) * size * 1.2) / 2;
    for (const l of out) {
      say(ctx, l, x, y, size, color, max, o);
      y += size * 1.2;
    }
  }
  function star(ctx, x, y, r, got) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r * 0.46 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      else ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = got ? C.gold : '#4a3d66';
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.18);
    ctx.strokeStyle = got ? C.ink : '#a89cc0';
    ctx.stroke();
  }
  // A player standing on (x, y). o: flip, shade (not met yet)
  function person(ctx, face, x, y, sc, kit, pose, t, o) {
    if (!face || !face.star) return;
    o = o || {};
    const k = kit || FS.TEAMS[0];
    const wears = face.pos === 'gk' ? { c1: k.gk || '#ffd60a', c2: '#18181f', shorts: '#18181f', socks: k.gk || '#ffd60a' } : k;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(10,4,20,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 21 * sc, 6 * sc, 0, 0, TAU);
    ctx.fill();
    ctx.scale(o.flip ? -sc : sc, sc);
    if (o.shade) {
      ctx.fillStyle = '#4a3578';
      ctx.beginPath();
      ctx.arc(1, -70, 12.5, 0, TAU);
      ctx.fill();
      R().rr(ctx, -13, -60, 26, 36, 9);
      ctx.fill();
      ctx.fillRect(-10, -28, 8, 28);
      ctx.fillRect(3, -28, 8, 28);
    } else R().figure(ctx, { look: face.star, kit: wears, pose: pose || 'idle', t: t || 0, a: (t || 0) * 6, seed: face.num, gk: face.pos === 'gk' });
    ctx.restore();
  }
  // The Tour cup, about 100 high at s = 1, its foot on (x, y). dim: not won yet.
  function cup(ctx, x, y, s, dim) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    const gold = dim ? '#8a7a55' : C.gold;
    // the handles
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(d * 30, -68, 15, 0, TAU);
      ctx.lineWidth = 11;
      ctx.strokeStyle = C.ink;
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = gold;
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.ink;
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.moveTo(-32, -92);
    ctx.lineTo(32, -92);
    ctx.quadraticCurveTo(30, -40, 7, -36);
    ctx.lineTo(7, -18);
    ctx.lineTo(24, -12);
    ctx.lineTo(-24, -12);
    ctx.lineTo(-7, -18);
    ctx.lineTo(-7, -36);
    ctx.quadraticCurveTo(-30, -40, -32, -92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    box(ctx, -30, -12, 60, 14, '#5a3d0e', C.ink, 4, 3);
    star(ctx, 0, -68, 13, !dim);
    ctx.restore();
  }
  // The Legend Tour emblem: a shield with a road through five stops. About 100 high.
  function emblem(ctx, x, y, s, dim) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, -50);
    ctx.lineTo(40, -50);
    ctx.lineTo(40, 4);
    ctx.quadraticCurveTo(36, 36, 0, 52);
    ctx.quadraticCurveTo(-36, 36, -40, 4);
    ctx.closePath();
    ctx.fillStyle = dim ? '#4b4466' : '#6a3cff';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = dim ? '#8a80a8' : C.gold;
    ctx.stroke();
    const dots = [[-24, 24], [-8, 12], [-18, -6], [4, -12], [0, -30]];
    ctx.beginPath();
    dots.forEach((d, i) => (i ? ctx.lineTo(d[0], d[1]) : ctx.moveTo(d[0], d[1])));
    ctx.lineWidth = 4;
    ctx.strokeStyle = dim ? '#8a80a8' : C.cream;
    ctx.stroke();
    ctx.fillStyle = dim ? '#8a80a8' : C.yellow;
    for (const d of dots) {
      ctx.beginPath();
      ctx.arc(d[0], d[1], 4.5, 0, TAU);
      ctx.fill();
    }
    star(ctx, 22, -28, 13, !dim);
    ctx.restore();
  }
  // The street of a stop, behind a screen, darkened so words can be read.
  function backdrop(ctx, venue, dark) {
    ctx.fillStyle = C.night;
    ctx.fillRect(0, 0, FS.W, FS.H);
    if (FS.Venues && FS.VENUES[venue]) ctx.drawImage(FS.Venues.get(venue), 0, 0, FS.W, FS.H);
    ctx.fillStyle = 'rgba(20,8,40,' + dark + ')';
    ctx.fillRect(0, 0, FS.W, FS.H);
  }
  // Spotlights sweeping over a screen.
  function lights(ctx, t) {
    ctx.save();
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = C.cream;
    [240, 640, 1040].forEach((x, i) => {
      const sway = Math.sin(t * 0.7 + i * 2) * 140;
      ctx.beginPath();
      ctx.moveTo(x - 20, 0);
      ctx.lineTo(x + 20, 0);
      ctx.lineTo(x + sway + 110, FS.H);
      ctx.lineTo(x + sway - 110, FS.H);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  Object.assign(A, { box, say, wrap, star, person, cup, emblem, backdrop, lights });
})();
