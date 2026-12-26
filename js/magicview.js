'use strict';
// Fight Soccer — HOCUS POCUS, Magic Juan's special, seen through his eyes: the
// goal ahead, a magic hoop to aim for, a bar for the power. The rules are in
// js/stars.js (startMagic); this only draws m.magic.
(function () {
  const FS = window.FS;
  const R = FS.Render;
  const txt = R.txt;
  const rr = R.rr;
  const clamp = FS.clamp;
  const lerp = FS.lerp;
  const TAU = FS.TAU;
  const GOOD = '#6dfc9a';
  const BAD = '#ff8a7a';
  const BAR = { x: 240, y: 632, w: 800, h: 46 };

  // The goal on the screen: smaller from far out. w is half its width.
  function goalBox(q) {
    const far = clamp((0.2 - q.tol / (q.tol > 0.2 ? FS.Match.MAGIC.wide : 1)) / 0.08, 0, 1);
    const w = lerp(330, 240, far);
    const y1 = lerp(500, 462, far);
    return { w, y0: y1 - w * 1.05, y1 };
  }

  function sky(ctx, m, T) {
    const g = ctx.createLinearGradient(0, 0, 0, 430);
    g.addColorStop(0, '#160a33');
    g.addColorStop(1, '#4b2380');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FS.W, 430);
    // the crowd, in the dark
    const r = FS.rng(77);
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 44; i++) {
        const x = i * 30 + r() * 14 + (row % 2) * 15;
        const y = 196 + row * 48 - Math.abs(Math.sin(T * 3 + r() * 9)) * 7;
        ctx.fillStyle = 'hsl(' + Math.floor(r() * 360) + ',45%,' + (18 + row * 5) + '%)';
        rr(ctx, x - 12, y + 10, 24, 40, 8);
        ctx.fill();
        ctx.fillStyle = FS.SKIN[Math.floor(r() * FS.SKIN.length)];
        ctx.globalAlpha = 0.45 + row * 0.08;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
  function ground(ctx, G) {
    const g = ctx.createLinearGradient(0, G.y1 - 40, 0, FS.H);
    g.addColorStop(0, '#2c6e4c');
    g.addColorStop(1, '#123524');
    ctx.fillStyle = g;
    ctx.fillRect(0, G.y1 - 40, FS.W, FS.H);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, G.y1);
    ctx.lineTo(FS.W, G.y1);
    ctx.moveTo(640 - G.w * 1.35, G.y1);
    ctx.lineTo(640 - G.w * 1.9, FS.H);
    ctx.moveTo(640 + G.w * 1.35, G.y1);
    ctx.lineTo(640 + G.w * 1.9, FS.H);
    ctx.stroke();
  }
  function frame(ctx, G) {
    const x0 = 640 - G.w;
    const x1 = 640 + G.w;
    ctx.fillStyle = 'rgba(8,6,20,0.45)';
    ctx.fillRect(x0, G.y0, G.w * 2, G.y1 - G.y0);
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 1; i < 18; i++) {
      const x = lerp(x0, x1, i / 18);
      ctx.moveTo(x, G.y0);
      ctx.lineTo(lerp(x, 640, 0.08), G.y1 - 14);
    }
    for (let i = 1; i < 9; i++) {
      const y = lerp(G.y0, G.y1 - 14, i / 9);
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
    }
    ctx.stroke();
    for (const [w, c] of [[17, '#111111'], [11, '#f6f6f6']]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, G.y1);
      ctx.lineTo(x0, G.y0);
      ctx.lineTo(x1, G.y0);
      ctx.lineTo(x1, G.y1);
      ctx.stroke();
    }
  }

  // Two rings and a spinning star: get the sight inside.
  function hoop(ctx, x, y, r, T, col) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r * 1.5);
    g.addColorStop(0, 'rgba(255,240,170,0.55)');
    g.addColorStop(1, 'rgba(199,155,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
    for (const [w, c] of [[13, '#111111'], [8, col]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = T * 2 + (i * TAU) / 6;
      txt(ctx, '★', x + Math.cos(a) * r, y + Math.sin(a) * r, 22, '#ffffff', { lw: 4 });
    }
  }
  function sight(ctx, x, y, G, col) {
    for (const [w, c] of [[11, '#111111'], [6, col]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x, G.y0 - 26);
      ctx.lineTo(x, y - 24);
      ctx.moveTo(x, y + 24);
      ctx.lineTo(x, G.y1 + 10);
      ctx.moveTo(x - 38, y);
      ctx.lineTo(x - 14, y);
      ctx.moveTo(x + 14, y);
      ctx.lineTo(x + 38, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, TAU);
      ctx.stroke();
    }
  }
  function ball(ctx, x, y, r, spin) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.clip();
    ctx.rotate(spin);
    ctx.fillStyle = '#1b1b22';
    for (let i = 0; i < 6; i++) {
      const a = (i / 5) * TAU;
      const d = i === 5 ? 0 : r * 0.92;
      ctx.beginPath();
      for (let j = 0; j < 5; j++) {
        const c = a + Math.PI + (j / 5) * TAU;
        ctx.lineTo(Math.cos(a) * d + Math.cos(c) * r * 0.34, Math.sin(a) * d + Math.sin(c) * r * 0.34);
      }
      ctx.fill();
    }
    ctx.restore();
  }
  // His own two white gloves, one with the wand.
  function hands(ctx, T, wave) {
    for (const s of [-1, 1]) {
      const x = 640 + s * 505;
      const y = 655 + Math.sin(T * 2.5 + s) * 8 - (s > 0 ? wave * 60 : 0);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-s * (0.35 + (s > 0 ? wave * 0.5 : 0)));
      ctx.fillStyle = '#15101f';
      rr(ctx, -46, 42, 92, 180, 14);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      if (s > 0) {
        ctx.fillStyle = '#111111';
        rr(ctx, -9, -170, 18, 190, 5);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        rr(ctx, -9, -170, 18, 36, 5);
        ctx.fill();
        ctx.stroke();
        txt(ctx, '★', 0, -196 + Math.sin(T * 9) * 4, 48, '#ffe94a', { lw: 6 });
      }
      ctx.fillStyle = '#ffffff';
      rr(ctx, -42, -8, 84, 62, 24);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        rr(ctx, -41 + i * 21, s > 0 ? -16 : -50, 19, s > 0 ? 42 : 60, 9);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function powerBar(ctx, q, k, col) {
    const { x, y, w, h } = BAR;
    ctx.fillStyle = '#ffffff';
    rr(ctx, x - 6, y - 6, w + 12, h + 12, 13);
    ctx.fill();
    ctx.fillStyle = '#1b1b28';
    rr(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.save();
    ctx.clip();
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#7a3dff');
    g.addColorStop(1, '#ff7ad9');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w * k, h);
    ctx.restore();
    ctx.fillStyle = 'rgba(47,200,95,0.85)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.rect(x + w * q.lo, y - 8, w * (q.hi - q.lo), h + 16);
    ctx.fill();
    ctx.stroke();
    txt(ctx, '★', x + (w * (q.lo + q.hi)) / 2, y + h / 2 + 1, 30, '#ffe94a', { lw: 5 });
    ctx.fillStyle = col;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.rect(x + w * k - 7, y - 16, 14, h + 32);
    ctx.fill();
    ctx.stroke();
  }

  // Who is shooting, and what they have to press on this device.
  function who(m, q) {
    const s = q.seat === null ? null : m.seats[q.seat];
    if (!s || s.away) return { me: false, name: q.p.name.toUpperCase() };
    if (m.net && !q.mine && s.i !== m.net.seat) return { me: false, name: (s.name || q.p.name).toUpperCase() };
    const dev = m.net ? 0 : m.teams[q.p.team].human || 0;
    return { me: true, key: dev === 0 && FS.Touch && FS.Touch.on ? 'TAP' : FS.Input.hasPad[dev] ? 'PRESS ANY BUTTON' : dev === 0 ? 'PRESS J / K / L' : 'PRESS  ,  .  /' };
  }

  FS.drawMagic = function (ctx, m) {
    const q = m.magic;
    const T = m.time + q.t;
    const M = FS.Match.MAGIC;
    const G = goalBox(q);
    const X = (u) => 640 + u * G.w;
    const aimY = lerp(G.y0, G.y1, 0.42);
    const both = q.ag === 1 && q.pg === 1;
    const out = q.phase === 'outro' ? clamp(q.t / 0.45, 0, 1) : 0;
    const u = q.u === null ? 0 : q.u;
    const W = who(m, q);
    ctx.fillStyle = '#4b2380';
    ctx.fillRect(-20, -20, FS.W + 40, FS.H + 40);
    sky(ctx, m, T);
    ground(ctx, G);
    frame(ctx, G);

    // The keeper on the line. A perfect trick leaves him going the wrong way.
    const k = m.players.find((p) => p.team !== q.p.team && p.role === 'gk');
    if (k) {
      const wrong = -Math.sign(q.tu);
      const to = q.phase !== 'outro' ? 0 : both ? wrong : q.ag || q.pg ? Math.sign(u || q.tu) * 0.8 : 0;
      ctx.save();
      ctx.translate(X(Math.sin(T * 1.7) * 0.06 + to * 0.45 * out), G.y1 - out * Math.abs(to) * 46);
      ctx.rotate(to * out * 1.15);
      const sc = G.w / 135;
      ctx.scale(to < 0 ? -sc : sc, sc);
      R.figure(ctx, { look: k.look, kit: R.kitOf(k, m.teams[k.team].def), pose: out && to ? 'dive' : 'guard', t: T, seed: k.seed, gk: true, angry: !both });
      ctx.restore();
    }

    if (q.phase !== 'intro') hoop(ctx, X(q.tu), aimY, q.tol * G.w, T, q.ag === 1 ? GOOD : q.ag === 0 ? BAD : '#ffe94a');
    if (q.phase === 'aim') {
      const at = q.hold ? u : FS.magicAim(q, q.rt);
      sight(ctx, X(at), aimY, G, q.hold ? (q.ag ? GOOD : BAD) : '#ffffff');
    } else if (q.phase === 'power') sight(ctx, X(u), aimY, G, q.ag ? GOOD : BAD);

    // The ball: at his feet, then off to where he aimed.
    const miss = q.phase === 'outro' && !q.ag && !q.pg;
    const bx = lerp(640, X(miss ? Math.sign(u || q.tu) * 1.5 : q.ag ? q.tu : u), out);
    const by = lerp(560, miss ? G.y0 - 70 : aimY, out) - Math.sin(out * Math.PI) * 50;
    if (out > 0 && both) {
      for (let i = 0; i < 10; i++) txt(ctx, '★', lerp(640, bx, i / 10), lerp(560, by, i / 10) + Math.sin(T * 20 + i) * 9, 16 + i * 2, i % 2 ? '#ffe94a' : '#c79bff', { lw: 3 });
    }
    ball(ctx, bx, by, lerp(54, 17, out), out * 14);
    hands(ctx, T, q.phase === 'outro' ? Math.sin(out * Math.PI) : 0);

    if (q.phase === 'intro') {
      const s = FS.easeOutBack(clamp(q.t / 0.35, 0, 1));
      txt(ctx, 'HOCUS POCUS!', 640, 270, 110 * s, '#ffe94a', { italic: true, lw: 16 });
      txt(ctx, W.me ? (q.p.sig.mv ? 'GRAND FINALE: TIGHTER, AND HE CAN SAVE IT' : 'GET BOTH RIGHT AND IT IS A GOAL') : W.name + ' IS SHOOTING', 640, 350, 34, '#ffffff', { italic: true, lw: 7 });
      return;
    }
    if (q.phase === 'outro') {
      const n = q.ag + q.pg;
      txt(ctx, n === 2 ? 'ABRACADABRA!' : n ? 'ALMOST MAGIC!' : 'THE TRICK WENT WRONG!', 640, 70, 70, n === 2 ? '#ffe94a' : n ? '#ffffff' : BAD, { italic: true, lw: 11 });
      return;
    }
    const aim = q.phase === 'aim';
    txt(ctx, (aim ? '1  AIM' : '2  POWER') + (W.me ? '' : '  ·  ' + W.name), 640, 42, 38, '#ffffff', { italic: true, lw: 7 });
    if (!aim) powerBar(ctx, q, q.hold && q.bar !== null ? q.bar : FS.magicBar(q, Math.min(q.rt, M.limit.power)), q.hold ? (q.pg ? GOOD : BAD) : '#ffffff');
    const right = aim ? q.ag : q.pg;
    let line = '';
    let col = '#ffffff';
    if (q.hold) {
      line = right ? 'PERFECT!' : (aim ? q.u : q.bar) === null ? 'TOO SLOW!' : 'MISSED IT!';
      col = right ? GOOD : BAD;
    } else if (q.rt < 0) line = 'READY...';
    else if (W.me) line = q.L && q.L.sent ? 'LOCKED IN' : W.key + (aim ? ' INSIDE THE HOOP ★' : ' ON THE GREEN ★');
    if (line) txt(ctx, line, 640, 92, q.hold ? 52 : 32, col, { italic: true, lw: 8 });
    // Time left for this tap.
    const left = clamp(1 - Math.max(0, q.rt) / M.limit[q.phase], 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(440, 8, 400, 7);
    ctx.fillStyle = left < 0.3 ? BAD : '#c79bff';
    ctx.fillRect(440, 8, 400 * left, 7);
  };
})();
