'use strict';
// Fight Soccer — Road to Legend, Paris: what a match of the chapter adds to the
// picture: the flair meters, the light, the wall and the birds. js/render.js
// calls m.paint = { under, over, hud }. docs/legends/paris.md. It only draws.
(function () {
  const FS = window.FS;
  const H = (FS.ParisHud = {});
  const TAU = Math.PI * 2;
  const INK = '#0b0a1f';
  const VIOLET = '#6a3cff';
  const PINK = '#ff3d9a';
  const LAMP = '#ffd36b';
  const TEAL = '#19e6c8';
  const CREAM = '#fff6e4';
  const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const at = (x, y, z) => FS.project(x, y, z || 0);
  // A circle on the ground, as the camera sees it.
  function ground(ctx, x, y, r) {
    const q = at(x, y);
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, Math.max(0.5, r * q.s), Math.max(0.5, (r * (FS.VIEW.nearY - FS.VIEW.farY)) / FS.PITCH.h), 0, 0, TAU);
    return q;
  }

  // A soft round hole in the dark, made once.
  let holeImg = null;
  function hole() {
    if (holeImg && FS.Stills.ok(holeImg)) return holeImg;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(11,10,31,0)');
    gr.addColorStop(0.62, 'rgba(11,10,31,0.06)');
    gr.addColorStop(1, 'rgba(11,10,31,1)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    return (holeImg = FS.Stills.mark(c, 0, 0)); // dark in the corner
  }

  // The lamps turned down, everywhere but in the spot.
  function darkness(ctx, m) {
    const s = m.par;
    const lit = s.flair[0] && s.flair[0].ovation > 0; // your ovation brings the lights up
    const a = lit ? 0 : clamp(s.dark || 0, 0, 0.46);
    if (!a) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = INK;
    const q = s.spot;
    if (!q) ctx.fillRect(-20, -20, FS.W + 40, FS.H + 40);
    else {
      const p = at(q.x, q.y);
      // Wider than the circle, and taller upwards: heads stay in the light.
      const w = Math.round(q.r * p.s * 2.9);
      const h = Math.round(w * 0.82);
      const x = Math.round(p.x - w / 2);
      const y = Math.round(p.y - h * 0.62);
      ctx.fillRect(-20, -20, FS.W + 40, y + 20);
      ctx.fillRect(-20, y + h, FS.W + 40, FS.H + 20 - y - h);
      ctx.fillRect(-20, y, x + 20, h);
      ctx.fillRect(x + w, y, FS.W + 20 - x - w, h);
      ctx.drawImage(hole(), x, y, w, h);
    }
    ctx.restore();
  }

  H.under = function (ctx, m) {
    const s = m.par;
    if (!s) return;
    ctx.save();
    const q = s.spot;
    if (q) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = LAMP;
      ground(ctx, q.x, q.y, q.r);
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 3;
      ctx.strokeStyle = LAMP;
      ctx.stroke();
    }
    if (s.dark > 0) {
      // So that the ball is never lost.
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = CREAM;
      ground(ctx, m.ball.x, m.ball.y, 15);
      ctx.stroke();
    }
    const w = s.wall;
    if (w && (w.up > 0 || w.warn > 0)) {
      const a = at(w.x, w.y0);
      const b = at(w.x, w.y1);
      ctx.globalAlpha = w.up > 0 ? 0.8 : 0.4 + 0.4 * Math.sin(m.time * 14);
      ctx.strokeStyle = CREAM;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (const f of s.flocks) shadow(ctx, m, f);
    ctx.restore();
  };

  function warning(ctx, m, f) {
    const k = clamp(f.t / f.warn, 0, 1);
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(m.time * (6 + 14 * k));
    ctx.lineWidth = 4;
    ctx.strokeStyle = k > 0.7 ? PINK : CREAM;
    ground(ctx, f.x, f.y, f.r);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // The warning: a shadow with a crumb in it, filling up.
  function shadow(ctx, m, f) {
    if (f.landed) return;
    const k = clamp(f.t / f.warn, 0, 1);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = INK;
    ground(ctx, f.x, f.y, f.r);
    ctx.fill();
    ctx.globalAlpha = 0.5 + 0.2 * k;
    ctx.fillStyle = VIOLET;
    ground(ctx, f.x, f.y, f.r * k);
    ctx.fill();
    warning(ctx, m, f);
    ctx.globalAlpha = 1;
    ctx.fillStyle = LAMP;
    ground(ctx, f.x, f.y, 9);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // One small pigeon. flap: -1 to 1.
  function bird(ctx, x, y, s, flap, dir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * dir, s);
    ctx.fillStyle = '#b9aee0';
    ctx.beginPath();
    ctx.ellipse(0, -7, 9, 6, -0.15, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-7, -8);
    ctx.lineTo(-15, -10);
    ctx.lineTo(-7, -4);
    ctx.fill();
    ctx.fillStyle = '#e7e2f7';
    ctx.beginPath();
    ctx.arc(7, -12, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = LAMP;
    ctx.beginPath();
    ctx.moveTo(10, -13);
    ctx.lineTo(15, -11);
    ctx.lineTo(10, -10);
    ctx.fill();
    ctx.fillStyle = '#8d80c4';
    ctx.beginPath();
    ctx.moveTo(-4, -9);
    ctx.lineTo(3, -9);
    ctx.lineTo(-5, -9 - 13 * flap);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(7, -13.5, 2, 2);
    ctx.restore();
  }

  const BIRDS = 12;
  function flock(ctx, m, f) {
    const k = clamp(f.t / f.warn, 0, 1);
    const gone = f.landed ? Math.max(0, f.t - 0.55) : 0;
    ctx.globalAlpha = f.landed ? clamp(1 - gone / 0.65, 0, 1) : 0.3 + 0.7 * k;
    for (let i = 0; i < BIRDS; i++) {
      // Down from a height as the shadow fills, a peck about, and off again.
      const a = i * 2.4 + (f.landed ? 0 : (1 - k) * 3);
      const d = f.r * Math.sqrt((i + 0.5) / BIRDS) * (f.landed ? 0.9 + gone : 1.5 - 0.6 * k);
      const z = f.landed ? gone * 260 + (i % 3) * gone * 60 : (1 - k) * (170 + (i % 4) * 30);
      const p = at(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, z);
      const air = z > 2;
      bird(ctx, p.x, p.y + (air ? 0 : Math.abs(Math.sin(m.time * 11 + i)) * 3), p.s * 1.15, air ? Math.sin(m.time * 22 + i * 1.7) : 0.1, i % 2 ? 1 : -1);
    }
    ctx.globalAlpha = 1;
  }

  // They have her.
  function mobbing(ctx, m, her) {
    for (let i = 0; i < BIRDS; i++) {
      const a = m.time * (3.5 + (i % 3)) + i * 0.9;
      const p = at(her.x + Math.cos(a) * (28 + (i % 4) * 7), her.y + Math.sin(a) * 18, 14 + (i % 6) * 15);
      bird(ctx, p.x, p.y, p.s * 1.15, Math.sin(m.time * 24 + i), Math.sin(a) > 0 ? -1 : 1);
    }
  }

  // A glove with its palm against nothing.
  function glove(ctx, x, y, s) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      FS.Render.rr(ctx, x - 9 * s + i * 4.6 * s, y - 16 * s + (i === 0 || i === 3 ? 3 * s : 0), 4.2 * s, 13 * s, 2 * s);
      ctx.fill();
      ctx.stroke();
    }
    FS.Render.rr(ctx, x - 9 * s, y - 6 * s, 18 * s, 13 * s, 5 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PINK;
    ctx.fillRect(x - 7 * s, y + 7 * s, 14 * s, 3 * s);
  }

  // Faint, but there for all to see.
  function wall(ctx, m, w) {
    const k = w.up > 0 ? 1 : clamp(1 - w.warn / w.lead, 0.1, 1);
    const top = 58 * k;
    const c = [at(w.x, w.y0), at(w.x, w.y1), at(w.x, w.y1, top), at(w.x, w.y0, top)];
    ctx.beginPath();
    c.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.globalAlpha = w.up > 0 ? (w.up < 1 ? 0.1 + 0.18 * Math.abs(Math.sin(m.time * 9)) : 0.26) : 0.14;
    ctx.fillStyle = CREAM;
    ctx.fill();
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    ctx.strokeStyle = CREAM;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.85;
    for (const [u, z] of [[0.22, 0.62], [0.7, 0.45]]) {
      const p = at(w.x, w.y0 + (w.y1 - w.y0) * u, top * z);
      glove(ctx, p.x, p.y, p.s);
    }
    ctx.globalAlpha = 1;
  }

  // Lamps sweeping the night while the city is on its feet.
  function beams(ctx, m, strong) {
    const cols = [PINK, LAMP, TEAL, VIOLET];
    ctx.globalAlpha = strong ? 0.13 : 0.06;
    for (let i = 0; i < 4; i++) {
      const x = 160 + i * 320;
      const to = x + Math.sin(m.time * 2.1 + i * 1.9) * 260;
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.moveTo(x - 8, -10);
      ctx.lineTo(x + 8, -10);
      ctx.lineTo(to + 90, 600);
      ctx.lineTo(to - 90, 600);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  H.over = function (ctx, m) {
    const s = m.par;
    if (!s) return;
    ctx.save();
    darkness(ctx, m);
    // A warning is never in the dark.
    if (s.dark > 0) for (const f of s.flocks) if (!f.landed) warning(ctx, m, f);
    const [you, them] = s.flair;
    if ((you && you.ovation > 0) || (them && them.ovation > 0)) beams(ctx, m, !!(you && you.ovation > 0));
    const w = s.wall;
    if (w && (w.up > 0 || w.warn > 0)) wall(ctx, m, w);
    for (const f of s.flocks) flock(ctx, m, f);
    const b = s.boss;
    if (b && b.her) {
      if (b.mob > 0) mobbing(ctx, m, b.her);
      if (b.call > 0) {
        const p = at(b.her.x, b.her.y, 128 + Math.sin(m.time * 16) * 4);
        FS.Render.txt(ctx, '✋ COO', p.x, p.y, 22, CREAM, { font: FS.Render.FONT + ', ' + EMOJI });
      }
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- the meters
  const text = (ctx, str, x, y, size, color, align) =>
    FS.Render.txt(ctx, str, x, y, size, color, { align: align || 'left', stroke: false, font: FS.Render.FONT + ', ' + EMOJI });
  function panel(ctx, x, y, w, h, edge) {
    ctx.fillStyle = 'rgba(11,10,31,0.9)';
    FS.Render.rr(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = edge;
    ctx.stroke();
  }

  // On a phone the sin bin hangs right below it.
  function meter(ctx, m, t, x, y, w, touch) {
    const s = m.par;
    const S = s.flair[t];
    const F = FS.ParisFlair;
    const on = S.ovation > 0;
    const edge = on ? (Math.floor(m.time * 6) % 2 ? LAMP : PINK) : VIOLET;
    panel(ctx, x, y, w, touch ? 63 : 68, edge);
    const name = on ? 'OVATION! ' + Math.ceil(S.ovation) + 's' : F.RANKS[F.RANKS.reduce((n, r, i) => (S.v >= r.at ? i : n), 0)].name;
    text(ctx, (t ? 'THEIR FLAIR' : 'FLAIR') + ' · ' + name, x + 10, y + 15, 18, on ? LAMP : CREAM);
    text(ctx, String(Math.floor(S.v)), x + w - 10, y + 15, 18, PINK, 'right');
    const bx = x + 10;
    const bw = w - 20;
    ctx.fillStyle = 'rgba(255,246,228,0.16)';
    FS.Render.rr(ctx, bx, y + 26, bw, 10, 4);
    ctx.fill();
    const k = on ? S.ovation / F.TIMES.OVATION : clamp(S.v / 100, 0, 1);
    if (k > 0.02) {
      ctx.fillStyle = on ? LAMP : PINK;
      FS.Render.rr(ctx, bx, y + 26, Math.max(8, bw * k), 10, 4);
      ctx.fill();
    }
    ctx.fillStyle = CREAM;
    if (!on) for (const r of [F.RANKS[1], F.RANKS[2]]) ctx.fillRect(bx + (bw * r.at) / 100 - 1, y + 24, 2, 14);
    if (t === 0) {
      const q = s.want;
      if (q) {
        text(ctx, (w < 300 ? 'WANTED: ' : 'THE CROWD WANTS: ') + q.text, x + 10, y + 50, 15, TEAL);
        ctx.fillStyle = TEAL;
        ctx.fillRect(bx, y + (touch ? 58 : 61), bw * clamp(q.t / q.of, 0, 1), touch ? 2 : 3);
      } else text(ctx, on ? 'Chickens sit still for you' : m.pens ? 'Penalties. Style can wait' : 'Mix your moves. No repeats', x + 10, y + 50, 15, 'rgba(255,246,228,0.65)');
    } else text(ctx, 'They have style too', x + 10, y + 50, 15, 'rgba(255,246,228,0.65)');
  }

  function pop(ctx, S, x, y, w) {
    const p = S.pop;
    if (!p) return;
    const stale = p.pts <= 0;
    ctx.globalAlpha = clamp(p.t / 0.4, 0, 1);
    panel(ctx, x, y, w, 30, stale ? '#6b6590' : PINK);
    const big = 1 + clamp(p.t - 1.6, 0, 0.2) * 1.2;
    text(ctx, p.txt, x + 12, y + 16, Math.round(17 * big), stale ? '#a9a3c9' : CREAM);
    if (!stale) text(ctx, '+' + p.pts, x + w - 12, y + 16, Math.round(19 * big), LAMP, 'right');
    ctx.globalAlpha = 1;
  }

  // What needs doing right now.
  function hint(ctx, m) {
    const s = m.par;
    if (m.phase !== 'play' || m.pens) return;
    let str = '';
    let color = CREAM;
    const r = s.rush;
    const b = s.boss;
    if (r && r.warn > 0) {
      str = 'THE 6:42 IN ' + Math.ceil(r.warn);
      color = LAMP;
    } else if (r && r.run > 0) {
      str = 'RUSH ' + Math.ceil(r.run) + 's · TRICK A COURIER';
      color = '#ff9a3c';
    } else if (s.flocks.some((f) => !f.landed)) {
      str = 'GET OUT OF THE SHADOW';
      color = PINK;
    } else if (b && b.mob > 0) {
      str = 'SHE IS BUSY. GO!';
      color = TEAL;
    } else if (b && b.sulk > 0) {
      str = 'SHE IS SULKING';
      color = TEAL;
    } else if (s.wall && s.wall.up > 0) {
      str = 'WALL ' + Math.ceil(s.wall.up) + 's · CHIP (TAP SHOOT) OR GO ROUND';
    }
    if (!str) return;
    ctx.font = '17px ' + FS.Render.FONT;
    const w = Math.max(160, (ctx.measureText(str).width || 0) + 36);
    panel(ctx, 640 - w / 2, 142, w, 28, color);
    text(ctx, str, 640, 157, 17, color, 'center');
  }

  // Monsieur Bof holds up his card.
  function card(ctx, m) {
    const a = m.par.act;
    if (!a || a.kind !== 'mark') return;
    const k = FS.easeOutBack(clamp((a.of - a.t) / 0.3, 0, 1));
    ctx.save();
    ctx.translate(1150, 252);
    ctx.rotate(0.06 + (a.faint ? Math.sin(m.time * 9) * 0.05 : 0));
    ctx.scale(k, k);
    ctx.fillStyle = CREAM;
    FS.Render.rr(ctx, -62, -84, 124, 156, 12);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    FS.Render.txt(ctx, 'M. BOF', 0, -64, 18, INK, { stroke: false });
    FS.Render.txt(ctx, String(a.mark), 0, 0, 92, a.faint ? PINK : INK, { stroke: false });
    FS.Render.txt(ctx, a.faint ? 'HE FAINTS!' : a.mark > 5 ? 'HMM.' : 'BOF.', 0, 56, 18, a.faint ? PINK : VIOLET, { stroke: false });
    ctx.restore();
  }

  H.hud = function (ctx, m) {
    const s = m.par;
    if (!s) return;
    ctx.save();
    const touch = FS.Touch && FS.Touch.on;
    const tl = FS.Render.leftTeam();
    for (let t = 0; t < 2; t++) {
      const S = s.flair[t];
      if (!S) continue;
      // Left of the scoreboard, clear of the pause button on a phone; or right of it.
      const left = t === tl;
      // With team chemistry in the game its duos have that place: go below them, and
      // on a phone below the sin bin too.
      const low = FS.ParisChem.shown(m);
      const x = left ? (touch && !low ? 104 : 14) : 950;
      const w = left && touch && !low ? 232 : 316;
      const y = low ? (touch ? 134 : 72) : 8;
      meter(ctx, m, t, x, y, w, touch && !low);
      pop(ctx, S, x, low ? y + 74 : touch ? 138 : 82, Math.min(w, 260));
    }
    hint(ctx, m);
    card(ctx, m);
    ctx.restore();
  };
})();
