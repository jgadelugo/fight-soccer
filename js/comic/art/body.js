'use strict';
// Comic players, prototype: the figure. Limbs, trunk, shirt and shorts are drawn as smooth outlines
// that follow the joints, so one drawing serves every pose and build. Heads, hands and boots are
// rigid drawings (heads.js, parts.js) hung on the same joints. Owner: body.
//
// How a piece is made: its outline is stroked in thick ink, filled on top, and then shade, folds and
// thin ink are put inside a clip of that same outline. Pieces that belong together (trunk and
// sleeve, the two legs of the shorts) are inked first and filled afterwards, so no line runs
// where cloth or skin goes on.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const TAU = Math.PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const mid = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const SHADOW = [0.52, 0.854]; // light comes from the upper left

  // Ink, in units. Match size gets a heavier contour and drops the thin lines.
  const INK = [1.6, 0.88];

  // ------------------------------------------------------------ outlines
  // A smooth line through points; [x, y, 1] is a sharp corner. shut closes it.
  function trace(path, pts, shut, go) {
    const n = pts.length;
    if (!go) path.moveTo(pts[0][0], pts[0][1]);
    else path.lineTo(pts[0][0], pts[0][1]);
    const at = (i) => (shut ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
    // The tangent at a point, held short beside a near neighbour so that nothing loops.
    const tan = (i, len) => {
      const p = at(i);
      if (p[2]) return [0, 0];
      const a = at(i - 1);
      const b = at(i + 1);
      const d = dist(a, b) || 1;
      return [((b[0] - a[0]) / d) * len, ((b[1] - a[1]) / d) * len];
    };
    for (let i = 0; i < (shut ? n : n - 1); i++) {
      const p = at(i);
      const q = at(i + 1);
      const d = dist(p, q) * 0.34;
      const t = tan(i, d);
      const u = tan(i + 1, d);
      path.bezierCurveTo(p[0] + t[0], p[1] + t[1], q[0] - u[0], q[1] - u[1], q[0], q[1]);
    }
    if (shut) path.closePath();
    return path;
  }
  // Shades of one colour share a path. All go round the same way, or two that overlap would
  // cut a hole in each other.
  function round(pts) {
    let a = 0;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      a += p[0] * q[1] - q[0] * p[1];
    });
    return a < 0 ? pts.slice().reverse() : pts;
  }
  function poly(path, pts) {
    round(pts).forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
    path.closePath();
  }
  const shape = (pts) => trace(new Path2D(), pts, true);
  const line = (pts) => trace(new Path2D(), pts, false);

  // A brush stroke: thin at both ends, w thick in the middle, bent by b to one side.
  function brush(path, p, q, w, b) {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const mx = (p[0] + q[0]) / 2 + nx * (b || 0);
    const my = (p[1] + q[1]) / 2 + ny * (b || 0);
    path.moveTo(p[0], p[1]);
    path.quadraticCurveTo(mx + nx * w, my + ny * w, q[0], q[1]);
    path.quadraticCurveTo(mx - nx * w, my - ny * w, p[0], p[1]);
  }
  // A spike of shadow: broad at p, gone at q.
  function spike(path, p, q, w, b) {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const d = Math.hypot(dx, dy) || 1;
    const nx = (-dy / d) * w;
    const ny = (dx / d) * w;
    const k = b || 0;
    path.moveTo(p[0] + nx, p[1] + ny);
    path.quadraticCurveTo((p[0] + q[0]) / 2 + nx * (0.5 + k), (p[1] + q[1]) / 2 + ny * (0.5 + k), q[0], q[1]);
    path.quadraticCurveTo((p[0] + q[0]) / 2 - nx * (0.5 - k), (p[1] + q[1]) / 2 - ny * (0.5 - k), p[0] - nx, p[1] - ny);
    path.closePath();
  }

  // ------------------------------------------------------------ a limb of two bones
  // Half widths along the bones: [t, front, back]. Front is where a knee points, and where a
  // hanging arm looks at. Read off the approved sheets, in units.
  const LEG = {
    a: [[0.42, 5.5, 5.2], [0.55, 5.3, 4.9], [0.72, 4.7, 4.4], [0.88, 4.3, 3.9]], // it starts inside the shorts
    b: [[0.1, 4.2, 3.9], [0.24, 3.5, 4.4], [0.42, 3, 4.5], [0.62, 2.6, 3.5], [0.82, 2.3, 2.5], [1, 2.3, 2.3], [1.12, 2.3, 2.3]],
    joint: [4.5, 3.7],
  };
  const ARM = {
    a: [[0.34, 3.4, 3.2], [0.45, 3.5, 3.3], [0.7, 3, 2.9], [0.88, 2.7, 2.9]], // it starts inside the sleeve
    b: [[0.12, 2.8, 3.1], [0.3, 2.9, 3.3], [0.5, 2.6, 2.8], [0.75, 2.1, 2.2], [1, 1.9, 1.95], [1.1, 2, 2]],
    joint: [2.6, 3.1],
  };
  const row = (tab, t, i) => {
    if (t <= tab[0][0]) return tab[0][i];
    for (let k = 1; k < tab.length; k++) if (t <= tab[k][0]) return lerp(tab[k - 1][i], tab[k][i], (t - tab[k - 1][0]) / (tab[k][0] - tab[k - 1][0]));
    return tab[tab.length - 1][i];
  };

  // A, B, C: the joints. g: how thick; ga, gb: more for one bone. way: 1 the middle joint points
  // forwards, -1 backwards. end: narrower or wider where the hand or foot joins.
  function limb(A, B, C, prof, g, way, ga, gb, end) {
    const l1 = dist(A, B) || 1e-3;
    const l2 = dist(B, C) || 1e-3;
    const d1 = [(B[0] - A[0]) / l1, (B[1] - A[1]) / l1];
    const d2 = [(C[0] - B[0]) / l2, (C[1] - B[1]) / l2];
    const n1 = [d1[1], -d1[0]];
    const n2 = [d2[1], -d2[0]];
    const k = (way + 1) / 2;
    const g1 = g * (ga || 1);
    const g2 = g * (gb || 1);
    const w1 = (t, s) => (s > 0 ? lerp(row(prof.a, t, 2), row(prof.a, t, 1), k) : lerp(row(prof.a, t, 1), row(prof.a, t, 2), k)) * g1;
    const w2 = (t, s) => (s > 0 ? lerp(row(prof.b, t, 2), row(prof.b, t, 1), k) : lerp(row(prof.b, t, 1), row(prof.b, t, 2), k)) * g2 * lerp(1, end || 1, clamp(t * 2 - 1, 0, 1));
    const wj = (s) => ((s > 0 ? lerp(prof.joint[1], prof.joint[0], k) : lerp(prof.joint[0], prof.joint[1], k)) * (g1 + g2)) / 2;
    const p1 = (t, o) => [A[0] + d1[0] * t * l1 + n1[0] * o, A[1] + d1[1] * t * l1 + n1[1] * o];
    const p2 = (t, o) => [B[0] + d2[0] * t * l2 + n2[0] * o, B[1] + d2[1] * t * l2 + n2[1] * o];
    const cross = d1[0] * d2[1] - d1[1] * d2[0]; // + turns clockwise: the + side is outside
    const dot = clamp(d1[0] * d2[0] + d1[1] * d2[1], -1, 1);
    const bend = Math.acos(dot);
    const inner = cross > 0 ? -1 : 1; // the side the limb folds towards
    const bis = [n1[0] + n2[0], n1[1] + n2[1]];
    const bl = Math.hypot(bis[0], bis[1]);
    const nb = bl > 0.15 ? [bis[0] / bl, bis[1] / bl] : [d1[0] * -inner, d1[1] * -inner];
    const half = Math.max(0.2, Math.cos(bend / 2));
    let crease = null;
    const side = (s) => {
      const out = [];
      const fold = s === inner && bend > 0.4;
      for (const q of prof.a) {
        const p = p1(q[0], w1(q[0], s) * s);
        if (fold) { // inside the other bone's flesh: hidden by the fold
          const r = [p[0] - B[0], p[1] - B[1]];
          const u = (r[0] * d2[0] + r[1] * d2[1]) / l2;
          if (u > -0.05 && u < 1 && (r[0] * n2[0] + r[1] * n2[1]) * s < w2(u, s) * 1.04) continue;
        }
        out.push(p);
      }
      if (fold) {
        const reach = Math.min((wj(s) * 0.98) / half, Math.min(l1, l2) * 0.5);
        const c = [B[0] + nb[0] * s * reach, B[1] + nb[1] * s * reach];
        crease = c;
        out.push([c[0], c[1], bend > 0.75 ? 1 : 0]);
      } else if (bend > 0.6 && s !== inner) {
        // The outside of a bend: a kneecap or an elbow has two corners, not one round end.
        const w = wj(s);
        out.push(add(B, [n1[0] * s * w * 1.02 + d1[0] * w * 0.28, n1[1] * s * w * 1.02 + d1[1] * w * 0.28]));
        if (bend > 1.5) out.push([B[0] + nb[0] * s * w * 1.12, B[1] + nb[1] * s * w * 1.12]);
        out.push(add(B, [n2[0] * s * w * 1.02 - d2[0] * w * 0.28, n2[1] * s * w * 1.02 - d2[1] * w * 0.28]));
      } else out.push([B[0] + nb[0] * s * wj(s), B[1] + nb[1] * s * wj(s)]);
      for (const q of prof.b) {
        const p = p2(q[0], w2(q[0], s) * s);
        if (s !== inner && bend > 0.6 && q[0] < 0.15) continue; // the corner stands for it
        if (fold) {
          const r = [p[0] - A[0], p[1] - A[1]];
          const u = (r[0] * d1[0] + r[1] * d1[1]) / l1;
          if (u > 0 && u < 1.05 && (r[0] * n1[0] + r[1] * n1[1]) * s < w1(u, s) * 1.04) continue;
        }
        out.push(p);
      }
      return out;
    };
    const R = side(1);
    const L = side(-1);
    const path = shape(R.concat(L.slice().reverse()));
    return { A, B, C, d1, d2, n1, n2, l1, l2, w1, w2, wj, p1, p2, bend, inner, nb, crease, R, L, path };
  }

  // Hard-edged planes along the two sides of a limb. plane(face, w, i) says how deep one goes in from
  // the edge; face is how far that side looks away from the light, so nothing jumps while a limb
  // turns. A bent limb gets a plane for each bone, or it would run straight across the bend.
  function planes(path, M, prof, from, to, split, least, plane) {
    for (const s of [1, -1]) {
      const fold = split && s === M.inner && M.bend > 1;
      const a = [];
      const b = [];
      const one = (t) => a.push([M.n1, M.w1(t, s), (o) => M.p1(t, o)]);
      const two = (t) => b.push([M.n2, M.w2(t, s), (o) => M.p2(t, o)]);
      if (split) {
        const e = fold ? 0.76 : 1;
        for (let k = 0; k < 5; k++) one(lerp(from, e, k / 4));
        for (let k = 0; k < 5; k++) two(lerp(fold ? 0.34 : 0.06, to, k / 4));
      } else {
        for (const q of prof.a) if (q[0] > from) one(q[0]);
        for (const q of prof.b) if (q[0] < to) two(q[0]);
      }
      let i = 0;
      for (const part of split ? [a, b] : [a.concat(b)]) {
        const inn = [];
        const out = [];
        let most = 0;
        for (const [n, w, p] of part) {
          const deep = plane((n[0] * SHADOW[0] + n[1] * SHADOW[1]) * s, w, i++);
          most = Math.max(most, deep);
          inn.push(p((w - deep) * s));
          out.push(p((w + 3) * s));
        }
        if (most < least || inn.length < 3) continue;
        // Taper to nothing at the ends.
        const c = (p) => [p[0], p[1], 1];
        const z = inn.length - 1;
        trace(path, round([c(out[0]), ...inn.slice(1, -1), c(split ? out[z] : inn[z]), ...out.slice().reverse().map(c)]), true);
      }
    }
  }
  // A slow swell in the edge of a shadow, not teeth: hard facets read as cracks.
  const WAVE = [0.02, 0.14, 0.04, 0.12, 0.02, 0.1, 0.02, 0.06, 0, 0];
  function limbShade(path, M, prof, more) {
    const m = more || 0;
    planes(path, M, prof, prof === ARM ? 0.2 : 0.4, 1.05, M.bend > 1.2, 0.5, (face, w, i) => 2 * w * clamp(0.06 + face * (0.4 + m), 0, 0.5 + m) * (0.62 + WAVE[i % WAVE.length]));
  }
  // The rim of light down the side that looks up and to the left: narrow, and gone where the side turns.
  function limbLight(path, M, prof, from) {
    planes(path, M, prof, from, 0.95, true, 0.3, (face, w, i) => clamp(-face * 1.7 - 0.2, 0, 1) * (0.45 + 0.13 * w) * (i % 2 ? 1 : 0.75));
  }

  const put = (ctx, fill, path) => {
    ctx.fillStyle = fill;
    ctx.fill(path);
  };
  const inked = (ctx, pal, path, w) => {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = w * 2;
    ctx.stroke(path);
  };

  // ------------------------------------------------------------ leg
  // How far down the thigh the shorts come. A folded leg pulls them up.
  const hemOf = (M, S) => (S.shorts || 0.66) - 0.1 * clamp((M.bend - 0.7) / 1.3, 0, 1);
  // How far a thigh is swung up and to the front, 0 to 1. The shirt hem gets out of its way and the
  // shorts keep their size round it, as in the follow through of a shot.
  const liftOf = (M) => clamp((M.d1[0] - 0.35) / 0.5, 0, 1) * clamp((0.75 - M.d1[1]) / 0.6, 0, 1);
  // A tightly folded leg is seen a little from the front, so the shin is drawn shorter and the thigh
  // comes out from under the shorts; S.leg makes the thigh of a crouch longer. Hip and foot stay put.
  function kneeOf(J, n, S) {
    const B = J.build;
    const hip = J['hip' + n];
    const ankle = J['ankle' + n];
    const full = B.thigh + B.shin;
    const d = dist(hip, ankle) / full;
    const tight = clamp((0.72 - d) / 0.32, 0, 1);
    const low = clamp((1 - d) / 0.2, 0, 1) * (S.leg || 0);
    if (!tight && !low) return J['knee' + n];
    return Comic.Rig.knee(hip, ankle, B.thigh * (1 + 0.05 * tight + low), B.shin * (1 - 0.22 * tight + low * 0.5), J.pose['knee' + n]).p;
  }

  function leg(ctx, M, pal, who, J, n, lod, W) {
    const S = who.shape || {};
    inked(ctx, pal, M.path, W);
    put(ctx, pal.skin, M.path);
    ctx.save();
    ctx.clip(M.path);
    const sh = new Path2D();
    limbShade(sh, M, LEG, S.muscle ? 0.1 : 0);
    // The shorts throw a shadow on the thigh, longer on the dark side.
    const h = hemOf(M, S);
    const dark = M.n1[0] * SHADOW[0] + M.n1[1] * SHADOW[1] > 0 ? 1 : -1;
    poly(sh, [M.p1(h - 0.2, 9), M.p1(h + (dark > 0 ? 0.19 : 0.07), 9), M.p1(h + 0.05, dark * 1.5), M.p1(h + (dark > 0 ? 0.07 : 0.19), -9), M.p1(h - 0.2, -9)]);
    put(ctx, pal.skinShade, sh);
    if (lod) {
      // Light on the shin and along the thigh.
      const hi = new Path2D();
      limbLight(hi, M, LEG, h - 0.1);
      put(ctx, pal.skinLight, hi);
    }
    // Sock.
    const cuff = S.sock === 'band' ? 0.3 : 0.27;
    const c0 = M.p2(cuff, 9);
    const cm = M.p2(cuff - 0.07, 0);
    const c1 = M.p2(cuff + 0.02, -9);
    const sock = new Path2D();
    sock.moveTo(c0[0], c0[1]);
    sock.quadraticCurveTo(2 * cm[0] - (c0[0] + c1[0]) / 2, 2 * cm[1] - (c0[1] + c1[1]) / 2, c1[0], c1[1]);
    let e = M.p2(1.6, -9);
    sock.lineTo(e[0], e[1]);
    e = M.p2(1.6, 9);
    sock.lineTo(e[0], e[1]);
    sock.closePath();
    ctx.save();
    if (M.crease && M.bend > 0.9) {
      // Folded tight, the thigh lies in front: the sock stops at the crease.
      const v = [M.crease[0] - M.B[0], M.crease[1] - M.B[1]];
      const vl = Math.hypot(v[0], v[1]) || 1;
      let m = [-v[1] / vl, v[0] / vl];
      if (m[0] * M.d2[0] + m[1] * M.d2[1] < 0) m = [-m[0], -m[1]];
      const on = (t, o) => [M.B[0] + (v[0] / vl) * t + m[0] * o, M.B[1] + (v[1] / vl) * t + m[1] * o];
      const part = new Path2D();
      poly(part, [on(-20, 0), on(40, 0), on(40, 40), on(-20, 40)]);
      ctx.clip(part);
    }
    put(ctx, pal.socks, sock);
    ctx.save();
    ctx.clip(sock);
    const ss = new Path2D();
    const f = M.n2[0] * SHADOW[0] + M.n2[1] * SHADOW[1];
    const s = f > 0 ? 1 : -1;
    const dp = 0.35 + Math.abs(f) * 0.3;
    const at = (t, o) => M.p2(t, M.w2(t, s) * s * o);
    trace(ss, [at(cuff - 0.05, 1.5), at(cuff, 1 - dp * 0.5), at(0.5, 1 - dp * 1.4), at(0.7, 1 - dp * 0.9), at(0.85, 1 - dp * 1.7), at(1.15, 1 - dp * 1.5), at(1.2, 2), at(0.6, 2)], true);
    put(ctx, pal.sockShade, ss);
    if (lod && S.sock !== 'band') {
      const ribs = new Path2D();
      for (const [o, t0, t1] of [[0.55, 0.33, 0.8], [0.12, 0.3, 0.92], [-0.32, 0.31, 0.88], [-0.68, 0.36, 0.7]]) {
        const w = (t) => M.p2(t, o * (o > 0 ? M.w2(t, 1) : M.w2(t, -1)));
        trace(ribs, [w(t0), w((t0 + t1) / 2), w(t1)], false);
      }
      ctx.strokeStyle = pal.sockLine;
      ctx.lineWidth = 0.32;
      ctx.stroke(ribs);
    }
    ctx.restore();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = lod ? 0.78 : 1.1;
    ctx.beginPath();
    ctx.moveTo(c0[0], c0[1]);
    ctx.quadraticCurveTo(2 * cm[0] - (c0[0] + c1[0]) / 2, 2 * cm[1] - (c0[1] + c1[1]) / 2, c1[0], c1[1]);
    ctx.stroke();
    if (lod && S.sock === 'band') {
      const u0 = M.p2(cuff + 0.13, 9);
      const um = M.p2(cuff + 0.07, 0);
      const u1 = M.p2(cuff + 0.15, -9);
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(u0[0], u0[1]);
      ctx.quadraticCurveTo(2 * um[0] - (u0[0] + u1[0]) / 2, 2 * um[1] - (u0[1] + u1[1]) / 2, u1[0], u1[1]);
      ctx.stroke();
    }
    ctx.restore();
    const k = new Path2D();
    // Knee and shin, or the fold behind a bent knee.
    const way = J.pose['knee' + n] >= 0 ? 1 : -1;
    if (lod) {
      brush(k, add(M.B, rot(-0.4 * way, -2.6, 0)), add(M.B, [M.d2[0] * 2.4 + 0.9 * way, M.d2[1] * 2.4]), 0.42, 0.5 * way);
      if (S.muscle) {
        brush(k, M.p1(1, -way * 3), M.p1(0.76, -way * 0.6), 0.65, 0.4);
        brush(k, M.p1(0.74, way * 3.4), M.p1(0.96, way * 2.4), 0.4);
      }
    }
    if (M.crease && M.bend > 0.7) spike(k, mid(M.crease, M.B, -0.4), mid(M.crease, M.B, clamp(M.bend * 0.45, 0.3, 0.85)), M.bend > 1.3 ? 1.25 : 0.8);
    put(ctx, pal.ink, k);
    ctx.restore();
  }

  // ------------------------------------------------------------ boots, hands, heads
  // Until the drawings are there: plain shapes, only so that the joints can be judged.
  function bootAt(ctx, J, n, who, pal, lod) {
    const a = J['ankle' + n];
    ctx.save();
    ctx.translate(a[0], a[1]);
    ctx.rotate(J['foot' + n].a);
    // A knee that points the other way takes the boot with it: a wide stance seen from the front.
    const way = J.pose['knee' + n];
    if (way < 0) ctx.scale(Math.min(-0.6, way * 0.86), 1);
    const P = Comic.Parts;
    if (P && P.boot) {
      // The drawing's own ankle may sit higher or lower than this skeleton's: the sole decides.
      const own = (P.BOOTS && P.BOOTS[who.boot]) || (P.BOOTS && P.BOOTS.generic) || Comic.Rig.REF;
      // On the sheets it sits a little further back under the ankle than it is drawn.
      const k = J.build.boot;
      ctx.translate(-0.6 * k, J.build.ankle - (own.ankle || Comic.Rig.REF.ankle) * k);
      ctx.scale(k, k);
      P.boot(ctx, who.boot, pal, { lod });
    } else {
      const k = J.build.boot;
      const y = J.build.ankle;
      const b = shape([[-3 * k, -1], [3 * k, -1], [6 * k, 3], [13 * k, y - 4.5], [14 * k, y, 1], [-6.5 * k, y, 1], [-6 * k, y - 5]]);
      inked(ctx, pal, b, 1.4);
      put(ctx, pal.boot, b);
      ctx.fillStyle = pal.sole;
      ctx.fillRect(-6.5 * k, y - 2.6, 20.5 * k, 2.6);
    }
    ctx.restore();
  }
  function handAt(ctx, J, n, who, pal, lod, gk) {
    const w = J['wrist' + n];
    const k = (who.shape && who.shape.hand) || 1;
    const p = gk ? Object.assign({}, pal, { skin: pal.glove, skinShade: pal.gloveShade, skinLight: pal.glove }) : pal;
    ctx.save();
    ctx.translate(w[0], w[1]);
    ctx.rotate(-J['hand' + n]);
    ctx.scale(k, k);
    if (Comic.Parts && Comic.Parts.hand) Comic.Parts.hand(ctx, J.pose['hand' + n], p, { lod, gk, far: n === 'F' });
    else {
      const b = shape([[-2.2, 0], [-3.4, 3], [-2.8, 7], [0, 8], [2.8, 7], [3.4, 3], [2.2, 0]]);
      inked(ctx, pal, b, 1.4);
      put(ctx, p.skin, b);
    }
    ctx.restore();
  }
  // Heavy shoulders stand in front of all the hair: the locks a head draws over the shirt go to the
  // back with the rest of the mane, or they cut tabs out of the shoulder. Only the head stays on top.
  function behind(ctx, id, own, J, pal, lod, layer) {
    const H = Comic.Heads;
    const face = H.DRAWN[id][J.pose.face] ? J.pose.face : 'set';
    const locks = own.order.slice(0, -1);
    if (layer === 'back') H.draw(ctx, id, pal, { layer, face: J.pose.face, hair: J.hair, lod });
    for (const g of layer === 'back' ? locks : own.order.slice(-1)) {
      const from = (own.share && own.share[g]) || face;
      const s = own.sway[g];
      ctx.save();
      if (s && J.hair) {
        ctx.translate(s[1], s[2]);
        ctx.rotate(-J.hair * s[0]);
        ctx.translate(-s[1], -s[2]);
      }
      if (H.DRAWN[id][from][g]) H.paint(ctx, H.DRAWN[id][from][g], pal, own.ink[from][lod ? 1 : 0]);
      ctx.restore();
    }
  }
  // mane: 0 to 1, how far the curls behind it have grown (OSCARZILLA). pal.big: the practice switch.
  function headAt(ctx, J, who, pal, lod, layer, mane) {
    ctx.save();
    ctx.translate(J.head[0], J.head[1]);
    ctx.rotate(J.nod);
    const k = (J.build.head || 1) * (pal.big ? 1.9 : 1);
    ctx.scale(k, k);
    if (mane > 0 && layer === 'back') {
      ctx.translate(1, -5);
      ctx.scale(1 + mane * 1.1, 1 + mane * 1.1);
      ctx.translate(-1, 5);
    }
    // An id without a drawing gets the plain shape, never a player with no head.
    const H = Comic.Heads;
    const own = H && H.HEADS && H.HEADS[who.head];
    if (who.shape && who.shape.block && own && own.order.length > 1) behind(ctx, who.head, own, J, pal, lod, layer);
    else if (H && (!H.LIST || H.LIST[who.head])) H.draw(ctx, who.head, pal, { layer, face: J.pose.face, hair: J.hair, lod, look: who.look });
    else if (layer === 'front') {
      const b = shape([[-5, -3], [-6, -10], [0, -14], [7, -11], [8, -4], [8.5, 0], [6, 4], [0, 1]]);
      inked(ctx, pal, b, 1.4);
      put(ctx, pal.skin, b);
    }
    if (layer === 'front' && pal.acc && Comic.Wear) Comic.Wear.head(ctx, who, pal, J.pose.face, lod);
    ctx.restore();
  }

  // ------------------------------------------------------------ arm
  const CUFF = 0.64; // how far down the upper arm a sleeve comes
  function arm(ctx, M, pal, who, J, n, lod, W, gk) {
    inked(ctx, pal, M.path, W);
    flesh(ctx, M, pal, who, n, lod, gk);
  }
  // The hand is a drawing of its own. Laying the end of the forearm over its cut edge joins the two.
  function joinHand(ctx, M, pal, who, n, lod, gk) {
    if (gk) return; // a glove ends in a cuff
    ctx.save();
    const c = new Path2D();
    poly(c, [M.p2(0.86, 9), M.p2(0.86, -9), M.p2(1.1, -9), M.p2(1.1, 9)]);
    ctx.clip(c);
    flesh(ctx, M, pal, who, n, 0, gk);
    ctx.restore();
  }
  function flesh(ctx, M, pal, who, n, lod, gk) {
    const S = who.shape || {};
    put(ctx, gk ? pal.shirt : pal.skin, M.path);
    ctx.save();
    ctx.clip(M.path);
    const sh = new Path2D();
    limbShade(sh, M, ARM, S.muscle ? 0.12 : 0);
    const dark = M.n1[0] * SHADOW[0] + M.n1[1] * SHADOW[1] > 0 ? 1 : -1;
    if (!gk) {
      poly(sh, [M.p1(CUFF, 9), M.p1(CUFF + (dark > 0 ? 0.32 : 0.14), 9), M.p1(CUFF + 0.12, 0), M.p1(CUFF + (dark > 0 ? 0.14 : 0.32), -9), M.p1(CUFF, -9)]);
    }
    put(ctx, gk ? pal.shirtShade : pal.skinShade, sh);
    if (lod) {
      const hi = new Path2D();
      limbLight(hi, M, ARM, CUFF - 0.2);
      put(ctx, gk ? Comic.Kit.light(pal.shirt) : pal.skinLight, hi);
    }
    const k = new Path2D();
    if (lod && !S.muscle) {
      brush(k, add(M.B, [M.nb[0] * -M.inner * 0.4 - M.d1[0] * 1.6, M.nb[1] * -M.inner * 0.4 - M.d1[1] * 1.6]), add(M.B, [M.nb[0] * -M.inner * 1.2 + M.d2[0] * 1.8, M.nb[1] * -M.inner * 1.2 + M.d2[1] * 1.8]), 0.24);
    }
    if (M.crease && M.bend > 0.7) spike(k, mid(M.crease, M.B, -0.4), mid(M.crease, M.B, clamp(M.bend * 0.42, 0.3, 0.72)), S.muscle ? 0.35 : 0.55);
    if (lod && S.muscle) {
      // Biceps against triceps, the long muscle over the elbow, the split of the forearm.
      const o = M.inner;
      spike(k, M.p1(1, M.w1(0.9, o) * o * 0.95), M.p1(0.68, M.w1(0.7, o) * o * 0.05), 0.65, 0.35);
      brush(k, M.p1(0.74, M.w1(0.7, -o) * -o * 0.5), M.p2(0.2, M.w2(0.2, -o) * -o * 0.45), 0.45, 0.9 * o);
      brush(k, M.p2(0.1, M.w2(0.2, o) * o * 0.15), M.p2(0.7, M.w2(0.7, o) * o * 0.4), 0.42, 1.1 * o);
    }
    put(ctx, pal.ink, k);
    if (S.wristband && n === 'N' && !gk) {
      const b = new Path2D();
      const q = [M.p2(0.74, 6), M.p2(0.74, -6), M.p2(1, -6), M.p2(1, 6)];
      q.forEach((p, i) => (i ? b.lineTo(p[0], p[1]) : b.moveTo(p[0], p[1])));
      b.closePath();
      put(ctx, pal.white, b);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 0.9;
      ctx.stroke(b);
    }
    ctx.restore();
  }

  // The sleeve: a flared tube from the shoulder to the cuff. Gives its outline, stripes and trim.
  function sleeve(M, who, g) {
    const fit = (who.shape && who.shape.fit) || 1;
    // Round over the deltoid, then down to the cuff.
    const w = (t) => lerp(3.4, 4.7, clamp(t / 0.42, 0, 1)) * g * fit;
    const dl = (who.shape && who.shape.deltoid) || 1;
    const p = M.p1;
    const c = CUFF;
    let cap = [p(-0.2, 1.4 * g), p(-0.2, -1.1 * g), p(-0.02, -w(0) * 0.92 * dl)];
    if (who.shape && who.shape.block) {
      // Heavy shoulders are a round dome, not a lid.
      // Low and flat: it slopes from the neck into the sleeve and stays under the chin.
      const r = w(0.12) * 0.9;
      cap = [0.14, 0.32, 0.5, 0.68, 0.86].map((k) => p(-(Math.sin(k * Math.PI) * r * 0.45) / M.l1, Math.cos(k * Math.PI) * r));
    }
    const pts = [...(cap.length > 3 ? [] : [p(-0.04, w(0))]), p(0.2, w(0.2)), [...p(c - 0.02, w(c) * 0.98), 1], p(c + 0.045, 0), [...p(c, -w(c) * 0.86), 1], p(0.28, -w(0.42) * 0.93 * dl), ...cap.slice().reverse()];
    const band = 0.17 / Math.max(0.7, g * 0.8);
    const trim = new Path2D();
    const a = p(c - band, 12);
    const m = p(c - band + 0.05, 0);
    const b = p(c - band, -12);
    trim.moveTo(a[0], a[1]);
    trim.quadraticCurveTo(2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2, b[0], b[1]);
    const e = p(c + 0.4, -12);
    const f = p(c + 0.4, 12);
    const edge = new Path2D(trim);
    trim.lineTo(e[0], e[1]);
    trim.lineTo(f[0], f[1]);
    trim.closePath();
    return { path: shape(pts), trim, edge, w };
  }
  // The captain's, on the near sleeve above the cuff.
  function armband(ctx, M, sl, pal, lod) {
    const b = new Path2D();
    [M.p1(0.2, 12), M.p1(0.2, -12), M.p1(0.42, -12), M.p1(0.42, 12)].forEach((p, i) => (i ? b.lineTo(p[0], p[1]) : b.moveTo(p[0], p[1])));
    b.closePath();
    ctx.save();
    ctx.clip(sl.path);
    put(ctx, pal.armband, b);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = lod ? 0.7 : 0.9;
    ctx.stroke(b);
    ctx.restore();
  }
  function paintSleeve(ctx, M, sl, pal, lod) {
    put(ctx, pal.shirt, sl.path);
    ctx.save();
    ctx.clip(sl.path);
    if (pal.stripes) {
      const st = new Path2D();
      const w = sl.w(1);
      for (const o of [-0.42, 0.42]) {
        const pts = [M.p1(-0.4, (o - 0.2) * w * 0.8), M.p1(0.2, (o - 0.21) * w), M.p1(0.9, (o - 0.21) * w), M.p1(0.9, (o + 0.21) * w), M.p1(0.2, (o + 0.21) * w), M.p1(-0.4, (o + 0.2) * w * 0.8)];
        pts.forEach((p, i) => (i ? st.lineTo(p[0], p[1]) : st.moveTo(p[0], p[1])));
        st.closePath();
      }
      put(ctx, pal.stripe, st);
    }
    // Shade under the arm, with a spike that points up the sleeve.
    const s = M.n1[0] * SHADOW[0] + M.n1[1] * SHADOW[1] > 0 ? 1 : -1;
    const w = sl.w(1);
    const sh = new Path2D();
    trace(sh, [[...M.p1(-0.12, s * w * 1.4), 1], [...M.p1(0.06, s * w * 0.72), 1], M.p1(0.3, s * w * 0.56), [...M.p1(CUFF + 0.1, s * w * 0.3), 1], [...M.p1(CUFF + 0.2, s * w * 1.6), 1]], true);
    cloth(ctx, pal, sh);
    put(ctx, pal.trim, sl.trim);
    ctx.save();
    ctx.clip(sl.trim);
    const ts = new Path2D();
    const q = [M.p1(0.3, s * w * 0.3), M.p1(1, s * w * 0.12), M.p1(1, s * w * 1.6), M.p1(0.3, s * w * 1.6)];
    q.forEach((p, i) => (i ? ts.lineTo(p[0], p[1]) : ts.moveTo(p[0], p[1])));
    put(ctx, pal.trimShade, ts);
    ctx.restore();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = lod ? 0.6 : 0.8;
    ctx.stroke(sl.edge);
    ctx.restore();
  }
  // Shade on a shirt. A striped one has two colours to darken, so there it is a veil of ink.
  function cloth(ctx, pal, path) {
    if (pal.stripes) put(ctx, 'rgba(34,30,74,0.27)', path);
    else put(ctx, pal.shirtShade, path);
  }

  // ------------------------------------------------------------ trunk
  // A curved spine from the hips to the neck. at(s, x): s 0 hips, 1 neck; x across, + to the front.
  function spine(J, who) {
    const S = who.shape || {};
    const H = J.hip;
    const N = J.neck;
    const L = J.build.torso;
    const c = add(H, rot(0, -L * 0.5, J.lean * 0.45));
    const open = 0.8 + 0.2 * Math.abs(J.pose.twist);
    const broad = J.build.chest;
    const waist = broad * (S.waist || 1) * 0.5 + 0.5 * (S.waist || 1);
    const size = (s) => open * lerp(waist, broad, clamp((s - 0.2) / 0.45, 0, 1));
    const at = (s, x) => {
      const u = 1 - s;
      const p = s < 0 ? [H[0] + 2 * s * (c[0] - H[0]), H[1] + 2 * s * (c[1] - H[1])] : s > 1 ? [N[0] + 2 * (s - 1) * (N[0] - c[0]), N[1] + 2 * (s - 1) * (N[1] - c[1])] : [u * u * H[0] + 2 * u * s * c[0] + s * s * N[0], u * u * H[1] + 2 * u * s * c[1] + s * s * N[1]];
      const k = clamp(s, 0, 1);
      const t = [(1 - k) * (c[0] - H[0]) + k * (N[0] - c[0]), (1 - k) * (c[1] - H[1]) + k * (N[1] - c[1])];
      const d = Math.hypot(t[0], t[1]) || 1;
      const w = x * size(s);
      return [p[0] - (t[1] / d) * w, p[1] + (t[0] / d) * w];
    };
    at.size = size;
    return at;
  }
  const BACK = [[0.03, -11.1], [0.1, -10.8], [0.18, -10], [0.28, -8.5], [0.4, -7.7], [0.55, -7.8], [0.7, -8.4]];
  const FRONT = [[0.05, 5.8], [0.12, 5.2], [0.21, 4.1], [0.33, 4.6], [0.47, 6.3], [0.62, 7.6]];
  // A heavy chest (shape.block) is a broad V: very wide under the arms, running down to a waist that
  // still fills the shorts, with no nip on the way. Same heights as above, but in units across.
  const BIG_BACK = [[0.03, -10], [0.1, -9.4], [0.18, -9.5], [0.28, -10.4], [0.4, -12.6], [0.55, -14.8], [0.7, -15.4]];
  const BIG_FRONT = [[0.05, 8.6], [0.12, 8.2], [0.21, 8.5], [0.33, 10], [0.47, 11.8], [0.62, 12]];
  const chest = (J, x, y) => add(J.neck, rot(x, y, J.lean)); // from the base of the neck, the chest upright

  function trunk(J, who, at, AN, AF, lift) {
    const block = (who.shape && who.shape.block) || 0;
    const side = (tab, big) => tab.map((q, i) => mid(at(q[0], q[1]), at(q[0], big[i][1] / at.size(q[0])), block));
    const b = side(BACK, BIG_BACK);
    const f = side(FRONT.map((q, i) => [Math.max(q[0], 0.05 + 0.17 * lift + 0.04 * i * lift), q[1]]), BIG_FRONT.map((q, i) => [Math.max(q[0], 0.05 + 0.17 * lift + 0.04 * i * lift), q[1]]));
    // The shoulders, whichever is the one at the back now.
    const near = J.shN;
    const far = J.shF;
    const g = J.build.girth;
    const back = J.pose.twist >= 0 ? near : far;
    const fore = J.pose.twist >= 0 ? far : near;
    const br = J.build.chest;
    const S = who.shape || {};
    // A raised arm lifts the shoulder of the shirt with it.
    const M = back === near ? AN : AF;
    const up = Math.abs(M.n1[1]);
    const s = M.n1[1] > 0 ? -1 : 1;
    const dome = rot(0.2, -3 * g * (S.traps || 1) * (block ? 0.55 : 1), J.lean);
    const cap = [lerp(dome[0], M.n1[0] * s * 3.6 * g, up), lerp(dome[1], M.n1[1] * s * 3.6 * g, up)];
    const top = [
      add(back, rot(-2.6 * g, -0.4, J.lean)),
      add(back, cap),
      chest(J, -2 * br, -2.4 * (S.traps || 1)),
      chest(J, 4.6 * br, 0.4),
      add(fore, rot(-0.6, -2 * g * (S.traps || 1), J.lean)),
      add(fore, rot(1.5 * g, 1.2, J.lean)),
    ];
    // A heavy player's hem hangs in a curve over the shorts.
    const sag = 0.06 * block * (1 - lift);
    const hem = [[...b[0], 1], at(-0.015 - sag + 0.05 * lift, -5), at(-0.02 - sag + 0.17 * lift, 1), [...f[0], 1]];
    return shape(hem.concat(f.slice(1), top.slice().reverse(), b.slice(1).reverse()));
  }

  function paintTrunk(ctx, J, who, pal, at, path, lod, again) {
    put(ctx, pal.shirt, path);
    ctx.save();
    ctx.clip(path);
    if (pal.stripes) {
      const st = new Path2D();
      const n = lod ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const u0 = (i + 0.28) / n;
        const u1 = (i + 0.76) / n;
        const x = (u, s) => lerp(-10.6, 10.4, u) * lerp(0.86, 1.02, clamp(s * 1.4, 0, 1));
        const S = [-0.2, 0.15, 0.45, 0.8, 1.2];
        trace(st, S.map((s) => at(s, x(u0, s))).concat(S.slice().reverse().map((s) => at(s, x(u1, s)))).map((p, k) => (k === 0 || k === 4 || k === 5 || k === 9 ? [p[0], p[1], 1] : p)), true);
      }
      put(ctx, pal.stripe, st);
    }
    // Few, long shapes with calm edges. A point [s, x, 1] is where a fold runs out.
    const sh = new Path2D();
    const fold = (q) => trace(sh, round(q.map((p) => (p[2] ? [...at(p[0], p[1]), 1] : at(p[0], p[1])))), true);
    // Down the back and under the near arm, with one fold pulled towards the chest.
    fold([[0.95, -18, 1], [0.7, -8.4], [0.5, -0.6, 1], [0.47, -5.6], [0.28, -6.8], [0.1, -5.2], [-0.3, -7, 1], [-0.3, -18, 1]]);
    // Under the chest, up the front.
    fold([[0.62, 18, 1], [0.5, 6.6], [0.3, -1.4, 1], [0.32, 5], [0.2, 18, 1]]);
    // A heavy chest throws a shadow under itself.
    if (who.shape && who.shape.block) fold([[0.56, -8, 1], [0.53, 0], [0.57, 9, 1], [0.5, 6], [0.455, -0.5], [0.49, -5]]);
    // The waist lies on the hem.
    fold([[0.1, -18, 1], [0.035, -6], [0.04, 2], [0.1, 18, 1], [-0.3, 18, 1], [-0.3, -18, 1]]);
    cloth(ctx, pal, sh);
    if (again) return ctx.restore(); // only the cloth
    // Each fold hangs from where the cloth is held: the armpit, the chest, the hip.
    const k = new Path2D();
    if (who.shape && who.shape.muscle) brush(k, at(0.55, -7), at(0.55, 5.5), 0.6, -2.4);
    else brush(k, at(0.6, -8.4), at(0.48, -1.6), 0.45, -1);
    if (lod) {
      brush(k, at(0.17, -9.4), at(0.2, 1.6), 0.36, -2);
      brush(k, at(0.46, 7), at(0.24, 2.4), 0.32, 1.2);
    }
    put(ctx, pal.ink, k);
    if (lod && !pal.stripes) {
      const hi = new Path2D();
      brush(hi, chest(J, -2.5, 0.4), add(J.shN, rot(0, -1.4, J.lean)), 0.3);
      put(ctx, Comic.Kit.light(pal.shirt, 0.5), hi);
    }
    ctx.restore();
  }

  // Neck, the skin in the opening of the shirt, and the collar on top.
  function neck(ctx, J, who, pal, lod, W) {
    const S = who.shape || {};
    const g = S.neck || 1;
    const br = lerp(1, J.build.chest, 0.6);
    const front = clamp(J.pose.twist, -1, 1);
    const slide = (1 - Math.max(0, front)) * 2;
    const round = S.collar === 'round';
    const vee = S.vee || 1; // how deep the opening goes
    const L = chest(J, -1.3 * br, -2);
    const R = chest(J, (5.8 + slide * 0.4) * br, 1);
    const low = chest(J, (4.4 + slide) * lerp(1, br, 0.4), round ? 4 : 5.1 * vee);
    const h = J.head;
    const up = (x, y) => add(h, rot(x * g, y, (J.nod + J.lean) / 2));
    const col = shape([[...L, 1], up(-2.9, 0.5), [...up(-1.6, -2.6), 1], [...up(4, -4), 1], up(3.6, 1), [...R, 1]]);
    inked(ctx, pal, col, W);
    const open = new Path2D();
    open.moveTo(L[0], L[1]);
    const c0 = chest(J, (round ? -0.5 : 1.3) * br, round ? 4.4 : 2.3 * vee);
    const c1 = chest(J, (round ? 7 : 6) * br, round ? 4.6 : 3.3 * vee);
    if (front > -0.35) {
      open.quadraticCurveTo(c0[0], c0[1], low[0], low[1]);
      open.quadraticCurveTo(c1[0], c1[1], R[0], R[1]);
    } else open.lineTo(R[0], R[1]);
    const v = new Path2D(open);
    v.closePath();
    put(ctx, pal.skin, v);
    put(ctx, pal.skin, col);
    ctx.save();
    const both = new Path2D(col);
    both.addPath(v);
    ctx.clip(both);
    const sh = new Path2D();
    // The jaw's shadow, and a fold of it down the throat.
    poly(sh, [up(-0.6, -6), up(0.4, 1.4), mid(up(2.4, 3), low, 0.45), chest(J, 4.6 * br, 2.5), chest(J, 9 * br, 3), up(8, -6)]);
    put(ctx, pal.skinShade, sh);
    const k = new Path2D();
    if (lod) brush(k, up(0.4, 0.6), mid(up(0.4, 0.6), low, 0.72), 0.32, 0.5);
    spike(k, up(3, 0), mid(up(2.6, 0), low, 0.55), 1);
    put(ctx, pal.ink, k);
    ctx.restore();
    // The trim follows the opening.
    const tw = (round ? 1.25 : 1.35) * lerp(1, br, 0.5);
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = tw + (lod ? 1.05 : 1.3);
    ctx.stroke(open);
    // A band of cloth has ends: ink closes them.
    ctx.lineCap = 'round';
    ctx.lineWidth = lod ? 0.85 : 1.2;
    const ends = new Path2D();
    for (const [p, q] of [[L, front > -0.35 ? c0 : R], [R, front > -0.35 ? c1 : L]]) {
      const d = dist(p, q) || 1;
      const u = [((q[0] - p[0]) / d) * -0.2, ((q[1] - p[1]) / d) * -0.2];
      const n = [(-(q[1] - p[1]) / d) * tw * 0.52, ((q[0] - p[0]) / d) * tw * 0.52];
      ends.moveTo(p[0] + u[0] + n[0], p[1] + u[1] + n[1]);
      ends.lineTo(p[0] + u[0] - n[0], p[1] + u[1] - n[1]);
    }
    ctx.stroke(ends);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = tw;
    ctx.stroke(open);
    ctx.lineJoin = ctx.lineCap = 'round';
  }

  // ------------------------------------------------------------ shorts
  // One leg of them, with the seat: from the waist down the thigh to an open hem.
  function tube(J, n, M, at, who, C, other) {
    const S = who.shape || {};
    const lift = liftOf(M);
    const hem = hemOf(M, S) + 0.1 * lift;
    const g = lerp(1, J.build.girth, 0.8) * (S.hips || 1);
    const way = J.pose['knee' + n];
    const up = [Math.sin(J.lean * 0.35), -Math.cos(J.lean * 0.35)];
    const high = (p) => (p[0] - J.hip[0]) * up[0] + (p[1] - J.hip[1]) * up[1];
    const w = (t) => lerp(6.6, 5.6, t) * g;
    const flare = S.flare || 0.6;
    // Never narrower than the thigh inside, or the skin shows as specks beside the cloth.
    const wide = (t, s, more) => Math.max(w(t), M.w1(t, s) + more);
    const back = [];
    const fore = [];
    // What would stand higher than the waist is left out, a raised thigh a little less strictly.
    // Between two spread thighs the cloth is cut up to the crotch.
    const apart = clamp((1 - M.d1[0] * other.d1[0] - M.d1[1] * other.d1[1]) * 1.3 - 0.2, 0, 1);
    const inn = M.n1[0] * other.d1[0] + M.n1[1] * other.d1[1] > 0 ? 1 : -1;
    const crotch = mid(C, J.hip, 0.38 * apart);
    const side = (t, s) => {
      const p = M.p1(t, wide(t, s, 0.4) * s);
      if (s !== inn || !apart) return p;
      const e = M.p1(hem - 0.14, w(1) * s);
      return mid(p, mid(crotch, e, Math.min(1, t / (hem - 0.14))), apart);
    };
    for (const u of [0.06, 0.36, 0.68]) {
      const t = u * hem;
      const top = (u > 0.6 ? 4.5 : u > 0.3 ? 2.4 : 1) + 6 * lift;
      let p = side(t, -1);
      if (high(p) < top) back.push(p);
      p = side(t, 1);
      if (high(p) < top) fore.push(p);
    }
    // The seat: round behind a leg that is in front, and part of the thigh once that goes back.
    const seat = add(J.hip, rot(-7.3 * g * (S.seat || 1) * (1 + 0.1 * lift), 4.4 * g * (1 + 0.25 * lift), J.lean * 0.35));
    const kb = clamp((M.d1[0] + 0.25) / 0.55, 0, 1);
    if (back.length) back[0] = mid(back[0], seat, kb);
    const hb = M.p1(hem, -Math.max(w(1) + flare, M.w1(hem, -1) + 1.1));
    const hf = M.p1(hem - 0.02 * (way || 1), Math.max(w(1) + flare, M.w1(hem, 1) + 1.1));
    // In a heavy, wide stance each leg of the shorts stops at the middle of the waist, so that the
    // edge of the near one is the centre seam and not a line across the lap.
    const half = (S.block || 0) * apart;
    const ahead = clamp((M.d1[0] - other.d1[0]) * 1.5, -1, 1);
    const wb = at(0.14, lerp(-9.4, -0.6, half * Math.max(0, ahead)));
    const wf = at(0.14 + 0.16 * lift, lerp(5.4 + 3.6 * (S.block || 0), 0.6, half * Math.max(0, -ahead)));
    const arch = M.p1(hem - 0.13, 0);
    const pts = [[...wb, 1], ...back, [...hb, 1], arch, [...hf, 1], ...fore.reverse(), [...wf, 1]];
    // The inside of the far edge shows in the open hem.
    // Less of it at a folded knee, where the thigh leaves the cloth.
    const deep = 1 - 0.75 * clamp((M.bend - 0.9) / 0.8, 0, 1);
    // Its corners stay a little inside the hem's, or they stick out as specks.
    const ib = M.p1(hem - 0.09, -(w(1) + flare) * 0.55);
    const inf = M.p1(hem - 0.09, (w(1) + flare) * 0.55);
    const inside = shape([[...ib, 1], M.p1(hem - 0.2, 0), [...inf, 1], M.p1(hem + 0.07 * deep, w(1) * 0.5), M.p1(hem + 0.09 * deep, 0), M.p1(hem + 0.07 * deep, -w(1) * 0.5)]);
    return { waist: at(0.15, -2.8), path: shape(pts), inside, hb, hf, arch, back, fore, w, hem, C };
  }
  function paintShorts(ctx, T, M, pal, who, J, lod, n) {
    put(ctx, pal.shorts, T.path);
    ctx.save();
    ctx.clip(T.path);
    const s = M.n1[0] * SHADOW[0] + M.n1[1] * SHADOW[1] > 0 ? 1 : -1;
    const w = T.w(1);
    const sh = new Path2D();
    trace(sh, [[...M.p1(T.hem + 0.15, s * w * 1.6), 1], [...M.p1(T.hem + 0.1, s * w * 0.3), 1], M.p1(T.hem * 0.55, s * w * 0.62), [...M.p1(0, s * w * 0.9), 1], [...M.p1(0, s * w * 1.6), 1]], true);
    put(ctx, pal.shortsShade, sh);
    if (lod) {
      const hi = new Path2D();
      if (!(who.shape && who.shape.block)) brush(hi, M.p1(0.12, -s * w * 0.78), M.p1(T.hem - 0.1, -s * w * 0.82), 0.4);
      put(ctx, Comic.Kit.light(pal.shorts, 0.22), hi);
    }
    if (who.shape && who.shape.flash && n === 'N') {
      // Chipi's white accent runs down the side and turns along the hem.
      ctx.strokeStyle = pal.white;
      ctx.lineWidth = 2;
      ctx.lineCap = 'butt';
      const u = J.lean * 0.35;
      ctx.stroke(line([T.waist, add(J.hip, rot(-4.9, -0.6, u)), mid(add(J.hip, rot(-4.6, 2.6, u)), M.p1(0.22, -1.4), 0.4), M.p1(T.hem * 0.75, 0.2), M.p1(T.hem + 0.1, 0.9)]));
      ctx.lineCap = 'round';
    }
    const k = new Path2D();
    const c = T.C;
    // Two short folds that fan out from the crotch.
    brush(k, c, M.p1(T.hem * 0.34, s * w * 0.1), 0.4, 0.5);
    if (lod) brush(k, mid(c, M.p1(0.4, 0), 0.2), M.p1(T.hem * 0.6, -s * w * 0.3), 0.3, -0.7);
    put(ctx, pal.ink, k);
    ctx.restore();
  }

  // ------------------------------------------------------------ the whole player
  function draw(ctx, J, who, pal, o) {
    o = o || {};
    const lod = o.lod === undefined ? 1 : o.lod;
    const gk = !!o.gk;
    const W = INK[lod ? 1 : 0];
    const S = who.shape || {};
    const far = Comic.Kit.far(pal, lod ? 0.24 : 0.42);
    const g = J.build.girth;
    const at = spine(J, who);
    const LF = limb(J.hipF, kneeOf(J, 'F', S), J.ankleF, LEG, g * 0.98, J.pose.kneeF, S.thigh, S.calf);
    const LN = limb(J.hipN, kneeOf(J, 'N', S), J.ankleN, LEG, g, J.pose.kneeN, S.thigh, S.calf);
    const AF = limb(J.shF, J.elbowF, J.wristF, ARM, g * 0.96 * (S.arm || 1), 1, 1, S.fore, S.wrist);
    const AN = limb(J.shN, J.elbowN, J.wristN, ARM, g * (S.arm || 1), 1, 1, S.fore, S.wrist);
    ctx.save();
    if (who.size && who.size !== 1) ctx.scale(who.size, who.size);
    ctx.lineJoin = ctx.lineCap = 'round';

    if (Comic.Wear) Comic.Wear.behind(ctx, J, pal, lod);
    headAt(ctx, J, who, pal, lod, 'back', o.mane);

    // Far arm, behind everything.
    arm(ctx, AF, far, who, J, 'F', lod, W, gk);
    handAt(ctx, J, 'F', who, far, lod, gk);
    joinHand(ctx, AF, far, who, 'F', lod, gk);
    const sF = sleeve(AF, who, g * 0.94 * (S.arm || 1));
    inked(ctx, pal, sF.path, W);
    paintSleeve(ctx, AF, sF, far, lod);

    // Legs: the far one, then the near one. Each lies between the inside of its hem and the shorts.
    const mean = [LN.d1[0] + LF.d1[0], LN.d1[1] + LF.d1[1]];
    const ml = Math.hypot(mean[0], mean[1]);
    const C = ml > 0.3 ? add(J.hip, [(mean[0] / ml) * 6.6, (mean[1] / ml) * 6.6]) : add(J.hip, rot(0, 6.6, J.lean * 0.35));
    for (const [n, M, p] of [['F', LF, far], ['N', LN, pal]]) {
      const T = tube(J, n, M, at, who, C, n === 'F' ? LN : LF);
      inked(ctx, pal, T.inside, W);
      put(ctx, p.shortsShade, T.inside);
      // Behind the hem, nothing of the leg may reach out past the corners of the shorts, or it shows
      // as specks there. A leg folded tight brings the shin up beside them, so it is left whole.
      ctx.save();
      if (M.bend < 1.8) {
        const out = new Path2D();
        out.rect(-300, -300, 600, 600);
        for (const side of [-1, 1]) {
          const o = (M.w1(T.hem, side) + 0.5) * side;
          poly(out, [M.p1(-0.5, o), M.p1(T.hem, o), M.p1(T.hem, 16 * side), M.p1(-0.5, 16 * side)]);
        }
        ctx.clip(out, 'evenodd');
      }
      leg(ctx, M, p, who, J, n, lod, W);
      ctx.restore();
      bootAt(ctx, J, n, who, p, lod);
      inked(ctx, pal, T.path, W);
      paintShorts(ctx, T, M, p, who, J, lod, n);
    }

    // Trunk. The near sleeve grows out of it: both are inked, then the trunk's cloth goes over the
    // ink that fell inside the shoulder.
    const body = trunk(J, who, at, AN, AF, Math.max(liftOf(LN), liftOf(LF)));
    const sN = sleeve(AN, who, g * (S.arm || 1));
    const r = (S.block ? 7 : 6.2) * g;
    inked(ctx, pal, body, W);
    paintTrunk(ctx, J, who, pal, at, body, lod);
    inked(ctx, pal, sN.path, W);
    ctx.save();
    const joint = new Path2D();
    joint.arc(J.shN[0], J.shN[1], r, 0, TAU);
    ctx.clip(joint);
    paintTrunk(ctx, J, who, pal, at, body, lod, true);
    ctx.restore();
    if (S.block) {
      // A heavy far shoulder stands in front of the chest once its arm reaches forwards, as on the
      // sheets. It comes over in a growing circle, so that a turning arm never makes it jump.
      const k = clamp((AF.d1[0] - 0.15) / 0.45, 0, 1) * clamp((AF.d1[1] + 0.2) / 0.5, 0, 1);
      if (k > 0) {
        const c = AF.p1(0.3, 0);
        const over = new Path2D();
        over.arc(c[0], c[1], 15 * g * k, 0, TAU);
        ctx.save();
        ctx.clip(over);
        inked(ctx, pal, sF.path, W);
        paintSleeve(ctx, AF, sF, far, lod);
        ctx.restore();
      }
    }
    neck(ctx, J, who, pal, lod, W);
    if (Comic.Wear) Comic.Wear.shirt(ctx, J, pal, lod);
    headAt(ctx, J, who, pal, lod, 'front');

    // Near arm, over the face if a pose takes it there. Its ink stays out of the shoulder.
    arm(ctx, AN, pal, who, J, 'N', lod, W, gk);
    handAt(ctx, J, 'N', who, pal, lod, gk);
    joinHand(ctx, AN, pal, who, 'N', lod, gk);
    ctx.save();
    const rest = new Path2D();
    rest.rect(-200, -200, 400, 400);
    rest.arc(J.shN[0], J.shN[1], r, 0, TAU);
    ctx.clip(rest, 'evenodd');
    inked(ctx, pal, sN.path, W);
    ctx.restore();
    paintSleeve(ctx, AN, sN, pal, lod);
    if (pal.armband) armband(ctx, AN, sN, pal, lod);
    if (lod) {
      // The seam round the shoulder; a heavy one has only the crease of the armpit.
      const k = new Path2D();
      const s = J.pose.twist >= 0 ? 1 : -1;
      if (S.block) brush(k, add(J.shN, rot(2.4 * g * s, 2.4 * g, J.lean)), add(J.shN, rot(1.2 * g * s, 6 * g, J.lean)), 0.45, -0.8 * s);
      else brush(k, add(J.shN, rot(2.6 * g * s, -1.6 * g, J.lean)), add(J.shN, rot(2.2 * g * s, 5.4 * g, J.lean)), 0.24, -1.5 * s);
      put(ctx, pal.ink, k);
    }
    if (S.block && lod && AN.d1[0] < -0.2) {
      // The light along the top of the shoulder parts it from the mane, as on the sheets.
      const rim = new Path2D();
      const top = (t, o) => AN.p1(t, -AN.w1(0.34, -1) * o);
      const end = add(J.shN, rot(5.6 * g, -2.3 * g, J.lean));
      // Only with the arm out behind; it thins away as the arm comes forwards.
      const lit = clamp(-AN.d1[0] * 2 - 0.4, 0, 1);
      brush(rim, top(0.52, 0.86), end, 0.9 * lit, -2.8);
      ctx.save();
      ctx.clip(body);
      put(ctx, Comic.Kit.light(pal.shirt, 0.72), rim);
      ctx.restore();
    }
    ctx.restore();
  }

  // Room for every clip, hair and stretched boots included.
  function box(who) {
    const k = (who && who.size) || 1;
    return { x: -76 * k, y: -118 * k, w: 156 * k, h: 144 * k };
  }

  Comic.Body = { draw, head: headAt, box, limb, trace, brush, spike, LEG, ARM };
})();
