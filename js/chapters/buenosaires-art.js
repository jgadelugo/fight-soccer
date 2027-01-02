'use strict';
// Road to Legend, chapter 2: drawing pieces for the Buenos Aires screens. docs/legends/buenos-aires.md
// Paint only. Everything here is drawn in code; nothing is loaded.
(function () {
  const FS = window.FS;
  const A = (FS.BueArt = {});
  const SANS = 'Arial, sans-serif';
  const LOUD = 'Impact, "Arial Black", "Helvetica Neue", sans-serif';
  const MIN = 15; // smaller than this cannot be read on a phone
  const C = {
    yellow: '#ffe600', gold: '#ffc531', green: '#6dfc9a', red: '#ff6b5a', blood: '#c8202a', ink: '#1b1024', paper: '#f6ead0',
    shade: '#3a1f55', dirt: '#c0844f', soft: 'rgba(255,255,255,0.74)', plate: 'rgba(32,16,48,0.93)', teal: '#1f8f86',
  };
  const WALLS = ['#e63946', '#f4b400', '#2a9d8f', '#2b6fc4', '#f4845f', '#77b02a', '#e85d9b', '#35c98e', '#ff8c1a', '#7b52c9'];
  A.C = C;
  A.SANS = SANS;
  A.LOUD = LOUD;
  const R = () => FS.Render;
  const TAU = Math.PI * 2;
  // The same street every time: a small seeded generator.
  function seeded(n) {
    let s = n % 2147483647 || 1;
    return () => (s = (s * 48271) % 2147483647) / 2147483647;
  }

  // ---------------------------------------------------------------- basics
  function box(ctx, x, y, w, h, fill, stroke, lw, r) {
    R().rr(ctx, x, y, w, h, r === undefined ? 12 : r);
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
  // Wrapped words, at most `rows` of them, shrunk if it takes that. Returns the y under the last one.
  // o.mid: centre the block on y.
  function wrap(ctx, s, x, y, size, color, max, rows, o) {
    o = Object.assign({ stroke: false, font: SANS }, o);
    let out = breaks(ctx, s, size, max, o);
    while (out.length > rows && size > MIN) out = breaks(ctx, s, --size, max, o);
    if (out.length > rows) out.splice(rows - 1, out.length, out.slice(rows - 1).join(' '));
    if (o.mid) y -= ((out.length - 1) * size * 1.24) / 2;
    for (const l of out) {
      say(ctx, l, x, y, size, color, max, o);
      y += size * 1.24;
    }
    return y;
  }
  // The loud heading: a colour on a red shadow, like the game's logo.
  function shout(ctx, s, x, y, size, max, o) {
    o = Object.assign({ italic: true }, o);
    say(ctx, s, x + 4, y + 5, size, o.shadow || C.blood, max, o);
    say(ctx, s, x, y, size, o.color || C.yellow, max, Object.assign({}, o, { stroke: C.ink }));
  }
  function star(ctx, x, y, r, fill, line) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r * 0.46 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      else ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, r * 0.18);
    ctx.strokeStyle = line || C.ink;
    ctx.stroke();
  }
  function padlock(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineWidth = 7;
    ctx.strokeStyle = C.ink;
    ctx.beginPath();
    ctx.arc(0, -8, 10, Math.PI, 0);
    ctx.lineTo(10, 2);
    ctx.moveTo(-10, 2);
    ctx.lineTo(-10, -8);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#d8d8e0';
    ctx.stroke();
    box(ctx, -15, -2, 30, 24, C.gold, C.ink, 3, 5);
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(0, 8, 4, 0, TAU);
    ctx.fill();
    ctx.fillRect(-1.5, 8, 3, 8);
    ctx.restore();
  }
  const kitFor = (face, kit) => {
    const k = kit || FS.TEAMS[0];
    return face.pos === 'gk' ? { c1: k.gk || '#ffd60a', c2: '#18181f', shorts: '#18181f', socks: k.gk || '#ffd60a' } : k;
  };
  // A player standing on (x, y). o: flip, shade (a silhouette), noShadow
  function person(ctx, face, x, y, sc, kit, pose, t, o) {
    if (!face || !face.star) return;
    o = o || {};
    ctx.save();
    ctx.translate(x, y);
    if (!o.noShadow) {
      ctx.fillStyle = 'rgba(30,8,50,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 21 * sc, 6 * sc, 0, 0, TAU);
      ctx.fill();
    }
    ctx.scale(o.flip && !o.shade ? -sc : sc, sc); // a mirrored ? reads wrong
    if (o.shade) shadow(ctx);
    else R().figure(ctx, { look: face.star, kit: kitFor(face, kit), pose: pose || 'idle', t: t || 0, a: (t || 0) * 6, seed: face.num, gk: face.pos === 'gk', portrait: o.portrait });
    ctx.restore();
  }
  // Somebody you have not met yet, in the figure's space: feet at 0, about 83 high.
  function shadow(ctx) {
    ctx.fillStyle = '#2b1442';
    ctx.beginPath();
    ctx.arc(1, -70, 12.5, 0, TAU);
    ctx.fill();
    R().rr(ctx, -13, -60, 26, 36, 9);
    ctx.fill();
    ctx.fillRect(-10, -28, 8, 28);
    ctx.fillRect(3, -28, 8, 28);
    say(ctx, '?', 1, -41, 24, '#c9b3ef', 20);
  }
  // A speech bubble; (tx, ty) is who is talking.
  function bubble(ctx, s, x, y, w, h, tx, ty, size, rows) {
    const bx = Math.max(x + 22, Math.min(x + w - 22, tx));
    const by = ty > y + h ? y + h - 3 : y + 3;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx + 13, by);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    ctx.stroke();
    box(ctx, x, y, w, h, '#ffffff', C.ink, 3, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx - 11, by);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx + 11, by);
    ctx.fill();
    wrap(ctx, s, x + w / 2, y + h / 2, size, C.ink, w - 20, rows || Math.max(1, Math.floor(h / (size * 1.24))), { mid: true });
  }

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

  // ---------------------------------------------------------------- the neighbourhood
  function grad(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const s of stops) g.addColorStop(s[0], s[1]);
    return g;
  }
  function glow(ctx, x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // A low house of tin or brick. base is its floor line.
  function house(ctx, x, base, w, h, r) {
    const top = base - h;
    const brick = r() < 0.28;
    const wall = brick ? '#b4563a' : WALLS[Math.floor(r() * WALLS.length)];
    ctx.fillStyle = wall;
    ctx.fillRect(x, top, w, h);
    ctx.lineWidth = 1;
    if (brick) {
      ctx.strokeStyle = 'rgba(255,220,190,0.35)';
      ctx.beginPath();
      for (let yy = top + 8; yy < base; yy += 8) {
        ctx.moveTo(x, yy);
        ctx.lineTo(x + w, yy);
        for (let xx = x + (((yy - top) / 8) % 2 ? 6 : 14); xx < x + w; xx += 18) {
          ctx.moveTo(xx, yy);
          ctx.lineTo(xx, yy - 8);
        }
      }
      ctx.stroke();
    } else {
      // Corrugated sheets, patched with another colour.
      if (r() < 0.6) {
        ctx.fillStyle = WALLS[Math.floor(r() * WALLS.length)];
        ctx.fillRect(x + w * r() * 0.5, top, w * 0.3, h * 0.55);
      }
      ctx.strokeStyle = 'rgba(40,0,50,0.2)';
      ctx.beginPath();
      for (let xx = x + 5; xx < x + w; xx += 7) {
        ctx.moveTo(xx, top);
        ctx.lineTo(xx, base);
      }
      ctx.stroke();
    }
    const trim = WALLS[Math.floor(r() * WALLS.length)];
    for (let xx = x + 14; xx < x + w - 34; xx += 46) {
      ctx.fillStyle = trim;
      ctx.fillRect(xx - 7, top + 18, 7, 30);
      ctx.fillRect(xx + 22, top + 18, 7, 30);
      ctx.fillStyle = r() < 0.4 ? '#ffd27a' : '#2b2142';
      ctx.fillRect(xx, top + 18, 22, 30);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(xx + 3, top + 21, 6, 10);
    }
    ctx.fillStyle = r() < 0.5 ? '#8a3f2b' : '#6f7d8c';
    ctx.beginPath();
    ctx.moveTo(x - 6, top + 2);
    ctx.lineTo(x + w + 6, top + 2);
    ctx.lineTo(x + w - 3, top - 11);
    ctx.lineTo(x + 3, top - 15);
    ctx.closePath();
    ctx.fill();
    if (r() < 0.45) {
      // a water tank
      ctx.fillStyle = '#54606e';
      ctx.fillRect(x + w * 0.55, top - 36, 24, 20);
      ctx.fillRect(x + w * 0.55 + 3, top - 17, 3, 6);
      ctx.fillRect(x + w * 0.55 + 18, top - 17, 3, 6);
    }
    ctx.fillStyle = 'rgba(58,20,85,0.3)';
    ctx.fillRect(x + w - 7, top, 7, h);
  }
  function street(ctx, x0, x1, base, seed, lo, hi) {
    const r = seeded(seed);
    let x = x0;
    while (x < x1) {
      const w = 76 + r() * 74;
      house(ctx, x, base, w, lo + r() * (hi - lo), r);
      x += w + (r() < 0.25 ? 8 : 0);
    }
  }
  // A sagging wire with what hangs on it: 'lights', 'wash' or nothing.
  function wire(ctx, x0, y0, x1, y1, sag, what, seed) {
    ctx.strokeStyle = 'rgba(30,12,40,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1);
    ctx.stroke();
    if (!what) return;
    const r = seeded(seed || 3);
    const n = Math.floor(Math.abs(x1 - x0) / (what === 'wash' ? 36 : 28));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);
      ctx.fillStyle = WALLS[Math.floor(r() * WALLS.length)];
      if (what === 'wash') {
        const h = 16 + r() * 14;
        ctx.fillRect(x - 10, y, 19, h);
        if (r() < 0.5) {
          ctx.fillRect(x - 15, y, 6, 9);
          ctx.fillRect(x + 8, y, 6, 9);
        }
      } else {
        ctx.beginPath();
        ctx.arc(x, y + 6, 5, 0, TAU);
        ctx.fill();
      }
    }
  }
  // The warm halo of the bulbs on a 'lights' wire, moving.
  A.bulbs = function (ctx, x0, y0, x1, y1, sag, t) {
    const n = Math.floor(Math.abs(x1 - x0) / 28);
    ctx.fillStyle = '#fff4c0';
    for (let i = 1; i < n; i++) {
      if ((i + Math.floor(t * 3)) % 3) continue;
      const k = i / n;
      ctx.beginPath();
      ctx.arc(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + sag * 4 * k * (1 - k) + 6, 3.4, 0, TAU);
      ctx.fill();
    }
  };
  function dog(ctx, x, y, s, color, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -s : s, s);
    ctx.fillStyle = 'rgba(58,20,85,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 24, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    // asleep, one ear up
    ctx.beginPath();
    ctx.ellipse(-2, -9, 19, 10, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(16, -8, 9, 8, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, -14);
    ctx.lineTo(13, -25);
    ctx.lineTo(20, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-20, -9);
    ctx.quadraticCurveTo(-32, -10, -28, -20);
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.fillRect(16, -10, 6, 2);
    ctx.beginPath();
    ctx.arc(25, -7, 2.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  function crate(ctx, x, y, w, h, color) {
    box(ctx, x, y, w, h, color, C.ink, 2, 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let xx = x + 8; xx < x + w; xx += 9) {
      ctx.beginPath();
      ctx.moveTo(xx, y + 5);
      ctx.lineTo(xx, y + h - 5);
      ctx.stroke();
    }
  }
  // Painted sign ornament: curls and leaves in the corners, a double line round.
  function filete(ctx, x, y, w, h, color, accent) {
    ctx.save();
    ctx.lineCap = 'round';
    box(ctx, x + 6, y + 6, w - 12, h - 12, null, color || C.gold, 2.5, 8);
    for (const [cx, cy, sx, sy] of [[x + 6, y + 6, 1, 1], [x + w - 6, y + 6, -1, 1], [x + 6, y + h - 6, 1, -1], [x + w - 6, y + h - 6, -1, -1]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.strokeStyle = color || C.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.bezierCurveTo(2, 6, 8, 2, 24, 0);
      ctx.moveTo(4, 12);
      ctx.bezierCurveTo(16, 6, 20, 18, 11, 18);
      ctx.bezierCurveTo(6, 18, 7, 11, 12, 13);
      ctx.stroke();
      ctx.fillStyle = accent || C.green;
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.quadraticCurveTo(33, -5, 42, 1);
      ctx.quadraticCurveTo(33, 7, 24, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 24, 3, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  // A painted sign: the title of a screen.
  function sign(ctx, x, y, w, h, title, sub, color) {
    box(ctx, x + 4, y + 5, w, h, 'rgba(20,5,35,0.5)');
    box(ctx, x, y, w, h, color || '#7a1f4e', C.ink, 4);
    filete(ctx, x, y, w, h);
    if (sub) {
      shout(ctx, title, x + w / 2, y + h * 0.39, Math.round(h * 0.52), w - 90);
      say(ctx, sub, x + w / 2, y + h * 0.77, 15, '#ffffff', w - 90);
    } else shout(ctx, title, x + w / 2, y + h / 2 + 1, Math.round(h * 0.58), w - 90);
  }
  // Wheat-pasted paper: a torn edge, a wrinkle or two.
  function paste(ctx, x, y, w, h, color, seed) {
    const r = seeded(seed || 7);
    const edge = (ax, ay, bx, by) => {
      for (let i = 1; i <= 10; i++) ctx.lineTo(ax + ((bx - ax) * i) / 10 + (i < 10 ? r() * 5 - 2.5 : 0), ay + ((by - ay) * i) / 10 + (i < 10 ? r() * 5 - 2.5 : 0));
    };
    const path = (dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(x + dx, y + dy);
      edge(x + dx, y + dy, x + w + dx, y + dy);
      edge(x + w + dx, y + dy, x + w + dx, y + h + dy);
      edge(x + w + dx, y + h + dy, x + dx, y + h + dy);
      edge(x + dx, y + h + dy, x + dx, y + dy);
      ctx.closePath();
    };
    path(6, 8);
    ctx.fillStyle = 'rgba(25,5,40,0.45)';
    ctx.fill();
    path(0, 0);
    ctx.fillStyle = color || C.paper;
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,40,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const px = x + 30 + r() * (w - 60);
      const py = y + 20 + r() * (h - 40);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + 30, py + r() * 20 - 10, px + 30 + r() * 30, py + r() * 30 - 15);
      ctx.stroke();
    }
  }
  function tape(ctx, x, y, a) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(255,240,170,0.65)';
    ctx.fillRect(-34, -10, 68, 20);
    ctx.restore();
  }
  function ball(ctx, x, y, r) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = Math.max(2, r * 0.13);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.ink;
    for (let i = 0; i < 6; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      const d = i === 5 ? 0 : r * 0.7;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (i === 5 ? 0.3 : 0.18), 0, TAU);
      ctx.fill();
    }
  }
  // The crate champions drink from. Dented, as promised.
  function trophy(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = C.gold;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(d * 32, -46);
      ctx.bezierCurveTo(d * 66, -50, d * 58, -8, d * 24, -10);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-36, -56);
    ctx.lineTo(36, -56);
    ctx.lineTo(33, -30);
    ctx.lineTo(24, -28); // the dent
    ctx.lineTo(30, -18);
    ctx.quadraticCurveTo(18, 4, 0, 6);
    ctx.quadraticCurveTo(-32, 0, -36, -56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-6, 6, 12, 22);
    ctx.strokeRect(-6, 6, 12, 22);
    box(ctx, -28, 27, 56, 16, '#8a3f2b', C.ink, 4, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(-24, -48, 9, 28);
    ctx.restore();
  }

  Object.assign(A, { seeded, box, say, wrap, breaks, shout, star, padlock, person, bubble, grad, glow, house, street, wire, dog, crate, filete, sign, paste, tape, ball, trophy, kitFor });

  // ---------------------------------------------------------------- Big Moo
  // His head and shoulders, centred on the nose bridge, about 260 wide at s = 1.
  // o: shade (0 to 1, how much is still unknown, from the top), sad, t, noBell
  function mooShape(ctx, mono, o) {
    const skin = mono || (FS.SKIN && FS.SKIN[4]) || '#8d5a3a';
    const hair = mono || '#2b1a0e';
    const horn = mono || '#f4efe0';
    const shirt = mono || '#8a2a26';
    const t = o.t || 0;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = mono || C.ink;
    ctx.lineWidth = 5;
    const shape = (fill, f) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      f();
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    // shoulders
    shape(shirt, () => {
      ctx.moveTo(-150, 190);
      ctx.quadraticCurveTo(-142, 74, -60, 62);
      ctx.lineTo(60, 62);
      ctx.quadraticCurveTo(142, 74, 150, 190);
    });
    // horns
    for (const d of [-1, 1]) {
      shape(horn, () => {
        ctx.moveTo(d * 52, -62);
        ctx.quadraticCurveTo(d * 118, -62, d * 132, -150);
        ctx.quadraticCurveTo(d * 158, -52, d * 66, -20);
      });
    }
    // ears
    for (const d of [-1, 1]) shape(skin, () => ctx.ellipse(d * 86, 0, 16, 22, d * 0.3, 0, TAU));
    // head
    shape(skin, () => {
      ctx.moveTo(-82, -28);
      ctx.bezierCurveTo(-84, -100, 84, -100, 82, -28);
      ctx.bezierCurveTo(94, 60, 62, 104, 0, 104);
      ctx.bezierCurveTo(-62, 104, -94, 60, -82, -28);
    });
    // hair round the sides only
    for (const d of [-1, 1]) {
      shape(hair, () => {
        ctx.moveTo(d * 82, -30);
        ctx.quadraticCurveTo(d * 74, -74, d * 44, -76);
        ctx.quadraticCurveTo(d * 66, -52, d * 70, 0);
        ctx.lineTo(d * 84, 4);
      });
    }
    // the band his horns are bolted to
    shape(mono || '#8a3f2b', () => {
      ctx.moveTo(-80, -56);
      ctx.quadraticCurveTo(0, -104, 80, -56);
      ctx.lineTo(82, -36);
      ctx.quadraticCurveTo(0, -78, -82, -36);
    });
    if (!mono) {
      ctx.fillStyle = C.gold;
      for (const [x, y] of [[-62, -56], [-32, -67], [0, -70], [32, -67], [62, -56]]) {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, TAU);
        ctx.fill();
      }
    }
    // beard
    shape(hair, () => {
      ctx.moveTo(-72, 26);
      ctx.quadraticCurveTo(-40, 56, 0, 52);
      ctx.quadraticCurveTo(40, 56, 72, 26);
      ctx.quadraticCurveTo(70, 108, 0, 122);
      ctx.quadraticCurveTo(-70, 108, -72, 26);
    });
    if (!mono) {
      // brows and eyes
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 11;
      ctx.beginPath();
      const up = o.sad ? -14 : 12;
      ctx.moveTo(-58, -36 - up / 2);
      ctx.lineTo(-16, -34 + up / 2);
      ctx.moveTo(58, -36 - up / 2);
      ctx.lineTo(16, -34 + up / 2);
      ctx.stroke();
      ctx.lineWidth = 3;
      for (const d of [-1, 1]) {
        shape('#ffffff', () => ctx.ellipse(d * 32, -13, 14, 10, 0, 0, TAU));
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(d * 29, o.sad ? -9 : -12, 5, 0, TAU);
        ctx.fill();
      }
      // a nose that has been in some fights
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-5, -6);
      ctx.quadraticCurveTo(-1, 6, -14, 20);
      ctx.quadraticCurveTo(-12, 30, 0, 28);
      ctx.quadraticCurveTo(12, 30, 14, 20);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (o.sad) ctx.arc(0, 78, 18, Math.PI * 1.15, Math.PI * 1.85);
      else {
        ctx.moveTo(-18, 68);
        ctx.lineTo(18, 68);
      }
      ctx.stroke();
    }
    if (o.noBell) return;
    // the bell he is sensitive about
    ctx.save();
    ctx.translate(0, 118);
    ctx.rotate(Math.sin(t * 2.6) * 0.16);
    ctx.strokeStyle = mono || C.ink;
    ctx.lineWidth = 5;
    shape(mono || '#8a3f2b', () => ctx.rect(-34, -4, 68, 14));
    shape(mono || C.gold, () => {
      ctx.moveTo(-16, 10);
      ctx.lineTo(16, 10);
      ctx.lineTo(30, 56);
      ctx.lineTo(-30, 56);
    });
    shape(mono || '#8a6a10', () => ctx.arc(0, 60, 8, 0, TAU));
    ctx.restore();
  }
  A.moo = function (ctx, x, y, s, o) {
    o = o || {};
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const shade = Math.max(0, Math.min(1, o.shade || 0));
    if (shade < 1) mooShape(ctx, null, o);
    if (shade > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-180, -175, 360, 385 * shade);
      ctx.clip();
      mooShape(ctx, o.dark || '#2b1442', o);
      ctx.restore();
    }
    if (shade > 0.4) {
      // Two eyes in the dark.
      const k = 0.6 + 0.4 * Math.sin((o.t || 0) * 3);
      for (const d of [-1, 1]) {
        glow(ctx, d * 32, -13, 22, 'rgba(255,120,30,' + k.toFixed(2) + ')');
        ctx.fillStyle = '#ffe08a';
        ctx.beginPath();
        ctx.ellipse(d * 32, -13, 9, 4, d * 0.3, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- the mural
  const TILE_ORDER = [14, 3, 21, 8, 17, 0, 11, 23, 5, 19, 2, 13, 9, 16, 6, 22, 1, 15, 10, 20, 4, 18, 7, 12];
  // A painted wall that fills in, one piece a star. kit: the crew painted on it.
  A.mural = function (ctx, x, y, w, h, got, max, kit) {
    box(ctx, x - 6, y - 6, w + 12, h + 12, '#5b2a3a', C.ink, 4, 6);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = grad(ctx, x, y, x, y + h, [[0, '#2f7fd6'], [0.55, '#ff9f5a'], [1, '#ffd36a']]);
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,240,150,0.9)';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y + h * 0.52);
      ctx.lineTo(x + w * 0.5 + Math.cos(a) * w, y + h * 0.52 + Math.sin(a) * w);
      ctx.lineTo(x + w * 0.5 + Math.cos(a + 0.18) * w, y + h * 0.52 + Math.sin(a + 0.18) * w);
      ctx.globalAlpha = 0.25;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ball(ctx, x + w * 0.5, y + h * 0.4, h * 0.19);
    ctx.fillStyle = '#4a2670';
    ctx.fillRect(x, y + h * 0.72, w, h * 0.28);
    const k = kit || FS.TEAMS[0];
    for (let i = 0; i < 4; i++) {
      const px = x + w * (0.14 + i * 0.24);
      const py = y + h * 0.76 + (i % 2) * 5;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      box(ctx, px - 11, py, 22, h * 0.24, k.c1, C.ink, 3, 6);
      ctx.fillStyle = k.c2;
      ctx.fillRect(px - 10, py + 9, 20, 5);
      ctx.fillStyle = (FS.SKIN && FS.SKIN[i + 1]) || '#c98a5e';
      ctx.beginPath();
      ctx.arc(px, py - 10, 11, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 11, py + 6);
      ctx.lineTo(px - 20, py - 18);
      ctx.moveTo(px + 11, py + 6);
      ctx.lineTo(px + 20, py - 18);
      ctx.stroke();
    }
    // What has not been earned yet is still bare brick.
    const cw = w / 6;
    const ch = h / 4;
    const shown = Math.round((Math.max(0, got) / Math.max(1, max)) * 24);
    // the picture shows faintly through: a sketch waiting for paint
    ctx.globalAlpha = 0.86;
    for (let n = shown; n < 24; n++) {
      const i = TILE_ORDER[n];
      const tx = x + (i % 6) * cw;
      const ty = y + Math.floor(i / 6) * ch;
      ctx.fillStyle = i % 2 ? '#9d5a45' : '#935240';
      ctx.fillRect(tx, ty, cw + 0.6, ch + 0.6);
      ctx.strokeStyle = 'rgba(255,215,190,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty + ch / 2);
      ctx.lineTo(tx + cw, ty + ch / 2);
      ctx.moveTo(tx + cw / 2, ty);
      ctx.lineTo(tx + cw / 2, ty + ch / 2);
      ctx.moveTo(tx + cw * 0.15, ty + ch / 2);
      ctx.lineTo(tx + cw * 0.15, ty + ch);
      ctx.stroke();
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- the street map
  // Where each stop's front door is: the street runs through these.
  A.DOORS = [[112, 662], [232, 478], [372, 662], [492, 478], [632, 662], [726, 478], [860, 662], [1110, 668]];
  function lane(ctx, n) {
    const p = A.DOORS;
    ctx.beginPath();
    ctx.moveTo(-30, 690);
    ctx.quadraticCurveTo(40, 690, p[0][0], p[0][1]);
    for (let i = 1; i < n; i++) {
      const [ax, ay] = p[i - 1];
      const [bx, by] = p[i];
      const mx = (ax + bx) / 2;
      ctx.bezierCurveTo(mx, ay, mx, by, bx, by);
    }
  }
  // o: { at, kit } — how far the path has been walked, and in whose colours.
  A.map = function (ctx, o) {
    const r = seeded(91);
    ctx.fillStyle = grad(ctx, 0, 0, 0, 300, [[0, '#4b2a7a'], [0.45, '#d9567a'], [0.8, '#ff9a55'], [1, '#ffd68a']]);
    ctx.fillRect(0, 0, FS.W, 320);
    glow(ctx, 330, 170, 260, 'rgba(255,236,170,0.95)');
    // far rooftops in purple haze
    ctx.fillStyle = 'rgba(96,44,130,0.55)';
    for (let x = -10; x < FS.W; x += 46 + r() * 50) {
      const h = 40 + r() * 80;
      ctx.fillRect(x, 232 - h, 34 + r() * 40, h);
      if (r() < 0.3) ctx.fillRect(x + 16, 232 - h - 24, 3, 24);
    }
    street(ctx, -20, 940, 298, 5, 62, 128);
    street(ctx, 938, 1300, 298, 12, 46, 80);
    // tram poles and wires over it all
    ctx.fillStyle = '#35203f';
    for (const x of [10, 330, 950]) {
      ctx.fillRect(x, 76, 8, 224);
      ctx.fillRect(x - 14, 90, 36, 5);
    }
    wire(ctx, 0, 90, 340, 90, 7);
    wire(ctx, 340, 90, 954, 90, 14);
    wire(ctx, 954, 90, 1280, 86, 9);
    wire(ctx, 0, 100, 340, 100, 7);
    wire(ctx, 340, 100, 954, 100, 14);
    wire(ctx, 14, 112, 334, 118, 20, 'wash', 31);
    wire(ctx, 340, 96, 950, 96, 26, 'lights', 8);
    // the dirt, with the late sun on it
    ctx.fillStyle = grad(ctx, 0, 298, 0, 720, [[0, '#a8643f'], [0.25, '#c88a52'], [1, '#a66a44']]);
    ctx.fillRect(0, 296, FS.W, 424);
    ctx.fillStyle = 'rgba(70,24,100,0.34)';
    ctx.beginPath();
    ctx.moveTo(0, 296);
    for (let x = 0; x <= FS.W; x += 80) ctx.lineTo(x, 340 + r() * 22);
    ctx.lineTo(FS.W, 296);
    ctx.fill();
    for (let i = 0; i < 520; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(80,40,20,0.3)' : 'rgba(255,220,170,0.28)';
      ctx.beginPath();
      ctx.ellipse(r() * FS.W, 340 + r() * 380, 1 + r() * 3.5, 1 + r() * 2, 0, 0, TAU);
      ctx.fill();
    }
    // a low wall that everybody writes on
    ctx.fillStyle = '#e8d9b8';
    ctx.fillRect(0, 298, 946, 34);
    ctx.fillStyle = '#8a3f2b';
    ctx.fillRect(0, 294, 946, 6);
    ctx.fillRect(0, 331, 946, 4);
    const tag = (s, x, color, a) => {
      ctx.save();
      ctx.translate(x, 317);
      ctx.rotate(a);
      say(ctx, s, 0, 0, 20, color, 230, { italic: true });
      ctx.restore();
    };
    tag('EL POLVO MANDA', 108, '#7b2ca0', -0.025);
    tag('NADIE PASA GRATIS', 316, '#c8202a', 0.015);
    tag('TARJETA: DESDE 1987', 540, '#1f6f68', -0.012);
    tag('MUUU', 722, '#c8601a', 0.05);
    // the street: the far end still dull, the walked part swept and chalked
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const stroke = (color, w, n, dash) => {
      lane(ctx, n);
      ctx.setLineDash(dash || []);
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.setLineDash([]);
    };
    stroke('rgba(60,20,40,0.7)', 60, 8);
    stroke('#b57d52', 46, 8);
    const walked = Math.max(1, Math.min(8, (o.at || 0) + 1));
    stroke('#f1c27c', 46, walked);
    const k = o.kit || FS.TEAMS[0];
    stroke(k.c1, 10, walked, [20, 22]);
    stroke('rgba(90,45,25,0.5)', 6, 8, [3, 19]);
    // odds and ends
    A.kiosk(ctx, 24, 392);
    crate(ctx, 214, 636, 34, 30, '#2f7fd6');
    crate(ctx, 236, 652, 40, 26, '#e4572e');
    dog(ctx, 516, 676, 1.1, '#d89a4a');
    dog(ctx, 362, 476, 0.9, '#e9e2d0', true);
    ball(ctx, 738, 686, 13);
    crate(ctx, 726, 530, 36, 34, '#b5651d');
    // a tyre swing nobody uses
    ctx.strokeStyle = '#2b2233';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.ellipse(514, 650, 22, 12, -0.2, 0, TAU);
    ctx.stroke();
    // Moo's end of the street: the light goes wrong
    ctx.fillStyle = grad(ctx, 930, 0, 1280, 0, [[0, 'rgba(60,8,40,0)'], [0.5, 'rgba(60,8,40,0.55)'], [1, 'rgba(40,4,30,0.7)']]);
    ctx.fillRect(930, 76, 350, 644);
  };
  // A newspaper kiosk, hung with front pages.
  A.kiosk = function (ctx, x, y) {
    box(ctx, x, y + 22, 100, 88, C.teal, C.ink, 3, 4);
    ctx.fillStyle = C.paper;
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(x + 8 + i * 30, y + 38, 24, 32);
      ctx.fillStyle = C.ink;
      ctx.fillRect(x + 11 + i * 30, y + 42, 18, 5);
      ctx.fillRect(x + 11 + i * 30, y + 51, 18, 2);
      ctx.fillRect(x + 11 + i * 30, y + 56, 14, 2);
      ctx.fillStyle = C.paper;
    }
    box(ctx, x + 10, y + 80, 80, 30, '#2b1a35', null, 0, 3);
    ctx.fillStyle = C.blood;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 24);
    ctx.lineTo(x + 50, y - 6);
    ctx.lineTo(x + 110, y + 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
  };

  // One stop on the map: a shopfront that says what is behind it.
  // b: its button. ev: the event. o: { kit, t, hot }
  A.stall = function (ctx, b, ev, o) {
    const { x, y, w, h } = b;
    const state = ev.state;
    const done = state === 'done';
    const next = state === 'next';
    const k = o.kit || FS.TEAMS[0];
    const cx = x + w / 2;
    if (next) {
      const p = 0.5 + 0.5 * Math.sin(o.t * 5);
      glow(ctx, cx, y + h / 2, 140 + p * 14, 'rgba(255,230,0,' + (0.6 + p * 0.25).toFixed(2) + ')');
    }
    box(ctx, x + 6, y + 8, w, h, 'rgba(50,10,70,0.45)', null, 0, 10);
    // walls: the crew's colours once it is won, or passed through
    box(ctx, x, y + 14, w, h - 14, done ? k.c1 : next ? '#fff0c4' : '#8b7f96', null, 0, 8);
    if (done) {
      ctx.save();
      R().rr(ctx, x, y + 14, w, h - 14, 8);
      ctx.clip();
      ctx.fillStyle = k.c2;
      for (let i = -1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 40, y + h);
        ctx.lineTo(x + i * 40 + 18, y + h);
        ctx.lineTo(x + i * 40 + 62, y + 14);
        ctx.lineTo(x + i * 40 + 44, y + 14);
        ctx.fill();
      }
      ctx.restore();
    } else if (!next) {
      // shutters down
      ctx.strokeStyle = 'rgba(30,10,45,0.35)';
      ctx.lineWidth = 3;
      for (let yy = y + 34; yy < y + h - 6; yy += 10) {
        ctx.beginPath();
        ctx.moveTo(x + 6, yy);
        ctx.lineTo(x + w - 6, yy);
        ctx.stroke();
      }
    }
    // awning
    const a1 = done ? k.c2 : next ? C.blood : '#5d5470';
    const a2 = done ? k.c1 : next ? '#ffffff' : '#736a86';
    for (let i = 0; i < 8; i++) {
      const ax = x - 4 + (i * (w + 8)) / 8;
      const aw = (w + 8) / 8;
      ctx.fillStyle = i % 2 ? a2 : a1;
      ctx.fillRect(ax, y, aw + 0.5, 22);
      ctx.beginPath();
      ctx.arc(ax + aw / 2, y + 22, aw / 2, 0, Math.PI);
      ctx.fill();
    }
    box(ctx, x - 4, y, w + 8, 22, null, C.ink, 2, 3);
    // the name board
    box(ctx, x + 8, y + 40, w - 16, 58, C.plate, C.ink, 3, 8);
    const words = String(ev.title).split(' ');
    const cut = words.length > 1 ? Math.ceil(words.length / 2) : 1;
    const rows = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean);
    rows.forEach((s, i) => say(ctx, s, cx, y + (rows.length > 1 ? 57 : 70) + i * 24, 22, next ? C.yellow : '#ffffff', w - 26, { italic: true }));
    // number, on a round tin sign
    ctx.fillStyle = next ? C.yellow : done ? '#ffffff' : '#cfc6da';
    ctx.beginPath();
    ctx.arc(x + 14, y + 30, 17, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.ink;
    ctx.stroke();
    say(ctx, ev.n, x + 14, y + 31, 22, C.ink, 26);
    // stars, then how it went
    const stars = ev.stars || [];
    box(ctx, x + 8, y + 102, 76, 26, 'rgba(20,6,32,0.75)', null, 0, 13);
    for (let i = 0; i < 3; i++) star(ctx, x + 24 + i * 22, y + 115, 10, stars[i] && stars[i].got ? C.yellow : '#453a58', stars[i] && stars[i].got ? C.ink : '#8c80a3');
    if (done) {
      const best = ev.best;
      box(ctx, x + 88, y + 102, w - 96, 26, ev.won ? '#135c39' : '#7a1c22', C.ink, 2, 8);
      say(ctx, (ev.won ? 'WON ' : 'LOST ') + (best ? (best.pens ? 'PENS' : best.score[0] + '-' + best.score[1]) : ''), x + 88 + (w - 96) / 2, y + 116, 18, '#ffffff', w - 102);
    } else if (!next) padlock(ctx, x + w - 30, y + 112, 0.85);
    else if (ev.retry) {
      box(ctx, x + 88, y + 102, w - 96, 26, C.blood, C.ink, 2, 8);
      say(ctx, 'AGAIN!', x + 88 + (w - 96) / 2, y + 116, 18, '#ffffff', w - 102);
    }
    if (next) {
      const lift = Math.abs(Math.sin(o.t * 4)) * 4;
      box(ctx, x + 14, y + h - 18 - lift, w - 28, 32, C.yellow, C.ink, 3, 10);
      say(ctx, ev.retry ? 'RUN IT BACK ▶' : 'UP NEXT ▶', cx, y + h - 1 - lift, 20, C.ink, w - 36, { italic: true });
    }
  };

  // Big Moo's end of the street: him, looming, and more of him the closer you get.
  A.boss = function (ctx, b, ev, o) {
    const { x, y, w, h } = b;
    const cx = x + w / 2;
    const near = Math.max(0, Math.min(1, (o.at || 0) / 7));
    const shade = ev.state === 'locked' ? Math.max(0.12, 1 - near * 0.85) : 0;
    const quake = ev.state === 'next' ? Math.sin(o.t * 31) * (Math.sin(o.t * 1.7) > 0.7 ? 2.5 : 0) : 0;
    if (ev.state === 'next') glow(ctx, cx, y + 230, 220, 'rgba(255,90,20,' + (0.55 + 0.2 * Math.sin(o.t * 5)).toFixed(2) + ')');
    A.moo(ctx, cx + quake, y + 190, 0.98, { shade: shade, sad: ev.state === 'done' && ev.won, t: o.t });
    // his door
    const by = y + h - 142;
    box(ctx, x + 6, by + 8, w, 134, 'rgba(30,0,30,0.5)');
    box(ctx, x, by, w, 134, '#5a1f1f', C.ink, 4);
    filete(ctx, x, by, w, 134, C.gold, '#ff8c1a');
    shout(ctx, 'BIG MOO', cx, by + 38, 48, w - 60);
    say(ctx, ev.state === 'next' ? 'THE BOSS IS WAITING' : ev.state === 'done' ? (ev.won ? 'HUMBLED' : 'STILL THERE') : 'END OF THE STREET', cx, by + 72, 18, '#ffd7a8', w - 60);
    const stars = ev.stars || [];
    for (let i = 0; i < 3; i++) star(ctx, cx - 70 + i * 30, by + 103, 13, stars[i] && stars[i].got ? C.yellow : '#3a1a2a', stars[i] && stars[i].got ? C.ink : '#a0707a');
    if (ev.state === 'next') {
      box(ctx, cx + 20, by + 88, 96, 32, C.yellow, C.ink, 3, 10);
      say(ctx, ev.retry ? 'AGAIN ▶' : 'FIGHT ▶', cx + 68, by + 105, 20, C.ink, 86, { italic: true });
    } else if (ev.state === 'done') say(ctx, (ev.won ? 'WON ' : 'LOST ') + (ev.best ? ev.best.score[0] + '-' + ev.best.score[1] : ''), cx + 68, by + 104, 22, ev.won ? C.green : C.red, 96);
    else padlock(ctx, cx + 68, by + 100, 1);
  };

  // ---------------------------------------------------------------- walls
  // A plastered wall, the brick showing where it has given up.
  A.wall = function (ctx, base, seed, o) {
    o = o || {};
    const r = seeded(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, FS.W, FS.H);
    for (let n = 0; n < (o.patches === undefined ? 7 : o.patches); n++) {
      const px = r() * FS.W;
      const py = r() * FS.H;
      const pw = 60 + r() * 130;
      const ph = 40 + r() * 80;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const d = 0.55 + r() * 0.45;
        if (i) ctx.lineTo(px + Math.cos(a) * pw * d, py + Math.sin(a) * ph * d);
        else ctx.moveTo(px + Math.cos(a) * pw * d, py + Math.sin(a) * ph * d);
      }
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#8f4a36';
      ctx.fillRect(px - pw, py - ph, pw * 2, ph * 2);
      ctx.fillStyle = 'rgba(240,200,170,0.25)';
      for (let yy = py - ph; yy < py + ph; yy += 14) {
        ctx.fillRect(px - pw, yy, pw * 2, 2);
        for (let xx = px - pw + ((Math.round((yy - py) / 14) % 2) * 16); xx < px + pw; xx += 32) ctx.fillRect(xx, yy, 2, 14);
      }
      ctx.restore();
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(r() * FS.W, r() * FS.H, 2 + r() * 4, 2 + r() * 3);
    }
    ctx.fillStyle = grad(ctx, 0, 0, 0, FS.H, [[0, 'rgba(255,170,90,0.14)'], [0.6, 'rgba(60,20,90,0.1)'], [1, 'rgba(40,10,70,0.5)']]);
    ctx.fillRect(0, 0, FS.W, FS.H);
  };
  // Scraps of older posters under the new one.
  A.scraps = function (ctx, list) {
    for (const [s, x, y, a, color] of list) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      paste(ctx, -90, -44, 180, 88, color, s.length * 13);
      say(ctx, s, 0, 2, 30, C.ink, 160, { italic: true });
      ctx.restore();
    }
  };
})();
