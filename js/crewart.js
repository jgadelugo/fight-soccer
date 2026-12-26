'use strict';
// Fight Soccer — Bring Your Crew: the pictures of its screens. docs/legends/crew-interface.md
// Backdrops, the big figures, the VS mark and the badges. Everything is drawn with code and
// moves only with the time it is given.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const A = (FS.CrewArt = {});
  const { LOUD, YELLOW, box, say } = C;
  const R = () => FS.Render;

  const light = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
  };
  // The colour of a kit that shows on a dark screen. A black shirt lends its second colour.
  A.accent = (kit) => [kit.c1, kit.c2, kit.socks, kit.gk].find((c) => light(c) >= 90) || '#ffffff';
  // Words on top of a colour.
  A.ink = (color) => (light(color) > 140 ? '#111111' : '#ffffff');
  A.rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };

  const poly = (ctx, pts, fill) => {
    ctx.beginPath();
    pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  A.poly = poly;

  // The street at night. venue: 'rio', 'bue' or 'par'.
  A.street = function (ctx, venue, shade) {
    const key = FS.VENUES[venue] ? venue : 'rio';
    ctx.drawImage(FS.Venues.get(key), 0, 0, FS.W, FS.H);
    ctx.fillStyle = 'rgba(12,8,28,' + (shade === undefined ? 0.66 : shade) + ')';
    ctx.fillRect(0, 0, FS.W, FS.H);
  };

  // A slow wheel of light in a team's colour.
  A.rays = function (ctx, x, y, r, color, t, a) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((t || 0) * 0.12);
    ctx.fillStyle = A.rgba(color, a || 0.14);
    for (let i = 0; i < 14; i++) {
      const an = (i * FS.TAU) / 14;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r);
      ctx.lineTo(Math.cos(an + 0.2) * r, Math.sin(an + 0.2) * r);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  A.glow = function (ctx, x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, A.rgba(color, a || 0.45));
    g.addColorStop(1, A.rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  // Paint strokes across the screen in the two colours of a kit.
  A.sash = function (ctx, kit, x, w, lean, a) {
    ctx.save();
    ctx.globalAlpha = a || 0.3;
    poly(ctx, [[x + lean, 0], [x + lean + w, 0], [x + w, FS.H], [x, FS.H]], kit.c1);
    poly(ctx, [[x + lean + w + 14, 0], [x + lean + w + 44, 0], [x + w + 44, FS.H], [x + w + 14, FS.H]], kit.c2);
    ctx.restore();
  };

  A.confetti = function (ctx, t, colors) {
    const list = [YELLOW, '#ffffff'].concat(colors || []);
    for (let i = 0; i < 80; i++) {
      const x = (i * 197) % FS.W;
      const y = ((i * 83 + t * (80 + (i % 7) * 25)) % (FS.H + 40)) - 20;
      ctx.save();
      ctx.translate(x + Math.sin(t * 2 + i) * 14, y);
      ctx.rotate(t * 3 + i);
      ctx.fillStyle = list[i % list.length];
      ctx.fillRect(-6, -3, 12, 6);
      ctx.restore();
    }
  };

  // A player with their feet at x, y, about 90 * sc high. flip: they look to the left.
  A.man = function (ctx, card, x, y, sc, kit, o) {
    o = o || {};
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 21 * sc, 6 * sc, 0, 0, FS.TAU);
    ctx.fill();
    ctx.scale(o.flip ? -sc : sc, sc);
    R().figure(ctx, { look: card.star, kit: C.kitFor(card, kit), pose: o.pose || 'idle', t: o.t || 0, seed: card.num, gk: card.pos === 'gk' });
    ctx.restore();
  };

  // The crew's badge: a shield in its colours with its three letters.
  A.badge = function (ctx, kit, short, x, y, r) {
    const shield = (k) => {
      ctx.beginPath();
      ctx.moveTo(x - r * k, y - r * k);
      ctx.lineTo(x + r * k, y - r * k);
      ctx.lineTo(x + r * k, y + r * 0.2 * k);
      ctx.quadraticCurveTo(x + r * 0.8 * k, y + r * 0.9 * k, x, y + r * 1.2 * k);
      ctx.quadraticCurveTo(x - r * 0.8 * k, y + r * 0.9 * k, x - r * k, y + r * 0.2 * k);
      ctx.closePath();
    };
    shield(1.14);
    ctx.fillStyle = '#111111';
    ctx.fill();
    shield(1);
    ctx.fillStyle = kit.c1;
    ctx.fill();
    ctx.save();
    ctx.clip();
    poly(ctx, [[x - r * 1.2, y + r * 0.5], [x + r * 1.2, y - r * 1.1], [x + r * 1.2, y - r * 0.5], [x - r * 1.2, y + r * 1.1]], kit.c2);
    ctx.restore();
    shield(1);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    say(ctx, short, x, y, Math.max(20, Math.round(r * 0.72)), '#ffffff', r * 1.8, { stroke: '#111111', lw: 6, italic: true });
  };

  // A big rating on a dark disc with a ring in the team's colour.
  A.rating = function (ctx, n, x, y, r, color, label) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, FS.TAU);
    ctx.fillStyle = 'rgba(10,8,24,0.92)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.stroke();
    if (label) say(ctx, label, x, y - r * 0.44, 20, '#ffffff', r * 1.5);
    say(ctx, n, x, y + (label ? r * 0.26 : 2), Math.round(r * (label ? 0.95 : 1.1)), YELLOW, r * 1.6, { italic: true });
  };

  // The loud VS with a bolt behind it. k 0 to 1: it slams in.
  A.versus = function (ctx, x, y, size, t, k) {
    const kk = k === undefined ? 1 : FS.clamp(k, 0, 1);
    const sc = 1 + (1 - kk) * 1.2 + Math.sin(t * 3) * 0.03 * kk;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    const s = size / 120;
    ctx.save();
    ctx.scale(s, s);
    ctx.beginPath();
    for (const [i, p] of [[18, -138], [-44, 8], [-8, 8], [-30, 134], [48, -26], [10, -26], [46, -138]].entries()) ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]);
    ctx.closePath();
    ctx.fillStyle = YELLOW;
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
    say(ctx, 'VS', 6, 8, size, '#d4202a', size * 1.6, { italic: true });
    say(ctx, 'VS', 0, 2, size, '#ffffff', size * 1.6, { italic: true, stroke: '#111111', lw: size * 0.1, font: LOUD });
    ctx.restore();
  };

  // A word on a coloured tab, centred on x.
  A.tab = function (ctx, s, x, y, color, max, size) {
    size = size || 20;
    ctx.font = size + 'px ' + LOUD;
    const w = Math.min(max, ctx.measureText(s).width + 30);
    box(ctx, x - w / 2, y - size * 0.72, w, size * 1.44, color, '#111111', 3, 8);
    say(ctx, s, x, y + 1, size, A.ink(color), w - 16);
  };
})();
