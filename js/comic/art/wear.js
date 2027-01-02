'use strict';
// Comic players: what somebody wears besides the kit. js/legends.js lists it (L.ACCS); the emblem of
// a crew is js/careeremblem.js. It comes in with the palette (pal.acc, pal.wear, pal.emblem), so the
// kept frames of a man with a cape are his own. Called by body.js: behind him, on the shirt, on the head.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const { shape: svg } = Comic.Heads;
  const TAU = Math.PI * 2;
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const chest = (J, x, y) => add(J.neck, rot(x, y, J.lean));

  // What the palette gets for this look, or null.
  function slots(look) {
    const o = {};
    if (look.acc && look.acc !== 'none') {
      const c = /^#[0-9a-f]{6}$/i.test(look.ac || '') ? look.ac : '#ffd60a';
      Object.assign(o, { acc: String(look.acc), wear: c, wearShade: Comic.Kit.shade(c), wearLight: Comic.Kit.light(c, 0.55) });
    }
    if (look.emblem) o.emblem = 'on';
    return o.acc || o.emblem ? o : null;
  }
  const inkOf = (lod) => (lod ? 0.88 : 1.5);
  function piece(ctx, pal, path, fill, lod, w) {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = (w || inkOf(lod)) * 2;
    ctx.stroke(path);
    ctx.fillStyle = fill;
    ctx.fill(path);
  }
  function inside(ctx, path, fn) {
    ctx.save();
    ctx.clip(path);
    fn();
    ctx.restore();
  }

  // ---- behind him
  function cape(ctx, J, pal, lod) {
    // It hangs, and trails as his hair does.
    const a = 0.2 + J.hair * 2.6 + Math.max(0, J.lean) * 0.5;
    const top = chest(J, -7, 0);
    const front = chest(J, 5, -1);
    const down = (l, o) => add(top, rot(o, l, a));
    const wave = Math.sin(J.hair * 9 + 1) * 2;
    const p = new Path2D();
    p.moveTo(front[0], front[1]);
    const [b1, b2, b3] = [down(16, -9), down(34, -11 + wave), down(48, -12)];
    p.quadraticCurveTo(top[0] - 4, top[1] - 4, b1[0], b1[1]);
    p.quadraticCurveTo(b2[0], b2[1], b3[0], b3[1]);
    const [h1, h2, h3, h4] = [down(45, -5), down(50, 1), down(46, 6), down(48, 13)];
    p.quadraticCurveTo(h1[0], h1[1], h2[0], h2[1]);
    p.quadraticCurveTo(h3[0], h3[1], h4[0], h4[1]);
    const c = down(26, 13);
    p.quadraticCurveTo(c[0], c[1], front[0], front[1]);
    p.closePath();
    piece(ctx, pal, p, pal.wear, lod);
    inside(ctx, p, () => {
      ctx.fillStyle = pal.wearShade;
      for (const [o, w] of [[-3, 3.4], [7, 5]]) {
        const s = new Path2D();
        const [q0, q1, q2, q3] = [down(8, o * 0.5), down(52, o - w), down(52, o + w), down(30, o + 1)];
        s.moveTo(q0[0], q0[1]);
        s.lineTo(q1[0], q1[1]);
        s.lineTo(q2[0], q2[1]);
        s.quadraticCurveTo(q3[0], q3[1], q0[0], q0[1]);
        ctx.fill(s);
      }
    });
  }
  const WING = 'M2 -3C-6 -16 -16 -30 -38 -31C-35 -27 -33 -25 -30 -23.4C-34 -22.6 -36 -21 -37.4 -18.6C-33 -18 -30 -17 -27.6 -15.4C-31 -14 -32.6 -12 -33 -9.4C-28.6 -9.8 -25.4 -9 -22.6 -7C-25 -5 -25.8 -3 -25.4 -.4C-17 -2.6 -8 1 -1 8z';
  const WING_SHADE = 'M-1 8C-8 1 -17 -2.6 -25.4 -.4C-24 -4 -14 -7 -4 -2z';
  const FEATHERS = 'M-30 -23.4C-22 -20 -14 -14 -8 -7C-15 -13 -22 -18 -30 -23.4zM-27.6 -15.4C-20 -13 -14 -9 -8 -4C-14 -8 -20 -11.6 -27.6 -15.4zM-22.6 -7C-17 -6.6 -12 -5 -7 -1.6C-12 -4 -17 -5.6 -22.6 -7z';
  function wings(ctx, J, pal, lod) {
    const at = chest(J, -4, 9);
    for (const [turn, k, far] of [[0.5, 0.86, true], [0, 1, false]]) {
      ctx.save();
      ctx.translate(at[0], at[1]);
      ctx.rotate(turn + J.lean * 0.7 - J.hair * 0.9);
      ctx.scale(k, k);
      piece(ctx, pal, svg(WING), far ? pal.wearShade : pal.wear, lod);
      if (!far) {
        ctx.fillStyle = pal.wearShade;
        ctx.fill(svg(WING_SHADE));
        ctx.fillStyle = pal.ink;
        if (lod) ctx.fill(svg(FEATHERS));
      }
      ctx.restore();
    }
  }
  function behind(ctx, J, pal, lod) {
    if (pal.acc === 'cape') cape(ctx, J, pal, lod);
    else if (pal.acc === 'wings') wings(ctx, J, pal, lod);
  }

  // ---- on the shirt
  function coin(ctx, pal, x, y, r, fill, lod) {
    const p = new Path2D();
    p.arc(x, y, r, 0, TAU);
    piece(ctx, pal, p, fill, lod, lod ? 0.6 : 0.9);
  }
  function shirt(ctx, J, pal, lod) {
    if (!pal.emblem && pal.acc !== 'chain' && pal.acc !== 'cape') return;
    ctx.save();
    ctx.translate(J.neck[0], J.neck[1]);
    ctx.rotate(J.lean);
    if (pal.acc === 'chain') {
      const p = svg('M-3 -1.6C-1.6 6 1.6 10.4 4.4 10.4C7 10.4 8 6 7.2 .4');
      ctx.lineCap = 'round';
      for (const [w, c] of [[2 + inkOf(lod) * 1.5, pal.ink], [2, pal.wear]]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.stroke(p);
      }
      coin(ctx, pal, 4.4, 12.4, 3.3, pal.wear, lod);
      ctx.fillStyle = pal.wearLight;
      ctx.beginPath();
      ctx.arc(3.6, 11.5, 1.1, 0, TAU);
      ctx.fill();
    } else if (pal.acc === 'cape') {
      // The cape goes round his neck.
      const p = svg('M-6 -1.4C-3 3 3.4 5 7.6 2L7.2 .2C3.4 2.4 -1.6 .8 -4.6 -2.8z');
      piece(ctx, pal, p, pal.wear, lod, lod ? 0.7 : 1);
      coin(ctx, pal, 5.6, 3, 1.7, pal.gold, lod);
    }
    if (pal.emblem) {
      const x = pal.acc === 'chain' ? -3.4 : 3;
      coin(ctx, pal, x, 10, 4, '#ffd23a', lod);
      ctx.fillStyle = '#4a1fd0';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 1.4 : 3;
        ctx.lineTo(x + Math.cos(a) * r, 10 + Math.sin(a) * r);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- on the head, in the head's own units
  // How far the hair stands above the skull, so that a hat sits on it.
  const HIGH = { afro: 8.4, mane: 6.4, curls: 5.4, quiff: 5, band: 4.6, dreads: 2.6, long: 3.2, tail: 1.6, pony: 1.6, bun: 1.6, buns: 1.6, short: 3.2, cap: 3.4, tophat: 3.2, mohawk: 4 };
  // A halo hangs clear of the hair. Where the hair under it stands higher than a hat sits: how high it
  // stands, in the units plain.js cuts hair in (they stretch with the skull), and how far forward the
  // halo goes to miss what stands up behind.
  const UNDER = { afro: [12], mohawk: [12], band: [6], long: [4.4], curls: [7.2], bun: [4, 2], pony: [6.4, 4], mane: [9.6], quiff: [8.4], cap: [4.4] };
  function head(ctx, who, pal, face, lod) {
    const acc = pal.acc;
    if (!acc || acc === 'cape' || acc === 'wings' || acc === 'chain') return;
    const P = Comic.Plain;
    const look = who.look || {};
    const F = P.FACES[who.head === 'generic' ? P.faceFor(look) : 'lanky'];
    const react = face === 'react';
    const [ex, ey] = F.eye;
    const [mx, my, mw] = F.mouth;
    const top = F.top - (Object.prototype.hasOwnProperty.call(HIGH, look.hair) ? HIGH[look.hair] : 0);
    const cx = (F.front + F.back) / 2;
    const w = (F.front - F.back) / 17.6;
    ctx.save();
    if (react) { // as plain.js throws it back
      ctx.translate(1, 3);
      ctx.rotate(-0.09);
      ctx.translate(-1, -3);
    }
    if (acc === 'shades') {
      const fx = F.front + 0.5;
      const arm = svg(`M${ex - 3} ${ey - 1.6}L${F.back + 5} ${ey - 0.4}L${F.back + 5} ${ey + 0.7}L${ex - 3} ${ey + 0.2}z`);
      piece(ctx, pal, arm, pal.wear, lod, 0.5);
      const far = svg(`M${ex + 2.4} ${ey - 2}L${fx + 1} ${ey - 1.8}L${fx + 0.8} ${ey + 1.2}L${ex + 3} ${ey + 1.8}z`);
      piece(ctx, pal, far, '#1b1b24', lod, 0.9);
      const lens = svg(`M${ex - 3.6} ${ey - 2.6}L${ex + 3} ${ey - 2.4}C${ex + 3.2} ${ey + 1} ${ex + 1.8} ${ey + 2.8} ${ex - 0.4} ${ey + 2.8}C${ex - 2.8} ${ey + 2.8} ${ex - 3.8} ${ey + 0.6} ${ex - 3.6} ${ey - 2.6}z`);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.8;
      ctx.stroke(lens);
      ctx.strokeStyle = pal.wear;
      ctx.lineWidth = 1.5;
      ctx.stroke(lens);
      ctx.fillStyle = '#1b1b24';
      ctx.fill(lens);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill(svg(`M${ex - 2.4} ${ey - 1.6}L${ex - 0.4} ${ey - 1.6}L${ex - 2} ${ey + 1}z`));
    } else if (acc === 'patch') {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(F.back + 0.6, ey - 6.4);
      ctx.lineTo(ex, ey - 1);
      ctx.lineTo(F.front + 0.2, ey + 1);
      ctx.stroke();
      piece(ctx, pal, svg(`M${ex - 3.4} ${ey - 2.4}L${ex + 3} ${ey - 1.8}C${ex + 3.2} ${ey + 1.4} ${ex + 1.4} ${ey + 3.4} ${ex - 0.4} ${ey + 3.2}C${ex - 2.6} ${ey + 3} ${ex - 3.8} ${ey + 0.8} ${ex - 3.4} ${ey - 2.4}z`), pal.wear, lod);
    } else if (acc === 'mask') {
      const skull = svg(F.out(react && F.react.mouth === 'shout' ? 1.3 : 0));
      const cloth = new Path2D();
      cloth.addPath(skull);
      cloth.ellipse(ex + 0.4, ey, 3.7, 2.9, -0.15, 0, TAU);
      cloth.closePath();
      cloth.moveTo(mx + 3, my);
      cloth.ellipse(mx - mw * 0.3, my + (react ? 1 : 0.2), mw * 0.85, react ? 3 : 2, -0.1, 0, TAU);
      ctx.save();
      ctx.clip(cloth, 'evenodd');
      ctx.fillStyle = pal.wear;
      ctx.fillRect(-30, -40, 60, 60);
      ctx.fillStyle = pal.wearShade;
      ctx.fill(svg(F.jaw));
      ctx.fillStyle = pal.wear.toLowerCase() === '#ffffff' ? '#d4202a' : '#fffdf8';
      ctx.fill(svg(`M${ex - 3} ${F.top - 3}C${ex - 1} ${ey - 6} ${ex} ${ey - 4} ${ex + 3.2} ${ey - 3}C${ex + 2} ${ey - 6} ${ex + 1.4} ${F.top + 2} ${ex + 2.4} ${F.top - 3}z`));
      ctx.fill(svg(`M${ex - 3.4} ${ey + 3}L${F.back + 4} ${ey + 1}L${F.back + 5} ${ey + 4}z`));
      ctx.restore();
      ctx.save();
      ctx.clip(skull);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = lod ? 1 : 1.3;
      ctx.stroke(cloth);
      ctx.restore();
    } else if (acc === 'crown') {
      ctx.translate(cx - 0.6, top + 3.4);
      ctx.rotate(-0.06);
      ctx.scale(w, 1);
      piece(ctx, pal, svg('M-7.6 0L-9.4 -9.6L-4.6 -5L-.4 -12.4L3.6 -5L8.8 -10L7.8 0C3 1.8 -3 1.8 -7.6 0z'), pal.wear, lod);
      ctx.fillStyle = pal.wearShade;
      ctx.fill(svg('M-7.6 0L-7.9 -2C-3 -.2 3 -.2 8 -2L7.8 0C3 1.8 -3 1.8 -7.6 0zM-9.4 -9.6L-4.6 -5L-5.6 -1.4L-7.8 -2z'));
      coin(ctx, pal, 0.4, -4, 1.5, pal.wear.toLowerCase() === '#ff4b4b' ? '#7fe9ff' : '#ff4b4b', lod);
    } else if (acc === 'horns') {
      ctx.translate(cx, F.top + 2.4);
      for (const d of [-1, 1]) {
        ctx.save();
        ctx.translate(d * 5 * w, d > 0 ? 0.6 : 0);
        ctx.scale(d, 1);
        piece(ctx, pal, svg('M-3 1C-2.6 -5 1 -8.6 7.6 -14.4C8.6 -8 6.6 -2.4 3 2.2C1 1.2 -1 .8 -3 1z'), pal.wear, lod);
        ctx.fillStyle = pal.wearShade;
        ctx.fill(svg('M3 2.2C6.6 -2.4 8.6 -8 7.6 -14.4C6.4 -8 4 -3 0 1.2z'));
        ctx.restore();
      }
    } else if (acc === 'halo') {
      const u = Object.prototype.hasOwnProperty.call(UNDER, look.hair) ? UNDER[look.hair] : null;
      const x = cx - 0.6 + ((u && u[1]) || 0);
      const y = (u ? -4 + ((F.top + 4) / -9.6) * (-9.6 - u[0]) : top) - 6;
      for (const [lw, c] of [[3 + inkOf(lod) * 2, pal.ink], [3, pal.wear], [0.9, pal.wearLight]]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(x, y, 10, 3, -0.08, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
    if (acc === 'mask' && look.hair === 'cap' && who.head === 'generic') P.draw(ctx, pal, { look, face, lod, layer: 'over' });
  }

  Comic.Wear = { slots, behind, shirt, head };
})();
