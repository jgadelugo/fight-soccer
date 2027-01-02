'use strict';
// Fight Soccer — rendering: players are drawn from shapes in code, there are no sprite files.
(function () {
  const FS = window.FS;
  const pr = FS.project;
  const TAU = FS.TAU;
  let W = 0; // the pitch, always the size of the match at hand
  let H = 0;
  FS.onPitch((w, h) => ((W = w), (H = h)));
  const clamp = FS.clamp;
  const lerp = FS.lerp;
  const R = (FS.Render = {});
  const FONT = 'Impact, "Arial Black", "Helvetica Neue", sans-serif';
  const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  const PCOL = ['#ffe600', '#19e6ff'];
  R.FONT = FONT;
  R.PCOL = PCOL;

  function txt(ctx, s, x, y, size, fill, o) {
    o = o || {};
    ctx.font = (o.italic ? 'italic ' : '') + size + 'px ' + (o.font || FONT);
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'middle';
    if (o.stroke !== false) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = o.lw || Math.max(3, size * 0.16);
      ctx.strokeStyle = o.stroke || '#111111';
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(s, x, y);
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function ink(hex) {
    const n = parseInt(hex.slice(1), 16);
    const l = ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114;
    return l > 150 ? '#111111' : '#ffffff';
  }
  function emoji(ctx, s, x, y, size) {
    ctx.font = size + 'px ' + EMOJI;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(s, x, y);
  }
  R.txt = txt;
  R.rr = rr;
  R.ink = ink;
  R.emoji = emoji;

  // ------------------------------------------------------------ the little guys
  function leg(ctx, hx, foot, skin, sock) {
    const kx = (hx + foot[0]) / 2 + 4;
    const ky = (-30 + foot[1]) / 2 - 1;
    ctx.strokeStyle = skin;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(hx, -30);
    ctx.lineTo(kx, ky);
    ctx.stroke();
    ctx.strokeStyle = sock;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.lineTo(foot[0], foot[1] - 3);
    ctx.stroke();
    ctx.fillStyle = '#16161a';
    ctx.beginPath();
    ctx.ellipse(foot[0] + 3.5, foot[1] - 2.5, 6.8, 3.6, 0, 0, TAU);
    ctx.fill();
  }
  function arm(ctx, sx, hand, skin, sleeve, glove) {
    const sy = -54;
    const ex = (sx + hand[0]) / 2 - 2;
    const ey = (sy + hand[1]) / 2 + 3;
    ctx.strokeStyle = skin;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hand[0], hand[1]);
    ctx.stroke();
    ctx.strokeStyle = sleeve;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(lerp(sx, ex, 0.7), lerp(sy, ey, 0.7));
    ctx.stroke();
    ctx.fillStyle = glove ? '#ffffff' : skin;
    ctx.beginPath();
    ctx.arc(hand[0], hand[1], glove ? 4.8 : 3.5, 0, TAU);
    ctx.fill();
  }

  // ------------------------------------------------- things a Legend wears
  // Behind him: drawn before the body.
  function cape(ctx, f, color) {
    const run = f.pose === 'run' || f.pose === 'slide' || f.pose === 'dive' || f.pose === 'jump';
    const wave = Math.sin(run ? f.a || 0 : (f.t || 0) * 2.5) * (run ? 5 : 1.8);
    const tx = run ? -37 : -22;
    const ty = run ? -30 : -9;
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, -60);
    ctx.quadraticCurveTo(-18, -56, tx + wave * 0.4, ty - 9 + wave);
    ctx.quadraticCurveTo(tx + 8, ty + 5, tx + 15 - wave, ty + 2);
    ctx.quadraticCurveTo(-7, -30, -2, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  function wings(ctx, f, color) {
    const flap = Math.sin((f.t || 0) * (f.pose === 'run' || f.pose === 'jump' ? 14 : 5) + (f.seed || 0)) * 0.2;
    // The far one first, a bit higher and darker.
    for (const [turn, sc, shade] of [[0.5, 0.85, 0.3], [0, 1, 0]]) {
      ctx.save();
      ctx.translate(-6, -52);
      ctx.rotate(turn + flap);
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.quadraticCurveTo(-12, -30, -36, -28);
      ctx.quadraticCurveTo(-29, -21, -34, -15);
      ctx.quadraticCurveTo(-25, -13, -28, -5);
      ctx.quadraticCurveTo(-18, -5, -19, 3);
      ctx.quadraticCurveTo(-9, 2, 0, 7);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (shade) {
        ctx.fillStyle = 'rgba(0,0,0,' + shade + ')';
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }
  // Over the shirt.
  function chain(ctx, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-5, -59.5);
    ctx.quadraticCurveTo(-1, -46, 3, -46);
    ctx.quadraticCurveTo(7, -46, 9, -59.5);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(3, -44, 4.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  function clasp(ctx, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, -58);
    ctx.lineTo(7, -59);
    ctx.stroke();
  }
  // How far the hair reaches above the middle of the head, so hats sit on top of it.
  function crownTop(f) {
    const h = f.look.hair;
    if (h === 'mane') return 3 + 17 * (1 + (f.mane || 0) * 1.3);
    return { afro: 18, curls: 21, mohawk: 19, quiff: 15, bun: 13 }[h] || 11.5;
  }
  function headwear(ctx, f, acc, color, hx, hy, hr, skin) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 1.3;
    if (acc === 'shades') {
      ctx.fillStyle = '#111114';
      rr(ctx, hx + 0.5, hy - 4, 12.5, 6.5, 2.5);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx + 0.5, hy - 2.5);
      ctx.lineTo(hx - 8, hy - 1);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(hx + 7.5, hy - 2.8, 3, 1.4);
    } else if (acc === 'mask') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(hx, hy, hr + 0.8, 0, TAU);
      ctx.fill();
      ctx.stroke();
      // Eye and mouth holes, and the stripe down the middle.
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(hx + 6, hy - 0.8, 4.6, 3.3, -0.25, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = f.look.beard || skin;
      ctx.beginPath();
      ctx.ellipse(hx + 6.5, hy + 6.2, 4, 2.6, -0.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(hx + 7, hy - 0.6, 1.7, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = color === '#ffffff' ? '#d4202a' : '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(hx + 2, hy + 1, hr - 1, Math.PI * 1.05, Math.PI * 1.72);
      ctx.stroke();
    } else if (acc === 'patch') {
      ctx.strokeStyle = '#16161a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(hx - 10, hy - 6);
      ctx.lineTo(hx + 11.3, hy + 1.5);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(hx + 5.8, hy - 0.4, 4.2, 3.8, 0.3, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (acc === 'crown') {
      const y = hy - crownTop(f) + 3.5;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(hx - 9, y);
      ctx.lineTo(hx - 11, y - 11);
      ctx.lineTo(hx - 5, y - 5.5);
      ctx.lineTo(hx, y - 14);
      ctx.lineTo(hx + 5, y - 5.5);
      ctx.lineTo(hx + 11, y - 11);
      ctx.lineTo(hx + 9, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color === '#ff4b4b' ? '#7fe9ff' : '#ff4b4b';
      ctx.beginPath();
      ctx.arc(hx, y - 3, 1.9, 0, TAU);
      ctx.fill();
    } else if (acc === 'horns') {
      const y = hy - Math.min(crownTop(f), 17) + 4.5;
      ctx.fillStyle = color;
      for (const [x, d] of [[hx - 5, -1], [hx + 5, 1]]) {
        ctx.beginPath();
        ctx.moveTo(x - 3.5, y);
        ctx.quadraticCurveTo(x + d * 2 - 2, y - 11, x + d * 8, y - 14);
        ctx.quadraticCurveTo(x + d * 6, y - 6, x + 3.5, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (acc === 'halo') {
      const y = hy - crownTop(f) - 6 + Math.sin((f.t || 0) * 3 + (f.seed || 0)) * 1.5;
      for (const [w, c] of [[6.5, 'rgba(0,0,0,0.45)'], [4, color], [1.2, 'rgba(255,255,255,0.8)']]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.ellipse(hx - 1, y, 12, 3.8, -0.08, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Draws one player in local space: feet at the origin, facing +x, about 83 units tall.
  // The new graphics (js/graphics.js) put their own drawing here when they are on. It says
  // whether it drew him: whoever it does not know comes out as always.
  // f.portrait: only the head is looked at, so it has to be where this figure has it, at (1.5, -71).
  R.artist = null;
  function figure(ctx, f) {
    if (!R.artist || !R.artist(ctx, f)) plain(ctx, f);
  }
  R.plain = plain;
  function plain(ctx, f) {
    const skin = FS.SKIN[f.look.skin];
    const kit = f.kit;
    const hc = f.look.hc || '#1a1208';
    const a = f.a || 0;
    let fa = [-5, 0];
    let fb = [5, 0];
    let ha = [-9, -33];
    let hb = [9, -33];
    let lean = 0;
    let bob = 0;
    switch (f.pose) {
      case 'run': {
        const s = Math.sin(a);
        const c = Math.cos(a);
        fa = [s * 12, -Math.max(0, c) * 8];
        fb = [-s * 12, -Math.max(0, -c) * 8];
        ha = [-s * 11, -40 - Math.abs(s) * 3];
        hb = [s * 11, -40 - Math.abs(s) * 3];
        lean = 0.12;
        bob = -Math.abs(c) * 2;
        break;
      }
      case 'idle':
        bob = Math.sin((f.t || 0) * 3 + (f.seed || 0)) * 0.9;
        break;
      case 'kick': fa = [-7, 0]; fb = [19, -15]; ha = [-12, -44]; hb = [8, -40]; lean = -0.15; break;
      case 'charge': fa = [5, 0]; fb = [-14, -9]; ha = [10, -42]; hb = [-10, -40]; lean = 0.1; break;
      case 'punch': fa = [-9, 0]; fb = [9, 0]; ha = [4, -47]; hb = [f.ext ? 27 : 11, -53]; lean = 0.2; break;
      case 'guard': fa = [-8, 0]; fb = [8, 0]; ha = [6, -50]; hb = [13, -56]; lean = 0.1; bob = Math.sin((f.t || 0) * 9) * 1.5; break;
      case 'slide': fa = [14, -2]; fb = [8, -10]; ha = [-12, -40]; hb = [-4, -30]; break;
      case 'down': fa = [-6, 0]; fb = [7, 0]; ha = [-14, -52]; hb = [14, -52]; break;
      case 'dive': fa = [-5, 0]; fb = [5, 2]; ha = [-5, -86]; hb = [6, -84]; break;
      case 'cheer': ha = [-13, -80]; hb = [13, -80]; break;
      case 'jump': fa = [-7, -6]; fb = [8, -10]; ha = [-12, -62]; hb = [12, -62]; break;
      case 'tuck': fa = [-3, -16]; fb = [7, -18]; ha = [-4, -34]; hb = [9, -34]; break;
      case 'flick': fa = [5, 0]; fb = [-17, -20]; ha = [-15, -48]; hb = [15, -56]; lean = 0.3; break;
      case 'spin': fa = [-8, 0]; fb = [9, -5]; ha = [-17, -46]; hb = [17, -46]; break;
      case 'feint': fa = [-12, 0]; fb = [13, -3]; ha = [-15, -40]; hb = [13, -48]; lean = -0.12; break;
      case 'hold': ha = [9, -41]; hb = [13, -41]; break;
      case 'sit': fa = [8, -14]; fb = [12, -14]; ha = [-2, -30]; hb = [6, -30]; break;
      default: {
        // Somebody's own gesture, out of js/personaart.js.
        const own = FS.PersonaArt && FS.PersonaArt.POSES[f.pose];
        if (own) ({ fa = fa, fb = fb, ha = ha, hb = hb, lean = lean, bob = bob } = own(f) || {});
      }
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.translate(0, bob);
    if (lean) ctx.rotate(lean);
    const acc = f.look.acc;
    const ac = f.look.ac || '#ffd60a';
    if (acc === 'cape') cape(ctx, f, ac);
    else if (acc === 'wings') wings(ctx, f, ac);
    arm(ctx, -5, ha, skin, kit.c1, f.gk);
    leg(ctx, -3, fa, skin, kit.socks);
    leg(ctx, 3, fb, skin, kit.socks);
    ctx.fillStyle = kit.shorts;
    rr(ctx, -9.5, -36, 19, 13, 4);
    ctx.fill();
    // jersey
    rr(ctx, -10, -60, 20, 28, 6);
    ctx.fillStyle = kit.c1;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = kit.c2;
    if (kit.stripes) {
      ctx.fillRect(-6, -60, 4, 28);
      ctx.fillRect(2, -60, 4, 28);
    } else {
      ctx.fillRect(-10, -43, 20, 4);
      ctx.fillRect(-10, -60, 20, 3);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (acc === 'chain') chain(ctx, ac);
    else if (acc === 'cape') clasp(ctx, ac);
    if (f.look.emblem) FS.CareerEmblem.draw(ctx, f.look.emblem, 3.6, -50.4, 5.4);

    // head (practice has a big-heads switch: it grows from the chin)
    if (f.big) {
      ctx.save();
      ctx.translate(1.5, -59.5);
      ctx.scale(1.9, 1.9);
      ctx.translate(-1.5, 59.5);
    }
    const hx = 1.5;
    const hy = -71;
    const hr = 11.5;
    const hair = f.look.hair;
    ctx.fillStyle = hc;
    if (hair === 'afro') {
      ctx.beginPath();
      ctx.arc(hx - 1.5, hy - 3.5, 16, 0, TAU);
      ctx.fill();
    } else if (hair === 'mane') {
      // A big ball of curls. f.mane (0 to 1) blows it up to more than twice the size.
      const k = f.mane || 0;
      const big = 1 + k * 1.3;
      const rad = 10.5 * big;
      ctx.beginPath();
      ctx.arc(hx - 2, hy - 3, 13.5 * big, 0, TAU);
      ctx.fill();
      for (let i = 0; i < 10; i++) {
        const an = Math.PI * (0.68 + (i / 9) * 1.2); // from the neck, over the top, to the forehead
        const wob = k ? Math.sin((f.t || 0) * 15 + i * 1.7) * 1.6 * k : 0;
        ctx.beginPath();
        ctx.arc(hx - 2 + Math.cos(an) * (rad + wob), hy - 3 + Math.sin(an) * (rad + wob), 6.6 * big, 0, TAU);
        ctx.fill();
      }
      // A few lighter ringlets, so it reads as curls and not a helmet.
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 7; i++) {
        const an = Math.PI * (0.8 + (i / 6) * 0.95);
        const d = rad * (i % 2 ? 0.95 : 0.55);
        ctx.beginPath();
        ctx.arc(hx - 2 + Math.cos(an) * d, hy - 3 + Math.sin(an) * d, 3.2 * big, an, an + 3.6);
        ctx.stroke();
      }
      ctx.fillStyle = hc;
    } else if (hair === 'curls') {
      for (const [cx, cy, r] of [[-12, 4, 6], [-13, -5, 7], [-9, -13, 7], [-1, -16, 7], [7, -13, 5]]) {
        ctx.beginPath();
        ctx.arc(hx + cx, hy + cy, r, 0, TAU);
        ctx.fill();
      }
    } else if (hair === 'tail' || hair === 'pony') {
      ctx.beginPath();
      ctx.ellipse(hx - 14, hy + (hair === 'pony' ? 2 : 6), 5, hair === 'pony' ? 12 : 15, 0.35, 0, TAU);
      ctx.fill();
    } else if (hair === 'long') {
      rr(ctx, hx - 14, hy - 8, 11, 28, 5);
      ctx.fill();
    } else if (hair === 'dreads') {
      ctx.strokeStyle = hc;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.moveTo(hx - 4 - i * 2.5, hy - 8 + i);
        ctx.lineTo(hx - 9 - i * 2.5, hy + 12 + (i % 2) * 4);
      }
      ctx.stroke();
    } else if (hair === 'buns') {
      for (const cx of [-9, 6]) {
        ctx.beginPath();
        ctx.arc(hx + cx, hy - 12, 5.8, 0, TAU);
        ctx.fill();
      }
    } else if (hair === 'bun') {
      ctx.beginPath();
      ctx.arc(hx - 8, hy - 11, 5.5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (hair === 'ring') {
      // Thinning on top: hair round the back only.
      ctx.fillStyle = hc;
      ctx.beginPath();
      ctx.arc(hx, hy, hr + 0.7, Math.PI * 0.75, Math.PI * 1.28);
      ctx.closePath();
      ctx.fill();
    } else if (hair !== 'bald' && hair !== 'afro' && hair !== 'mane') {
      ctx.fillStyle = hc;
      ctx.beginPath();
      ctx.arc(hx, hy, hr + 0.7, Math.PI * 0.92, Math.PI * 1.86);
      ctx.closePath();
      ctx.fill();
    }
    if (hair === 'afro' || hair === 'mane') {
      ctx.fillStyle = hc;
      ctx.beginPath();
      ctx.arc(hx, hy, hr + 0.7, Math.PI * 1.02, Math.PI * 1.8);
      ctx.closePath();
      ctx.fill();
    }
    if (hair === 'mohawk') {
      ctx.fillStyle = hc;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const an = Math.PI * (1.12 + (i / 6) * 0.66);
        const rad = hr + (i % 2 ? 9 : 1);
        const px = hx + Math.cos(an) * rad;
        const py = hy + Math.sin(an) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    if (hair === 'quiff') {
      ctx.fillStyle = hc;
      ctx.beginPath();
      ctx.ellipse(hx + 3, hy - 11.5, 8.5, 4.5, -0.35, 0, TAU);
      ctx.fill();
    }
    if (hair === 'cap') {
      ctx.fillStyle = hc;
      ctx.fillRect(hx + 2, hy - 6.5, 16, 3.5);
    }
    if (hair === 'tophat') {
      ctx.save();
      ctx.translate(hx - 1, hy - 8);
      ctx.rotate(-0.12);
      ctx.fillStyle = '#17131f';
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      rr(ctx, -10, -21, 20, 21, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8a3dff';
      ctx.fillRect(-10, -6, 20, 4.5);
      ctx.fillStyle = '#17131f';
      rr(ctx, -16, -2, 32, 4, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (f.look.beard || f.look.stache) {
      ctx.fillStyle = f.look.beard || hc;
      if (f.look.beard) {
        ctx.beginPath();
        ctx.arc(hx, hy, hr + 0.4, Math.PI * 0.1, Math.PI * 0.6);
        ctx.closePath();
        ctx.fill();
      } else {
        rr(ctx, hx + 3, hy + 3, 9, 3, 1.5);
        ctx.fill();
      }
    }
    if (hair === 'band' || hair === 'tail') {
      ctx.strokeStyle = kit.c2 === kit.c1 ? '#ffffff' : kit.c2;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - 10.5, hy - 3.5);
      ctx.lineTo(hx + 11, hy - 6);
      ctx.stroke();
    }
    // face
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(hx + 5.5, hy - 0.5, 1.8, 0, TAU);
    ctx.fill();
    if (f.angry) {
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(hx + 2, hy - 5.5);
      ctx.lineTo(hx + 9, hy - 2.5);
      ctx.stroke();
    }
    if (f.pose === 'cheer') {
      ctx.beginPath();
      ctx.arc(hx + 6, hy + 5, 2.6, 0, TAU);
      ctx.fill();
    }
    if (acc && acc !== 'none') headwear(ctx, f, acc, ac, hx, hy, hr, skin);
    if (f.big) ctx.restore();
    arm(ctx, 5, hb, skin, kit.c1, f.gk);
    ctx.restore();
  }
  R.figure = figure;

  function kitOf(p, def) {
    if (p.role === 'gk') return { c1: def.gk, c2: '#18181f', shorts: '#18181f', socks: def.gk };
    return def;
  }
  R.kitOf = kitOf;

  // ---- family matches (m.room): who is who goes by seat, not by team.
  const mine = (m) => (m.net.seat >= 0 ? m.seats[m.net.seat] : null) || null;
  const seatCol = (s) => FS.SEAT_COLS[s.col] || '#ffffff';
  // Name tags, collected while the players are drawn and put on top of them all.
  let tags = [];

  function poseOf(p, m) {
    switch (p.state) {
      case 'down': return 'down';
      case 'slide': return 'slide';
      case 'dive': return 'dive';
      case 'punch': return 'punch';
      case 'kick': return 'kick';
      case 'celebrate': return (FS.PersonaFX && FS.PersonaFX.pose(p, m)) || 'cheer';
    }
    if (p.trick) return ['', 'flick', 'spin', 'feint', 'tuck', 'cheer'][p.trick];
    if (p.z > 4) return 'jump';
    if (p.charging) return 'charge';
    if (m.ball.owner === p && p.role === 'gk') return 'hold';
    return p.moving ? 'run' : 'idle';
  }

  // How far into OSCARZILLA a player is: 0 not at all, 1 full size. It swells
  // up in half a second and shrinks back in the last half.
  function zillaOf(p) {
    if (!p.sig || (p.sig.k !== 'zilla' && !p.sig.beast) || p.eff.star <= 0) return 0;
    return FS.easeOutBack(clamp((p.sig.time - p.eff.star) / 0.5, 0, 1)) * clamp(p.eff.star / 0.5, 0, 1);
  }
  // The Legend power a player is running right now (DASH or GROW), or null.
  const running = (p) => (p.sig && p.sig.k === 'legend' && p.eff.star > 0 && !p.sig.shot ? p.sig.w : null);
  const sizeOf = (p) => {
    const z = zillaOf(p);
    if (z > 0) return 1 + 0.75 * z;
    const w = running(p);
    // A Legend's GROW swells up and shrinks back, bigger for a bigger size.
    if (w && w.act === 'grow') return 1 + [0, 0.5, 0.75, 1.05][w.size] * FS.easeOutBack(clamp((p.sig.time - p.eff.star) / 0.4, 0, 1)) * clamp(p.eff.star / 0.3, 0, 1);
    return p.eff.giant > 0 ? 1.5 : 1;
  };

  // Whoever plays against Chipi must not see which of the three is real.
  const inOnIt = (m, p) => (m.net && m.net.side >= 0 ? m.net.side === p.team : m.teams[1 - p.team].human === null);

  // src: the real player, when p is one of Chipi's copies.
  function drawPlayer(ctx, p, m, src) {
    const as = src && !inOnIt(m, src) ? src : p;
    const g = pr(p.x, p.y, 0);
    const giant = sizeOf(p);
    const s = g.s * 1.08 * giant;
    const team = m.teams[p.team];
    const def = team.def;
    const sh = Math.max(0.45, 1 - p.z / 260);
    const seat = m.room ? m.seatOf(as) : null;
    const ctrl = m.room ? !!seat : team.human !== null && team.ctrl === as;
    const own = !!seat && seat.i === m.net.seat;
    const col = !ctrl ? '' : seat ? seatCol(seat) : PCOL[team.human];
    ctx.fillStyle = 'rgba(0,0,0,0.33)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, 17 * s * sh, 6 * s * sh, 0, 0, TAU);
    ctx.fill();
    if (ctrl) {
      const beat = own ? 1.2 + 0.14 * Math.sin(m.time * 8) : 1;
      ctx.strokeStyle = col;
      ctx.lineWidth = own ? 5 : 3;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, 22 * s * beat, 8.5 * s * beat, 0, 0, TAU);
      ctx.stroke();
      if (own) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, 30 * s * beat, 12 * s * beat, 0, 0, TAU);
        ctx.stroke();
      }
    }
    const fy = g.y - p.z * g.s;
    if (p.eff.fuego > 0 || p.eff.fist > 0) {
      const c = p.eff.fuego > 0 ? '255,120,30' : '255,60,60';
      const gr = ctx.createRadialGradient(g.x, fy - 40 * s, 4, g.x, fy - 40 * s, 52 * s);
      gr.addColorStop(0, 'rgba(' + c + ',0.55)');
      gr.addColorStop(1, 'rgba(' + c + ',0)');
      ctx.fillStyle = gr;
      ctx.fillRect(g.x - 60 * s, fy - 100 * s, 120 * s, 110 * s);
    }
    if (m.stars) FS.StarFX.aura(ctx, p, g.x, fy, s);
    const pose = p.scared > 0 ? 'down' : poseOf(p, m);
    const rate = m.stars ? m.warpRate(p) : 1;
    if (m.stars && p.eff.star > 0 && p.sig.k === 'warp' && p.moving) {
      // ENERGY RUSH: she leaves copies of herself behind.
      for (let i = 3; i > 0; i--) {
        ctx.save();
        ctx.globalAlpha = 0.34 - i * 0.08;
        ctx.translate(g.x - (FS.VIEW.flip ? -p.dir : p.dir) * i * 20 * s, fy);
        ctx.scale(s * (FS.VIEW.flip ? -p.dir : p.dir), s);
        figure(ctx, { look: p.look, kit: kitOf(p, def), pose, a: p.anim - i * 0.7, t: m.time, seed: p.seed });
        ctx.restore();
      }
    }
    ctx.save();
    ctx.translate(g.x + (p.scared > 0 ? Math.sin(m.time * 70) * 2.5 : 0), fy);
    ctx.scale(s * (FS.VIEW.flip ? -p.dir : p.dir), s);
    if (pose === 'slide') {
      ctx.translate(6, -4);
      ctx.rotate(-1.15);
    } else if (pose === 'down' && !(p.scared > 0)) {
      ctx.translate(30, -5);
      ctx.rotate(-Math.PI / 2);
    } else if (pose === 'dive') {
      ctx.translate(-26, -16);
      ctx.rotate(1.2);
    } else if (pose === 'tuck') {
      // Flip jump: one full somersault while in the air.
      ctx.translate(0, -40);
      ctx.rotate(clamp(p.trT / FS.Match.TRICK_TIME[4], 0, 1) * TAU);
      ctx.translate(0, 40);
    } else if (pose === 'spin') {
      // Roulette: squash the figure sideways so it reads as a full turn.
      const c = Math.cos(clamp(p.trT / FS.Match.TRICK_TIME[2], 0, 1) * TAU);
      ctx.scale(Math.abs(c) < 0.12 ? (c < 0 ? -0.12 : 0.12) : c, 1);
    }
    if (p.mvPose) FS.Moves.FX.pose(ctx, p, m.time);
    const el = FS.Match.PUNCH_TIME - p.st;
    figure(ctx, { p, m, src, look: p.look, kit: kitOf(p, def), pose, a: p.anim, t: m.time, seed: p.seed, gk: p.role === 'gk', ext: el > 0.08 && el < 0.27, angry: pose === 'punch' || zillaOf(p) > 0, big: !!(m.prac && m.prac.heads), mane: zillaOf(p) });
    ctx.restore();

    if (p.frozen > 0) {
      ctx.fillStyle = 'rgba(150,225,255,0.5)';
      rr(ctx, g.x - 21 * s, fy - 88 * s, 42 * s, 92 * s, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(g.x - 12 * s, fy - 78 * s);
      ctx.lineTo(g.x - 2 * s, fy - 52 * s);
      ctx.stroke();
    }
    if (p.state === 'down' || p.dizzy > 0 || p.fooled > 0) {
      for (let i = 0; i < 3; i++) {
        const a = m.time * 6 + (i * TAU) / 3;
        txt(ctx, '★', g.x + Math.cos(a) * 16 * s, fy - 30 * s + Math.sin(a) * 5 * s, 14 * s, '#ffe94a', { lw: 2 });
      }
    }

    // Overhead badges.
    let top = fy - (pose === 'down' || pose === 'slide' ? 46 : 94) * s;
    if (seat) {
      const label = own ? 'YOU' + (m.stars ? ' · ' + p.name : '') : seat.name;
      tags.push({ x: g.x, y: top, label, col, own, call: seat.callT > m.time });
      top -= own ? 46 : 30;
    } else if (ctrl) {
      const c = col;
      const bobY = Math.sin(m.time * 6) * 2;
      ctx.fillStyle = c;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.x - 9, top - 14 + bobY);
      ctx.lineTo(g.x + 9, top - 14 + bobY);
      ctx.lineTo(g.x, top - 2 + bobY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      txt(ctx, (m.net && m.net.side === team.idx ? 'YOU' : 'P' + (team.human + 1)) + (m.stars ? ' · ' + p.name : ''), g.x, top - 24 + bobY, 13, c, { lw: 3 });
      top -= 34;
    }
    if (p.yellow > 0) {
      ctx.fillStyle = '#ffe100';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.5;
      ctx.save();
      ctx.translate(g.x + 17 * s, fy - 82 * s);
      ctx.rotate(0.2);
      ctx.fillRect(-4, -6, 8, 12);
      ctx.strokeRect(-4, -6, 8, 12);
      ctx.restore();
    }
    if (p.scared > 0) {
      // NIGHTMARE: the ghost behind him, and his face.
      ctx.globalAlpha = 0.8;
      emoji(ctx, '👻', g.x + Math.sin(m.time * 4) * 14, top - 34 + Math.sin(m.time * 6) * 5, 50);
      ctx.globalAlpha = 1;
      emoji(ctx, '😱', g.x + 2, fy - 76 * s, 30 * s);
    }
    let icons = '';
    if (rate < 1) icons += '🐌';
    if (p.eff.star > 0 && p.sig.k === 'onetime') icons += '🎯';
    if (p.eff.fuego > 0) icons += '🔥';
    if (p.eff.turbo > 0) icons += '⚡';
    if (p.eff.giant > 0) icons += '💪';
    if (p.eff.fist > 0) icons += '🥊';
    const w = running(p);
    if (w) emoji(ctx, w.icon, g.x, top - (icons ? 30 : 12), 28);
    // Sent the wrong way: say so over his head.
    if (p.fooled > 0 && p.state !== 'down') txt(ctx, '⇄', g.x, top - 6, 30, '#ffffff', { lw: 5 });
    if (p.eff.banana > 0) icons += '🍌';
    if (p.eff.shield > 0 && (p.eff.shield > 2 || Math.floor(m.time * 8) % 2)) {
      // The bubble. It blinks when it is about to go by itself.
      const by = fy - 42 * s;
      const br = 47 * s * (p.eff.giant > 0 ? 1.6 : 1);
      const gr = ctx.createRadialGradient(g.x, by, br * 0.55, g.x, by, br);
      gr.addColorStop(0, 'rgba(127,233,255,0.05)');
      gr.addColorStop(1, 'rgba(127,233,255,0.45)');
      ctx.fillStyle = gr;
      ctx.strokeStyle = 'rgba(220,250,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(g.x, by, br, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(g.x, by, br * 0.78, 3.5, 4.3);
      ctx.stroke();
    }
    if (icons) emoji(ctx, icons, g.x, top - 8, 16);
    if (p.charging) return; // drawShot puts the power bar on top of everything
    if (ctrl && p.stamina < 0.98 && p.eff.turbo <= 0) {
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(g.x - w / 2 - 1, g.y + 11, w + 2, 6);
      ctx.fillStyle = p.tired ? '#ff5a3c' : '#5cf0a0';
      ctx.fillRect(g.x - w / 2, g.y + 12, w * p.stamina, 4);
    }
  }

  // Everybody's name over their player. Yours is bigger and bounces; the others
  // move up out of each other's way, so six can be read on a phone.
  function drawTags(ctx, m) {
    const taken = [];
    const order = tags.slice().sort((a, b) => b.own - a.own || b.y - a.y);
    for (const t of order) {
      const size = t.own ? 28 : 19;
      ctx.font = '900 ' + size + 'px ' + FONT;
      const w = Math.max(30, ctx.measureText(t.label).width + 10) / 2;
      const h = size + (t.call ? 30 : 4);
      t.x = clamp(t.x, w + 4, FS.W - w - 4);
      let base = t.y - (t.own ? 16 : 11); // the bottom of the name
      for (let tries = 0; tries < 6; tries++) {
        const hit = taken.find((q) => Math.abs(q.x - t.x) < q.w + w && base > q.top && base - h < q.base);
        if (!hit) break;
        base = hit.top;
      }
      t.base = base;
      taken.push({ x: t.x, w, base, top: base - h });
    }
    for (const t of order.reverse()) {
      const bob = t.own ? Math.sin(m.time * 7) * 4 : 0;
      const a = t.own ? 14 : 7;
      ctx.fillStyle = t.col;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = t.own ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(t.x - a, t.y - a - 1 + bob);
      ctx.lineTo(t.x + a, t.y - a - 1 + bob);
      ctx.lineTo(t.x, t.y + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const size = t.own ? 28 : 19;
      const y = t.base - size / 2 + bob;
      txt(ctx, t.label, t.x, y, size, t.col, { lw: t.own ? 6 : 4 });
      if (t.call) {
        const by = y - size / 2 - 17;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = t.col;
        ctx.lineWidth = 3;
        rr(ctx, t.x - 34, by - 13, 68, 26, 10);
        ctx.fill();
        ctx.stroke();
        txt(ctx, 'PASS!', t.x, by + 1, 20, '#111111', { stroke: false, italic: true });
      }
    }
    tags = [];
  }

  // The power bar over a charging player, and the marker on the goal where the
  // shot will cross the line. Drawn last so no player hides them.
  function drawShot(ctx, m, p) {
    const S = FS.Match.SHOT;
    const k = clamp(p.charge / S.time, 0, 1);
    const fire = p.eff.fuego > 0;
    const Z = m.zone(p);
    const over = k > Z.hi;
    const sweet = k >= Z.lo && !over;
    const chip = k < S.chip && !fire;
    const col = over ? '#ff3b3b' : sweet ? '#3dff7c' : chip ? '#7fe9ff' : '#ffe600';

    // Marker: a post-high stripe on the goal line, with a target on it.
    const goal = m.goal(1 - p.team);
    const y = m.aimY(p, p.aim);
    const wob = over ? Math.sin(m.time * 45) * 4 : 0;
    const a = pr(goal.x, y, 0);
    const b = pr(goal.x, y, goal.h);
    const c = pr(goal.x, y, goal.h * 0.45);
    ctx.lineCap = 'round';
    for (const [w, s] of [[9, 'rgba(0,0,0,0.6)'], [4.5, col]]) {
      ctx.strokeStyle = s;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x + wob, a.y);
      ctx.lineTo(b.x + wob, b.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x + wob, c.y, 16, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(a.x + wob, a.y, 13, 5, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c.x + wob, c.y, 5, 0, TAU);
    ctx.fill();

    // Bar.
    const g = pr(p.x, p.y, 0);
    const s = g.s * 1.08 * sizeOf(p);
    const w = 150;
    const h = 21;
    const x0 = clamp(g.x - w / 2, 8, FS.W - w - 8) + wob * 0.6;
    const y0 = Math.max(100, g.y - p.z * g.s - 94 * s - 72);
    ctx.fillStyle = '#0a0a12';
    rr(ctx, x0 - 4, y0 - 4, w + 8, h + 8, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    const zone = (from, to, dim, lit) => {
      ctx.fillStyle = dim;
      ctx.fillRect(x0 + w * from, y0, w * (to - from), h);
      if (k <= from) return;
      ctx.fillStyle = lit;
      ctx.fillRect(x0 + w * from, y0, w * (Math.min(k, to) - from), h);
    };
    if (!fire) zone(0, S.chip, '#1d3c48', '#7fe9ff');
    zone(fire ? 0 : S.chip, Z.lo, '#4a4310', '#ffe600');
    zone(Z.lo, Z.hi, '#14803a', '#3dff7c');
    zone(Z.hi, 1, '#8c1720', '#ff3b3b');
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0a0a12';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x0 + w * k - 2.5, y0 - 5, 5, h + 10);
    ctx.strokeRect(x0 + w * k - 2.5, y0 - 5, 5, h + 10);
  }

  // Practice: the gold strip to shoot through, standing on their goal line.
  function drawTarget(ctx, m) {
    const tg = m.prac.tgt;
    const g = m.goal(1);
    const grow = FS.easeOutBack(clamp((m.time - tg.t) / 0.3, 0, 1));
    const r = tg.r * grow;
    const q = [pr(g.x, tg.y - r, 0), pr(g.x, tg.y + r, 0), pr(g.x, tg.y + r, g.h), pr(g.x, tg.y - r, g.h)];
    const pulse = 0.5 + 0.5 * Math.sin(m.time * 6);
    // A gold lane on the ground leads up to it, so it reads from across the pitch.
    const lane = [pr(g.x - 70, tg.y - r, 0), pr(g.x, tg.y - r, 0), pr(g.x, tg.y + r, 0), pr(g.x - 70, tg.y + r, 0)];
    const fade = ctx.createLinearGradient(lane[0].x, 0, lane[1].x, 0);
    fade.addColorStop(0, 'rgba(255,214,10,0)');
    fade.addColorStop(1, 'rgba(255,214,10,' + (0.45 + pulse * 0.3).toFixed(2) + ')');
    ctx.beginPath();
    ctx.moveTo(lane[0].x, lane[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(lane[i].x, lane[i].y);
    ctx.closePath();
    ctx.fillStyle = fade;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(q[0].x, q[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(q[i].x, q[i].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,214,10,' + (0.32 + pulse * 0.3).toFixed(2) + ')';
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const c = pr(g.x, tg.y, g.h + 26 + pulse * 6);
    emoji(ctx, '🎯', c.x, c.y, 30);
  }

  function drawBall(ctx, m, fake) {
    const b = fake || m.ball;
    const g = pr(b.x, b.y, 0);
    const y = g.y - b.z * g.s;
    const mega = b.mega > 0 && b.chicken <= 0;
    // Drawn a quarter bigger than it plays, so it is easy to see on a phone.
    const r = g.s * (mega ? Math.max(9.6, 7.6 * FS.megaSize(b.mega)) : 9.6);
    const sh = Math.max(0.35, 1 - b.z / 300) * (b.beach > 0 ? 2 : 1);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, r * 1.2 * sh, r * 0.5 * sh, 0, 0, TAU);
    ctx.fill();
    if (b.beach > 0) {
      drawBeach(ctx, b, m, g.x, y, g.s);
      return;
    }
    if (b.chicken > 0) {
      ctx.save();
      ctx.translate(g.x, y - r);
      if (b.vx < 0 !== FS.VIEW.flip) ctx.scale(-1, 1);
      ctx.rotate(Math.sin(m.time * 20) * 0.15);
      emoji(ctx, '🐔', 0, 0, 30 * g.s);
      ctx.restore();
      return;
    }
    if (b.fire) {
      const gr = ctx.createRadialGradient(g.x, y - r, 2, g.x, y - r, r * 4);
      gr.addColorStop(0, 'rgba(255,220,120,0.95)');
      gr.addColorStop(0.4, 'rgba(255,110,20,0.6)');
      gr.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(g.x - r * 4, y - r * 5, r * 8, r * 8);
    }
    if (mega) {
      // TRUENO 21: a blue glow and forks of lightning that jump about.
      const gr = ctx.createRadialGradient(g.x, y - r, 2, g.x, y - r, r * 2.6);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.35, 'rgba(110,220,255,0.6)');
      gr.addColorStop(1, 'rgba(60,120,255,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(g.x - r * 2.6, y - r * 3.6, r * 5.2, r * 5.2);
      const rnd = FS.rng(Math.floor(m.time * 24) * 7 + 3);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        let a = rnd() * TAU;
        let px = g.x + Math.cos(a) * r;
        let py = y - r + Math.sin(a) * r;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let j = 0; j < 3; j++) {
          a += (rnd() - 0.5) * 1.6;
          const len = r * (0.5 + rnd() * 0.7);
          px += Math.cos(a) * len;
          py += Math.sin(a) * len;
          ctx.lineTo(px, py);
        }
        ctx.strokeStyle = '#2f6bff';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = '#eaffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.save();
    ctx.translate(g.x, y - r);
    ctx.fillStyle = b.fire ? '#ffd9a0' : mega ? '#d9f6ff' : '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(b.spin);
    ctx.fillStyle = '#1b1b22';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const px = Math.cos(a) * r * 0.42;
      const py = Math.sin(a) * r * 0.42;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ctx.moveTo(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42);
      ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    }
    ctx.stroke();
    ctx.restore();
  }

  // A banana skin, with a ring in the colour of the team that can walk over it.
  function drawPeel(ctx, q, m) {
    const g = pr(q.x, q.y, 0);
    const s = g.s;
    ctx.globalAlpha = q.t > 6.5 ? 0.55 + Math.sin(m.time * 18) * 0.35 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.strokeStyle = m.teams[q.team].def.c1;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, 17 * s, 7 * s, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    emoji(ctx, '🍌', g.x, g.y - 7 * s, 25 * s);
    ctx.globalAlpha = 1;
  }

  // Kenta, a yellow English Labrador: broad head, deep chest, short legs and an
  // otter's tail. His collar and the ring under him are in the colour of the team he
  // fetches for. COAT is the place to change his colour.
  const COAT = { main: '#efd9a7', dark: '#cda667', light: '#fbf1d8', ear: '#d9b577', nose: '#2b2024', line: '#3b2a1c' };
  function drawDog(ctx, d, m) {
    const g = pr(d.x, d.y, 0);
    const s = g.s * 1.12;
    const col = m.teams[d.team].def.c1;
    const run = Math.hypot(d.vx, d.vy) > 40;
    const sit = d.mood === 'sit' || (!run && d.mood !== 'leave');
    const t = m.time * 17;
    const line = (pts, w, c) => {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.strokeStyle = COAT.line;
      ctx.lineWidth = w + 3;
      ctx.stroke();
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    const blob = (path, c) => {
      ctx.beginPath();
      path();
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
      ctx.strokeStyle = COAT.line;
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    ctx.fillStyle = 'rgba(0,0,0,0.33)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, 33 * s, 9 * s, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.scale(d.dir < 0 !== FS.VIEW.flip ? -s : s, s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const bob = run ? -Math.abs(Math.sin(t)) * 4 : 0;
    const wag = Math.sin(m.time * (sit ? 26 : 15)) * (sit ? 9 : 5);
    // A leg from the hip (x, y) swinging by a.
    const leg = (x, y, a, c) => {
      const kx = x + Math.sin(a) * 9;
      const fx = x + Math.sin(a) * 19;
      const fy = Math.min(-2.5, y + Math.cos(a) * -y - 2.5);
      line([x, y, kx, (y + fy) / 2, fx, fy, fx + 3.5, fy], 6.5, c);
    };
    if (sit) {
      line([-15, -5, -29, -5 - Math.abs(wag) * 0.4, -39, -9 - Math.abs(wag)], 6, COAT.main);
      leg(10, -24, 0.05, COAT.dark);
      blob(() => {
        // the back slopes down to where he sits
        ctx.moveTo(18, -39);
        ctx.bezierCurveTo(21, -26, 17, -14, 8, -9);
        ctx.lineTo(-14, -2);
        ctx.bezierCurveTo(-27, -4, -23, -22, -12, -31);
        ctx.bezierCurveTo(-4, -39, 6, -46, 18, -39);
      }, COAT.main);
      blob(() => ctx.ellipse(-9, -10, 11, 9, -0.3, 0, TAU), COAT.main);
      line([-6, -2.5, 3, -2.5], 5, COAT.main);
      leg(14, -24, 0, COAT.main);
    } else {
      ctx.translate(0, bob);
      ctx.rotate(run ? Math.sin(t) * 0.05 : 0);
      const a = run ? Math.sin(t) * 0.85 : 0;
      const b = run ? Math.sin(t + 2.5) * 0.85 : 0;
      line([-22, -34, -32, -37 + wag * 0.4, -43, -35 + wag], 6.5, COAT.main);
      leg(-15, -21, b + 0.25, COAT.dark);
      leg(16, -21, a - 0.25, COAT.dark);
      blob(() => {
        ctx.moveTo(-23, -36);
        ctx.bezierCurveTo(-12, -42, 6, -41, 20, -43);
        ctx.bezierCurveTo(29, -36, 26, -20, 17, -17); // the deep chest
        ctx.bezierCurveTo(4, -13, -8, -19, -17, -18);
        ctx.bezierCurveTo(-27, -20, -28, -31, -23, -36);
      }, COAT.main);
      leg(-18, -22, b, COAT.main);
      leg(14, -21, a, COAT.main);
    }
    // The head, the same sitting or running.
    ctx.translate(sit ? 18 : 23, sit ? -46 : -43);
    ctx.rotate(sit ? -0.06 : run ? Math.sin(t + 1) * 0.05 : 0);
    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.quadraticCurveTo(-1, 14, 6, 11);
    ctx.strokeStyle = COAT.line;
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.stroke();
    if (d.mood !== 'carry') {
      // tongue out
      blob(() => ctx.ellipse(16, 10 + Math.sin(m.time * 14), 3, 5.5, -0.15, 0, TAU), '#ff8fa3');
    } else blob(() => ctx.ellipse(13, 10, 8, 3.6, 0.25, 0, TAU), COAT.dark); // the jaw under the ball
    blob(() => {
      ctx.moveTo(-10, -3);
      ctx.bezierCurveTo(-9, -14, 5, -15, 10, -8); // broad skull and a clear stop
      ctx.bezierCurveTo(16, -8, 23, -6, 23, 0);
      ctx.bezierCurveTo(23, 7, 16, 8, 9, 7);
      ctx.bezierCurveTo(1, 11, -10, 8, -10, -3);
    }, COAT.main);
    ctx.fillStyle = COAT.light;
    ctx.beginPath();
    ctx.ellipse(16, 3.5, 5.5, 3, 0.05, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COAT.nose;
    ctx.beginPath();
    ctx.ellipse(21.5, -3.6, 3.4, 2.7, 0.2, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(7.5, -4.5, 2.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8.2, -5.2, 0.75, 0, TAU);
    ctx.fill();
    blob(() => {
      ctx.moveTo(-6, -10);
      ctx.bezierCurveTo(1, -12, 3, -5, 1, 1);
      ctx.bezierCurveTo(-1, 7, -7, 7, -9, 1);
      ctx.bezierCurveTo(-11, -4, -10, -8, -6, -10);
    }, COAT.ear);
    ctx.fillStyle = '#ffd60a';
    ctx.strokeStyle = COAT.line;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(1, 16, 3, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    txt(ctx, 'KENTA', g.x, g.y - 74 * s, 16, col, { italic: true });
  }

  // The beach ball: six bright stripes that turn as it rolls.
  function drawBeach(ctx, b, m, x, y, s) {
    const r = 21 * s;
    const cy = y - r;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    const a0 = b.x * 0.035;
    ['#ff4f5e', '#ffd60a', '#2fa8ff'].forEach((c, i) => {
      ctx.fillStyle = c;
      const a = a0 + (i * TAU) / 3;
      ctx.beginPath();
      ctx.moveTo(x, cy);
      ctx.arc(x, cy, r * 1.1, a, a + TAU / 6);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, cy - r * 0.42, r * 0.3, r * 0.18, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
    // It blinks when it is about to be an ordinary ball again.
    ctx.strokeStyle = b.beach < 1.5 && Math.floor(m.time * 8) % 2 ? '#ffffff' : '#1b1b24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, cy, r * 0.16, 0, TAU);
    ctx.fill();
  }

  // Chocochita, a grey tabby kitten with white paws, a pale chest, big ears and amber
  // eyes, drawn from photos: curled up asleep, or sitting up with a hairball on its way.
  // Mostly head and eyes, as kittens are. FUR is the place to change her colours.
  const FUR = { main: '#9a999d', dark: '#626168', light: '#fbf8f3', pale: '#dcd8d4', ear: '#f2b3ab', nose: '#d9808a', blush: 'rgba(255,140,150,0.5)', eye: '#eaa53c', line: '#2b2930', ball: '#a9a6a3' };
  // What she is drawn with, on this canvas.
  function catPens(ctx) {
    const shape = (path, c) => {
      ctx.beginPath();
      path();
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
      ctx.strokeStyle = FUR.line;
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    const line = (path, w, c) => {
      ctx.beginPath();
      path();
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    const dot = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, TAU);
      ctx.fill();
    };
    // Her stripes: [from x, y, bend x, y, to x, y] each.
    const stripes = (list, w) => line(() => {
      for (const q of list) {
        ctx.moveTo(q[0], q[1]);
        ctx.quadraticCurveTo(q[2], q[3], q[4], q[5]);
      }
    }, w, FUR.dark);
    return { shape, line, dot, stripes };
  }
  // Her head around (0, 0), a little to the right. mood: 'asleep', 'hack' (eyes
  // squeezed shut) or 'blep' (wide awake, the tip of her tongue out).
  function catHead(ctx, mood, time, up) {
    const { shape, line, dot, stripes } = catPens(ctx);
    const twitch = mood === 'asleep' && (time * 0.4) % 1 < 0.06 ? 0.2 : 0;
    for (const e of [-1, 1]) {
      ctx.save();
      ctx.translate(e * 11, -9);
      ctx.rotate(e * 0.32 + (e > 0 ? twitch : 0));
      shape(() => {
        ctx.moveTo(-8, 4);
        ctx.quadraticCurveTo(-5, -11, -1, -14);
        ctx.quadraticCurveTo(1, -15, 2, -13);
        ctx.quadraticCurveTo(7, -6, 8, 5);
      }, FUR.main);
      ctx.fillStyle = FUR.ear;
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.quadraticCurveTo(-2.5, -8, 0.3, -10);
      ctx.quadraticCurveTo(4, -5, 4.5, 2);
      ctx.fill();
      ctx.restore();
    }
    shape(() => ctx.ellipse(0, 0, 20, 16, 0, 0, TAU), FUR.main);
    // the tabby's M on her forehead, and stripes on her cheeks
    stripes([[-4, -14.5, -4, -11, -3, -8.5], [1.5, -15, 1.5, -12, 1.5, -9.5], [7, -14, 7, -11, 6, -8.5], [-18.5, -2, -16, -1, -14.5, 0], [-18, 4, -16, 4, -14, 4], [18.8, -1, 18, 0, 17, 0.5]], 2);
    dot(-1, 8, 6, 4.8, FUR.light);
    dot(5, 8, 6, 4.8, FUR.light);
    dot(-11, 7, 3.8, 2.4, FUR.blush);
    dot(14, 7, 3.4, 2.4, FUR.blush);
    line(() => {
      for (const y of [6, 9]) {
        ctx.moveTo(11, y);
        ctx.lineTo(25, y * 1.6 - 6);
        ctx.moveTo(-8, y);
        ctx.lineTo(-24, y * 1.6 - 6);
      }
    }, 0.9, 'rgba(255,255,255,0.9)');
    if (mood === 'hack') {
      line(() => {
        ctx.moveTo(-10, -3);
        ctx.lineTo(-4, 0.5);
        ctx.lineTo(-10, 3);
        ctx.moveTo(14, -3);
        ctx.lineTo(8, 0.5);
        ctx.lineTo(14, 3);
      }, 2.2, FUR.line);
      shape(() => ctx.ellipse(2, 10.5, 3.6, 3.2 + Math.sin(up * 40) * 0.8, 0, 0, TAU), '#a8404e');
    } else if (mood === 'asleep') {
      line(() => {
        ctx.moveTo(-11, 0);
        ctx.quadraticCurveTo(-7, 4.5, -3, 0);
        ctx.moveTo(7, 0);
        ctx.quadraticCurveTo(11, 4.5, 15, 0);
      }, 2.2, FUR.line);
    } else {
      for (const x of [-7, 11]) {
        dot(x, 0, 6, 6.6, FUR.line);
        dot(x, 0.3, 4.9, 5.5, FUR.eye);
        dot(x + 0.4, 0.2, 3.7, 4.6, '#17151b');
        dot(x + 1.8, -2.2, 1.8, 2, '#ffffff');
        dot(x - 1.4, 2.4, 0.9, 0.9, '#ffffff');
      }
    }
    if (mood === 'blep') shape(() => ctx.ellipse(2, 11, 2, 2.8, 0, 0, TAU), '#ff8fa3');
    if (mood !== 'hack') {
      line(() => {
        ctx.moveTo(-2.4, 8.4);
        ctx.quadraticCurveTo(0, 11, 2, 8);
        ctx.quadraticCurveTo(4, 11, 6.4, 8.4);
      }, 1.4, FUR.line);
    }
    ctx.fillStyle = FUR.nose;
    ctx.beginPath();
    ctx.moveTo(-0.4, 4.8);
    ctx.quadraticCurveTo(2, 4, 4.4, 4.8);
    ctx.quadraticCurveTo(3.6, 7.4, 2, 7.6);
    ctx.quadraticCurveTo(0.4, 7.4, -0.4, 4.8);
    ctx.fill();
  }
  // Her face as a picture: the menus' icon for her, where the emoji would be an orange cat.
  // Painted once, whole, so that it can also be drawn half see-through.
  let face = null;
  function catFace(ctx, x, y, size) {
    if (!face || !FS.Stills.ok(face)) {
      face = document.createElement('canvas');
      face.width = face.height = 192;
      const c = face.getContext('2d');
      c.translate(92, 112);
      c.scale(3.8, 3.8);
      c.lineCap = c.lineJoin = 'round';
      catHead(c, 'blep', 0, 0);
      FS.Stills.mark(face);
    }
    const w = size * 1.3;
    ctx.drawImage(face, x - w / 2, y - w / 2, w, w);
  }
  // A power-up's icon in a menu.
  R.itemIcon = function (ctx, key, x, y, size) {
    if (key === 'chocochita') catFace(ctx, x, y, size);
    else emoji(ctx, FS.ITEMS[key].icon, x, y, size);
  };

  function drawCat(ctx, it, m) {
    const g = pr(it.x, it.y, 0);
    const s = g.s * 1.15;
    const awake = it.up > 0;
    ctx.save();
    ctx.globalAlpha = Math.min(1, it.t / 0.5) * (!awake && it.t > 15 ? 0.6 + Math.sin(m.time * 20) * 0.35 : 1);
    ctx.translate(g.x, g.y);
    ctx.fillStyle = 'rgba(0,0,0,0.33)';
    ctx.beginPath();
    ctx.ellipse(0, 0, (awake ? 25 : 32) * s, 9 * s, 0, 0, TAU);
    ctx.fill();
    ctx.scale((it.dir || 1) < 0 !== FS.VIEW.flip ? -s : s, s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const { shape, line, dot, stripes } = catPens(ctx);
    // The tip of her tail is white.
    const tail = (path, x, y) => {
      line(path, 10, FUR.line);
      line(path, 7, FUR.main);
      dot(x, y, 3.5, 3.5, FUR.light);
    };
    const paw = (x, y, w, h) => shape(() => ctx.ellipse(x, y, w, h, 0, 0, TAU), FUR.light);
    if (!awake) {
      const br = Math.sin(m.time * 2.4); // breathing
      shape(() => ctx.ellipse(-7, -13 - br * 0.7, 23, 15 + br * 0.9, 0, 0, TAU), FUR.main);
      stripes([[-28, -18, -22, -16, -20, -10], [-22, -24, -15, -21, -14, -13], [-13, -27, -7, -24, -7, -18]], 2.8);
      tail(() => {
        ctx.moveTo(-26, -7);
        ctx.quadraticCurveTo(-18, 3, -5, -1);
      }, -5, -1);
      paw(5, -1.5, 5.5, 3.6);
      ctx.translate(13, -15 - br * 0.5);
      ctx.rotate(0.1);
      catHead(ctx, 'asleep', m.time, 0);
      ctx.rotate(-0.1);
      paw(12, 14 + br * 0.5, 6, 3.8); // tucked under her chin
    } else {
      const u = it.up;
      const heave = u < 0.55 ? Math.sin(u * 40) * 2.5 : 0;
      const wag = Math.sin(m.time * 9) * 4;
      tail(() => {
        ctx.moveTo(-10, -5);
        ctx.quadraticCurveTo(-29, -4, -25 + wag * 0.4, -23 + wag);
      }, -25 + wag * 0.4, -23 + wag);
      shape(() => {
        ctx.moveTo(6, -27);
        ctx.bezierCurveTo(14, -20, 15, -8, 13, -1);
        ctx.lineTo(-12, -1);
        ctx.bezierCurveTo(-20, -8, -15, -25 - heave, -2, -28 - heave);
      }, FUR.main);
      stripes([[-15, -15, -10, -15, -8, -12], [-15.5, -9, -11, -9, -8, -6]], 2.6);
      dot(6, -17, 6, 8, FUR.pale); // her chest
      paw(-8, -2, 5.5, 3.6);
      paw(2, -2, 4.8, 3.8);
      paw(11, -2, 4.8, 3.8);
      if (u > 0.4 && u < 1.3) {
        // out it comes, and lands in front of her
        const k = Math.min(1, (u - 0.4) / 0.4);
        const x = 24 + k * 30;
        const y = -28 + k * 23 - Math.sin(k * Math.PI) * 16;
        line(() => {
          for (let i = 0; i < 8; i++) {
            const a = i * 0.785 + 0.3;
            ctx.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 3);
            ctx.lineTo(x + Math.cos(a) * 9.5, y + Math.sin(a) * 7.5);
          }
        }, 1.6, FUR.dark);
        shape(() => ctx.ellipse(x, y, 6.5, 5.5, 0, 0, TAU), FUR.ball);
      }
      ctx.translate(4 + heave, -37);
      ctx.rotate(u < 0.55 ? 0.08 : -0.06);
      catHead(ctx, u < 0.6 ? 'hack' : 'blep', m.time, u);
    }
    ctx.restore();
    if (!awake && it.t > 0.6) {
      for (let i = 0; i < 3; i++) {
        const k = (m.time * 0.45 + i / 3) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI);
        txt(ctx, 'z', g.x + (30 + k * 20 + Math.sin(k * 7) * 4) * g.s, g.y - (40 + k * 42) * g.s, 13 + k * 13, '#ffffff', { italic: true });
      }
      ctx.globalAlpha = 1;
    }
    txt(ctx, 'CHOCOCHITA', g.x, g.y + 20 * s, 14, FS.ITEMS.chocochita.color, { italic: true });
  }

  function drawItem(ctx, it, m) {
    if (it.type === 'chocochita') return drawCat(ctx, it, m);
    const def = FS.ITEMS[it.type];
    const g = pr(it.x, it.y, 0);
    const bob = it.z > 0 ? 0 : Math.sin(m.time * 4 + it.x) * 4;
    const y = g.y - (it.z + 20 + bob) * g.s;
    const s = g.s;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, 18 * s, 6 * s, 0, 0, TAU);
    ctx.fill();
    if (it.z > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(g.x - 26 * s, y - 46 * s);
      ctx.lineTo(g.x, y - 12 * s);
      ctx.lineTo(g.x + 26 * s, y - 46 * s);
      ctx.stroke();
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(g.x, y - 46 * s, 28 * s, Math.PI, 0);
      ctx.fill();
    }
    const pulse = 1 + Math.sin(m.time * 7) * 0.08;
    const gr = ctx.createRadialGradient(g.x, y, 2, g.x, y, 34 * s * pulse);
    gr.addColorStop(0, def.color);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = gr;
    ctx.fillRect(g.x - 40 * s, y - 40 * s, 80 * s, 80 * s);
    ctx.globalAlpha = it.t > 15 ? 0.5 + Math.sin(m.time * 20) * 0.4 : 1;
    ctx.fillStyle = '#1b1b24';
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 3;
    rr(ctx, g.x - 16 * s, y - 16 * s, 32 * s, 32 * s, 7 * s);
    ctx.fill();
    ctx.stroke();
    emoji(ctx, def.icon, g.x, y + 1, 21 * s);
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ goals
  function L(a, b, t) {
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
  }
  function netQuad(ctx, a, b, c, d, nu, nv) {
    ctx.beginPath();
    for (let i = 0; i <= nu; i++) {
      const p = L(a, b, i / nu);
      const q = L(d, c, i / nu);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    for (let j = 0; j <= nv; j++) {
      const p = L(a, d, j / nv);
      const q = L(b, c, j / nv);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
  }
  function bar(ctx, a, b, w, color) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#15151a';
    ctx.lineWidth = w + 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  function drawGoal(ctx, m, side, front) {
    const g = m.goal(side);
    const out = side === 0 ? -1 : 1;
    const D = FS.PITCH.goalDepth;
    const big = m.bigGoal[side] > 0;
    const col = big ? '#ff7ad9' : '#f4f4f4';
    const A0 = pr(g.x, g.y0, 0);
    const A1 = pr(g.x, g.y0, g.h);
    const B0 = pr(g.x, g.y1, 0);
    const B1 = pr(g.x, g.y1, g.h);
    const C0 = pr(g.x + out * D, g.y0, 0);
    const C1 = pr(g.x + out * D * 0.8, g.y0, g.h * 0.86);
    const E0 = pr(g.x + out * D, g.y1, 0);
    const E1 = pr(g.x + out * D * 0.8, g.y1, g.h * 0.86);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    if (!front) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.moveTo(A0.x, A0.y);
      ctx.lineTo(C0.x, C0.y);
      ctx.lineTo(E0.x, E0.y);
      ctx.lineTo(B0.x, B0.y);
      ctx.fill();
      netQuad(ctx, C1, E1, E0, C0, 8, 5);
      netQuad(ctx, A1, C1, C0, A0, 3, 5);
      netQuad(ctx, A1, B1, E1, C1, 8, 3);
      bar(ctx, A1, C1, 2.5, col);
      bar(ctx, C1, C0, 2.5, col);
      bar(ctx, C1, E1, 2.5, col);
      bar(ctx, A0, A1, 5, col);
      bar(ctx, A1, B1, 5, col);
    } else {
      netQuad(ctx, B1, E1, E0, B0, 3, 5);
      bar(ctx, B1, E1, 2.5, col);
      bar(ctx, E1, E0, 2.5, col);
      bar(ctx, B0, B1, 6, col);
    }
  }

  // ------------------------------------------------------------ crowd on the wall
  const crowds = {};
  function crowdFor(key) {
    if (crowds[key]) return crowds[key];
    const rng = FS.rng(key.charCodeAt(0) * 7 + 3);
    const cols = ['#e63946', '#f1c40f', '#2a9d8f', '#3a86ff', '#ff9f1c', '#ffffff', '#8338ec', '#ff6f91', '#3ddc97', '#222831'];
    const list = [];
    let x = 20 + rng() * 20;
    while (x < 1260) {
      list.push({ x, c: cols[Math.floor(rng() * cols.length)], skin: FS.SKIN[Math.floor(rng() * FS.SKIN.length)], ph: rng() * 6, sp: 2 + rng() * 3 });
      x += 17 + rng() * 30;
    }
    crowds[key] = list;
    return list;
  }
  // The space a keeper with the ball gets, and who his throw would go to.
  function drawKeeperZone(ctx, m) {
    const k = m.ball.owner;
    if (!k || k.role !== 'gk' || m.phase !== 'play') return;
    const r = FS.Match.KEEPER.zone;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * TAU;
      const q = FS.project(clamp(k.x + Math.cos(a) * r, 0, FS.PITCH.w), clamp(k.y + Math.sin(a) * r, 0, FS.PITCH.h), 0);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.setLineDash([12, 9]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function drawThrowMark(ctx, m) {
    const k = m.ball.owner;
    if (!k || k.role !== 'gk' || m.phase !== 'play') return;
    const team = m.teams[k.team];
    if (team.human === null || (m.net && m.net.side !== k.team)) return;
    const seat = m.room ? mine(m) : null;
    if (m.room && !seat) return; // watching
    const dev = m.net ? 0 : team.human;
    const inp = FS.Input.p[dev];
    const t = m.throwTarget(k, inp.mx, inp.my);
    if (!t) return;
    const q = FS.project(t.x, t.y, t.z);
    const key = dev === 0 && FS.Touch && FS.Touch.on ? 'PASS' : FS.Input.hasPad[dev] ? 'Y' : dev === 0 ? 'K' : '.';
    const marked = m.room ? !!m.seatOf(t) : team.ctrl === t;
    txt(ctx, key + ' ▼', q.x, q.y - (marked ? 142 : 116) * q.s + Math.sin(m.time * 10) * 3, 24, seat ? seatCol(seat) : PCOL[team.human], { italic: true });
  }

  function drawCrowd(ctx, m) {
    const y0 = m.venue.crowdY;
    const amp = 1.2 + m.excite * 10;
    const up = m.excite > 0.25;
    for (const c of crowdFor(m.venueKey)) {
      const y = y0 - Math.abs(Math.sin(m.time * c.sp * (up ? 2 : 1) + c.ph)) * amp;
      ctx.fillStyle = c.c;
      rr(ctx, c.x - 6, y - 14, 12, 15, 4);
      ctx.fill();
      if (up) {
        ctx.strokeStyle = c.skin;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(c.x - 5, y - 11);
        ctx.lineTo(c.x - 9, y - 24);
        ctx.moveTo(c.x + 5, y - 11);
        ctx.lineTo(c.x + 9, y - 24);
        ctx.stroke();
      }
      ctx.fillStyle = c.skin;
      ctx.beginPath();
      ctx.arc(c.x, y - 19, 5, 0, TAU);
      ctx.fill();
    }
  }

  // ------------------------------------------------------------ Legend powers
  // A circle on the ground of the pitch.
  function circle(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const g = pr(x + Math.cos((i / 40) * TAU) * r, y + Math.sin((i / 40) * TAU) * r, 0);
      if (i) ctx.lineTo(g.x, g.y);
      else ctx.moveTo(g.x, g.y);
    }
  }
  function drawRings(ctx, m) {
    for (const q of m.rings) {
      const k = clamp(q.t / q.dur, 0, 1);
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle = q.c;
      ctx.lineJoin = ctx.lineCap = 'round';
      if (q.k === 'beam') {
        // The magnet: a jumping line from him to whoever had the ball.
        const a = pr(q.x, q.y, 45);
        const b = pr(q.x2, q.y2, 30);
        const rnd = FS.rng(Math.floor(m.time * 24) + 11);
        ctx.globalAlpha = 1 - k * k;
        for (const [wide, col] of [[16, q.c], [5, '#ffffff']]) {
          ctx.lineWidth = wide;
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          for (let i = 1; i < 7; i++) ctx.lineTo(a.x + (b.x - a.x) * (i / 7) + (rnd() - 0.5) * 30, a.y + (b.y - a.y) * (i / 7) + (rnd() - 0.5) * 30);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      } else {
        const wave = q.k === 'wave';
        const r = q.r * FS.easeOutCubic(clamp(k * (wave ? 1 : 1.8), 0, 1));
        circle(ctx, q.x, q.y, r);
        ctx.globalAlpha = (1 - k) * 0.3;
        ctx.fill();
        ctx.globalAlpha = 1 - k * k;
        ctx.lineWidth = wave ? 22 : 12;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
        if (wave) {
          circle(ctx, q.x, q.y, r * 0.72);
          ctx.strokeStyle = q.c;
          ctx.lineWidth = 12;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  // Something thrown: the power's icon, spinning, on a trail of its colour.
  function drawThrow(ctx, m, t) {
    const g = pr(t.x, t.y, 0);
    const y = g.y - t.z * g.s;
    const tail = pr(t.x - t.vx * 0.13, t.y - t.vy * 0.13, 0);
    const size = (30 + t.big * 6) * g.s;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, size * 0.45, size * 0.18, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = t.color;
    ctx.lineCap = 'round';
    for (const [wide, far, alpha] of [[0.9, 0.55, 0.45], [0.45, 1, 0.8]]) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = size * wide;
      ctx.beginPath();
      ctx.moveTo(g.x, y);
      ctx.lineTo(g.x + (tail.x - g.x) * far, y + (tail.y - g.y) * far);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(g.x, y, size * 0.68, 0, TAU);
    ctx.fill();
    ctx.translate(g.x, y);
    ctx.rotate(m.time * 11);
    ctx.globalAlpha = 1;
    emoji(ctx, t.icon, 0, 0, size);
    ctx.restore();
  }

  // ------------------------------------------------------------ effects
  function drawParts(ctx, m) {
    for (const p of m.parts) {
      const g = pr(p.x, clamp(p.y, 0, H), p.z);
      const k = 1 - p.t / p.life;
      const s = p.s * g.s;
      switch (p.k) {
        case 'dust':
          ctx.globalAlpha = k * 0.5;
          ctx.fillStyle = p.c;
          ctx.beginPath();
          ctx.arc(g.x, g.y, s * (1.6 - k * 0.6), 0, TAU);
          ctx.fill();
          break;
        case 'fire':
          ctx.globalAlpha = k;
          ctx.fillStyle = k > 0.5 ? '#ffd24a' : p.c;
          ctx.beginPath();
          ctx.arc(g.x, g.y, s * k, 0, TAU);
          ctx.fill();
          break;
        case 'confetti':
          ctx.globalAlpha = Math.min(1, k * 2);
          ctx.fillStyle = p.c;
          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.rotate(p.rot + p.t * 9);
          ctx.fillRect(-s / 2, -s / 4, s, s / 2);
          ctx.restore();
          break;
        case 'star':
          ctx.globalAlpha = k;
          txt(ctx, '★', g.x, g.y, s * 2.4, p.c, { lw: 2 });
          break;
        case 'rainbow': {
          // Four stacked dots per puff; a run of them reads as a rainbow ribbon.
          ctx.globalAlpha = Math.min(1, k * 1.8);
          const bands = ['#ff3b3b', '#ffd23b', '#3bdc6a', '#3b9bff'];
          for (let i = 0; i < 4; i++) {
            const q = pr(p.x, clamp(p.y, 0, H), p.z + (1.5 - i) * 5);
            ctx.fillStyle = bands[i];
            ctx.beginPath();
            ctx.arc(q.x, q.y, s * 0.5, 0, TAU);
            ctx.fill();
          }
          break;
        }
        default:
          ctx.globalAlpha = k;
          ctx.fillStyle = p.c;
          ctx.fillRect(g.x - s / 2, g.y - s / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawTexts(ctx, m) {
    for (const t of m.texts) {
      const g = pr(t.x, t.y, t.z);
      const k = t.t / t.dur;
      const sc = k < 0.15 ? FS.easeOutBack(k / 0.15) : 1;
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      ctx.save();
      ctx.translate(clamp(g.x, 80, 1200), Math.max(90, g.y));
      ctx.rotate(t.rot);
      ctx.scale(sc, sc);
      txt(ctx, t.txt, 0, 0, t.size, t.color, { italic: true });
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ HUD
  // Which team the scoreboard shows on the left: the one shooting right on this screen.
  const leftTeam = () => (FS.VIEW.flip ? 1 : 0);
  R.leftTeam = leftTeam;

  function drawHUD(ctx, m, opts) {
    const tl = leftTeam();
    const tr = 1 - tl;
    const a = m.teams[tl].def;
    const b = m.teams[tr].def;
    const x = 345;
    const y = 10;
    ctx.fillStyle = 'rgba(10,10,18,0.88)';
    rr(ctx, x, y, 590, 58, 12);
    ctx.fill();
    const block = (def, bx, human, team) => {
      ctx.fillStyle = def.c1;
      rr(ctx, bx, y + 6, 180, 46, 8);
      ctx.fill();
      ctx.fillStyle = def.c2;
      ctx.fillRect(bx + 8, y + 44, 164, 4);
      txt(ctx, def.name, bx + 90, y + 26, 24, ink(def.c1), { stroke: false });
      if (m.room) {
        // One dot for each person on the team, in their colour; yours is ringed.
        m.seats.filter((q) => q.team === team).forEach((q, i) => {
          const you = q.i === m.net.seat;
          ctx.fillStyle = seatCol(q);
          ctx.globalAlpha = q.away ? 0.35 : 1;
          ctx.beginPath();
          ctx.arc(bx + 14 + i * 22, y + 2, you ? 10 : 8, 0, TAU);
          ctx.fill();
          ctx.lineWidth = you ? 3 : 2;
          ctx.strokeStyle = you ? '#ffffff' : '#111111';
          ctx.stroke();
          ctx.globalAlpha = 1;
        });
      } else if (human !== null) {
        ctx.fillStyle = PCOL[human];
        rr(ctx, bx + 4, y - 4, 30, 16, 5);
        ctx.fill();
        txt(ctx, 'P' + (human + 1), bx + 19, y + 5, 12, '#111111', { stroke: false });
      }
    };
    block(a, x + 6, m.teams[tl].human, tl);
    block(b, x + 404, m.teams[tr].human, tr);
    txt(ctx, String(m.score[tl]), x + 222, y + 31, 40, '#ffffff', { stroke: false });
    txt(ctx, String(m.score[tr]), x + 368, y + 31, 40, '#ffffff', { stroke: false });
    if (m.prac) {
      txt(ctx, 'PRACTICE', x + 295, y + 22, 19, '#6dfc9a', { stroke: false });
      txt(ctx, m.prac.slow ? 'slow motion' : 'no clock', x + 295, y + 42, 13, 'rgba(255,255,255,0.7)', { stroke: false, font: 'Arial, sans-serif' });
    } else if (m.pens) {
      txt(ctx, 'PENALTIES', x + 295, y + 15, 13, '#ffffff', { stroke: false });
      const t = Math.max(0, m.pens.t);
      txt(ctx, t.toFixed(1), x + 295, y + 38, 28, t < 2 ? '#ff5a3c' : '#ffe94a', { stroke: false });
    } else if (m.golden) {
      txt(ctx, 'GOLDEN', x + 295, y + 20, 17, '#ffd60a', { stroke: false });
      txt(ctx, 'GOAL', x + 295, y + 40, 17, '#ffd60a', { stroke: false });
    } else {
      const c = Math.ceil(m.clock);
      const s = Math.floor(c / 60) + ':' + String(c % 60).padStart(2, '0');
      const part = m.period ? 'EXTRA ' + (m.period === 1 ? '1st' : '2nd') : m.halfTime ? (m.half === 1 ? '1st HALF' : '2nd HALF') : '';
      if (part) txt(ctx, part, x + 295, y + 14, 13, '#ffffff', { stroke: false });
      txt(ctx, s, x + 295, y + (part ? 38 : 31), 28, m.clock < 15 && Math.floor(m.time * 3) % 2 ? '#ff5a3c' : '#ffe94a', { stroke: false });
    }
    // Timed effects.
    const chips = [];
    // Under the name of the team that shoots at the big goal.
    if (m.bigGoal[1] > 0) chips.push({ s: '🥅 BIG GOAL ' + Math.ceil(m.bigGoal[1]) + 's', x: x + (tl === 0 ? 96 : 494), c: '#ff7ad9' });
    if (m.bigGoal[0] > 0) chips.push({ s: '🥅 BIG GOAL ' + Math.ceil(m.bigGoal[0]) + 's', x: x + (tl === 0 ? 494 : 96), c: '#ff7ad9' });
    if (m.ball.beach > 0) chips.push({ s: '🏖️ BEACH BALL ' + Math.ceil(m.ball.beach) + 's', x: x + 295, c: '#ffd60a' });
    if (m.ball.chicken > 0) chips.push({ s: '🐔 CHICKEN ' + Math.ceil(m.ball.chicken) + 's', x: x + 295, c: '#ffffff' });
    for (const c of chips) {
      ctx.fillStyle = 'rgba(10,10,18,0.8)';
      const cy = y + (m.stars ? 90 : 62); // below the star meters
      rr(ctx, c.x - 78, cy, 156, 24, 8);
      ctx.fill();
      txt(ctx, c.s, c.x, cy + 13, 14, c.c, { stroke: false, font: FONT + ', ' + EMOJI });
    }
    if (m.pens) drawPens(ctx, m);
    else if (m.stars && !opts.attract) FS.StarFX.meters(ctx, m);
    if (m.banner) {
      const bn = m.banner;
      const k = Math.min(1, bn.t / 0.2);
      ctx.globalAlpha = bn.t > bn.dur - 0.3 ? Math.max(0, (bn.dur - bn.t) / 0.3) : 1;
      const y = 122 - (1 - FS.easeOutBack(k)) * 30;
      const cat = FS.ITEMS.chocochita.icon + ' ';
      const hers = bn.txt.startsWith(cat); // her own face in front, not the emoji
      const words = hers ? bn.txt.slice(cat.length) : bn.txt;
      txt(ctx, words, hers ? 660 : 640, y, 30, bn.color, { italic: true, font: FONT + ', ' + EMOJI });
      if (hers) catFace(ctx, 636 - ctx.measureText(words).width / 2, y, 34);
      ctx.globalAlpha = 1;
    }
    if (opts.attract) return;
    const touch = FS.Touch && FS.Touch.on;
    if (m.room) drawRoomNote(ctx, m);
    if (m.prac) drawPractice(ctx, m);
    // On a phone the thumbs cover the bottom corners, so the bins move up.
    else drawBins(ctx, m, touch ? 74 : 660);
    if (touch) return;
    // Controls reminder.
    ctx.fillStyle = 'rgba(10,10,18,0.6)';
    rr(ctx, 300, 664, 680, 46, 10);
    ctx.fill();
    const two = m.teams[1].human !== null && !m.net;
    if (m.prac) {
      txt(ctx, 'WASD move · J shoot (hold) / slide tackle · K pass / switch player · L PUNCH · SPACE skill move · SHIFT sprint', 640, 678, 13, '#ffffff', { stroke: false, font: 'Arial, sans-serif' });
      txt(ctx, 'PRACTICE:  R new ball · F start a fight · 0-9, - and = power-ups · T slow motion · P practice menu', 640, 697, 12.5, '#6dfc9a', { stroke: false, font: 'Arial, sans-serif' });
    } else if (two) {
      txt(ctx, 'P1  WASD move · J shoot/slide · K pass/switch · L punch · SPACE skill · L-SHIFT sprint · charging: W/S aim', 640, 678, 12.5, PCOL[0], { stroke: false, font: 'Arial, sans-serif' });
      txt(ctx, 'P2  ARROWS move · , shoot/slide · . pass/switch · / punch · R-SHIFT skill · ENTER sprint · charging: ↑/↓ aim', 640, 697, 12.5, PCOL[1], { stroke: false, font: 'Arial, sans-serif' });
    } else {
      const k = m.room ? 'pass / switch or call' : 'pass / switch player';
      txt(ctx, 'WASD move · J shoot (hold) / slide tackle · K ' + k + ' · L PUNCH · SPACE skill move · SHIFT sprint', 640, 678, 13, '#ffffff', { stroke: false, font: 'Arial, sans-serif' });
      txt(ctx, 'Charging a shot: W/S aim · let go in the GREEN · red misses · a short tap chips        P pause · M mute', 640, 697, 12, 'rgba(255,255,255,0.6)', { stroke: false, font: 'Arial, sans-serif' });
    }
  }

  // Why you have nobody to control, or that you are only watching.
  function drawRoomNote(ctx, m) {
    const seat = mine(m);
    const pill = (s, y, size, color) => {
      ctx.font = 'italic 900 ' + size + 'px ' + FONT;
      const w = ctx.measureText(s).width + 44;
      ctx.fillStyle = 'rgba(10,10,18,0.85)';
      rr(ctx, 640 - w / 2, y - size * 0.8, w, size * 1.6, size * 0.6);
      ctx.fill();
      txt(ctx, s, 640, y + 1, size, color, { italic: true, stroke: false });
    };
    // A desktop keeps the bottom for the keys and the bins, so it goes under the board.
    if (!seat) return pill('WATCHING', FS.Touch && FS.Touch.on ? 692 : 168, 26, '#ffffff');
    if (seat.ctrl || (m.phase !== 'play' && m.phase !== 'kickoff')) return;
    if (m.pens) {
      const q = m.seats.find((o) => o.ctrl && !o.away);
      if (q) pill(q.name + ' TAKES THIS ONE', 168, 30, seatCol(q));
      return;
    }
    const waits = m.players.filter((p) => p.team === seat.team && p.state === 'bin').map((p) => p.binT);
    const s = waits.length ? seat.name + ', YOU ARE OUT: ' + Math.ceil(Math.min(...waits)) : seat.name + ', WAIT FOR A FREE PLAYER';
    pill(s, 168, 34, seatCol(seat));
  }

  // Practice: what the last shot was, the target count and which switches are on.
  function drawPractice(ctx, m) {
    const pr2 = m.prac;
    const lines = [];
    const s = pr2.last;
    if (s) {
      const kind = s.fire ? 'FUEGO' : s.strike ? 'VOLLEY' : s.over ? 'TOO MUCH' : s.sweet ? 'GREEN ZONE' : s.chip ? 'CHIP' : 'OK';
      const col = s.over ? '#ff5a3c' : s.sweet || s.fire ? '#6dfc9a' : s.chip ? '#7fe9ff' : '#ffe600';
      lines.push([(s.strike ? 'LAST SHOT  ' : 'LAST SHOT  ' + Math.round(s.power * 100) + '%  ') + kind + '  ·  ' + s.speed + ' km/h', col]);
    } else {
      lines.push(['LAST SHOT  —', 'rgba(255,255,255,0.6)']);
    }
    if (pr2.tgt) lines.push(['TARGETS ' + pr2.hits + '  ·  STREAK ' + pr2.streak + '  ·  BEST ' + pr2.best, '#ffd60a']);
    const on = [];
    if (pr2.ret) on.push('BALL COMES BACK');
    if (pr2.stamina) on.push('ENDLESS STAMINA');
    if (pr2.moon) on.push('MOON');
    if (pr2.heads) on.push('BIG HEADS');
    if (on.length) lines.push([on.join(' · '), 'rgba(255,255,255,0.75)']);
    const w = 326;
    const x = 1280 - 14 - w;
    const y = 10;
    ctx.fillStyle = 'rgba(10,10,18,0.82)';
    rr(ctx, x, y, w, 12 + lines.length * 22, 10);
    ctx.fill();
    lines.forEach((l, i) => txt(ctx, l[0], x + w / 2, y + 18 + i * 22, 14.5, l[1], { stroke: false }));
  }

  function drawBins(ctx, m, by) {
    for (let t = 0; t < 2; t++) {
      const def = m.teams[t].def;
      const bx = t === leftTeam() ? 14 : 1280 - 14 - 270;
      ctx.fillStyle = 'rgba(10,10,18,0.86)';
      rr(ctx, bx, by, 270, 54, 10);
      ctx.fill();
      const tc = ink(def.c1) === '#ffffff' ? def.c2 : def.c1; // dark kits use their trim colour
      ctx.strokeStyle = tc;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      const list = m.players.filter((p) => p.team === t && p.state === 'bin');
      txt(ctx, 'SIN BIN', bx + 40, by + 18, 15, tc, { stroke: false });
      txt(ctx, def.short, bx + 40, by + 37, 13, 'rgba(255,255,255,0.6)', { stroke: false });
      if (!list.length) {
        txt(ctx, 'empty', bx + 170, by + 28, 14, 'rgba(255,255,255,0.3)', { stroke: false, font: 'Arial, sans-serif' });
        continue;
      }
      list.forEach((p, i) => {
        const cx = bx + 112 + i * 92;
        if (p.injured) emoji(ctx, '🩼', cx + 62, by + 20, 20);
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx - 24, by + 4, 48, 46);
        ctx.clip();
        ctx.translate(cx - 6, by + 74);
        ctx.scale(0.72, 0.72);
        figure(ctx, { look: p.look, kit: kitOf(p, def), pose: 'idle', t: m.time, seed: p.seed, gk: false, angry: true, portrait: true });
        ctx.restore();
        const sec = Math.ceil(p.binT);
        txt(ctx, sec + 's', cx + 36, by + 22, 20, sec <= 3 ? '#5cf0a0' : '#ffffff', { stroke: false });
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(cx + 16, by + 38, 44, 5);
        ctx.fillStyle = tc;
        ctx.fillRect(cx + 16, by + 38, 44 * clamp(1 - p.binT / p.binMax, 0, 1), 5);
      });
    }
  }

  // The shootout board: a dot for every kick, the last five of each side.
  function drawPens(ctx, m) {
    const q = m.pens;
    const from = Math.max(0, q.m[0].length - 5, q.m[1].length - 5);
    ctx.fillStyle = 'rgba(10,10,18,0.88)';
    rr(ctx, 345, 70, 590, 34, 10);
    ctx.fill();
    for (let t = 0; t < 2; t++) {
      const on = q.team === t && (m.phase === 'play' || m.phase === 'kickoff');
      for (let i = 0; i < 5; i++) {
        const x = (t === leftTeam() ? 378 : 762) + i * 35;
        const r = q.m[t][from + i];
        ctx.beginPath();
        ctx.arc(x, 87, 10, 0, TAU);
        ctx.fillStyle = r === 1 ? '#37d67a' : r === 0 ? '#ff4b4b' : 'rgba(255,255,255,0.14)';
        ctx.fill();
        if (on && from + i === q.m[t].length) {
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#ffe600';
          ctx.stroke();
        }
        if (r !== undefined) txt(ctx, r ? '✓' : '✕', x, 88, 14, '#111111', { stroke: false, font: 'Arial, sans-serif' });
      }
    }
    txt(ctx, q.n[leftTeam()] + ' - ' + q.n[1 - leftTeam()], 640, 88, 24, '#ffe600', { stroke: false });
  }

  // The card between normal time, the halves of extra time and the shootout.
  function drawBreak(ctx, m) {
    const half = Math.round((m.duration * FS.Match.ET.part) / 2);
    const tl = leftTeam();
    const tr = 1 - tl;
    const ht = m.brk === 'ht';
    const left = Math.ceil(m.clock);
    const lines = {
      ht: ['HALF TIME', (FS.VIEW.swap ? 'You change ends.  ' : '') + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' to play. Everyone gets their breath back.'],
      extra: ['EXTRA TIME', 'Two halves of ' + half + ' seconds. Every goal counts.'],
      half: ['HALF TIME', 'Catch your breath. ' + half + ' seconds to go.'],
      pens: ['PENALTIES', '5 seconds to score: shoot before the keeper gets to you. Best of 5, then sudden death.'],
    }[m.brk];
    if (!lines) return;
    const k = FS.easeOutBack(Math.min(1, (FS.Match.ET.card[m.brk] - m.phaseT) / 0.35));
    ctx.fillStyle = 'rgba(8,6,16,0.6)';
    ctx.fillRect(0, 0, FS.W, FS.H);
    ctx.save();
    ctx.translate(640, ht ? 214 : 320);
    ctx.scale(k, k);
    txt(ctx, lines[0], 0, 0, 110, '#ffe600', { italic: true });
    ctx.restore();
    let y = ht ? 306 : 412;
    txt(ctx, m.teams[tl].def.name + '  ' + m.score[tl] + ' - ' + m.score[tr] + '  ' + m.teams[tr].def.name, 640, y, 36, '#ffffff', { italic: true });
    if (ht) {
      // The first half in numbers.
      const A = m.stats[tl];
      const B = m.stats[tr];
      const rows = [['SHOTS', A.shots, B.shots], ['SAVES', A.saves, B.saves], ['STEALS', A.steals, B.steals], ['FIGHTS WON', A.fights, B.fights], ['CARDS', A.yellow + A.red, B.yellow + B.red]];
      ctx.fillStyle = 'rgba(10,10,18,0.78)';
      rr(ctx, 440, 338, 400, 30 * rows.length + 16, 12);
      ctx.fill();
      rows.forEach((r, i) => {
        const ry = 362 + i * 30;
        txt(ctx, String(r[1]), 500, ry, 24, r[1] > r[2] ? '#ffe600' : '#ffffff', { stroke: false });
        txt(ctx, r[0], 640, ry, 16, 'rgba(255,255,255,0.65)', { stroke: false });
        txt(ctx, String(r[2]), 780, ry, 24, r[2] > r[1] ? '#ffe600' : '#ffffff', { stroke: false });
      });
      y = 338 + 30 * rows.length + 16 - 12;
    }
    txt(ctx, lines[1], 640, y + 48, 20, '#ffffff', { stroke: false, font: 'Arial, sans-serif' });
    txt(ctx, FS.Touch && FS.Touch.on ? 'tap to go on' : 'any button to go on', 640, y + 82, 15, 'rgba(255,255,255,0.6)', { stroke: false, font: 'Arial, sans-serif' });
  }

  function drawPhase(ctx, m) {
    if (m.phase === 'break') {
      drawBreak(ctx, m);
      return;
    }
    if (m.phase === 'miss' && m.pens) {
      const k = FS.easeOutBack(clamp((FS.Match.PEN.miss - m.phaseT) / 0.25, 0, 1));
      ctx.save();
      ctx.translate(640, 330);
      ctx.rotate(-0.05);
      ctx.scale(k, k);
      txt(ctx, m.pens.res, 0, 0, 110, '#ff5a3c', { italic: true });
      ctx.restore();
      return;
    }
    if (m.phase === 'kickoff' && m.first) {
      const n = Math.ceil(m.phaseT - 0.3);
      const k = (m.phaseT - 0.3) % 1;
      const s = n > 0 ? String(n) : 'VAMOS!';
      const sc = n > 0 ? 1 + k * 0.5 : 1.1;
      ctx.save();
      ctx.translate(640, 380);
      ctx.scale(sc, sc);
      txt(ctx, s, 0, 0, 130, n > 0 ? '#ffffff' : '#ffe600', { italic: true });
      ctx.restore();
      ctx.fillStyle = 'rgba(10,10,18,0.8)';
      rr(ctx, 440, 196, 400, 64, 12);
      ctx.fill();
      txt(ctx, m.venue.name, 640, 218, 28, '#ffffff', { stroke: false });
      txt(ctx, m.venue.sub + ' · ' + m.venue.surface, 640, 244, 14, 'rgba(255,255,255,0.75)', { stroke: false, font: 'Arial, sans-serif' });
    } else if (m.phase === 'goal' && m.goalInfo.star) {
      FS.StarFX.title(ctx, m);
    } else if (m.phase === 'goal') {
      const t = m.goalInfo.len - m.phaseT;
      const def = m.teams[m.goalInfo.team].def;
      const sc = FS.easeOutBack(Math.min(1, t / 0.35)) * (1 + Math.sin(t * 10) * 0.03);
      ctx.save();
      // Practice scores a lot of goals: a smaller shout, higher up.
      ctx.translate(640, m.prac ? 250 : 330);
      ctx.rotate(-0.05);
      ctx.scale(sc * (m.prac ? 0.5 : 1), sc * (m.prac ? 0.5 : 1));
      const str = m.goalInfo.own ? 'OWN GOAL!' : 'GOOOOOL!';
      txt(ctx, str, 6, 8, 150, '#111111', { italic: true, stroke: false });
      txt(ctx, str, 0, 0, 150, def.c1, { italic: true, lw: 16, stroke: def.c2 === def.c1 ? '#111111' : ink(def.c1) === '#111111' ? '#111111' : def.c2 });
      ctx.restore();
      if (t > 0.5 && !m.prac) txt(ctx, (m.goalInfo.own ? 'gift from ' : '') + m.goalInfo.name + '  ·  ' + def.full, 640, 440, 30, '#ffffff', { italic: true });
    } else if (m.phase === 'fulltime') {
      ctx.fillStyle = 'rgba(8,6,16,0.5)';
      ctx.fillRect(0, 0, FS.W, FS.H);
      txt(ctx, 'FULL TIME', 640, 330, 120, '#ffffff', { italic: true });
      const w = m.winner;
      txt(ctx, w < 0 ? 'DRAW' : m.teams[w].def.full + ' WIN' + (m.pens ? ' ' + Math.max(...m.pens.n) + '-' + Math.min(...m.pens.n) + ' ON PENALTIES!' : '!'), 640, 430, 40, w < 0 ? '#ffffff' : m.teams[w].def.c1, { italic: true });
    }
  }

  // ------------------------------------------------------------ the fight
  function burst(ctx, x, y, r, fill, stroke) {
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const rad = i % 2 ? r : r * 0.66;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad * 0.8;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  function bigFigure(ctx, p, m, x, y, sc, dir, pose, rot, ext) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(sc * dir, sc);
    figure(ctx, { look: p.look, kit: kitOf(p, m.teams[p.team].def), pose, t: m.time, seed: p.seed, gk: false, angry: pose !== 'cheer', ext, big: !!(m.prac && m.prac.heads) });
    ctx.restore();
  }
  function tugBar(ctx, f, ta, td, by) {
    const bx = 340;
    const bw = 600;
    const b = clamp(f.bar, 0, 1);
    ctx.fillStyle = '#ffffff';
    rr(ctx, bx - 6, by - 6, bw + 12, 46, 12);
    ctx.fill();
    ctx.fillStyle = td.c1;
    rr(ctx, bx, by, bw, 34, 8);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = ta.c1;
    ctx.fillRect(bx, by, bw * b, 34);
    ctx.restore();
    ctx.fillStyle = '#111111';
    ctx.fillRect(bx + bw * b - 3, by - 10, 6, 54);
    ctx.fillRect(bx + bw / 2 - 1, by, 2, 34);
  }

  // ---- the duel: a marker sweeping along a bar, one tap each.
  const MOVE_ICON = { punch: '🥊', block: '🛡️', dodge: '💨' };
  const GRADE = ['MISS', 'HIT', 'GOLD!'];
  const GRADE_COL = ['#ff8a7a', '#6dfc9a', '#ffe600'];

  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
  }

  // One timing bar. s: whose tap it shows; other: drawn as a second pin once both are in.
  function timingBar(ctx, f, s, x, y, w, h, color, other, otherCol) {
    const at = (t) => x + clamp(t / f.sweep, 0, 1) * w;
    ctx.fillStyle = '#ffffff';
    rr(ctx, x - 5, y - 5, w + 10, h + 10, 12);
    ctx.fill();
    ctx.fillStyle = '#1b1b28';
    rr(ctx, x, y, w, h, 8);
    ctx.fill();
    // The zone: green with stripes, gold with a star, so it reads without colour.
    const g0 = at(f.mid - f.green);
    const g1 = at(f.mid + f.green);
    ctx.fillStyle = '#2fc85f';
    ctx.fillRect(g0, y, g1 - g0, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(g0, y, g1 - g0, h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let q = g0 - h; q < g1; q += 14) {
      ctx.moveTo(q, y + h);
      ctx.lineTo(q + h, y);
    }
    ctx.stroke();
    ctx.restore();
    const o0 = at(f.mid - f.gold);
    const o1 = at(f.mid + f.gold);
    ctx.fillStyle = '#ffd60a';
    ctx.fillRect(o0, y - 5, o1 - o0, h + 10);
    ctx.fillStyle = '#7a1016';
    star(ctx, (o0 + o1) / 2, y + h / 2, Math.min(h * 0.32, (o1 - o0) * 0.48));
    const pin = (t, c, top) => {
      const px = at(t);
      ctx.fillStyle = c;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.rect(px - 5, y - 12, 10, h + 24);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      const ty = top ? y - 12 : y + h + 12;
      const d = top ? -14 : 14;
      ctx.moveTo(px, ty);
      ctx.lineTo(px - 12, ty + d);
      ctx.lineTo(px + 12, ty + d);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    if (f.res && other && other.at !== null) pin(other.at, otherCol, false);
    if (s.at !== null) pin(s.at, color, true);
    else if (!f.res) pin(Math.max(0, f.rt), '#ffffff', true);
  }

  function duelText(f, A, D) {
    const r = f.res;
    if (r.side < 0) return [r.why === 'even' ? 'DEAD EVEN!' : 'BOTH MISS!', '#ffffff'];
    const w = f.sides[r.side];
    const l = f.sides[1 - r.side];
    const name = (r.side ? D : A).name.toUpperCase();
    if (r.ko) return ['KNOCKOUT!', '#ffe600'];
    if (r.why === 'move') return [w.move.toUpperCase() + ' BEATS ' + l.move.toUpperCase() + '!', '#ffe600'];
    if (r.why === 'closer') return [name + ' WAS CLOSER!', '#ffffff'];
    if (r.why === 'gold') return [name + ' HITS GOLD!', '#ffe600'];
    return [name + ' LANDS IT!', '#6dfc9a'];
  }

  function drawDuel(ctx, m, A, D, ta, td) {
    const f = m.fight;
    const T = m.time;
    const DU = FS.Match.DUEL;
    const res = f.res;
    const sides = [[A, f.sides[0], 1], [D, f.sides[1], -1]];
    // The two fighters circle, then the winner's shot lands.
    const hit = res ? Math.sin(Math.min(1, res.t / 0.4) * Math.PI) : 0;
    const order = res && res.side === 0 ? [1, 0] : [0, 1];
    for (const i of order) {
      const [p, s, dir] = sides[i];
      let x = 640 - dir * (150 + Math.sin(T * 3 + i) * 8);
      let y = 530;
      let rot = 0;
      let pose = 'guard';
      if (res && res.side >= 0) {
        if (res.side === i) {
          x += dir * 70 * hit;
          pose = res.t < 0.42 ? 'punch' : 'guard';
        } else {
          x -= dir * 60 * hit;
          y -= 24 * hit;
          rot = -dir * 0.4 * hit;
        }
      } else if (res) {
        x += dir * 30 * hit;
        pose = res.t < 0.42 ? 'punch' : 'guard';
      }
      bigFigure(ctx, p, m, x, y, 3.9, dir, pose, rot, pose === 'punch');
      const team = m.teams[p.team];
      if (m.room) {
        const q = fighter(m, i);
        if (!res) txt(ctx, !q ? 'CPU' : q.i === m.net.seat ? 'YOU ▼' : q.name + ' ▼', x, 156, 30, q ? seatCol(q) : '#c9c9d6', { italic: true });
      } else {
        const me = m.net ? p.team === m.net.side : team.human === 0 && m.teams[1 - p.team].human === null;
        if (me && !res) txt(ctx, 'YOU ▼', x, 156, 30, PCOL[team.human], { italic: true });
      }
      if (res && s.move) {
        ctx.fillStyle = 'rgba(10,10,18,0.85)';
        ctx.beginPath();
        ctx.arc(640 - dir * 370, 330, 62, 0, TAU);
        ctx.fill();
        emoji(ctx, MOVE_ICON[s.move], 640 - dir * 370, 322, 62);
        txt(ctx, s.move.toUpperCase(), 640 - dir * 370, 408, 26, '#ffffff', { italic: true });
      }
    }
    for (const q of f.pops) {
      const k = q.t / 0.55;
      const sc = FS.easeOutBack(Math.min(1, k / 0.3));
      ctx.globalAlpha = k > 0.7 ? Math.max(0, (1 - k) / 0.3) : 1;
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.rot);
      ctx.scale(sc, sc);
      burst(ctx, 0, 0, 92, q.c, '#111111');
      txt(ctx, q.txt, 0, 2, 42, '#d4202a', { italic: true, stroke: '#ffffff', lw: 5 });
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Top strip: who is winning.
    txt(ctx, m.prac ? 'PRACTICE FIGHT  ·  NOBODY SITS OUT' : 'LOSER SITS ' + FS.Match.BIN_TIME + 's  ·  WINNER GETS A YELLOW', 640, 24, 20, m.prac ? '#6dfc9a' : '#ffffff', { stroke: false });
    tugBar(ctx, f, ta, td, 62);
    for (let i = 0; i < DU.sweep.length; i++) {
      ctx.fillStyle = i <= f.round ? '#ffe600' : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.arc(640 + (i - 1) * 30, 118, 7, 0, TAU);
      ctx.fill();
    }
    if (res) {
      const [line, col] = duelText(f, A, D);
      const sc = FS.easeOutBack(Math.min(1, res.t / 0.2));
      ctx.save();
      ctx.translate(640, 180);
      ctx.scale(sc, sc);
      txt(ctx, line, 0, 0, 56, col, { italic: true, lw: 9 });
      ctx.restore();
    } else if (f.rt < 0) {
      txt(ctx, f.round === DU.sweep.length - 1 ? 'LAST ONE!' : f.round ? 'FASTER!' : 'READY...', 640, 180, 48, '#ffffff', { italic: true, lw: 8 });
    }

    // Bottom strip: one big bar for a single player, one each for two.
    const col = (p) => (m.teams[p.team].human === null ? '#c9c9d6' : PCOL[m.teams[p.team].human]);
    const result = (s) => {
      if (s.at === null) return ['TOO SLOW', GRADE_COL[0]];
      if (s.grade) return [GRADE[s.grade], GRADE_COL[s.grade]];
      return [s.off < 0 ? 'MISS: EARLY' : 'MISS: LATE', GRADE_COL[0]];
    };
    // In the family room a fighter gets the big bar; everybody else watches both.
    const fi = m.room ? f.seats.indexOf(m.net.seat) : -1;
    const you = m.room && m.net.seat >= 0 && fi >= 0;
    if (m.room && !you) return watchDuel(ctx, m, sides, result);
    // Online, only the player on this device gets the big bar.
    const people = m.room ? [sides[fi]] : sides.filter((q) => (m.net ? q[0].team === m.net.side : m.teams[q[0].team].human !== null));
    if (people.length === 1) {
      const me = people[0];
      const cpu = sides.find((q) => q !== me);
      // Who is on the other side, and in which colour.
      const them = m.room ? fighter(m, 1 - fi) : null;
      const theirName = m.room ? (them ? them.name : 'CPU') : m.net ? 'FRIEND' : 'CPU';
      const myCol = m.room ? seatCol(m.seats[m.net.seat]) : col(me[0]);
      const theirCol = m.room ? (them ? seatCol(them) : '#c9c9d6') : m.net ? col(cpu[0]) : '#c9c9d6';
      timingBar(ctx, f, me[1], 250, 616, 780, 48, myCol, cpu[1], theirCol);
      const dev = m.net ? 0 : m.teams[me[0].team].human;
      const touch = dev === 0 && FS.Touch && FS.Touch.on;
      if (res) {
        const a = result(me[1]);
        const b = result(cpu[1]);
        txt(ctx, 'YOU: ' + a[0], 250, 698, 30, a[1], { italic: true, align: 'left' });
        txt(ctx, theirName + ': ' + b[0], 1030, 698, 30, b[1], { italic: true, align: 'right' });
      } else {
        const done = me[1].at !== null || me[1].out;
        const waits = m.room ? them && 'WAITING FOR ' + them.name : m.net && 'WAITING FOR YOUR FRIEND';
        let hint = done ? (waits && f.rt > f.sweep ? waits : 'LOCKED IN') : f.kind === 'moves' ? moveKeys(dev, touch) : touch ? 'TAP ON THE GOLD ★' : 'PRESS ' + (FS.Input.hasPad[dev] ? 'ANY BUTTON' : 'J / K / L') + ' ON THE GOLD ★';
        if (f.kind === 'moves' && !done && !m.net && m.diffKey !== 'hard') hint += '   ·   ' + cpu[0].name.toUpperCase() + ' LOVES TO ' + FS.Match.favMove(cpu[0]).toUpperCase();
        txt(ctx, hint, 640, 698, 24, '#ffffff', { italic: true });
      }
      return;
    }
    // Two people on one keyboard: P1 on top. CPU against CPU looks the same.
    const rows = people.length === 2 && m.teams[A.team].human === 1 ? [sides[1], sides[0]] : sides;
    rows.forEach((q, i) => {
      const [p, s] = q;
      const y = 612 + i * 62;
      const hu = m.teams[p.team].human;
      timingBar(ctx, f, s, 330, y, 620, 32, hu === null ? m.teams[p.team].def.c1 : PCOL[hu]);
      txt(ctx, hu === null ? 'CPU' : 'P' + (hu + 1) + '  ' + p.name.toUpperCase(), 312, y + 17, 22, hu === null ? '#ffffff' : PCOL[hu], { italic: true, align: 'right' });
      let side = ['', '#ffffff'];
      if (res) side = result(s);
      else if (s.at !== null) side = ['LOCKED IN', '#ffffff'];
      else if (hu !== null) side = [f.kind === 'moves' ? moveKeys(hu, false) : FS.Input.hasPad[hu] ? 'ANY BUTTON' : hu === 0 ? 'J / K / L' : ',  .  /', '#ffffff'];
      txt(ctx, side[0], 970, y + 17, f.kind === 'moves' && !res && s.at === null ? 15 : 22, side[1], { italic: true, align: 'left' });
    });
  }
  // The person fighting on side 0 or 1 of a family fight, or null for the computer.
  function fighter(m, i) {
    const k = m.fight.seats ? m.fight.seats[i] : null;
    return k === null || k === undefined ? null : m.seats[k] || null;
  }
  // Watching a family fight: both bars, with names.
  function watchDuel(ctx, m, sides, result) {
    const f = m.fight;
    sides.forEach((q, i) => {
      const [p, s] = q;
      const y = 612 + i * 62;
      const who = fighter(m, i);
      const c = who ? seatCol(who) : '#c9c9d6';
      timingBar(ctx, f, s, 330, y, 620, 32, who ? c : m.teams[p.team].def.c1);
      txt(ctx, who ? who.name : 'CPU', 312, y + 17, 26, c, { italic: true, align: 'right' });
      let side = ['', '#ffffff'];
      if (f.res) side = result(s);
      else if (s.at !== null || s.out) side = ['LOCKED IN', '#ffffff'];
      txt(ctx, side[0], 970, y + 17, 22, side[1], { italic: true, align: 'left' });
    });
  }

  function moveKeys(dev, touch) {
    if (touch) return 'PICK A MOVE ON THE GOLD ★';
    const k = FS.Input.hasPad[dev] ? ['X', 'Y', 'B'] : dev === 0 ? ['J', 'K', 'L'] : ['[ , ]', '[ . ]', '[ / ]'];
    return k[0] + ' DODGE   ' + k[1] + ' BLOCK   ' + k[2] + ' PUNCH';
  }

  function drawFight(ctx, m) {
    const f = m.fight;
    const A = f.a;
    const D = f.d;
    const ta = m.teams[A.team].def;
    const td = m.teams[D.team].def;
    const T = m.time;
    ctx.fillStyle = 'rgba(8,6,16,0.74)';
    ctx.fillRect(0, 0, FS.W, FS.H);
    // Split-screen colour slabs.
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = ta.c1;
    ctx.beginPath();
    ctx.moveTo(0, 130);
    ctx.lineTo(690, 130);
    ctx.lineTo(590, 590);
    ctx.lineTo(0, 590);
    ctx.fill();
    ctx.fillStyle = td.c1;
    ctx.beginPath();
    ctx.moveTo(1280, 130);
    ctx.lineTo(690, 130);
    ctx.lineTo(590, 590);
    ctx.lineTo(1280, 590);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 16;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 130, 1280, 460);
    ctx.clip();
    ctx.beginPath();
    for (let i = -6; i < 30; i++) {
      const sx = i * 70 + ((T * 220) % 70);
      ctx.moveTo(sx, 130);
      ctx.lineTo(sx - 100, 590);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(690, 130);
    ctx.lineTo(590, 590);
    ctx.stroke();
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, 1280, 130);
    ctx.fillRect(0, 590, 1280, 130);

    const nameTag = (p, def, x, align) => {
      txt(ctx, p.name.toUpperCase(), x, 556, 40, ink(def.c1) === '#111111' ? '#111111' : '#ffffff', { italic: true, align, stroke: ink(def.c1) === '#111111' ? '#ffffff' : '#111111', lw: 5 });
    };

    if (f.phase === 'intro') {
      const e = FS.easeOutBack(Math.min(1, f.t / 0.45));
      bigFigure(ctx, A, m, lerp(-220, 400, e), 540, 4.2, 1, 'guard');
      bigFigure(ctx, D, m, lerp(1500, 880, e), 540, 4.2, -1, 'guard');
      nameTag(A, ta, 40, 'left');
      nameTag(D, td, 1240, 'right');
      if (m.room) {
        [0, 1].forEach((i) => {
          const q = fighter(m, i);
          if (q) txt(ctx, q.i === m.net.seat ? 'YOU' : q.name, i ? 1240 : 40, 506, 44, seatCol(q), { italic: true, align: i ? 'right' : 'left', lw: 7 });
        });
      }
      const sc = FS.easeOutBack(Math.min(1, f.t / 0.3)) * (1 + Math.sin(T * 14) * 0.04);
      ctx.save();
      ctx.translate(640, 68);
      ctx.scale(sc, sc);
      txt(ctx, '¡PELEA!  FIGHT!', 0, 0, 84, '#ffe600', { italic: true, stroke: '#d4202a', lw: 12 });
      ctx.restore();
      if (f.t > 0.35) {
        burst(ctx, 640, 360, 90, '#ffffff', '#111111');
        txt(ctx, 'VS', 640, 362, 80, '#d4202a', { italic: true });
      }
      return;
    }

    if (f.phase === 'duel') {
      nameTag(A, ta, 40, 'left');
      nameTag(D, td, 1240, 'right');
      drawDuel(ctx, m, A, D, ta, td);
      return;
    }

    // Outro: winner, flying loser, card.
    const redAt = 0.6;
    const w = f.winner;
    const l = f.loser;
    const wd = m.teams[w.team].def;
    const wLeft = w === A;
    const e = Math.min(1, f.t / 1.1);
    const hop = Math.abs(Math.sin(T * 9)) * 20;
    bigFigure(ctx, w, m, wLeft ? 380 : 900, 548 - hop, 4.6, wLeft ? 1 : -1, 'cheer');
    const lx = wLeft ? lerp(700, 1420, e) : lerp(580, -140, e);
    const ly = 420 - Math.sin(e * Math.PI) * 260;
    bigFigure(ctx, l, m, lx, ly, 3, wLeft ? -1 : 1, 'down', f.t * 9 * (wLeft ? 1 : -1));
    const hero = m.room ? fighter(m, wLeft ? 0 : 1) : null;
    txt(ctx, (hero ? hero.name + (hero.i === m.net.seat ? ' (YOU)' : '') : w.name.toUpperCase()) + ' WINS!', 640, 66, 74, wd.c1, { italic: true, lw: 10, stroke: ink(wd.c1) === '#111111' ? '#111111' : '#ffffff' });
    const cs = FS.easeOutBack(clamp((f.t - 0.25) / 0.35, 0, 1));
    if (cs > 0 && !f.free) {
      const cardX = wLeft ? 610 : 670;
      ctx.save();
      ctx.translate(cardX, 300);
      ctx.rotate(-0.16 + Math.sin(T * 5) * 0.04);
      ctx.scale(cs, cs);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      rr(ctx, -44, -62, 104, 150, 10);
      ctx.fill();
      ctx.fillStyle = '#ffe100';
      rr(ctx, -52, -72, 104, 150, 10);
      ctx.fill();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 5;
      ctx.stroke();
      if (f.red && f.t > redAt) {
        ctx.fillStyle = '#e01e2b';
        ctx.translate(34, 14);
        ctx.rotate(0.3);
        rr(ctx, -52, -72, 104, 150, 10);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    if (f.t > 0.45) {
      const line1 = f.red && f.t > redAt ? '2nd YELLOW = RED!  ' + w.name + ' sits ' + FS.Match.RED_TIME + 's too' : f.free ? 'THE REF SAW NOTHING...' : 'YELLOW CARD  →  ' + w.name;
      txt(ctx, line1, 640, 632, 34, f.red && f.t > redAt ? '#ff5a5a' : '#ffe100', { italic: true });
      const line2 = f.binned ? l.name + '  →  ' + FS.Match.BIN_TIME + 's IN THE SIN BIN' : m.prac ? l.name + ' is out cold. No sin bin in practice.' : l.name + ' is out cold (bench is full)';
      txt(ctx, line2, 640, 676, 26, '#ffffff', { italic: true });
    }
  }

  // ------------------------------------------------------------ frame
  R.match = function (ctx, m, opts) {
    opts = opts || {};
    FS.setPitch(m.size);
    ctx.drawImage(FS.Venues.get(m.venueKey), 0, 0, FS.W, FS.H);
    ctx.save();
    if (m.shake > 0) ctx.translate((Math.random() - 0.5) * m.shake, (Math.random() - 0.5) * m.shake);
    drawCrowd(ctx, m);
    const slow = m.stars && m.warper();
    if (slow) {
      // Time has slowed down for everybody but her.
      ctx.fillStyle = 'rgba(30,60,190,' + (0.3 + 0.06 * Math.sin(m.time * 5)).toFixed(3) + ')';
      ctx.fillRect(-20, -20, FS.W + 40, FS.H + 40);
    }
    drawGoal(ctx, m, 0, false);
    drawGoal(ctx, m, 1, false);
    drawKeeperZone(ctx, m);
    drawRings(ctx, m);
    if (m.mvs) FS.Moves.FX.under(ctx, m);
    // A chapter may paint on its own match: m.paint = { under, over, hud }. js/chapters/paris-hud.js
    const paint = !opts.replay && !opts.attract && m.paint;
    if (paint) paint.under(ctx, m);
    if (m.prac && m.prac.tgt && !opts.attract) drawTarget(ctx, m);

    const list = [];
    for (const p of m.players) if (p.state !== 'bin') list.push({ y: p.y, f: () => drawPlayer(ctx, p, m) });
    for (const q of m.peels) list.push({ y: q.y - 6, f: () => drawPeel(ctx, q, m) });
    if (m.dog) list.push({ y: m.dog.y, f: () => drawDog(ctx, m.dog, m) });
    for (const it of m.items) list.push({ y: it.y, f: () => drawItem(ctx, it, m) });
    list.push({ y: m.ball.y + 1, f: () => drawBall(ctx, m) });
    for (const t of m.throws) list.push({ y: t.y + 2, f: () => drawThrow(ctx, m, t) });
    // A Legend's SUPER SHOT carries his icon.
    if (m.shotBy) list.push({ y: m.ball.y + 2, f: () => drawThrow(ctx, m, { x: m.ball.x, y: m.ball.y, z: m.ball.z + 8, vx: m.ball.vx, vy: m.ball.vy, big: m.shotBy.sig.w.size + 1, icon: m.shotBy.sig.w.icon, color: m.shotBy.sig.w.color }) });
    const copies = [];
    if (m.trip) {
      const src = m.trip.p;
      // Her own side sees through the copies.
      const faint = (f) => () => {
        ctx.globalAlpha = inOnIt(m, src) ? 0.5 : 1;
        f();
        ctx.globalAlpha = 1;
      };
      for (const c of m.clones()) {
        const q = Object.assign(Object.create(src), { x: c.x, y: c.y });
        copies.push(q);
        list.push({ y: c.y, f: faint(() => drawPlayer(ctx, q, m, src)) });
      }
      for (const c of m.fakeBalls()) {
        const q = Object.assign(Object.create(m.ball), c);
        list.push({ y: c.y + 1, f: faint(() => drawBall(ctx, m, q)) });
      }
    }
    list.push({ y: m.goal(0).y1, f: () => drawGoal(ctx, m, 0, true) });
    list.push({ y: m.goal(1).y1, f: () => drawGoal(ctx, m, 1, true) });
    list.sort((a, b) => a.y - b.y);
    tags = [];
    for (const d of list) d.f();
    drawParts(ctx, m);
    if (m.mvs && !opts.attract) FS.Moves.FX.over(ctx, m);
    if (m.room && !opts.attract && !m.fight && !m.magic) drawTags(ctx, m);
    if (!opts.attract && !m.fight) for (const p of m.players.concat(copies.length && !inOnIt(m, m.trip.p) ? copies : [])) if (p.charging) drawShot(ctx, m, p);
    if (paint) paint.over(ctx, m);
    drawTexts(ctx, m);
    if (m.career && FS.PersonaFX && !opts.attract && !opts.replay && !m.fight && !m.magic) FS.PersonaFX.draw(ctx, m, pr);
    if (!opts.attract) drawThrowMark(ctx, m);
    ctx.restore();
    if (opts.replay) return; // the replay draws only the pitch, then its own frame

    if (m.stars) FS.StarFX.show(ctx, m);
    if (!opts.attract) drawPhase(ctx, m);
    if (m.career && FS.PersonaFX && !opts.attract) FS.PersonaFX.entrance(ctx, m);
    if (m.magic) FS.drawMagic(ctx, m);
    else if (m.fight) drawFight(ctx, m);
    else {
      drawHUD(ctx, m, opts);
      if (paint) paint.hud(ctx, m);
    }
    if (m.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (m.flash * 0.8).toFixed(3) + ')';
      ctx.fillRect(0, 0, FS.W, FS.H);
    }
  };
})();
