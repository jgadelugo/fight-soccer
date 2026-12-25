'use strict';
// Fight Soccer — what a star draft match adds to the screen: the star meters, the
// glow of a special move and the fireworks after a goal scored with one.
(function () {
  const FS = window.FS;
  const R = FS.Render;
  const txt = R.txt;
  const rr = R.rr;
  const clamp = FS.clamp;
  const TAU = FS.TAU;
  const FX = (FS.StarFX = {});
  const COLS = ['#ffe94a', '#ff5a3c', '#7fe9ff', '#ff7ad9', '#6dfc9a', '#ffffff', '#c79bff'];

  // Under each team's name on the scoreboard. Full: it pulses and names the move.
  FX.meters = function (ctx, m) {
    for (let t = 0; t < 2; t++) {
      const x = t === FS.Render.leftTeam() ? 351 : 749; // under that team's name
      const y = 73;
      const w = 180;
      const full = m.meter[t] >= 1;
      const pulse = 0.5 + 0.5 * Math.sin(m.time * 9);
      ctx.fillStyle = 'rgba(10,10,18,0.88)';
      rr(ctx, x - 4, y - 3, w + 8, 24, 8);
      ctx.fill();
      if (full) {
        ctx.strokeStyle = 'rgba(255,233,74,' + (0.45 + pulse * 0.55) + ')';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      rr(ctx, x, y + 1, w, 16, 5);
      ctx.fill();
      const k = clamp(m.meter[t], 0, 1);
      if (k > 0.02) {
        const gr = ctx.createLinearGradient(x, 0, x + w, 0);
        gr.addColorStop(0, '#ff7a1f');
        gr.addColorStop(1, '#ffe94a');
        ctx.fillStyle = gr;
        const fw = Math.max(8, w * k);
        rr(ctx, t === 0 ? x : x + w - fw, y + 1, fw, 16, 5);
        ctx.fill();
      }
      // In a family match, your own team's meter names your own player's move.
      const own = m.room && m.net.side === t && m.seats[m.net.seat];
      const c = own ? own.ctrl : m.teams[t].ctrl;
      // A switched move says why it cannot go off just now.
      const why = full && c && c.sig && c.sig.mv && c.sig.k === 'move' && c.sig.when !== 'auto' ? FS.Moves.ready(m, c) : '';
      const label = !full ? '★ STAR METER' : why && why !== 'Busy' ? why : c && c.sig ? '★ ' + c.sig.name : '★ STAR POWER';
      txt(ctx, label, x + w / 2, y + 10, 13, full ? '#111111' : '#ffffff', full ? { stroke: false } : { lw: 3 });
    }
  };

  // Golden light round a player whose special is running or winding up.
  FX.aura = function (ctx, p, x, y, s) {
    if (p.eff.star <= 0 && p.trick !== 5) return;
    const gr = ctx.createRadialGradient(x, y - 40 * s, 6, x, y - 40 * s, 72 * s);
    // A Legend glows in his power's colour.
    if (p.sig.w) {
      gr.addColorStop(0, p.sig.w.color + 'd0');
      gr.addColorStop(0.55, p.sig.w.color + '66');
      gr.addColorStop(1, p.sig.w.color + '00');
      ctx.fillStyle = gr;
      ctx.fillRect(x - 75 * s, y - 115 * s, 150 * s, 150 * s);
      return;
    }
    gr.addColorStop(0, 'rgba(255,240,130,0.75)');
    gr.addColorStop(0.5, 'rgba(255,190,40,0.35)');
    gr.addColorStop(1, 'rgba(255,160,20,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x - 75 * s, y - 115 * s, 150 * s, 150 * s);
  };

  // ---------------------------------------------------------------- fireworks
  // Worked out from the clock alone, so both online screens show the same ones
  // and nothing about them has to be sent.
  const EVERY = 0.1;
  const RISE = 0.45;
  const LIFE = 1.5;
  function burst(seed, i) {
    const r = FS.rng(seed * 131 + i * 17 + 5);
    // Alternate sides so the middle, with the big letters, stays readable.
    const x = i % 3 === 2 ? 430 + r() * 420 : i % 3 === 0 ? 70 + r() * 360 : 850 + r() * 360;
    return { x, y: 100 + r() * 380, x0: x + (r() - 0.5) * 160, c: COLS[Math.floor(r() * COLS.length)], c2: COLS[Math.floor(r() * COLS.length)], n: 24 + Math.floor(r() * 14), v: 240 + r() * 220, kind: Math.floor(r() * 3), a: r() * TAU };
  }
  function drawBurst(ctx, f, t) {
    if (t < RISE) {
      // the rocket
      const u = FS.easeOutCubic(t / RISE);
      const x = f.x0 + (f.x - f.x0) * u;
      const y = 720 + (f.y - 720) * u;
      ctx.strokeStyle = '#ffe9a0';
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (f.x - f.x0) * 0.06, y + 46 * (1 - u) + 10);
      ctx.stroke();
      return;
    }
    const q = t - RISE;
    const k = q / LIFE;
    if (k >= 1) return;
    if (q < 0.12) {
      ctx.globalAlpha = 1 - q / 0.12;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 46, 0, TAU);
      ctx.fill();
    }
    const at = (s, ang, v) => {
      const d = (v * (1 - Math.exp(-3 * s))) / 1.6;
      return [f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d + 70 * s * s];
    };
    ctx.globalAlpha = Math.min(1, (1 - k) * 1.6);
    const rings = f.kind === 1 ? 2 : 1;
    for (let ring = 0; ring < rings; ring++) {
      const v = f.v * (ring ? 0.55 : 1);
      ctx.strokeStyle = ctx.fillStyle = ring ? f.c2 : f.c;
      ctx.lineWidth = 5.5 * (1 - k) + 1;
      ctx.beginPath();
      for (let i = 0; i < f.n; i++) {
        const ang = f.a + (i / f.n) * TAU;
        const vv = f.kind === 2 ? v * (i % 2 ? 0.55 : 1) : v; // kind 2 is a star shape
        const p1 = at(q, ang, vv);
        const p0 = at(Math.max(0, q - 0.14), ang, vv);
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
      }
      ctx.stroke();
      for (let i = 0; i < f.n; i++) {
        // twinkle as they die
        if (k > 0.45 && (i + Math.floor(q * 22)) % 3 === 0) continue;
        const ang = f.a + (i / f.n) * TAU;
        const p1 = at(q, ang, f.kind === 2 ? v * (i % 2 ? 0.55 : 1) : v);
        const s = 7.5 * (1 - k * 0.6);
        ctx.fillRect(p1[0] - s / 2, p1[1] - s / 2, s, s);
      }
    }
  }

  let showKey = '';
  let showAt = 0;
  let banged = 0;
  FX.show = function (ctx, m) {
    const gi = m.goalInfo;
    if (m.phase !== 'goal' || !gi || !gi.star) {
      showKey = '';
      return;
    }
    const key = m.score.join('-') + gi.star;
    if (key !== showKey) {
      showKey = key;
      showAt = m.time;
      banged = 0;
    }
    const t = Math.max(0, m.time - showAt);
    const stop = gi.len - 1.6; // last launch, so the sky clears before kick-off
    ctx.save();
    ctx.fillStyle = 'rgba(4,2,20,' + Math.min(0.55, t * 1.6) + ')';
    ctx.fillRect(0, 0, FS.W, FS.H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const seed = 1 + m.score[0] * 31 + m.score[1] * 7;
    const upTo = Math.floor(Math.min(t, stop) / EVERY);
    for (let i = Math.max(0, Math.floor((t - RISE - LIFE) / EVERY)); i <= upTo; i++) drawBurst(ctx, burst(seed, i), t - i * EVERY);
    ctx.restore();
    const due = Math.floor((Math.min(t, stop + RISE) - RISE) / EVERY) + 1;
    if (due > banged) {
      banged = due;
      if (due % 3 === 1) FS.Audio.sfx('boom');
    }
  };
  // The big letters for a star goal, instead of the usual shout.
  FX.title = function (ctx, m) {
    const gi = m.goalInfo;
    const t = gi.len - m.phaseT;
    const def = m.teams[gi.team].def;
    const sc = FS.easeOutBack(clamp(t / 0.4, 0, 1)) * (1 + Math.sin(t * 9) * 0.035);
    ctx.save();
    ctx.translate(640, 330);
    ctx.rotate(-0.05);
    ctx.scale(sc, sc);
    txt(ctx, 'GOLAZO!!!', 6, 8, 138, '#d4202a', { italic: true, stroke: false });
    txt(ctx, 'GOLAZO!!!', 0, 0, 138, COLS[Math.floor(t * 8) % 3 === 0 ? 5 : 0], { italic: true, lw: 15, stroke: '#111111' });
    ctx.restore();
    if (t > 0.45) {
      txt(ctx, '★ ' + gi.star + ' ★', 640, 448, 50, '#7fe9ff', { italic: true, lw: 9 });
      txt(ctx, gi.name + '  ·  ' + def.full, 640, 504, 30, '#ffffff', { italic: true });
    }
  };

  // Lights up the SKILL button on a phone when a press would be a special.
  let lit = false;
  // p: the player this screen controls.
  FX.button = function (m, p) {
    const on = !!m && !!m.canSignature && m.canSignature(p);
    if (on !== lit) document.body.classList.toggle('starup', (lit = on));
  };
})();
