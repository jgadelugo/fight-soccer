'use strict';
// World Tour, Venezuela: drawing pieces for its screens. An album of barajitas on a
// table in the patio: wood, paper, tape, glue and warm sun. All of it drawn in code.
(function () {
  const FS = window.FS;
  const A = (FS.VenezuelaArt = {});
  const TAU = Math.PI * 2;
  const HEAD = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';
  const BODY = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
  const MIN = 15; // smaller than this cannot be read on a phone
  const C = {
    ink: '#2b1b2e', soft: '#6b5566', paper: '#f7edd6', paper2: '#ecdcba', white: '#fffaf0', red: '#b8402f', wine: '#7a1f3d', teal: '#1d6f69', mango: '#f0a52c',
    gold: '#ffcf3f', sky: '#3d6fa8', plum: '#5a3a63', green: '#2f7a4a', wood: '#8a5636',
  };
  A.C = C;
  A.HEAD = HEAD;
  A.BODY = BODY;
  const R = () => FS.Render;

  let calm = null;
  A.still = function () {
    if (calm === null) calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    return calm;
  };

  // ---------------------------------------------------------------- shapes
  function box(ctx, x, y, w, h, fill, r, stroke, lw) {
    R().rr(ctx, x, y, w, h, r === undefined ? 10 : r);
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
  function poly(ctx, pts, fill) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }
  A.poly = poly;
  function ell(ctx, x, y, rx, ry, fill, rot) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU);
    ctx.fill();
  }
  A.ell = ell;
  function line(ctx, pts, color, w) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  }
  A.line = line;
  function grad(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const s of stops) g.addColorStop(s[0], s[1]);
    return g;
  }
  A.grad = grad;
  function glow(ctx, x, y, r, c, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + c + ',' + a + ')');
    g.addColorStop(1, 'rgba(' + c + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  A.glow = glow;

  // ---------------------------------------------------------------- words
  const fontOf = (size, o) => (o.italic ? 'italic ' : '') + (o.weight || 'bold') + ' ' + size + 'px ' + (o.font || HEAD);
  const widthOf = (ctx, s, size) => ctx.measureText(s).width || s.length * size * 0.5;
  // Sets the font so that `s` fits `max` if it can; gives the size and the width.
  function fit(ctx, s, size, max, o) {
    size = Math.max(MIN, size);
    ctx.font = fontOf(size, o);
    let w = widthOf(ctx, s, size);
    if (max && w > max) {
      size = Math.max(MIN, Math.floor((size * max) / w));
      ctx.font = fontOf(size, o);
      w = widthOf(ctx, s, size);
    }
    return { size, w };
  }
  // One line. It shrinks to fit, and is squeezed once it cannot shrink any more.
  // o: align, font, weight, italic, halo, lw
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
      ctx.lineWidth = o.lw || Math.max(3, f.size * 0.2);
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
      if (last && widthOf(ctx, t, size) > max) out.push(word);
      else out[out.length - 1] = t;
    }
    return out;
  }
  // Wrapped words, at most `rows` of them, shrunk if it takes that. o.mid: centre the block on y.
  A.wrap = function (ctx, s, x, y, size, color, max, rows, o) {
    o = Object.assign({ font: BODY }, o);
    let out = breaks(ctx, s, size, max, o);
    while (out.length > rows && size > MIN) out = breaks(ctx, s, --size, max, o);
    if (out.length > rows) out.splice(rows - 1, out.length, out.slice(rows - 1).join(' '));
    if (o.mid) y -= ((out.length - 1) * size * 1.22) / 2;
    for (const l of out) {
      say(ctx, l, x, y, size, color, max, o);
      y += size * 1.22;
    }
    return y;
  };

  // ---------------------------------------------------------------- still pictures, kept
  const store = {};
  // Paints once per key onto a canvas of w by h (times k), then gives the canvas.
  function kept(key, w, h, paint) {
    if (store[key] && FS.Stills.ok(store[key])) return store[key];
    const c = document.createElement('canvas');
    c.width = Math.round(w * 2);
    c.height = Math.round(h * 2);
    const g = c.getContext && c.getContext('2d');
    if (!g) return null;
    g.scale(2, 2);
    g.lineCap = g.lineJoin = 'round';
    paint(g, w, h);
    return (store[key] = FS.Stills.mark(c));
  }
  function seeded(n) {
    return FS.rng(n);
  }

  // ---------------------------------------------------------------- the table and paper
  function paintTable(g) {
    const R1 = seeded(91);
    g.fillStyle = grad(g, 0, 0, 1280, 720, [[0, '#a86b40'], [0.5, '#8a5434'], [1, '#5c3430']]);
    g.fillRect(0, 0, 1280, 720);
    for (let y = -10; y < 720; y += 96) {
      g.fillStyle = R1() < 0.5 ? 'rgba(255,215,170,0.05)' : 'rgba(40,12,10,0.08)';
      g.fillRect(0, y, 1280, 96);
      line(g, [[0, y], [1280, y]], 'rgba(40,14,16,0.45)', 3);
      line(g, [[0, y + 2.5], [1280, y + 2.5]], 'rgba(255,214,170,0.14)', 1.5);
      const cut = 120 + R1() * 1040;
      line(g, [[cut, y], [cut, y + 96]], 'rgba(40,14,16,0.35)', 2.5);
      for (let i = 0; i < 22; i++) {
        const x = R1() * 1280;
        const yy = y + 8 + R1() * 82;
        const l = 40 + R1() * 180;
        g.strokeStyle = R1() < 0.6 ? 'rgba(50,18,14,0.2)' : 'rgba(255,208,160,0.1)';
        g.lineWidth = 1 + R1() * 1.4;
        g.beginPath();
        g.moveTo(x, yy);
        g.bezierCurveTo(x + l * 0.3, yy - 4 + R1() * 8, x + l * 0.7, yy - 4 + R1() * 8, x + l, yy);
        g.stroke();
      }
    }
    // late sun across one corner, and the shadow of the mango leaves over the other
    glow(g, 140, 40, 760, '255,206,130', 0.36);
    for (let i = 0; i < 46; i++) {
      const x = 1280 - R1() * R1() * 380;
      const y = R1() * R1() * 330;
      ell(g, x, y, 34 + R1() * 26, 12 + R1() * 8, 'rgba(34,18,34,0.11)', R1() * 3);
    }
    const v = g.createRadialGradient(640, 330, 300, 640, 360, 860);
    v.addColorStop(0, 'rgba(30,8,20,0)');
    v.addColorStop(1, 'rgba(30,8,20,0.55)');
    g.fillStyle = v;
    g.fillRect(0, 0, 1280, 720);
  }
  A.table = function (ctx) {
    const c = kept('table', 1280, 720, paintTable);
    if (c) ctx.drawImage(c, 0, 0, 1280, 720);
    else paintTable(ctx);
  };

  // A sheet of paper lying on the table. o: fill, folds: [x], tilt, r
  A.paper = function (ctx, x, y, w, h, o) {
    o = o || {};
    ctx.save();
    if (o.tilt) {
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(o.tilt);
      ctx.translate(-x - w / 2, -y - h / 2);
    }
    box(ctx, x + 6, y + 10, w, h, 'rgba(36,10,16,0.34)', o.r === undefined ? 6 : o.r);
    box(ctx, x, y, w, h, o.fill || C.paper, o.r === undefined ? 6 : o.r);
    ctx.fillStyle = grad(ctx, x, y, x + w, y + h, [[0, 'rgba(255,255,255,0.35)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(150,100,60,0.16)']]);
    ctx.fillRect(x, y, w, h);
    for (const fx of o.folds || []) {
      ctx.fillStyle = grad(ctx, fx - 26, 0, fx + 26, 0, [[0, 'rgba(120,80,50,0)'], [0.48, 'rgba(120,80,50,0.22)'], [0.52, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
      ctx.fillRect(fx - 26, y, 52, h);
    }
    ctx.restore();
  };
  // A strip of tape, centred on (x, y).
  A.tape = function (ctx, x, y, w, rot, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    const h = 26;
    const pts = [[-w / 2, -h / 2], [w / 2, -h / 2]];
    for (let i = 1; i <= 4; i++) pts.push([w / 2 + (i % 2 ? -5 : 0), -h / 2 + (h * i) / 4]);
    pts.push([-w / 2, h / 2]);
    for (let i = 3; i >= 1; i--) pts.push([-w / 2 + (i % 2 ? 5 : 0), -h / 2 + (h * i) / 4]);
    poly(ctx, pts, color || 'rgba(246,226,160,0.78)');
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(-w / 2 + 6, -h / 2 + 4, w - 12, 4);
    ctx.restore();
  };
  // A rubber stamp: a frame and a word, a little crooked.
  A.stamp = function (ctx, s, x, y, size, color, rot, max) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    const f = fit(ctx, s, size, max || 300, {});
    box(ctx, -f.w / 2 - 14, -f.size * 0.82, f.w + 28, f.size * 1.64, 'rgba(247,237,214,0.85)', 8, color, 3.5);
    say(ctx, s, 0, 1, size, color, max || 300);
    ctx.restore();
  };

  // ---------------------------------------------------------------- stars and faces
  A.star = function (ctx, x, y, r, got) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r * 0.48 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      else ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = got ? C.gold : 'rgba(90,60,80,0.14)';
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.6, r * 0.16);
    ctx.strokeStyle = got ? '#8a5612' : '#8c7382';
    ctx.stroke();
  };
  // face: what the view model calls a Face. Feet at (x, y), about 83 * sc high.
  A.person = function (ctx, face, x, y, sc, kit, pose, t, o) {
    if (!face || !face.star) return;
    o = o || {};
    const gk = face.pos === 'gk';
    const k = gk && kit ? { c1: kit.gk, c2: '#18181f', shorts: '#18181f', socks: kit.gk } : kit || FS.TEAMS[0];
    A.figure(ctx, { look: face.star, kit: k, pose: pose || 'idle', t: t || 0, a: (t || 0) * 6, seed: face.num, gk, portrait: o.portrait }, x, y, sc, o);
  };
  A.figure = function (ctx, fig, x, y, sc, o) {
    o = o || {};
    ctx.save();
    ctx.translate(x, y);
    if (!o.noShadow) ell(ctx, 0, 0, 21 * sc, 6 * sc, 'rgba(40,14,28,0.32)');
    ctx.scale(o.flip ? -sc : sc, sc);
    R().figure(ctx, fig);
    ctx.restore();
  };
  // The kid at the fence: shorter than anybody, cap on backwards, album under the arm.
  const KID = { skin: 2, hair: 'cap', hc: '#2a1710', beard: '', stache: false, acc: 'none', ac: '#f0a52c' };
  A.kid = function (ctx, x, y, sc, t, pose, portrait) {
    const P = FS.VenezuelaCast && FS.VenezuelaCast.PEOPLE && FS.VenezuelaCast.PEOPLE.kid;
    A.figure(ctx, { look: (P && P.look) || KID, kit: (P && P.kit) || { c1: '#f0a52c', c2: '#fff4de', shorts: '#2b4a63', socks: '#fff4de' }, pose: pose || 'idle', t: t || 0, a: 0, seed: 3, gk: false, portrait }, x, y, sc * 0.86);
  };

  // ---------------------------------------------------------------- places
  // The court itself, painted once, so a sticker or a briefing shows the real thing.
  // Two of them at most: they are as big as the screen, and a phone has little room.
  let courts = [];
  function court(key) {
    if (courts[0] !== key) courts = [key].concat(courts.filter((k) => k !== key));
    while (courts.length > 2) {
      const old = 'court:' + courts.pop();
      if (store[old]) store[old].width = store[old].height = 0;
      delete store[old];
    }
    return kept('court:' + key, 1280, 720, (g) => {
      const C3 = FS.VenezuelaCourts;
      if (!C3) return;
      C3.draw(key, g, FS.rng(key === 'sal' || key === 'can' ? 8 : 58));
      C3.live(g, { venueKey: key, time: 3 });
    });
  }
  // The part (sx, sy, sw, sh) of a court, in a box. The picture is cropped, never squeezed.
  A.court = function (ctx, key, x, y, w, h, sx, sy, sw, sh) {
    const c = court(key);
    sx = sx || 0;
    sy = sy || 0;
    sw = sw || 1280;
    sh = sh || 720;
    const want = w / h;
    if (sw / sh > want) {
      const n = sh * want;
      sx += (sw - n) / 2;
      sw = n;
    } else {
      const n = sw / want;
      sy += (sh - n) / 2;
      sh = n;
    }
    if (c) ctx.drawImage(c, sx * 2, sy * 2, sw * 2, sh * 2, x, y, w, h);
    else {
      ctx.fillStyle = C.plum;
      ctx.fillRect(x, y, w, h);
    }
  };

  // Mérida: the last cable car going up through the cloud, over the Andes. 540 by 290.
  function merida(g) {
    const R1 = seeded(17);
    g.fillStyle = grad(g, 0, 0, 0, 230, [[0, '#1d2b5e'], [0.45, '#3f6ca6'], [0.8, '#e8a7a0'], [1, '#ffd9ac']]);
    g.fillRect(0, 0, 540, 290);
    for (let i = 0; i < 46; i++) {
      g.fillStyle = 'rgba(255,248,235,' + (0.3 + R1() * 0.6).toFixed(2) + ')';
      g.fillRect(R1() * 540, R1() * 90, 1.4, 1.4);
    }
    ell(g, 82, 46, 15, 15, '#fff3d8');
    ell(g, 89, 41, 13, 13, '#27396d');
    const range = (pts, body, snow, shade) => {
      poly(g, pts.concat([[560, 300], [-20, 300]]), body);
      for (let i = 1; i < pts.length - 1; i++) {
        const [x, y] = pts[i];
        if (y > pts[i - 1][1] || y > pts[i + 1][1]) continue;
        const a = pts[i - 1];
        const b = pts[i + 1];
        const l = [x + (a[0] - x) * 0.45, y + (a[1] - y) * 0.45];
        const r = [x + (b[0] - x) * 0.45, y + (b[1] - y) * 0.45];
        poly(g, [[x, y], r, [x + 14, r[1] - 6], [x + 3, r[1] + 6], [x - 8, l[1] - 5], l], snow);
        poly(g, [[x, y], r, [x + 14, r[1] - 6], [x + 3, r[1] + 6]], shade);
        poly(g, [[x, y], [b[0], b[1]], [x + 24, 300], [x + 4, 300]], 'rgba(20,20,60,0.2)');
      }
    };
    range([[-20, 170], [60, 112], [120, 150], [196, 84], [262, 146], [330, 120], [386, 160], [470, 96], [560, 150]], '#6b6c9e', '#f4dfe0', '#b9b1d6');
    range([[-20, 214], [50, 176], [128, 130], [206, 204], [300, 160], [356, 196], [432, 52], [520, 168], [560, 190]], '#38456f', '#fff6ee', '#aebde0');
    const cloud = (x, y, rx, a) => {
      for (let i = 0; i < 26; i++) {
        const k = i / 25;
        const tone = 212 + Math.floor(R1() * 36);
        ell(g, x - rx + k * rx * 2 + R1() * 16 - 8, y + R1() * 18 - 8 - Math.sin(k * Math.PI) * 6, 12 + R1() * rx * 0.2, 7 + R1() * 11, 'rgba(255,' + tone + ',' + (tone + 6) + ',' + (a * 0.72).toFixed(2) + ')');
      }
    };
    cloud(90, 232, 130, 0.62);
    cloud(330, 226, 150, 0.55);
    cloud(490, 238, 100, 0.62);
    // the line, and the last cabin of the night with its lights on
    for (const d of [0, 6]) line(g, [[-10, 282 + d], [236, 168 + d], [432, 64 + d], [460, 56 + d]], '#241a36', 1.8);
    line(g, [[220, 290], [236, 165], [252, 290]], '#241a36', 3);
    box(g, 418, 54, 30, 12, '#241a36', 2);
    g.save();
    g.translate(270, 152);
    glow(g, 0, 34, 78, '255,214,120', 0.6);
    line(g, [[0, -2], [0, 14]], '#241a36', 4);
    box(g, -9, -5, 18, 6, '#241a36', 2);
    poly(g, [[-31, 22], [-23, 13], [23, 13], [31, 22], [28, 58], [-28, 58]], '#cf4438');
    for (let i = 0; i < 3; i++) box(g, -23 + i * 16, 23, 13, 19, '#ffe39a', 3);
    ell(g, -1, 33, 4, 4, '#5a2e3c');
    box(g, -6, 36, 11, 7, '#5a2e3c', 3);
    box(g, -28, 49, 56, 4, 'rgba(60,10,30,0.35)', 1);
    box(g, -25, 13, 50, 3, 'rgba(255,220,200,0.6)', 1);
    g.restore();
    // cloud in front of it: going up through it
    cloud(206, 232, 90, 0.5);
    cloud(60, 268, 120, 0.85);
    cloud(300, 270, 130, 0.88);
    cloud(490, 274, 120, 0.9);
  }

  // Lake Maracaibo: a storm over the water, houses on stilts, lightning two at a time.
  function maracaibo(g) {
    const R1 = seeded(29);
    g.fillStyle = grad(g, 0, 0, 0, 180, [[0, '#110d2e'], [0.55, '#2f2760'], [1, '#8a5a86']]);
    g.fillRect(0, 0, 540, 290);
    const heap = (x, y, r, body, lit) => {
      for (let i = 0; i < 16; i++) {
        const a = R1() * TAU;
        const d = R1();
        const cx = x + Math.cos(a) * r * 1.6 * d;
        const cy = y + Math.sin(a) * r * 0.6 * d;
        const s = r * (0.3 + R1() * 0.34);
        ell(g, cx, cy - 2.5, s, s * 0.78, lit);
        ell(g, cx, cy, s, s * 0.78, body);
      }
    };
    glow(g, 330, 70, 190, '226,196,255', 0.55);
    heap(340, 58, 82, '#3a2f6e', '#8d76c4');
    heap(318, 100, 74, '#2d255a', '#6a57a4');
    heap(96, 66, 62, '#241d4c', '#4c3f86');
    heap(492, 92, 54, '#211a46', '#53448c');
    heap(230, 18, 90, '#1a1440', '#332a64');
    const bolt = (pts) => {
      line(g, pts, 'rgba(190,160,255,0.35)', 13);
      line(g, pts, 'rgba(225,210,255,0.7)', 6);
      line(g, pts, '#ffffff', 2.4);
    };
    bolt([[308, 88], [292, 122], [306, 126], [284, 160], [292, 164], [274, 196]]);
    line(g, [[296, 123], [270, 140], [266, 156]], 'rgba(235,225,255,0.85)', 1.8);
    bolt([[382, 92], [396, 118], [384, 124], [406, 152], [398, 158], [414, 196]]);
    line(g, [[402, 148], [424, 162], [430, 178]], 'rgba(235,225,255,0.85)', 1.8);
    // the far shore and the water
    poly(g, [[-5, 196], [60, 188], [140, 194], [230, 190], [330, 196], [450, 189], [545, 194], [545, 200], [-5, 200]], '#1b1438');
    for (let i = 0; i < 50; i++) {
      g.fillStyle = R1() < 0.8 ? '#ffca72' : '#bfe6ff';
      g.fillRect(R1() * 540, 192 + R1() * 6, 1.8, 1.8);
    }
    g.fillStyle = grad(g, 0, 198, 0, 290, [[0, '#584a86'], [0.4, '#2a2458'], [1, '#100d2a']]);
    g.fillRect(0, 198, 540, 92);
    for (const x of [274, 414]) for (let y = 201; y < 284; y += 6) line(g, [[x - 5 + R1() * 8 - 4, y], [x + 6 + R1() * 10 - 4, y]], 'rgba(230,218,255,' + (0.85 - (y - 201) / 120).toFixed(2) + ')', 2.2);
    for (let i = 0; i < 70; i++) {
      const y = 204 + R1() * 82;
      const x = R1() * 540;
      line(g, [[x, y], [x + 8 + R1() * 30, y]], 'rgba(170,150,220,0.22)', 1.2);
    }
    // palafitos
    const hut = (x, y, s, roof) => {
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      for (const px of [-34, -14, 8, 30]) {
        line(g, [[px, 0], [px + 1, 34]], '#0d0a22', 4);
        line(g, [[px, 36], [px - 2, 50]], 'rgba(13,10,34,0.5)', 4);
      }
      line(g, [[-34, 6], [-14, 26], [8, 6], [30, 26]], '#0d0a22', 2);
      box(g, -40, -3, 80, 6, '#0d0a22', 1);
      box(g, -32, -34, 62, 32, '#171132', 1);
      poly(g, [[-42, -32], [-18, -54], [22, -54], [40, -32]], roof);
      for (const wx of [-23, 8]) {
        box(g, wx, -25, 13, 14, '#ffc766', 1);
        line(g, [[wx + 6.5, -25], [wx + 6.5, -11]], '#171132', 1.6);
        line(g, [[wx + 3, 40], [wx + 11, 40]], 'rgba(255,199,102,0.55)', 3);
        line(g, [[wx + 4, 47], [wx + 9, 47]], 'rgba(255,199,102,0.35)', 3);
      }
      box(g, -6, -19, 9, 17, '#0d0a22', 1);
      g.restore();
    };
    hut(172, 222, 0.62, '#241a44');
    hut(86, 232, 1.06, '#3a2148');
    hut(474, 240, 0.9, '#2b1e4c');
    // a boat, and somebody watching
    poly(g, [[292, 252], [376, 252], [362, 266], [308, 266]], '#0d0a22');
    ell(g, 330, 236, 6, 6, '#0d0a22');
    poly(g, [[322, 252], [326, 242], [336, 242], [342, 252]], '#0d0a22');
    line(g, [[336, 246], [368, 234]], '#0d0a22', 2.5);
  }

  // El Yaque: kites over green water, somebody up in the air, a hat on its way out to sea. 540 by 290.
  function elyaque(g) {
    const R1 = seeded(41);
    g.fillStyle = grad(g, 0, 0, 0, 170, [[0, '#1c86cf'], [0.6, '#66c2e8'], [1, '#d3f1ee']]);
    g.fillRect(0, 0, 540, 290);
    glow(g, 440, 12, 170, '255,250,214', 0.85);
    for (const q of [[70, 134, 40], [210, 142, 54], [380, 136, 44], [500, 144, 50]]) {
      for (let i = 0; i < 9; i++) {
        const k = i / 8 - 0.5;
        const r = q[2] * (0.28 - Math.abs(k) * 0.3);
        ell(g, q[0] + k * q[2] * 1.7, q[1] - r * 0.6, r * 1.3, r, 'rgba(255,255,255,0.8)');
      }
    }
    poly(g, [[300, 166], [360, 158], [440, 154], [545, 157], [545, 170], [300, 170]], '#b99f86');
    g.fillStyle = grad(g, 0, 166, 0, 256, [[0, '#0f6fa6'], [0.35, '#1a9fb4'], [0.75, '#52d0c0'], [1, '#c6efd4']]);
    g.fillRect(0, 166, 540, 92);
    for (let i = 0; i < 90; i++) {
      const x = R1() * 540;
      const y = 169 + R1() * 72;
      line(g, [[x, y], [x + 6 + R1() * 20, y]], R1() < 0.6 ? 'rgba(255,255,255,0.45)' : 'rgba(6,84,120,0.25)', 1.3);
    }
    // the kites, their lines, and whoever is holding on
    const CC = FS.VenezuelaCourts;
    const rider = (kx, ky, s, rot, c1, c2, x, y, up) => {
      for (const d of [-9, 9]) line(g, [[kx + d * s, ky + 5], [x + 5 * up, y - 13 * up]], 'rgba(255,255,255,0.85)', 1.2);
      if (CC && CC.crescent) CC.crescent(g, kx, ky, s, rot, c1, c2);
      line(g, [[x - 13 * up, y + 4 * up], [x + 12 * up, y - 1 * up]], '#ffd447', 4.5 * up);
      line(g, [[x - 5 * up, y + 1 * up], [x - 2 * up, y - 7 * up], [x + 5 * up, y - 1 * up]], '#2a2c44', 3.6 * up);
      line(g, [[x - 2 * up, y - 7 * up], [x + 2 * up, y - 18 * up]], '#e8357c', 5 * up);
      line(g, [[x + 1 * up, y - 15 * up], [x + 8 * up, y - 19 * up]], '#7a4a30', 2.6 * up);
      ell(g, x + 3 * up, y - 23 * up, 4 * up, 4 * up, '#7a4a30');
    };
    rider(330, 52, 1.35, -0.3, '#ff5a36', '#ffd447', 268, 176, 1.25);
    rider(126, 112, 0.95, 0.12, '#8b3fd0', '#ffb0e0', 178, 208, 0.7);
    rider(462, 88, 0.8, -0.35, '#ffc21a', '#e8357c', 424, 200, 0.6);
    for (let i = 0; i < 16; i++) ell(g, 246 + R1() * 40, 200 + R1() * 9, 2 + R1() * 4, 1.6, 'rgba(255,255,255,0.9)');
    // the hat
    ell(g, 214, 118, 15, 4.4, '#e8c98a', -0.35);
    ell(g, 213, 114, 8, 6, '#e8c98a', -0.35);
    line(g, [[206, 118], [220, 113]], '#c23b3b', 2.6);
    for (const d of [0, 7]) line(g, [[236 + d, 118 - d], [252 + d * 2, 113 - d]], 'rgba(255,255,255,0.7)', 2);
    // the sand, a palm and a boat
    poly(g, [[-5, 262], [120, 250], [280, 258], [420, 250], [545, 256], [545, 295], [-5, 295]], '#f0d8a2');
    line(g, [[-5, 262], [120, 250], [280, 258], [420, 250], [545, 256]], '#ffffff', 3.5);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = R1() < 0.5 ? 'rgba(160,108,62,0.35)' : 'rgba(255,252,230,0.7)';
      g.fillRect(R1() * 540, 264 + R1() * 26, 1.8, 1.4);
    }
    poly(g, [[384, 250], [408, 257], [502, 257], [498, 273], [410, 273]], '#1d7fc0');
    poly(g, [[392, 257], [409, 262], [501, 262], [500, 267], [405, 267]], '#ffd447');
    line(g, [[384, 250], [408, 257], [502, 257]], '#fff6de', 2.4);
    g.strokeStyle = '#7a5038';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(62, 280);
    g.quadraticCurveTo(66, 210, 40, 152);
    g.stroke();
    for (const a of [-2.8, -0.15, 0.5, -2.2, -0.8, 2.6, -1.5]) {
      const ex = 40 + Math.cos(a) * 56 - 16;
      const ey = 152 + Math.sin(a) * 36 + 12;
      for (let i = 1; i <= 12; i++) {
        const k = i / 12;
        const px = FS.lerp(40, ex, k);
        const py = FS.lerp(152, ey, k) - Math.sin(k * Math.PI) * 10;
        const l = 17 - 9 * k;
        line(g, [[px, py], [px - l * 0.7, py + l]], '#1f6a4c', 2.6);
        line(g, [[px, py], [px - l, py + l * 0.3]], '#4fae62', 2);
      }
    }
  }

  // A scene in a box, cropped to fit. name: 'cabina' | 'rayo' | 'viento'
  const SCENES = { cabina: [merida, 0.5], rayo: [maracaibo, 0.62], viento: [elyaque, 0.5] };
  A.scene = function (ctx, name, x, y, w, h) {
    const [paint, side] = SCENES[name] || SCENES.rayo;
    const c = kept('scene:' + name, 540, 290, paint);
    const want = w / h;
    let sw = 540;
    let sh = 290;
    if (sw / sh > want) sw = sh * want;
    else sh = sw / want;
    if (c) ctx.drawImage(c, (540 - sw) * side * 2, ((290 - sh) / 2) * 2, sw * 2, sh * 2, x, y, w, h);
    else {
      ctx.fillStyle = C.sky;
      ctx.fillRect(x, y, w, h);
    }
  };

  // ---------------------------------------------------------------- barajitas
  // What is printed on the sticker of each stop, into the box.
  A.picture = function (ctx, id, x, y, w, h, kits) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (SCENES[id]) A.scene(ctx, id, x, y, w, h);
    else if (id === 'salto') A.court(ctx, 'sal', x, y, w, h, w > h ? 640 : 840, 0, w > h ? 640 : 440, w > h ? 300 : 306);
    else if (id === 'derbi') {
      A.court(ctx, 'ccn', x, y, w, h, 330, 20, 520, 250);
      // two shirts, face to face
      const s = Math.min(w / 170, h / 170);
      const [a, b] = kits || [];
      shirt(ctx, x + w / 2 - 33 * s, y + h * 0.74, s * 1.1, a || FS.TEAMS[0], -0.14);
      shirt(ctx, x + w / 2 + 33 * s, y + h * 0.74, s * 1.1, b || FS.TEAMS[1], 0.14);
    } else if (id === 'foto') {
      // the rooftop, in his viewfinder
      A.court(ctx, 'azo', x, y, w, h, 330, 66, 330, 250);
      const e = Math.min(w, h) * 0.1;
      const c = Math.min(w, h) * 0.2;
      for (const [px, py, sx, sy] of [[x + e, y + e, 1, 1], [x + w - e, y + e, -1, 1], [x + e, y + h - e, 1, -1], [x + w - e, y + h - e, -1, -1]]) line(ctx, [[px + c * sx, py], [px, py], [px, py + c * sy]], '#ffffff', Math.max(2, w / 48));
      const s = Math.min(w / 170, h / 170);
      box(ctx, x + w / 2 - 34 * s, y + h * 0.7 - 20 * s, 68 * s, 46 * s, '#1b1030', 8 * s);
      box(ctx, x + w / 2 - 14 * s, y + h * 0.7 - 28 * s, 28 * s, 12 * s, '#1b1030', 4 * s);
      ell(ctx, x + w / 2, y + h * 0.7 + 3 * s, 17 * s, 17 * s, '#f6f2ff');
      ell(ctx, x + w / 2, y + h * 0.7 + 3 * s, 12 * s, 12 * s, '#2b8fc8');
      ell(ctx, x + w / 2 - 4 * s, y + h * 0.7 - 2 * s, 4 * s, 4 * s, '#d9f6ff');
      ell(ctx, x + w / 2 + 25 * s, y + h * 0.7 - 12 * s, 4 * s, 4 * s, C.gold);
    } else if (id === 'pase') A.court(ctx, 'can', x, y, w, h, 720, 40, 300, 268);
    else A.court(ctx, 'ccs', x, y, w, h, 8, 38, 330, 340);
    ctx.restore();
  };
  function shirt(ctx, x, y, s, kit, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.scale(s, s);
    const pts = [[-12, -30], [-30, -20], [-24, -4], [-16, -8], [-16, 26], [16, 26], [16, -8], [24, -4], [30, -20], [12, -30], [0, -22]];
    ctx.lineJoin = 'round';
    poly(ctx, pts, kit.c1);
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = kit.c2;
    ctx.fillRect(-16, 2, 32, 6);
    ctx.restore();
  }
  A.shirt = shirt;

  // A barajita, w by h with its corner at (x, y). o: name, num, rot, flipped, kits, shine (0..1 or -1)
  A.sticker = function (ctx, id, x, y, w, h, o) {
    o = o || {};
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((o.rot || 0) + (o.flipped ? Math.PI : 0));
    const l = -w / 2;
    const t = -h / 2;
    const m = Math.max(5, w * 0.045);
    const foot = o.name ? Math.max(26, h * 0.15) : m;
    box(ctx, l + (o.flipped ? -3 : 3), t + (o.flipped ? -6 : 6), w, h, 'rgba(36,10,16,0.32)', 8);
    box(ctx, l, t, w, h, C.white, 8);
    A.picture(ctx, id, l + m, t + m, w - m * 2, h - m - foot, o.kits);
    ctx.strokeStyle = 'rgba(43,27,46,0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(l + m, t + m, w - m * 2, h - m - foot);
    // the name keeps clear of the number
    if (o.name) say(ctx, o.name, o.num ? 13 : 0, t + h - foot / 2 + 1, Math.min(20, foot * 0.62), C.ink, w - (o.num ? 52 : 14));
    if (o.num) {
      ell(ctx, l + m + 11, t + h - foot / 2, 11, 11, C.wine);
      say(ctx, o.num, l + m + 11, t + h - foot / 2 + 1, 15, C.white, 18);
    }
    // the gloss of a new sticker
    ctx.save();
    box(ctx, l, t, w, h, null, 8);
    ctx.clip();
    const k = o.shine === undefined ? 0.28 : o.shine;
    if (k >= 0 && k <= 1) {
      const gx = l - h * 0.5 + (w + h) * k;
      poly(ctx, [[gx, t], [gx + w * 0.16, t], [gx + w * 0.16 - h * 0.5, t + h], [gx - h * 0.5, t + h]], 'rgba(255,255,255,0.2)');
    }
    ctx.restore();
    ctx.restore();
  };
  // The gap in the album where one goes.
  A.slot = function (ctx, x, y, w, h, num) {
    box(ctx, x, y, w, h, 'rgba(150,108,72,0.13)', 8);
    ctx.setLineDash([9, 7]);
    box(ctx, x + 2, y + 2, w - 4, h - 4, null, 7, '#9a7a5a', 2.5);
    ctx.setLineDash([]);
    if (num !== undefined) say(ctx, String(num), x + w / 2, y + h / 2, Math.min(64, h * 0.34), 'rgba(122,84,60,0.45)', w - 16);
  };

  // A crew's kit bag, with what they stuck on it.
  A.bag = function (ctx, x, y, s, kit) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineCap = ctx.lineJoin = 'round';
    ell(ctx, 0, 62, 118, 15, 'rgba(36,10,16,0.34)');
    for (const d of [-44, 44]) {
      ctx.strokeStyle = '#241622';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(d - 26, -34);
      ctx.bezierCurveTo(d - 30, -96, d + 30, -96, d + 26, -34);
      ctx.stroke();
    }
    box(ctx, -112, -48, 224, 108, kit.c1, 42);
    box(ctx, -112, 22, 224, 38, 'rgba(20,6,24,0.26)', 20);
    box(ctx, -112, -48, 224, 108, null, 42, '#241622', 4);
    line(ctx, [[-80, -30], [80, -30]], '#241622', 5);
    line(ctx, [[-78, -30], [78, -30]], '#d9d2c4', 1.6);
    box(ctx, 78, -36, 9, 18, '#d9d2c4', 3);
    for (const d of [-74, 62]) {
      ctx.fillStyle = kit.c2;
      ctx.fillRect(d, -47, 12, 106);
    }
    ctx.restore();
  };

  // A small icon for a tactic: the cable car, the double bolt, the kite.
  A.icon = function (ctx, id, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineCap = ctx.lineJoin = 'round';
    ell(ctx, 0, 0, 24, 24, id === 'rayo' ? '#332b66' : id === 'viento' ? '#2b8a86' : '#4a74a8');
    if (id === 'rayo') {
      poly(ctx, [[-3, -18], [-14, 4], [-7, 4], [-12, 18], [2, -3], [-5, -3], [4, -18]], C.gold);
      poly(ctx, [[10, -12], [2, 4], [8, 4], [4, 16], [16, -2], [10, -2], [16, -12]], C.white);
    } else if (id === 'viento') {
      poly(ctx, [[2, -17], [14, -3], [-1, 10], [-10, -6]], C.gold);
      line(ctx, [[-1, 10], [-8, 17], [-14, 14]], C.white, 2);
    } else {
      line(ctx, [[-19, -9], [19, -16]], C.white, 2.5);
      line(ctx, [[0, -12], [0, -4]], C.white, 2.5);
      poly(ctx, [[-12, -1], [-9, -5], [9, -5], [12, -1], [11, 14], [-11, 14]], '#e2554a');
      box(ctx, -8, -1, 6, 8, '#ffe39a', 1);
      box(ctx, 2, -1, 6, 8, '#ffe39a', 1);
    }
    ctx.restore();
  };
})();
