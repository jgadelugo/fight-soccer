'use strict';
// Fight Soccer — Rookie careers: how a rank looks. One source for the card, the profile, the
// results and training, so a rank is told apart the same way everywhere: its name (always from
// FS.CareerRules.rank), its icon, its colour and its own frame. Each one is richer than the last.
// docs/legends/wave-3b-interface.md
//   R.of(level)                      { id, tier 0..5, name, icon, color, ink, deep }
//   R.face(ctx, level, x, y, w, h)   the card's paper behind everything
//   R.frame(ctx, level, x, y, w, h, t)  the border, on top of everything. t: seconds
//   R.chip(ctx, level, x, y, o)      icon and name in a pill. Returns its width
//   R.crown(ctx, x, y, w)            the Legend's crown, centred on x, sitting on y
// Somebody who asked for less movement gets the same frames, standing still.
(function () {
  const FS = window.FS;
  const R = (FS.CareerRank = {});
  const TAU = Math.PI * 2;
  const LOUD = 'Impact, "Arial Black", "Helvetica Neue", sans-serif';

  // from: the first level of the rank. deep: what the card's paper is dyed with.
  const TIERS = [
    { id: 'rookie', from: 1, icon: '👟', color: '#4ee07a', ink: '#062a12', deep: '#1d3a2a' },
    { id: 'prospect', from: 3, icon: '🔷', color: '#58b4ff', ink: '#041c36', deep: '#17305c' },
    { id: 'rising', from: 5, icon: '🚀', color: '#c08bff', ink: '#22083f', deep: '#351b63' },
    { id: 'superstar', from: 7, icon: '⭐', color: '#ffd23a', ink: '#3a2600', deep: '#4a3608' },
    { id: 'elite', from: 9, icon: '🔥', color: '#ff6252', ink: '#2e0303', deep: '#55121a' },
    { id: 'legend', from: 10, icon: '👑', color: '#ffe9ff', ink: '#2a1050', deep: '#2f2a68' },
  ];
  const HOLO = ['#ff6fb5', '#ffd23a', '#7dffb0', '#58d8ff', '#b58bff'];
  R.tier = (level) => {
    let n = 0;
    while (n + 1 < TIERS.length && level >= TIERS[n + 1].from) n++;
    return n;
  };
  R.of = (level) => {
    const n = R.tier(level);
    return Object.assign({ tier: n, name: FS.CareerRules.rank(Math.max(1, level || 1)) }, TIERS[n]);
  };
  const still = () => !!(FS.PowerArt && FS.PowerArt.silent());

  // ---------------------------------------------------------------- paint, kept
  const kept = new WeakMap(); // per canvas: gradients made once
  // A gradient from 0,0: the caller moves the canvas to where it belongs.
  function grad(ctx, key, x1, y1, colors) {
    let all = kept.get(ctx);
    if (!all) kept.set(ctx, (all = new Map()));
    let g = all.get(key);
    if (!g) {
      g = ctx.createLinearGradient(0, 0, x1, y1);
      colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
      if (all.size > 200) all.clear();
      all.set(key, g);
    }
    return g;
  }
  const round = (ctx, x, y, w, h, r) => FS.Render.rr(ctx, x, y, w, h, r);
  function ring(ctx, x, y, w, h, r, color, lw) {
    round(ctx, x, y, w, h, r);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  // A four-pointed glint.
  function glint(ctx, x, y, r, color) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 - Math.PI / 2;
      const d = i % 2 ? r * 0.22 : r;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  R.glint = glint;
  // The place `p` pixels round the rim of a box, clockwise from the top left.
  function rim(p, x, y, w, h) {
    const all = 2 * (w + h);
    p = ((p % all) + all) % all;
    if (p < w) return [x + p, y, 0, 1]; // and the way inwards
    p -= w;
    if (p < h) return [x + w, y + p, -1, 0];
    p -= h;
    return p < w ? [x + w - p, y + h, 0, -1] : [x, y + h - (p - w), 1, 0];
  }
  // A slanted stripe of light across the card, kept inside it.
  function sheen(ctx, x, y, w, h, at, color) {
    const sx = x - h * 0.5 + at * (w + h);
    ctx.save();
    round(ctx, x, y, w, h, 14);
    ctx.clip();
    ctx.fillStyle = color;
    for (const [off, wide] of [[0, 0.16], [0.22, 0.05]]) {
      const a = sx + off * w;
      ctx.beginPath();
      ctx.moveTo(a, y + h);
      ctx.lineTo(a + h * 0.45, y);
      ctx.lineTo(a + h * 0.45 + wide * w, y);
      ctx.lineTo(a + wide * w, y + h);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- the paper
  R.face = function (ctx, level, x, y, w, h) {
    const q = R.of(level);
    ctx.save();
    ctx.translate(x, y);
    round(ctx, 0, 0, w, h, 14);
    ctx.fillStyle = grad(ctx, 'face' + q.tier + ':' + w + 'x' + h, w * 0.35, h, [q.deep, '#191630', '#120f22']);
    ctx.fill();
    if (q.tier === 0) {
      // A street print: dots fading down from the top right.
      ctx.fillStyle = 'rgba(78,224,122,0.2)';
      ctx.beginPath();
      const step = Math.max(16, w / 16);
      for (let j = 0; j < 9; j++) {
        for (let i = 0; i < 9 - j; i++) {
          const cx = w - 12 - i * step - (j % 2) * step * 0.5;
          const cy = h * 0.16 + j * step;
          const r = Math.max(1, (9 - j - i) * step * 0.038);
          ctx.moveTo(cx + r, cy);
          ctx.arc(cx, cy, r, 0, TAU);
        }
      }
      ctx.fill();
    }
    if (q.tier === 5) {
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = grad(ctx, 'holoface' + w + 'x' + h, w, h, HOLO);
      round(ctx, 0, 0, w, h, 14);
      ctx.fill();
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- the frames
  const CORNERS = (x, y, w, h, d) => [[x + d, y + d, 1, 1], [x + w - d, y + d, -1, 1], [x + d, y + h - d, 1, -1], [x + w - d, y + h - d, -1, -1]];
  const FRAME = [
    // Rookie: green trim, a stitched line and two bits of tape.
    (ctx, x, y, w, h) => {
      ring(ctx, x + 3, y + 3, w - 6, h - 6, 12, '#35c163', 6);
      ctx.setLineDash([9, 7]);
      ring(ctx, x + 9.5, y + 9.5, w - 19, h - 19, 8, 'rgba(230,255,236,0.75)', 2);
      ctx.setLineDash([]);
      const s = w < 260 ? 0.7 : 1;
      ctx.fillStyle = 'rgba(255,240,190,0.82)';
      for (const [cx, cy] of [[x + 7, y + 7], [x + w - 7, y + h - 7]]) {
        ctx.beginPath();
        ctx.moveTo(cx - 17 * s, cy + 7 * s);
        ctx.lineTo(cx + 7 * s, cy - 17 * s);
        ctx.lineTo(cx + 17 * s, cy - 7 * s);
        ctx.lineTo(cx - 7 * s, cy + 17 * s);
        ctx.fill();
      }
    },
    // Prospect: a blue metal edge with rivets.
    (ctx, x, y, w, h) => {
      ctx.save();
      ctx.translate(x, y);
      ring(ctx, 4, 4, w - 8, h - 8, 12, grad(ctx, 'blue' + w + 'x' + h, w, h, ['#e4f6ff', '#2f7ee6', '#0b3a82', '#9ad8ff', '#1857b8', '#cfeeff']), 8);
      ctx.restore();
      ring(ctx, x + 9.5, y + 9.5, w - 19, h - 19, 8, 'rgba(200,236,255,0.55)', 1.5);
      for (const [cx, cy] of CORNERS(x, y, w, h, 7)) {
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, TAU);
        ctx.fillStyle = '#e4f6ff';
        ctx.fill();
        ctx.strokeStyle = '#0b3a82';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    },
    // Rising Star: purple, with a reflection that slides over it.
    (ctx, x, y, w, h, t) => {
      sheen(ctx, x, y, w, h, still() ? 0.34 : ((t * 0.32) % 2.2) - 0.3, 'rgba(226,196,255,0.14)');
      ctx.save();
      ctx.translate(x, y);
      ring(ctx, 4.5, 4.5, w - 9, h - 9, 12, grad(ctx, 'purple' + w + 'x' + h, w, h, ['#f1ddff', '#8d3df0', '#451a8f', '#d9a8ff', '#6a25c9', '#f1ddff']), 9);
      ctx.restore();
      ring(ctx, x + 11, y + 11, w - 22, h - 22, 7, '#b57bff', 1.5);
      for (const [cx, cy, dx, dy] of CORNERS(x, y, w, h, 7)) glint(ctx, cx, cy, dx === dy ? 14 : 9, '#f6eaff');
    },
    // Superstar: a double gold line, corner flourishes and glints going round.
    (ctx, x, y, w, h, t) => {
      ctx.save();
      ctx.translate(x, y);
      const gold = grad(ctx, 'gold' + w + 'x' + h, w, h, ['#fff6c2', '#e8a80c', '#8a5a00', '#ffe36b', '#b97c05', '#fff6c2']);
      ring(ctx, 4.5, 4.5, w - 9, h - 9, 12, gold, 9);
      ring(ctx, 12.5, 12.5, w - 25, h - 25, 6, gold, 2.5);
      ctx.restore();
      const arm = Math.min(34, w * 0.14);
      ctx.strokeStyle = '#fff0a8';
      ctx.lineWidth = 4;
      for (const [cx, cy, dx, dy] of CORNERS(x, y, w, h, 3)) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy * (arm + 3));
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * (arm + 3), cy);
        ctx.stroke();
        glint(ctx, cx + dx * 7, cy + dy * 7, 12, '#fffbe6');
      }
      const at = still() ? 0.8 : t;
      for (let i = 0; i < 3; i++) {
        const [gx, gy] = rim(at * 110 + (i * 2 * (w + h)) / 3, x + 4, y + 4, w - 8, h - 8);
        glint(ctx, gx, gy, 10 + 4 * Math.abs(Math.sin(at * 4 + i * 2)), '#ffffff');
      }
    },
    // Elite: a red rim with energy licking inwards.
    (ctx, x, y, w, h, t) => {
      const at = still() ? 0.35 : t;
      const all = 2 * (w + h - 16);
      const n = Math.max(8, Math.round(all / 24));
      for (const [color, reach, shift] of [['rgba(255,74,44,0.92)', 18, 0], ['#ffc93a', 10, 0.5]]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const p = (i + shift) * (all / n);
          const [ax, ay] = rim(p - 9, x + 4, y + 4, w - 8, h - 8);
          const [bx, by] = rim(p + 9, x + 4, y + 4, w - 8, h - 8);
          const [mx, my, ix, iy] = rim(p + 4, x + 4, y + 4, w - 8, h - 8);
          // Shorter along the top, where the words are.
          const d = reach * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.4 + at * 7 + shift * 3))) * (iy === 1 ? 0.5 : 1);
          ctx.moveTo(ax, ay);
          ctx.lineTo(mx + ix * d, my + iy * d);
          ctx.lineTo(bx, by);
          ctx.closePath();
        }
        ctx.fill();
      }
      ctx.save();
      ctx.translate(x, y);
      ring(ctx, 4.5, 4.5, w - 9, h - 9, 12, grad(ctx, 'red' + w + 'x' + h, w, h, ['#ff9a7a', '#e01f2d', '#7c0612', '#ff5a3a', '#b30d20', '#ff9a7a']), 9);
      ctx.restore();
      ring(ctx, x + 1, y + 1, w - 2, h - 2, 14, 'rgba(255,200,130,0.9)', 2);
    },
    // Legend: a holographic frame and a sweep of rainbow light. The crown is drawn apart.
    (ctx, x, y, w, h, t) => {
      const at = still() ? 0.6 : t;
      sheen(ctx, x, y, w, h, still() ? 0.3 : ((at * 0.36) % 2) - 0.3, 'rgba(190,246,255,0.17)');
      // The colours slide round: made new each time, which is cheap for a line.
      const slide = ((at * 0.22) % 1) * (w + h);
      const g = ctx.createLinearGradient(x - slide, y - slide, x + w + h - slide, y + w + h - slide);
      for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, HOLO[i % HOLO.length]);
      ring(ctx, x + 5, y + 5, w - 10, h - 10, 12, g, 10);
      ring(ctx, x + 1, y + 1, w - 2, h - 2, 14, '#ffffff', 2);
      ring(ctx, x + 11, y + 11, w - 22, h - 22, 7, 'rgba(255,255,255,0.8)', 1.5);
      for (let i = 0; i < 6; i++) {
        const [gx, gy] = rim(at * 60 + i * ((w + h) / 3) + i * 17, x + 6, y + 6, w - 12, h - 12);
        glint(ctx, gx, gy, 7 + 8 * Math.abs(Math.sin(at * 3 + i * 1.7)), '#ffffff');
      }
    },
  ];
  R.frame = function (ctx, level, x, y, w, h, t) {
    ctx.save();
    ctx.lineJoin = 'round';
    FRAME[R.tier(level)](ctx, x, y, w, h, t || 0);
    ctx.restore();
  };

  // Gold, three points and their jewels. About w wide and w * 0.6 high.
  R.crown = function (ctx, x, y, w) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w / 60, w / 60);
    ctx.beginPath();
    ctx.moveTo(-28, 0);
    for (const [px, py] of [[-30, -28], [-15, -14], [0, -36], [15, -14], [30, -28], [28, 0]]) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = '#ffd23a';
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3a2600';
    ctx.stroke();
    ctx.lineWidth = 2;
    for (const [px, py, r, c] of [[-30, -29, 4, '#58d8ff'], [0, -37, 5, '#ff6fb5'], [30, -29, 4, '#7dffb0'], [0, -10, 6, '#e01f2d']]) {
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  // Dark words on a colour, squeezed rather than made smaller.
  function write(ctx, s, x, y, size, color, max, align) {
    ctx.font = size + 'px ' + LOUD;
    const w = ctx.measureText(s).width;
    ctx.save();
    ctx.translate(x, y);
    if (w > max) ctx.scale(max / w, 1);
    FS.Render.txt(ctx, s, 0, 0, size, color, { stroke: false, align });
    ctx.restore();
  }
  // o: w (a fixed width, else as wide as the words), h, r, size, level (add "LV n" at the
  // right), align: 'left' (x is its left edge) or 'center'. y is its middle.
  R.chip = function (ctx, level, x, y, o) {
    o = o || {};
    const q = R.of(level);
    const size = Math.max(20, o.size || 20);
    const h = o.h || size + 10;
    const lv = o.level ? 'LV ' + level : '';
    ctx.save();
    ctx.font = size + 'px ' + LOUD;
    const tail = lv ? ctx.measureText(lv).width + 10 : 0;
    const w = o.w || Math.min(o.max || 999, ctx.measureText(q.name).width + tail + size + 24);
    ctx.translate(o.align === 'left' ? x : x - w / 2, y - h / 2);
    round(ctx, 0, 0, w, h, o.r === undefined ? h / 2 : o.r);
    ctx.fillStyle = q.tier === 5 ? grad(ctx, 'holochip' + Math.round(w), w, 0, ['#ffc2e2', '#ffe9a0', '#c4ffdd', '#bdeeff', '#dcc6ff']) : q.color;
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.stroke();
    FS.Render.emoji(ctx, q.icon, size * 0.5 + 7, h / 2 + 1, size);
    write(ctx, q.name, size + 11, h / 2 + 1, size, q.ink, w - size - 18 - tail, 'left');
    if (lv) write(ctx, lv, w - 9, h / 2 + 1, size, q.ink, tail, 'right');
    ctx.restore();
    return w;
  };
})();
