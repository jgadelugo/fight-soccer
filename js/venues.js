'use strict';
// Fight Soccer — venues: each street backdrop is painted once with code (no image files).
(function () {
  const FS = window.FS;
  const pr = FS.project;
  const TAU = FS.TAU;
  let W = 0; // the pitch, always the size of the match at hand
  let H = 0;
  FS.onPitch((w, h) => ((W = w), (H = h)));
  const K = 2; // paint at double size so it stays sharp on big screens
  const FONT = 'Impact, "Arial Black", sans-serif';
  const cache = {};
  const DRAW = {};
  const SEED = { rio: 11, bue: 23, par: 37 };
  const MORE = {}; // a chapter's own courts: key to { draw, seed }
  // A picture is 15 MB, and a phone has little room for them. The ones not looked at
  // for longest are let go, and painted again when they are needed.
  const KEEP = 4;
  let recent = [];
  function drop(key) {
    if (!cache[key]) return;
    cache[key].width = cache[key].height = 0; // some phones hold on to it otherwise
    delete cache[key];
  }

  FS.Venues = {
    get(key) {
      // A bigger pitch has other lines. Pictures for another size are let go.
      if (cache.size !== FS.PITCH.size) {
        for (const k of Object.keys(cache)) delete cache[k];
        cache.size = FS.PITCH.size;
        recent = [];
      }
      if (recent[0] !== key) recent = [key].concat(recent.filter((k) => k !== key));
      // Painted once, and maybe thrown away by the phone since: js/stills.js
      if (!cache[key] || !FS.Stills.ok(cache[key])) {
        while (recent.length > KEEP) drop(recent.pop());
        const c = document.createElement('canvas');
        c.width = FS.W * K;
        c.height = FS.H * K;
        const ctx = c.getContext('2d');
        ctx.scale(K, K);
        if (MORE[key]) MORE[key].draw(key, ctx, FS.rng(MORE[key].seed));
        else {
          DRAW[key](ctx, FS.rng(SEED[key]));
          vignette(ctx);
        }
        cache[key] = FS.Stills.mark(c, c.width / 2, c.height / 2);
      }
      return cache[key];
    },
    // Courts that belong to one chapter: list as FS.VENUES in js/data.js, with a seed for
    // each, and draw(key, ctx, rng). They are not in FS.VENUE_ORDER, so no menu and no
    // online game offers them.
    add(list, draw) {
      for (const key of Object.keys(list)) {
        if (Object.prototype.hasOwnProperty.call(FS.VENUES, key)) continue;
        FS.VENUES[key] = list[key];
        MORE[key] = { draw, seed: list[key].seed || 1 };
      }
    },
  };

  // ------------------------------------------------------------ helpers
  function grad(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s) => g.addColorStop(s[0], s[1]));
    return g;
  }
  function glow(ctx, x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function pitchPath(ctx) {
    const a = pr(0, 0, 0);
    const b = pr(W, 0, 0);
    const c = pr(W, H, 0);
    const d = pr(0, H, 0);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
  }
  function quad(ctx, x0, y0, x1, y1) {
    const a = pr(x0, y0, 0);
    const b = pr(x1, y0, 0);
    const c = pr(x1, y1, 0);
    const d = pr(x0, y1, 0);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
  }
  function seg(ctx, x0, y0, x1, y1) {
    const a = pr(x0, y0, 0);
    const b = pr(x1, y1, 0);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  function ring(ctx, cx, cy, r, a0, a1) {
    for (let i = 0; i <= 40; i++) {
      const a = a0 + ((a1 - a0) * i) / 40;
      const p = pr(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
  }
  function markings(ctx, color, lw) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    pitchPath(ctx);
    ctx.stroke();
    ctx.beginPath();
    seg(ctx, W / 2, 0, W / 2, H);
    ring(ctx, W / 2, H / 2, 72, 0, TAU);
    for (const s of [0, 1]) {
      const x0 = s ? W : 0;
      const x1 = s ? W - 150 : 150;
      seg(ctx, x0, H / 2 - 155, x1, H / 2 - 155);
      seg(ctx, x1, H / 2 - 155, x1, H / 2 + 155);
      seg(ctx, x1, H / 2 + 155, x0, H / 2 + 155);
      ring(ctx, x1, H / 2, 55, s ? Math.PI / 2 : -Math.PI / 2, s ? (Math.PI * 3) / 2 : Math.PI / 2);
    }
    ctx.stroke();
    ctx.fillStyle = color;
    const c = pr(W / 2, H / 2, 0);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 6, 3.5, 0, 0, TAU);
    ctx.fill();
  }
  function boxes(ctx, color) {
    ctx.fillStyle = color;
    quad(ctx, 0, H / 2 - 155, 150, H / 2 + 155);
    ctx.fill();
    quad(ctx, W - 150, H / 2 - 155, W, H / 2 + 155);
    ctx.fill();
  }
  function vignette(ctx) {
    const g = ctx.createRadialGradient(640, 380, 320, 640, 380, 820);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FS.W, FS.H);
  }
  function tag(ctx, s, x, y, size, fill, stroke, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.font = 'italic ' + size + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = stroke;
    ctx.strokeText(s, 0, 0);
    ctx.fillStyle = fill;
    ctx.fillText(s, 0, 0);
    ctx.restore();
  }
  function tire(ctx, x, y, r) {
    ctx.fillStyle = '#15151a';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.ellipse(x, y - 1, r * 0.55, r * 0.24, 0, 0, TAU);
    ctx.fill();
  }
  function crate(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y - h, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y - h + 1, w - 2, h - 2);
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + w, y);
    ctx.stroke();
  }
  function curb(ctx, color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 654, FS.W, 66);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 654, FS.W, 3);
  }

  // ------------------------------------------------------------ Rio
  DRAW.rio = function (ctx, R) {
    ctx.fillStyle = grad(ctx, 0, 0, 0, 300, [[0, '#2a1150'], [0.45, '#b5316e'], [0.78, '#ff7b54'], [1, '#ffd08a']]);
    ctx.fillRect(0, 0, FS.W, 320);
    glow(ctx, 930, 200, 230, 'rgba(255,236,170,0.75)');
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(930, 200, 50, 0, TAU);
    ctx.fill();

    // Far mountains with a sugarloaf-style hump.
    ctx.fillStyle = '#6a2f78';
    ctx.beginPath();
    ctx.moveTo(0, 300);
    ctx.lineTo(0, 215);
    ctx.quadraticCurveTo(140, 150, 260, 215);
    ctx.quadraticCurveTo(330, 95, 420, 205);
    ctx.quadraticCurveTo(620, 170, 760, 225);
    ctx.quadraticCurveTo(1010, 245, 1140, 190);
    ctx.quadraticCurveTo(1220, 160, 1280, 180);
    ctx.lineTo(1280, 300);
    ctx.fill();

    // The favela: little boxes stacked up the hill.
    const pal = ['#e4572e', '#f3a712', '#29bf12', '#08bdbd', '#f21b3f', '#ff9914', '#abff4f', '#3a86ff', '#ffbe0b', '#fb5607', '#8338ec', '#f7c59f', '#e9c46a', '#ef476f', '#06d6a0'];
    const hill = (x) => 148 + 52 * Math.sin(x / 260 + 1) + 26 * Math.sin(x / 97) + 70 * Math.exp(-Math.pow((x - 930) / 190, 2));
    for (let y = 84; y <= 266; y += 22) {
      let x = -20 - R() * 20;
      const haze = (1 - (y - 84) / 182) * 0.5;
      while (x < 1300) {
        const w = 30 + R() * 30;
        const h = 24 + R() * 16;
        if (y - h > hill(x + w / 2)) {
          ctx.fillStyle = pal[Math.floor(R() * pal.length)];
          ctx.fillRect(x, y - h, w, h);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(x + w - 5, y - h, 5, h);
          ctx.fillRect(x, y - h, w, 3);
          const n = w > 44 ? 2 : 1;
          for (let i = 0; i < n; i++) {
            ctx.fillStyle = R() < 0.35 ? '#ffe08a' : '#2b1a3a';
            ctx.fillRect(x + 6 + i * 18, y - h + 8, 7, 8);
          }
          if (R() < 0.3) {
            ctx.fillStyle = '#3b2a44';
            ctx.fillRect(x + w - 16, y - 12, 7, 12);
          }
          if (R() < 0.22) {
            ctx.fillStyle = '#2f7fd6';
            ctx.fillRect(x + 5, y - h - 8, 11, 8);
          } else if (R() < 0.12) {
            ctx.strokeStyle = '#2b1a3a';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x + w / 2, y - h);
            ctx.lineTo(x + w / 2, y - h - 12);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(150,60,120,' + haze.toFixed(3) + ')';
          ctx.fillRect(x, y - h - 8, w, h + 8);
        }
        x += w - 1 + (R() < 0.12 ? 8 : 0);
      }
    }

    // Wires and kites.
    ctx.strokeStyle = 'rgba(30,15,40,0.7)';
    ctx.lineWidth = 1.2;
    for (const yy of [64, 92, 118]) {
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.quadraticCurveTo(640, yy + 46, 1280, yy - 6);
      ctx.stroke();
    }
    for (const k of [[210, 70, '#ffd60a'], [560, 46, '#19e6ff'], [1150, 84, '#ff2bd6']]) {
      ctx.fillStyle = k[2];
      ctx.beginPath();
      ctx.moveTo(k[0], k[1] - 14);
      ctx.lineTo(k[0] + 10, k[1]);
      ctx.lineTo(k[0], k[1] + 16);
      ctx.lineTo(k[0] - 10, k[1]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.moveTo(k[0], k[1] + 16);
      ctx.quadraticCurveTo(k[0] - 16, k[1] + 40, k[0] + 6, k[1] + 62);
      ctx.stroke();
    }
    // Palms.
    for (const px of [58, 1226]) {
      ctx.strokeStyle = '#2a1830';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(px, 262);
      ctx.quadraticCurveTo(px + 12, 190, px - 4, 128);
      ctx.stroke();
      ctx.strokeStyle = '#14402a';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI + (i / 6) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(px - 4, 128);
        ctx.quadraticCurveTo(px - 4 + Math.cos(a) * 30, 110 + Math.sin(a) * 26, px - 4 + Math.cos(a) * 58, 138 + Math.sin(a) * 18);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }

    // Graffiti wall.
    ctx.fillStyle = grad(ctx, 0, 250, 0, 318, [[0, '#d2c8b6'], [1, '#a79d8c']]);
    ctx.fillRect(0, 250, FS.W, 68);
    const gp = ['#ff2bd6', '#19e6ff', '#ffd60a', '#29bf12', '#fb5607', '#8338ec'];
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = gp[Math.floor(R() * gp.length)];
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.ellipse(40 + R() * 1200, 268 + R() * 40, 20 + R() * 46, 10 + R() * 16, R() * 3, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    tag(ctx, 'ALEGRIA', 360, 286, 46, '#ffd60a', '#1c49c9', -0.04);
    tag(ctx, 'GINGA', 800, 288, 42, '#ffffff', '#ff2bd6', 0.05);
    tag(ctx, 'O MORRO VIVE', 1080, 284, 24, '#19e6ff', '#1a1030', -0.03);
    tag(ctx, '10', 120, 286, 40, '#29bf12', '#102a14', 0.08);
    ctx.fillStyle = '#7d7466';
    ctx.fillRect(0, 246, FS.W, 6);

    // Ground and court.
    ctx.fillStyle = grad(ctx, 0, 318, 0, 720, [[0, '#948a7b'], [1, '#6d6459']]);
    ctx.fillRect(0, 318, FS.W, 402);
    pitchPath(ctx);
    ctx.fillStyle = grad(ctx, 0, 318, 0, 650, [[0, '#2a9a62'], [1, '#34b073']]);
    ctx.fill();
    ctx.save();
    pitchPath(ctx);
    ctx.clip();
    for (let i = 0; i < 10; i += 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      quad(ctx, i * 110, 0, (i + 1) * 110, H);
      ctx.fill();
    }
    boxes(ctx, 'rgba(38,110,205,0.85)');
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      let x = 200 + R() * 900;
      let y = 340 + R() * 290;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 5; j++) {
        x += R() * 40 - 12;
        y += R() * 24 - 10;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    markings(ctx, '#ffe44d', 3.5);

    crate(ctx, 30, 420, 34, 30, '#b5651d');
    crate(ctx, 52, 446, 38, 26, '#2f7fd6');
    tire(ctx, 1216, 430, 22);
    tire(ctx, 1222, 416, 22);
    crate(ctx, 1180, 520, 34, 30, '#e4572e');
    curb(ctx, '#4d463e');
  };

  // ------------------------------------------------------------ Buenos Aires
  DRAW.bue = function (ctx, R) {
    ctx.fillStyle = grad(ctx, 0, 0, 0, 300, [[0, '#4aa8ea'], [1, '#d9f1ff']]);
    ctx.fillRect(0, 0, FS.W, 320);
    glow(ctx, 250, 80, 170, 'rgba(255,255,230,0.9)');
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const c of [[520, 70, 70], [590, 84, 50], [460, 86, 44], [980, 50, 60], [1050, 62, 44], [120, 150, 50]]) {
      ctx.beginPath();
      ctx.ellipse(c[0], c[1], c[2], c[2] * 0.36, 0, 0, TAU);
      ctx.fill();
    }
    // Distant tower blocks.
    for (let i = 0; i < 9; i++) {
      const x = 40 + i * 150 + R() * 40;
      const w = 50 + R() * 40;
      const h = 90 + R() * 80;
      ctx.fillStyle = '#9db6c9';
      ctx.fillRect(x, 262 - h, w, h);
      ctx.fillStyle = 'rgba(60,90,120,0.5)';
      for (let yy = 262 - h + 8; yy < 250; yy += 10) for (let xx = x + 5; xx < x + w - 5; xx += 9) ctx.fillRect(xx, yy, 4, 5);
    }
    // Tin houses in loud colours.
    const pal = ['#e63946', '#f1c40f', '#2a9d8f', '#1d70b8', '#f4a261', '#7cb518', '#ff6f91', '#3ddc97', '#ff9f1c'];
    let x = -14;
    while (x < 1290) {
      const w = 96 + R() * 70;
      const h = 96 + R() * 62;
      const top = 262 - h;
      const panels = 2 + Math.floor(R() * 2);
      const pw = w / panels;
      for (let i = 0; i < panels; i++) {
        for (let f = 0; f < 2; f++) {
          const c = pal[Math.floor(R() * pal.length)];
          const py = top + (f * h) / 2;
          ctx.fillStyle = c;
          ctx.fillRect(x + i * pw, py, pw + 0.5, h / 2 + 0.5);
          // window with shutters
          const wc = pal[Math.floor(R() * pal.length)];
          const wx = x + i * pw + pw / 2 - 9;
          const wy = py + 12;
          ctx.fillStyle = wc;
          ctx.fillRect(wx - 6, wy, 6, 24);
          ctx.fillRect(wx + 18, wy, 6, 24);
          ctx.fillStyle = '#23323f';
          ctx.fillRect(wx, wy, 18, 24);
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fillRect(wx + 2, wy + 2, 6, 9);
        }
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.13)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let xx = x + 4; xx < x + w; xx += 5) {
        ctx.moveTo(xx, top);
        ctx.lineTo(xx, 262);
      }
      ctx.stroke();
      // balcony
      ctx.fillStyle = '#2a2a33';
      ctx.fillRect(x + 4, top + h / 2 - 2, w - 8, 3);
      ctx.strokeStyle = '#2a2a33';
      ctx.beginPath();
      for (let xx = x + 6; xx < x + w - 4; xx += 6) {
        ctx.moveTo(xx, top + h / 2 - 14);
        ctx.lineTo(xx, top + h / 2);
      }
      ctx.moveTo(x + 4, top + h / 2 - 14);
      ctx.lineTo(x + w - 4, top + h / 2 - 14);
      ctx.stroke();
      // roof
      ctx.fillStyle = R() < 0.5 ? '#8c4a2f' : '#7b8791';
      ctx.beginPath();
      ctx.moveTo(x - 4, top);
      ctx.lineTo(x + w + 4, top);
      ctx.lineTo(x + w - 2, top - 9);
      ctx.lineTo(x + 2, top - 13);
      ctx.fill();
      if (R() < 0.4) {
        ctx.fillStyle = '#5c6770';
        ctx.fillRect(x + w * 0.6, top - 30, 20, 18);
        ctx.fillRect(x + w * 0.6 + 3, top - 12, 3, 6);
        ctx.fillRect(x + w * 0.6 + 14, top - 12, 3, 6);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + w - 3, top, 3, h);
      x += w + (R() < 0.3 ? 10 : 0);
    }
    // Laundry lines and bunting.
    const cloth = ['#ffffff', '#e63946', '#f1c40f', '#74c8f5', '#ff9f1c', '#3ddc97'];
    for (const l of [[120, 150, 420, 164], [640, 138, 930, 152], [980, 170, 1240, 158]]) {
      ctx.strokeStyle = '#3a3a3a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(l[0], l[1]);
      ctx.quadraticCurveTo((l[0] + l[2]) / 2, l[1] + 16, l[2], l[3]);
      ctx.stroke();
      for (let t = 0.1; t < 0.95; t += 0.14) {
        const cx = l[0] + (l[2] - l[0]) * t;
        const cy = l[1] + (l[3] - l[1]) * t + 16 * 4 * t * (1 - t) * 0.5;
        ctx.fillStyle = cloth[Math.floor(R() * cloth.length)];
        ctx.fillRect(cx - 7, cy, 13, 14 + R() * 8);
      }
    }
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.quadraticCurveTo(640, 84, 1280, 26);
    ctx.stroke();
    for (let i = 0; i < 44; i++) {
      const t = (i + 0.5) / 44;
      const bx = 1280 * t;
      const by = 30 + (26 - 30) * t + 56 * 4 * t * (1 - t) * 0.5;
      ctx.fillStyle = i % 2 ? '#ffffff' : '#74c8f5';
      ctx.beginPath();
      ctx.moveTo(bx - 9, by);
      ctx.lineTo(bx + 9, by);
      ctx.lineTo(bx, by + 18);
      ctx.fill();
    }
    // Brick wall with a mural.
    ctx.fillStyle = '#a3502d';
    ctx.fillRect(0, 250, FS.W, 68);
    ctx.strokeStyle = 'rgba(255,225,200,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let yy = 258; yy < 318; yy += 8) {
      ctx.moveTo(0, yy);
      ctx.lineTo(1280, yy);
      const off = ((yy - 258) / 8) % 2 ? 10 : 0;
      for (let xx = off; xx < 1280; xx += 20) {
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx, yy + 8);
      }
    }
    ctx.stroke();
    ctx.fillStyle = '#74c8f5';
    ctx.fillRect(470, 254, 340, 60);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(470, 274, 340, 20);
    ctx.fillStyle = '#f6b40e';
    ctx.beginPath();
    ctx.arc(640, 284, 13, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#f6b40e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      ctx.moveTo(640 + Math.cos(a) * 16, 284 + Math.sin(a) * 16);
      ctx.lineTo(640 + Math.cos(a) * 24, 284 + Math.sin(a) * 24);
    }
    ctx.stroke();
    tag(ctx, 'POTRERO', 250, 286, 46, '#ffffff', '#14233f', -0.03);
    tag(ctx, 'AGUANTE EL BARRIO', 1030, 286, 26, '#f1c40f', '#14233f', 0.03);
    ctx.fillStyle = '#6e3319';
    ctx.fillRect(0, 246, FS.W, 6);

    // Dirt pitch with worn grass.
    ctx.fillStyle = grad(ctx, 0, 318, 0, 720, [[0, '#a5835b'], [1, '#86663f']]);
    ctx.fillRect(0, 318, FS.W, 402);
    pitchPath(ctx);
    ctx.fillStyle = grad(ctx, 0, 318, 0, 650, [[0, '#b98e60'], [1, '#c9a06f']]);
    ctx.fill();
    ctx.save();
    pitchPath(ctx);
    ctx.clip();
    for (let i = 0; i < 70; i++) {
      // grass survives near the edges, the middle is worn to dirt
      const wx = R() * W;
      const wy = R() * H;
      const edge = Math.min(wx, W - wx, wy * 1.6, (H - wy) * 1.6);
      if (edge > 150 && R() < 0.8) continue;
      const p = pr(wx, wy, 0);
      ctx.fillStyle = R() < 0.5 ? 'rgba(111,160,62,0.6)' : 'rgba(86,138,50,0.55)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 20 + R() * 46, 6 + R() * 12, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(80,52,26,0.3)';
    for (let i = 0; i < 260; i++) ctx.fillRect(100 + R() * 1080, 320 + R() * 330, 2 + R() * 3, 1.5);
    ctx.restore();
    ctx.setLineDash([46, 4, 22, 3]);
    markings(ctx, 'rgba(255,255,255,0.8)', 3.5);
    ctx.setLineDash([]);

    tire(ctx, 46, 440, 22);
    tire(ctx, 1230, 520, 22);
    tire(ctx, 1236, 506, 22);
    crate(ctx, 1190, 420, 36, 30, '#1d70b8');
    // A dog watching the game.
    ctx.fillStyle = '#5a3d24';
    ctx.beginPath();
    ctx.ellipse(52, 548, 15, 11, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(66, 530, 9, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(60, 524);
    ctx.lineTo(58, 512);
    ctx.lineTo(66, 520);
    ctx.fill();
    ctx.fillRect(72, 530, 8, 5);
    ctx.fillStyle = '#111';
    ctx.fillRect(68, 527, 2, 2);
    curb(ctx, '#5b4429');
  };

  // ------------------------------------------------------------ Paris
  DRAW.par = function (ctx, R) {
    ctx.fillStyle = grad(ctx, 0, 0, 0, 300, [[0, '#0b1026'], [0.6, '#27224f'], [1, '#5b3a6b']]);
    ctx.fillRect(0, 0, FS.W, 320);
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + R() * 0.6).toFixed(2) + ')';
      ctx.fillRect(R() * 1280, R() * 170, 1.5, 1.5);
    }
    glow(ctx, 215, 84, 120, 'rgba(210,225,255,0.5)');
    ctx.fillStyle = '#eef2ff';
    ctx.beginPath();
    ctx.arc(215, 84, 30, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0f1430';
    ctx.beginPath();
    ctx.arc(227, 76, 27, 0, TAU);
    ctx.fill();

    // The tower.
    const tx = 1006;
    glow(ctx, tx, 150, 190, 'rgba(255,190,90,0.22)');
    ctx.fillStyle = 'rgba(255,240,170,0.10)';
    ctx.beginPath();
    ctx.moveTo(tx, 30);
    ctx.lineTo(tx - 520, 0);
    ctx.lineTo(tx - 330, 0);
    ctx.fill();
    ctx.fillStyle = '#17132b';
    ctx.beginPath();
    ctx.moveTo(tx - 58, 264);
    ctx.quadraticCurveTo(tx - 20, 190, tx - 9, 96);
    ctx.lineTo(tx - 3, 40);
    ctx.lineTo(tx, 22);
    ctx.lineTo(tx + 3, 40);
    ctx.lineTo(tx + 9, 96);
    ctx.quadraticCurveTo(tx + 20, 190, tx + 58, 264);
    ctx.lineTo(tx + 34, 264);
    ctx.quadraticCurveTo(tx, 196, tx - 34, 264);
    ctx.fill();
    ctx.fillRect(tx - 30, 196, 60, 7);
    ctx.fillRect(tx - 18, 140, 36, 6);
    ctx.fillStyle = '#ffd98a';
    for (let i = 0; i < 46; i++) {
      const t = i / 45;
      const yy = 30 + t * 230;
      const half = 3 + 55 * Math.pow(t, 2.3);
      ctx.fillRect(tx - half - 0.5, yy, 2, 2);
      ctx.fillRect(tx + half - 1.5, yy, 2, 2);
      if (i % 3 === 0) ctx.fillRect(tx - 1 + (R() - 0.5) * half, yy, 2, 2);
    }

    // Haussmann blocks with lit windows.
    let x = -24;
    const fac = ['#3b3858', '#45405f', '#34304e', '#4a4466'];
    while (x < 1290) {
      const w = 150 + R() * 70;
      const h = 108 + R() * 34;
      const top = 264 - h;
      ctx.fillStyle = fac[Math.floor(R() * fac.length)];
      ctx.fillRect(x, top, w, h);
      // mansard roof
      ctx.fillStyle = '#211f37';
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + 8, top - 24);
      ctx.lineTo(x + w - 8, top - 24);
      ctx.lineTo(x + w, top);
      ctx.fill();
      for (let cx = x + 20; cx < x + w - 14; cx += 34) {
        ctx.fillStyle = R() < 0.4 ? '#ffd77a' : '#14122a';
        ctx.fillRect(cx, top - 18, 9, 12);
      }
      ctx.fillStyle = '#2d2a45';
      ctx.fillRect(x + w * 0.25, top - 36, 12, 12);
      ctx.fillRect(x + w * 0.7, top - 34, 10, 10);
      ctx.fillStyle = '#b5552f';
      ctx.fillRect(x + w * 0.25 + 1, top - 41, 3, 5);
      ctx.fillRect(x + w * 0.25 + 7, top - 41, 3, 5);
      // windows
      for (let f = 0; f < 4; f++) {
        const wy = top + 9 + f * 27;
        for (let cx = x + 12; cx < x + w - 14; cx += 23) {
          const lit = R() < 0.36;
          if (lit) {
            ctx.fillStyle = 'rgba(255,215,122,0.22)';
            ctx.fillRect(cx - 3, wy - 3, 16, 25);
          }
          ctx.fillStyle = lit ? '#ffd77a' : '#1a1830';
          ctx.fillRect(cx, wy, 10, 19);
        }
        if (f === 1 || f === 3) {
          ctx.fillStyle = '#16142a';
          ctx.fillRect(x + 4, wy + 19, w - 8, 2.5);
        }
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x + w - 3, top, 3, h);
      x += w;
    }
    // Neon.
    const neon = (s, nx, ny, c) => {
      ctx.save();
      ctx.shadowColor = c;
      ctx.shadowBlur = 14;
      ctx.font = '20px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillStyle = c;
      ctx.fillText(s, nx, ny);
      ctx.fillText(s, nx, ny);
      ctx.restore();
    };
    neon('CAFÉ', 330, 226, '#ff5fb3');
    neon('TABAC', 705, 228, '#ff4b4b');
    neon('BOULANGERIE', 1180, 226, '#ffc24a');

    // Low wall + chain-link cage.
    ctx.fillStyle = 'rgba(16,15,28,0.45)';
    ctx.fillRect(0, 236, FS.W, 54);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 236, FS.W, 54);
    ctx.clip();
    ctx.strokeStyle = 'rgba(190,200,225,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let xx = -60; xx < 1340; xx += 9) {
      ctx.moveTo(xx, 236);
      ctx.lineTo(xx + 54, 290);
      ctx.moveTo(xx + 54, 236);
      ctx.lineTo(xx, 290);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#8f98b3';
    ctx.fillRect(0, 234, FS.W, 3);
    for (let xx = 30; xx < 1280; xx += 122) ctx.fillRect(xx, 234, 4, 58);
    ctx.fillStyle = '#24222f';
    ctx.fillRect(0, 290, FS.W, 28);
    ctx.fillStyle = '#343143';
    ctx.fillRect(0, 290, FS.W, 3);
    tag(ctx, 'PANAME', 300, 305, 22, '#7cff6b', '#0f1a12', -0.03);
    tag(ctx, 'BLEU · BLANC · BAGARRE', 700, 305, 18, '#ffffff', '#1b2a6b', 0.01);
    tag(ctx, 'LA CAGE', 1050, 305, 22, '#ff5fb3', '#2a0f20', 0.03);
    // Floodlights.
    for (const fx of [150, 1130]) {
      ctx.fillStyle = '#5a6078';
      ctx.fillRect(fx - 3, 58, 6, 262);
      ctx.fillStyle = '#d9dde8';
      ctx.fillRect(fx - 20, 50, 40, 12);
      glow(ctx, fx, 60, 150, 'rgba(255,250,220,0.5)');
    }

    // Wet court.
    ctx.fillStyle = grad(ctx, 0, 318, 0, 720, [[0, '#2a2a38'], [1, '#1c1c27']]);
    ctx.fillRect(0, 318, FS.W, 402);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1.5;
    for (let yy = 330; yy < 720; yy += 18) {
      for (let xx = (yy / 18) % 2 ? 0 : 20; xx < 1280; xx += 40) {
        ctx.beginPath();
        ctx.arc(xx, yy, 13, Math.PI, 0);
        ctx.stroke();
      }
    }
    pitchPath(ctx);
    ctx.fillStyle = grad(ctx, 0, 318, 0, 650, [[0, '#1c4486'], [1, '#27589f']]);
    ctx.fill();
    ctx.save();
    pitchPath(ctx);
    ctx.clip();
    boxes(ctx, 'rgba(178,58,72,0.9)');
    ctx.fillStyle = 'rgba(178,58,72,0.9)';
    ctx.beginPath();
    ring(ctx, W / 2, H / 2, 72, 0, TAU);
    ctx.fill();
    // reflections of the lights on the wet ground
    for (let i = 0; i < 22; i++) {
      const rx = 130 + R() * 1020;
      const g = ctx.createLinearGradient(0, 318, 0, 520 + R() * 120);
      g.addColorStop(0, R() < 0.5 ? 'rgba(255,215,122,0.16)' : 'rgba(255,255,255,0.12)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 318, 5 + R() * 12, 330);
    }
    glow(ctx, 260, 330, 240, 'rgba(255,250,220,0.14)');
    glow(ctx, 1020, 330, 240, 'rgba(255,250,220,0.14)');
    ctx.restore();
    markings(ctx, 'rgba(255,255,255,0.9)', 3.5);

    // Bin, cone, bollards.
    ctx.fillStyle = '#1e5a3a';
    ctx.fillRect(34, 400, 26, 40);
    ctx.fillStyle = '#143e28';
    ctx.fillRect(30, 396, 34, 7);
    ctx.fillStyle = '#ff6b1a';
    ctx.beginPath();
    ctx.moveTo(1216, 500);
    ctx.lineTo(1228, 536);
    ctx.lineTo(1204, 536);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1210, 516, 12, 5);
    ctx.fillStyle = '#3a3a4a';
    for (const b of [[1200, 420], [1236, 440], [70, 520]]) {
      ctx.fillRect(b[0], b[1] - 30, 9, 30);
      ctx.beginPath();
      ctx.arc(b[0] + 4.5, b[1] - 30, 6, 0, TAU);
      ctx.fill();
    }
    curb(ctx, '#15151e');
  };
})();
