'use strict';
// Road to Legend, chapter 3: drawing pieces for the Paris screens. docs/legends/paris.md
// Light on darkness: neon, enamel, wet stone and stage lamps. All of it drawn in code.
(function () {
  const FS = window.FS;
  const A = (FS.ParisArt = {});
  const HEAD = '"Century Gothic", "Trebuchet MS", "Avant Garde", Arial, sans-serif';
  const BODY = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
  const SIGN = '"Arial Narrow", "Roboto Condensed", Arial, sans-serif';
  const MIN = 15; // smaller than this cannot be read on a phone
  const TAU = Math.PI * 2;
  const C = {
    ink: '#0b0a1f', violet: '#6a3cff', pink: '#ff3d9a', lamp: '#ffd36b', teal: '#19e6c8', cream: '#fff6e4', plate: '#1d3fa8',
    deep: '#15123a', dusk: '#2a2064', lilac: '#b9a6ff', soft: 'rgba(255,246,228,0.72)', panel: 'rgba(14,11,40,0.9)', dead: '#211e48', red: '#ff5d6c',
  };
  A.C = C;
  A.HEAD = HEAD;
  A.BODY = BODY;
  A.SIGN = SIGN;
  const R = () => FS.Render;

  // The same city every time: a small seeded generator.
  function seeded(n) {
    let s = n % 2147483647 || 1;
    return () => (s = (s * 48271) % 2147483647) / 2147483647;
  }
  A.seeded = seeded;
  // Somebody who asked their device for less movement gets still lights.
  let calm = null;
  A.still = function () {
    if (calm === null) calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    return calm;
  };
  // 0..1: a tube catching, from `at` seconds. It stutters twice, then holds.
  A.flick = function (t, at) {
    if (A.still()) return 1;
    const k = t - (at || 0);
    if (k < 0) return 0.14;
    if (k > 0.55) return 1;
    return (k > 0.08 && k < 0.14) || (k > 0.24 && k < 0.29) || k > 0.4 ? 1 : 0.2;
  };
  // A slow 0..1 beat, or the middle of it when things are still.
  A.pulse = (t, speed) => (A.still() ? 0.7 : 0.5 + 0.5 * Math.sin(t * (speed || 4)));

  // ---------------------------------------------------------------- shapes
  function box(ctx, x, y, w, h, fill, stroke, lw, r) {
    R().rr(ctx, x, y, w, h, r === undefined ? 12 : r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 2;
      ctx.stroke();
    }
  }
  A.box = box;
  function poly(ctx, pts, fill, stroke, lw, open) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    if (!open) ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 2;
      ctx.stroke();
    }
  }
  A.poly = poly;
  function dot(ctx, x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  A.dot = dot;
  function grad(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const s of stops) g.addColorStop(s[0], s[1]);
    return g;
  }
  A.grad = grad;
  const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };
  A.rgba = rgba;

  // ---------------------------------------------------------------- words
  const fontOf = (size, o) => (o.italic ? 'italic ' : '') + (o.weight || 'bold') + ' ' + size + 'px ' + (o.font || HEAD);
  // Sets the font so that `s` fits `max` if it can; gives the size and the width.
  function fit(ctx, s, size, max, o) {
    size = Math.max(MIN, size);
    ctx.font = fontOf(size, o);
    let w = ctx.measureText(s).width;
    if (max && w > max) {
      size = Math.max(MIN, Math.floor((size * max) / w));
      ctx.font = fontOf(size, o);
      w = ctx.measureText(s).width;
    }
    return { size, w };
  }
  // One line. It shrinks to fit, and is squeezed once it cannot shrink any more.
  // o: align, font, weight, italic, halo (a colour round the letters), lw
  function say(ctx, s, x, y, size, color, max, o) {
    o = o || {};
    s = String(s === undefined || s === null ? '' : s);
    const f = fit(ctx, s, size, max, o);
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = 'middle';
    const squeeze = max && f.w > max ? max / f.w : 1;
    if (squeeze < 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(squeeze, 1);
      x = 0;
      y = 0;
    }
    if (o.halo) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = o.halo;
      ctx.lineWidth = o.lw || Math.max(3, f.size * 0.18);
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
    if (squeeze < 1) ctx.restore();
  }
  A.say = say;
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
  // Wrapped words, at most `rows` of them, shrunk if it takes that. o.mid: centre the block on y.
  A.wrap = function (ctx, s, x, y, size, color, max, rows, o) {
    o = Object.assign({ font: BODY, weight: 'normal' }, o);
    let out = breaks(ctx, s, size, max, o);
    while (out.length > rows && size > MIN) out = breaks(ctx, s, --size, max, o);
    if (out.length > rows) out.splice(rows - 1, out.length, out.slice(rows - 1).join(' '));
    if (o.mid) y -= ((out.length - 1) * size * 1.24) / 2;
    for (const l of out) {
      say(ctx, l, x, y, size, color, max, o);
      y += size * 1.24;
    }
    return y;
  };
  // Lettering bent from glass tube: a haze, the colour, a white-hot middle. `on` 0..1.
  A.neon = function (ctx, s, x, y, size, color, max, on, o) {
    o = o || {};
    s = String(s === undefined || s === null ? '' : s);
    const f = fit(ctx, s, size, max, o);
    on = on === undefined ? 1 : on;
    ctx.save();
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.translate(x, y);
    if (max && f.w > max) ctx.scale(max / f.w, 1);
    const a = ctx.globalAlpha === undefined ? 1 : ctx.globalAlpha;
    ctx.globalAlpha = a * on;
    ctx.strokeStyle = rgba(color, 0.16);
    ctx.lineWidth = f.size * 0.36;
    ctx.strokeText(s, 0, 0);
    ctx.strokeStyle = rgba(color, 0.38);
    ctx.lineWidth = f.size * 0.2;
    ctx.strokeText(s, 0, 0);
    ctx.globalAlpha = a * (0.35 + 0.65 * on);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.5, f.size * 0.09);
    ctx.strokeText(s, 0, 0);
    ctx.fillStyle = '#fffdf6';
    ctx.fillText(s, 0, 0);
    ctx.restore();
  };
  // A bent tube along whatever `path` draws.
  A.tube = function (ctx, path, color, width, on) {
    const a = ctx.globalAlpha === undefined ? 1 : ctx.globalAlpha;
    on = on === undefined ? 1 : on;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    path(ctx);
    ctx.globalAlpha = a * on * 0.14;
    ctx.lineWidth = width * 4.2;
    ctx.stroke();
    ctx.globalAlpha = a * on * 0.32;
    ctx.lineWidth = width * 2.2;
    ctx.stroke();
    ctx.globalAlpha = a * (0.3 + 0.7 * on);
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.globalAlpha = a * on * 0.85;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, width * 0.32);
    ctx.stroke();
    ctx.restore();
  };
  A.frame = (ctx, x, y, w, h, color, width, on, r) => A.tube(ctx, (g) => R().rr(g, x, y, w, h, r === undefined ? 14 : r), color, width || 3, on);

  // ---------------------------------------------------------------- the layer cache
  A.cache = true; // the checks turn it off, to see every word
  const store = {};
  // Heavy, still things are painted once and blitted. `key` is what they depend on.
  A.layer = function (ctx, slot, key, paint) {
    if (!A.cache) return paint(ctx);
    let e = store[slot];
    if (e && !FS.Stills.ok(e.canvas)) e = null;
    const k = Math.min(2, Math.max(1, (FS.App && FS.App.k) || 1));
    key = key + '|' + k;
    if (!e || e.key !== key) {
      const c = (e && e.canvas) || document.createElement('canvas');
      c.width = Math.round(FS.W * k);
      c.height = Math.round(FS.H * k);
      const g = c.getContext && c.getContext('2d');
      if (!g) return paint(ctx);
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, FS.W, FS.H);
      paint(g);
      FS.Stills.mark(c);
      e = store[slot] = { key, canvas: c };
    }
    ctx.drawImage(e.canvas, 0, 0, FS.W, FS.H);
  };
  // Soft light, painted once per colour and stretched to size.
  const sprites = {};
  function halo(g, color, r) {
    const q = g.createRadialGradient(r, r, 0, r, r, r);
    q.addColorStop(0, rgba(color, 1));
    q.addColorStop(0.35, rgba(color, 0.45));
    q.addColorStop(1, rgba(color, 0));
    g.fillStyle = q;
    g.fillRect(0, 0, r * 2, r * 2);
  }
  A.glow = function (ctx, x, y, r, color, alpha, sy) {
    const a = ctx.globalAlpha === undefined ? 1 : ctx.globalAlpha;
    let c = sprites[color];
    if (c && !FS.Stills.ok(c)) c = undefined;
    if (c === undefined && A.cache) {
      c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext && c.getContext('2d');
      if (g) {
        halo(g, color, 64);
        FS.Stills.mark(c, 64, 64);
      } else c = null;
      sprites[color] = c;
    }
    ctx.save();
    ctx.globalAlpha = a * (alpha === undefined ? 0.6 : alpha);
    ctx.translate(x, y);
    ctx.scale(r / 64, (r / 64) * (sy || 1));
    ctx.translate(-64, -64);
    if (c && A.cache) ctx.drawImage(c, 0, 0, 128, 128);
    else halo(ctx, color, 64);
    ctx.restore();
  };

  // ---------------------------------------------------------------- the sky and the city
  A.sky = function (ctx, horizon, o) {
    o = o || {};
    ctx.fillStyle = grad(ctx, 0, 0, 0, horizon, [[0, '#070616'], [0.55, '#17123f'], [1, o.low || '#43256f']]);
    ctx.fillRect(0, 0, FS.W, horizon);
    ctx.fillStyle = grad(ctx, 0, horizon, 0, FS.H, [[0, '#161038'], [1, '#07061a']]);
    ctx.fillRect(0, horizon, FS.W, FS.H - horizon);
    const r = seeded(o.seed || 7);
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = rgba('#fff6e4', 0.15 + r() * 0.55);
      const s = r() < 0.08 ? 2.5 : 1.4;
      ctx.fillRect(r() * FS.W, r() * horizon * 0.8, s, s);
    }
  };
  A.moon = function (ctx, x, y, r) {
    A.glow(ctx, x, y, r * 4, '#b9a6ff', 0.4);
    dot(ctx, x, y, r, '#fff1cf');
    dot(ctx, x - r * 0.3, y - r * 0.15, r * 0.18, 'rgba(190,160,120,0.35)');
    dot(ctx, x + r * 0.25, y + r * 0.3, r * 0.12, 'rgba(190,160,120,0.35)');
  };
  // A row of tall houses with slate mansards and chimney pots. base: the pavement.
  // o: color, roof, lit (share of windows with someone awake)
  A.roofs = function (ctx, x0, x1, base, seed, lo, hi, o) {
    o = o || {};
    const r = seeded(seed);
    for (let x = x0; x < x1; ) {
      const w = 54 + Math.floor(r() * 62);
      const h = lo + r() * (hi - lo);
      const top = base - h;
      const roof = 14 + r() * 16;
      // chimneys first, so the roof sits in front of them
      ctx.fillStyle = o.roof || '#1b1846';
      for (let i = 0; i < 2; i++) {
        if (r() < 0.65) {
          const cx = x + 8 + r() * (w - 24);
          ctx.fillRect(cx, top - roof - 10, 9, 16);
          ctx.fillRect(cx + 1, top - roof - 15, 3, 6);
          ctx.fillRect(cx + 5, top - roof - 14, 3, 5);
        }
      }
      poly(ctx, [[x, top], [x + 8, top - roof], [x + w - 8, top - roof], [x + w, top]], o.roof || '#1b1846');
      ctx.fillStyle = o.color || '#100e30';
      ctx.fillRect(x, top, w - 2, h);
      ctx.fillStyle = 'rgba(185,166,255,0.14)';
      ctx.fillRect(x, top, w - 2, 2);
      for (let yy = top + 12; yy < base - 18; yy += 24) {
        for (let xx = x + 9; xx < x + w - 14; xx += 18) {
          const v = r();
          if (v < (o.lit === undefined ? 0.14 : o.lit)) {
            ctx.fillStyle = v < 0.03 ? 'rgba(25,230,200,0.5)' : 'rgba(255,205,120,0.5)';
            ctx.fillRect(xx, yy, 7, 12);
          } else {
            ctx.fillStyle = 'rgba(120,110,200,0.14)';
            ctx.fillRect(xx, yy, 7, 12);
          }
        }
      }
      x += w;
    }
  };
  // Long wet streaks under anything bright.
  A.wet = function (ctx, x, y, w, h, color, alpha, seed) {
    const r = seeded(seed || 3);
    ctx.save();
    ctx.fillStyle = color;
    for (let yy = y; yy < y + h; yy += 5) {
      const k = 1 - (yy - y) / h;
      ctx.globalAlpha = (alpha || 0.3) * k * (0.5 + r() * 0.5);
      const part = w * (0.35 + r() * 0.65);
      ctx.fillRect(x + (w - part) * r(), yy, part, 2);
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- the tower
  // An iron lattice of our own: two splayed legs, an arch, two decks and a lamp on top.
  const HALF = [[0, 1], [0.12, 0.76], [0.3, 0.5], [0.46, 0.36], [0.66, 0.22], [0.86, 0.11], [1, 0.05]];
  function half(k) {
    for (let i = 1; i < HALF.length; i++) {
      const [a, wa] = HALF[i - 1];
      const [b, wb] = HALF[i];
      if (k <= b) return FS.lerp(wa, wb, (k - a) / (b - a));
    }
    return HALF[HALF.length - 1][1];
  }
  function lattice(ctx, cx, base, h, w, color, lw) {
    const at = (k, side) => [cx + side * half(k) * w * 0.5, base - k * h];
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const side of [-1, 1]) poly(ctx, HALF.map((p) => at(p[0], side)), null, color, lw * 2.2, true);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    const rungs = [0, 0.1, 0.2, 0.3, 0.38, 0.46, 0.54, 0.61, 0.68, 0.74, 0.8, 0.86, 0.91, 0.96, 1];
    for (let i = 0; i < rungs.length - 1; i++) {
      const a = at(rungs[i], -1);
      const b = at(rungs[i], 1);
      const c = at(rungs[i + 1], -1);
      const d = at(rungs[i + 1], 1);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(d[0], d[1]);
      ctx.moveTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.moveTo(c[0], c[1]);
      ctx.lineTo(d[0], d[1]);
    }
    ctx.stroke();
    // the decks
    for (const k of [0.3, 0.66]) {
      const s = half(k) * w * 0.5 + lw * 4;
      ctx.fillStyle = color;
      ctx.fillRect(cx - s, base - k * h - lw * 2, s * 2, lw * 4);
    }
    // the arch between the feet
    ctx.lineWidth = lw * 2;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, base);
    ctx.quadraticCurveTo(cx, base - h * 0.34, cx + w * 0.34, base);
    ctx.stroke();
    ctx.lineWidth = lw * 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, base - h);
    ctx.lineTo(cx, base - h - h * 0.07);
    ctx.stroke();
    ctx.restore();
  }
  // lit 0..1 from the ground up. At 1 it blazes.
  A.tower = function (ctx, cx, base, h, w, lit, t, o) {
    o = o || {};
    const lw = o.lw || Math.max(1.2, h / 260);
    if (lit >= 1) A.glow(ctx, cx, base - h * 0.55, h * 0.62, '#ffd36b', 0.3 + 0.12 * A.pulse(t, 2), 1.15);
    lattice(ctx, cx, base, h, w, o.dark || '#4a3f92', lw);
    if (lit > 0) {
      const y = base - h * Math.min(1, lit) * (lit >= 1 ? 1.12 : 1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - w, y, w * 2, base - y + 4);
      ctx.clip();
      A.glow(ctx, cx, base - h * lit * 0.5, w * 0.7, '#ffd36b', 0.22, Math.max(0.4, (h * lit) / (w * 1.2)));
      lattice(ctx, cx, base, h, w, '#ffd36b', lw * 1.15);
      ctx.restore();
      if (lit < 1) {
        const s = half(lit) * w * 0.5;
        ctx.fillStyle = 'rgba(255,246,228,0.85)';
        ctx.fillRect(cx - s - 3, y - 1, s * 2 + 6, 2);
      }
    }
    const top = base - h * 1.08;
    A.glow(ctx, cx, top, lit >= 1 ? h * 0.12 : h * 0.05, lit >= 1 ? '#ffd36b' : '#ff3d9a', 0.5 + 0.4 * A.pulse(t, 3));
    dot(ctx, cx, top, Math.max(2.5, lw * 2), lit >= 1 ? '#fffdf0' : '#ff3d9a');
    if (lit >= 1 && o.beam !== false) {
      const an = A.still() ? 0.5 : t * 0.5;
      for (const d of [0, Math.PI]) {
        const dir = Math.cos(an + d);
        ctx.save();
        ctx.globalAlpha = 0.14 + 0.08 * Math.abs(dir);
        poly(ctx, [[cx, top], [cx + dir * h * 1.3, top - h * 0.09], [cx + dir * h * 1.3, top + h * 0.09]], '#fff1cf');
        ctx.restore();
      }
    }
  };

  // ---------------------------------------------------------------- lamps and stars
  function starPath(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r * 0.48 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      else ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
  }
  // Earned: full and alight. Not yet: an empty outline, so colour is never the only difference.
  A.star = function (ctx, x, y, r, got) {
    if (got) A.glow(ctx, x, y, r * 2.2, '#ffd36b', 0.45);
    starPath(ctx, x, y, r);
    ctx.fillStyle = got ? '#ffd36b' : 'rgba(10,8,34,0.85)';
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.strokeStyle = got ? '#fff6e4' : '#8d80c8';
    ctx.stroke();
  };
  A.padlock = function (ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = color || '#8d80c8';
    ctx.beginPath();
    ctx.arc(0, -5, 7, Math.PI, 0);
    ctx.lineTo(7, 2);
    ctx.moveTo(-7, 2);
    ctx.lineTo(-7, -5);
    ctx.stroke();
    box(ctx, -11, 0, 22, 17, color || '#8d80c8', null, 0, 4);
    dot(ctx, 0, 8, 2.8, '#0b0a1f');
    ctx.restore();
  };
  // Theatre bulbs round a rectangle, chasing.
  A.bulbs = function (ctx, x, y, w, h, t, o) {
    o = o || {};
    const gap = o.gap || 26;
    const pts = [];
    const nx = Math.max(1, Math.round(w / gap));
    const ny = Math.max(1, Math.round(h / gap));
    for (let i = 0; i < nx; i++) pts.push([x + (i * w) / nx, y]);
    for (let i = 0; i < ny; i++) pts.push([x + w, y + (i * h) / ny]);
    for (let i = 0; i < nx; i++) pts.push([x + w - (i * w) / nx, y + h]);
    for (let i = 0; i < ny; i++) pts.push([x, y + h - (i * h) / ny]);
    const step = A.still() ? 0 : Math.floor(t * 6);
    const color = o.color || '#ffd36b';
    pts.forEach((p, i) => {
      const hot = o.off ? false : (i + step) % 3 !== 0;
      if (hot) A.glow(ctx, p[0], p[1], 11, color, 0.55);
      dot(ctx, p[0], p[1], o.r || 4, hot ? '#fff3c4' : '#6b5a3a');
    });
  };
  // A follow spot: a cone from (x, y) to a pool of light at (tx, ty).
  A.beam = function (ctx, x, y, tx, ty, w, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.2 : alpha;
    ctx.fillStyle = grad(ctx, x, y, tx, ty, [[0, rgba(color, 0.95)], [1, rgba(color, 0.15)]]);
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.lineTo(x + 9, y);
    ctx.lineTo(tx + w / 2, ty);
    ctx.lineTo(tx - w / 2, ty);
    ctx.fill();
    ctx.restore();
    A.glow(ctx, tx, ty, w * 0.62, color, 0.5, 0.22);
    A.glow(ctx, x, y, 22, color, 0.8);
  };

  // ---------------------------------------------------------------- signs and stage
  // White on blue enamel, the way a station says its name. Unlit: the same plate asleep.
  A.enamel = function (ctx, x, y, w, h, lit) {
    box(ctx, x + 3, y + 5, w, h, 'rgba(2,1,14,0.55)', null, 0, 10);
    box(ctx, x, y, w, h, lit ? '#1d3fa8' : '#1c1d46', null, 0, 10);
    box(ctx, x + 4, y + 4, w - 8, h - 8, null, lit ? '#ffffff' : '#5b578f', 2, 7);
    ctx.fillStyle = lit ? 'rgba(255,255,255,0.13)' : 'rgba(255,255,255,0.04)';
    poly(ctx, [[x + 6, y + 6], [x + w * 0.62, y + 6], [x + w * 0.4, y + h * 0.5], [x + 6, y + h * 0.5]], ctx.fillStyle);
    for (const sx of [x + 10, x + w - 10]) dot(ctx, sx, y + h / 2, 2, lit ? '#cfe0ff' : '#5b578f');
  };
  A.panel = function (ctx, x, y, w, h, edge, r) {
    box(ctx, x + 4, y + 6, w, h, 'rgba(2,1,14,0.45)', null, 0, r === undefined ? 14 : r);
    box(ctx, x, y, w, h, C.panel, edge || 'rgba(185,166,255,0.45)', 2, r);
  };
  // Red velvet. open 0 (shut) to 1 (drawn back to the sides).
  A.curtain = function (ctx, x, y, w, h, open, t) {
    const sway = A.still() ? 0 : Math.sin((t || 0) * 1.3) * 3;
    for (const side of [0, 1]) {
      const full = w / 2;
      const top = full * (1 - open * 0.62);
      const waist = full * (1 - open * 0.82) + sway * open;
      const foot = full * (1 - open * 0.7);
      ctx.save();
      ctx.translate(side ? x + w : x, y);
      if (side) ctx.scale(-1, 1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(top, 0);
      ctx.quadraticCurveTo(top * (1 - open * 0.1), h * 0.3, waist, h * 0.56);
      ctx.quadraticCurveTo(waist, h * 0.8, foot, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = '#8a1240';
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (let i = 0; i < 9; i++) {
        const u = (i + 0.5) / 9;
        ctx.strokeStyle = i % 2 ? 'rgba(255,90,140,0.28)' : 'rgba(30,0,20,0.45)';
        ctx.lineWidth = Math.max(5, top / 13);
        ctx.beginPath();
        ctx.moveTo(u * top, 0);
        ctx.quadraticCurveTo(u * top, h * 0.3, u * waist, h * 0.56);
        ctx.quadraticCurveTo(u * waist, h * 0.8, u * foot, h);
        ctx.stroke();
      }
      ctx.restore();
      if (open > 0.3) box(ctx, 0, h * 0.54, waist + 4, 10, '#ffd36b', null, 0, 4);
      ctx.restore();
    }
  };

  // ---------------------------------------------------------------- people and birds
  const kitFor = (face, kit) => {
    const k = kit || FS.TEAMS[0];
    return face.pos === 'gk' ? { c1: k.gk || '#ffd60a', c2: '#18181f', shorts: '#18181f', socks: k.gk || '#ffd60a' } : k;
  };
  // A player standing on (x, y). o: flip, shade (a silhouette), noShadow, mirror (a wet floor)
  A.person = function (ctx, face, x, y, sc, kit, pose, t, o) {
    if (!face || !face.star || !face.star.stats) return;
    o = o || {};
    const fig = { look: face.star, kit: kitFor(face, kit), pose: pose || 'idle', t: t || 0, a: (t || 0) * 6, seed: face.num, gk: face.pos === 'gk', portrait: o.portrait };
    ctx.save();
    ctx.translate(x, y);
    if (o.mirror && !o.shade) {
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.scale(o.flip ? -sc : sc, -sc * 0.6);
      R().figure(ctx, fig);
      ctx.restore();
    }
    if (!o.noShadow) {
      ctx.fillStyle = 'rgba(2,1,14,0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 21 * sc, 6 * sc, 0, 0, TAU);
      ctx.fill();
    }
    ctx.scale(o.flip && !o.shade ? -sc : sc, sc); // a mirrored ? reads wrong
    if (o.shade) shadow(ctx);
    else R().figure(ctx, fig);
    ctx.restore();
  };
  // Somebody you have not met yet, in the figure's space: feet at 0, about 83 high.
  function shadow(ctx) {
    ctx.fillStyle = '#241d5c';
    ctx.strokeStyle = '#8d80c8';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(1, -70, 12.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    box(ctx, -13, -60, 26, 36, '#241d5c', '#8d80c8', 0.8, 9);
    ctx.fillRect(-10, -26, 8, 26);
    ctx.fillRect(3, -26, 8, 26);
    say(ctx, '?', 1, -42, 24, '#d9ceff', 20);
  }
  // A pigeon, feet at (x, y). Faces left; o.flip to face right.
  // o: fly (wings up, no feet), flap 0..1, judge (monocle and bow tie), hat
  A.pigeon = function (ctx, x, y, s, o) {
    o = o || {};
    const flap = o.flap || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(o.flip ? -s : s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const edge = '#150f35';
    if (!o.fly) {
      ctx.strokeStyle = '#ff8a7a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-18, 1);
      ctx.moveTo(10, -10);
      ctx.lineTo(10, 0);
      ctx.lineTo(2, 1);
      ctx.stroke();
    }
    poly(ctx, [[26, -36], [66, -44], [62, -22], [24, -18]], '#5f66a0', edge, 2.5);
    ctx.fillStyle = '#8f98cc';
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -30, 36, 25, -0.14, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // the wing
    ctx.save();
    ctx.translate(-6, -38);
    ctx.rotate(o.fly ? -1.1 + flap * 1.7 : 0.1);
    poly(ctx, [[0, -8], [30, -12], [52, -2], [30, 2], [42, 9], [22, 10], [28, 17], [2, 13]], '#6f78b4', edge, 2.5);
    ctx.restore();
    // neck and head
    poly(ctx, [[-32, -34], [-36, -62], [-18, -66], [-8, -48]], '#9aa4d8', edge, 2.5);
    poly(ctx, [[-33, -40], [-35, -50], [-14, -54], [-12, -46]], '#3fd9b4');
    dot(ctx, -28, -66, 17, '#a9b2e2');
    ctx.strokeStyle = edge;
    ctx.stroke();
    poly(ctx, [[-42, -68], [-58, -61], [-41, -58]], '#ffb347', edge, 2);
    dot(ctx, -43, -68, 3.5, '#fff6e4');
    dot(ctx, -31, -69, 6, '#fff6e4');
    dot(ctx, -32, -68.5, 3, edge);
    if (o.judge) {
      ctx.strokeStyle = '#ffd36b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-31, -69, 9, 0, TAU);
      ctx.moveTo(-24, -63);
      ctx.quadraticCurveTo(-14, -52, -18, -36);
      ctx.stroke();
      poly(ctx, [[-36, -47], [-24, -42], [-36, -37]], '#ff3d9a', edge, 1.5);
      poly(ctx, [[-12, -47], [-24, -42], [-12, -37]], '#ff3d9a', edge, 1.5);
      dot(ctx, -24, -42, 3.5, '#ff3d9a');
    }
    ctx.restore();
  };
  // A pair of great wings behind somebody whose shoulders are at (x, y). span: each side.
  // dark: only their shape, against the light.
  A.wings = function (ctx, x, y, span, beat, dark) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(side, 1);
      ctx.rotate(-0.12 - beat * 0.12);
      for (let layer = 0; layer < 3; layer++) {
        const k = 1 - layer * 0.24;
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.quadraticCurveTo(span * 0.45 * k, -span * 0.62 * k, span * k, -span * 0.5 * k);
        const tips = 6;
        for (let i = 0; i < tips; i++) {
          const u = i / tips;
          const v = (i + 1) / tips;
          const px = FS.lerp(span * k, 14, v);
          const py = FS.lerp(-span * 0.5 * k, span * 0.34, v);
          ctx.quadraticCurveTo(FS.lerp(span * k, 14, u) + span * 0.06, FS.lerp(-span * 0.5 * k, span * 0.34, u) + span * 0.14 * k, px, py);
        }
        ctx.closePath();
        ctx.fillStyle = (dark ? ['#171040', '#1d154d', '#241a5a'] : ['#5a3fa8', '#8f6ad8', '#cdb8ff'])[layer];
        ctx.fill();
        ctx.strokeStyle = dark ? '#6a52c8' : '#1c1244';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();
    }
  };
  // Snow of a pirate channel: grain painted once, shaken about.
  A.static = function (ctx, x, y, w, h, t, alpha) {
    const r = seeded(5 + (A.still() ? 0 : Math.floor(t * 18)) * 13);
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = '#0d0b22';
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 700; i++) {
      const v = r();
      ctx.fillStyle = v < 0.5 ? '#3b3870' : v < 0.85 ? '#8b86c8' : '#f0ecff';
      ctx.fillRect(x + r() * (w - 14), y + r() * (h - 4), 3 + r() * 11, 2 + r() * 2);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let i = 0; i < 4; i++) ctx.fillRect(x, y + ((i * h) / 4 + t * 190) % (h - 16), w, 14);
    ctx.restore();
  };
  // Canal Minuit's own mark: a crescent in a screen with two rabbit ears.
  A.logo = function (ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    A.tube(ctx, (g) => R().rr(g, -30, -19, 60, 42, 10), C.violet, 4);
    A.tube(ctx, (g) => {
      g.beginPath();
      g.moveTo(-18, -34);
      g.lineTo(0, -20);
      g.lineTo(18, -34);
    }, C.violet, 3);
    A.tube(ctx, (g) => {
      g.beginPath();
      g.arc(0, 2, 12, 0.6, TAU - 1.4);
      g.quadraticCurveTo(-1, 2, Math.cos(0.6) * 12, 2 + Math.sin(0.6) * 12);
    }, C.lamp, 2.5);
    ctx.restore();
  };
})();
