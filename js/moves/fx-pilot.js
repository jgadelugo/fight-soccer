'use strict';
// Fight Soccer — the show put on by the pilot moves (Oscar, Becks, El Loco and the
// captain), over the plain warnings of js/moves/fx.js. Drawing only, from m.mvs, the
// ball and the players, so a replay shows it too. Anything that "flickers" is worked
// out from the clock: no random numbers here. Nothing solid goes over the ball.
(function () {
  const FS = window.FS;
  const FX = FS.Moves.FX;
  const R = FS.Render;
  const { pr, ring, word } = FX.kit;
  const { clamp, lerp, TAU } = FS;
  const { UNDER, OVER } = FX;
  const hyp = Math.hypot;

  // Draws after what was there already.
  const also = (set, k, more) => {
    const base = set[k];
    set[k] = base
      ? (ctx, m, e, p) => {
          ctx.save();
          base(ctx, m, e, p);
          ctx.restore();
          more(ctx, m, e, p);
        }
      : more;
  };
  const poly = (ctx, pts, fill, stroke, width) => {
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q.x === undefined ? q[0] : q.x, q.y === undefined ? q[1] : q.y) : ctx.moveTo(q.x === undefined ? q[0] : q.x, q.y === undefined ? q[1] : q.y)));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width || 2;
      ctx.stroke();
    }
  };
  const line = (ctx, a, b, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const disc = (ctx, x, y, r, fill, stroke, width) => {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width || 2;
      ctx.stroke();
    }
  };
  const star = (ctx, x, y, r, inner, n, turn, fill, stroke) => {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = turn + (i * Math.PI) / n;
      const d = i % 2 ? inner : r;
      pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    poly(ctx, pts, fill, stroke, 3);
  };
  // His icon on a disc of his colour, ringed black and white so it reads on anything.
  const badge = (ctx, x, y, r, color, icon) => {
    disc(ctx, x, y, r + 3, '#101018');
    disc(ctx, x, y, r, color, '#ffffff', 2);
    R.emoji(ctx, icon, x, y + 1, r * 1.25);
  };
  const captain = (p) => !!p.sig.mv && p.sig.mv.indexOf('c.') === 0;
  // His own power's icon where the mechanics say which it is, else the move's.
  const sign = (p) => p.sig.powerIcon || p.sig.icon || '★';

  // The match being drawn, for the few things that are asked for one player at a time.
  let now = null;
  const match = R.match;
  R.match = function (ctx, m) {
    now = m;
    return match.apply(this, arguments);
  };

  // ---------------------------------------------------------------- the captain
  // Every technique of his: rays of his colour at his feet, his sign over his head.
  const mine = (m, e, p) => captain(p) && m.mvs.find((q) => q.pi === e.pi) === e;
  function feet(ctx, m, e, p) {
    if (!mine(m, e, p)) return;
    const g = pr(p.x, p.y);
    const c = p.sig.color || '#ffffff';
    for (let i = 0; i < 8; i++) {
      const a = m.time * 2.5 + (i * TAU) / 8;
      const at = (r, w) => [g.x + Math.cos(a + w) * r * g.s, g.y + Math.sin(a + w) * r * g.s * 0.5];
      poly(ctx, [at(26, -0.16), at(48, 0), at(26, 0.16)], c, '#101018', 1.5);
    }
  }
  function head(ctx, m, e, p) {
    if (!mine(m, e, p)) return;
    const g = pr(p.x, p.y, 148 + p.z);
    badge(ctx, g.x, g.y + Math.sin(m.time * 5) * 2, 13, p.sig.color || '#ffffff', sign(p));
  }
  for (const k of ['wind', 'flight', 'guard', 'leap', 'turn', 'charge', 'spring', 'waiting']) {
    also(UNDER, k, feet);
    also(OVER, k, head);
  }
  // And on the spot that matters.
  const spot = (ctx, p, x, y, z) => {
    const g = pr(x, y, z);
    badge(ctx, g.x, g.y, 10, p.sig.color || '#ffffff', sign(p));
  };
  also(OVER, 'guard', (ctx, m, e, p) => captain(p) && hyp(p.x - e.x, p.y - e.y) > 40 && spot(ctx, p, e.x, e.y, 30));
  also(OVER, 'leap', (ctx, m, e, p) => captain(p) && !e.down && spot(ctx, p, e.x, e.y, 34));
  also(OVER, 'flight', (ctx, m, e, p) => captain(p) && e.wx !== undefined && spot(ctx, p, e.wx, e.wy, 62));

  // ---------------------------------------------------------------- FREIGHT TRAIN
  also(UNDER, 'charge', (ctx, m, e, p) => {
    if (p.sig.mv === 'oscar.freight') {
      // Rails laid down the marked lane.
      const len = hyp(e.x1 - e.x0, e.y1 - e.y0) || 1;
      const nx = -(e.y1 - e.y0) / len;
      const ny = (e.x1 - e.x0) / len;
      const laid = clamp(e.t / (e.wind * 0.7), 0, 1);
      const at = (u, side) => pr(lerp(e.x0, e.x1, u) + nx * side, lerp(e.y0, e.y1, u) + ny * side);
      ctx.globalAlpha = e.stop ? clamp(1 - (e.t - e.stop) / e.skid, 0, 1) : 1;
      ctx.lineCap = 'round';
      const n = Math.floor(len / 30);
      for (let i = 0; i <= n * laid; i++) line(ctx, at(i / n, -27), at(i / n, 27), '#5a3418', 6);
      for (const side of [-18, 18]) {
        line(ctx, at(0, side), at(laid, side), '#15151c', 7);
        line(ctx, at(0, side), at(laid, side), '#d6dde8', 3);
      }
    } else if (p.sig.mv === 'c.charge' && !e.stop) {
      const len = hyp(e.x1 - e.x0, e.y1 - e.y0) || 1;
      const nx = (-(e.y1 - e.y0) / len) * 32;
      const ny = ((e.x1 - e.x0) / len) * 32;
      for (const s of [1, -1]) {
        line(ctx, pr(e.x0 + nx * s, e.y0 + ny * s), pr(e.x1 + nx * s, e.y1 + ny * s), '#101018', 7);
        line(ctx, pr(e.x0 + nx * s, e.y0 + ny * s), pr(e.x1 + nx * s, e.y1 + ny * s), p.sig.color || '#ffffff', 4);
      }
    }
  });

  // Puffs that go up and back from (x, y), for a figure facing +x.
  const steam = (ctx, x, y, t, back) => {
    for (let i = 0; i < 4; i++) {
      const u = (t * 2.2 + i / 4) % 1;
      disc(ctx, x - back * u * 46, y - 8 - u * 26, 6 + u * 10, 'rgba(240,242,250,' + (0.85 * (1 - u)).toFixed(3) + ')', 'rgba(40,40,60,' + (0.5 * (1 - u)).toFixed(3) + ')', 1.5);
    }
  };
  const wheel = (ctx, x, y, r, turn) => {
    disc(ctx, x, y, r, '#c4161c', '#101018', 3);
    for (let i = 0; i < 4; i++) {
      const a = turn + (i * Math.PI) / 4;
      line(ctx, { x: x - Math.cos(a) * r, y: y - Math.sin(a) * r }, { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }, '#ffd24a', 1.6);
    }
    disc(ctx, x, y, r * 0.28, '#101018');
  };
  // His head, looking out of the cab.
  const driver = (ctx, p, t, x, y) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 14, y - 16, 28, 30);
    ctx.fillStyle = '#9fd6ff';
    ctx.fill();
    ctx.clip();
    ctx.translate(x - 1, y + 52);
    ctx.scale(0.85, 0.85);
    R.figure(ctx, { look: p.look, kit: FS.TEAMS[0], pose: 'idle', a: 0, t, seed: p.seed, angry: true });
    ctx.restore();
    ctx.strokeStyle = '#101018';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 14, y - 16, 28, 30);
  };
  function engineSide(ctx, p, t) {
    const turn = t * 16;
    // The beam of the lamp, then the cab, the boiler and the gear.
    poly(ctx, [[46, -56], [106, -66], [106, -28]], 'rgba(255,240,150,0.35)');
    poly(ctx, [[-46, -70], [-8, -70], [-8, -16], [-46, -16]], '#9c1f22', '#101018', 3);
    poly(ctx, [[-51, -78], [-3, -78], [-6, -69], [-48, -69]], '#2b2b36', '#101018', 3);
    driver(ctx, p, t, -27, -50);
    poly(ctx, [[-8, -54], [36, -54], [36, -18], [-8, -18]], '#2e3142', '#101018', 3);
    for (const x of [1, 14, 27]) line(ctx, { x, y: -53 }, { x, y: -19 }, '#ffd24a', 3);
    disc(ctx, 6, -55, 6, '#ffd24a', '#101018', 2.5);
    poly(ctx, [[18, -54], [28, -54], [26, -72], [31, -80], [15, -80], [20, -72]], '#22232e', '#101018', 3);
    poly(ctx, [[36, -57], [42, -52], [42, -20], [36, -15]], '#15151c', '#101018', 3);
    disc(ctx, 41, -56, 7, '#fff3a0', '#101018', 3);
    poly(ctx, [[-48, -19], [44, -19], [44, -11], [-48, -11]], '#c4161c', '#101018', 2.5);
    poly(ctx, [[42, -19], [62, 3], [40, 3]], '#d8dee8', '#101018', 3);
    for (const x of [46, 51, 56]) line(ctx, { x: 43, y: -17 }, { x: x - 1, y: 2 }, '#101018', 2);
    wheel(ctx, -31, -8, 12, turn);
    wheel(ctx, -3, -8, 12, turn);
    wheel(ctx, 25, -5, 9, turn * 1.3);
    line(ctx, { x: -31 + Math.cos(turn) * 6, y: -8 + Math.sin(turn) * 6 }, { x: -3 + Math.cos(turn) * 6, y: -8 + Math.sin(turn) * 6 }, '#e8ecf4', 4);
    steam(ctx, 23, -82, t, 1);
  }
  // Coming at you, or going away up the pitch.
  function engineEnd(ctx, p, t, coming) {
    steam(ctx, 0, -84, t, 0);
    for (const x of [-30, 30]) wheel(ctx, x, -9, 12, t * 16);
    poly(ctx, [[-28, -74], [28, -74], [28, -16], [-28, -16]], '#9c1f22', '#101018', 3);
    poly(ctx, [[-34, -80], [34, -80], [29, -72], [-29, -72]], '#2b2b36', '#101018', 3);
    if (!coming) {
      driver(ctx, p, t, 0, -52);
      disc(ctx, -18, -24, 5, '#ff5a3c', '#101018', 2);
      disc(ctx, 18, -24, 5, '#ff5a3c', '#101018', 2);
      return;
    }
    disc(ctx, 0, -40, 24, '#2e3142', '#101018', 3);
    disc(ctx, 0, -40, 16, '#15151c', '#ffd24a', 3);
    poly(ctx, [[-7, -62], [7, -62], [5, -76], [11, -86], [-11, -86], [-5, -76]], '#22232e', '#101018', 3);
    disc(ctx, 0, -40, 8, '#fff3a0', '#101018', 2);
    disc(ctx, 0, -40, 15 + Math.sin(t * 20) * 2, 'rgba(255,240,150,0.35)');
    poly(ctx, [[-26, -18], [26, -18], [38, 4], [-38, 4]], '#d8dee8', '#101018', 3);
    for (let i = -3; i <= 3; i++) line(ctx, { x: i * 6, y: -16 }, { x: i * 10, y: 3 }, '#101018', 2);
  }
  // The blade in front of the captain's BULLDOZER. Drawn before him, so he pushes it.
  function blade(ctx, p, t) {
    const c = p.sig.color || '#ffd24a';
    poly(ctx, [[18, -36], [34, -40], [30, -2], [18, 2]], c, '#101018', 3);
    for (const y of [-30, -18, -6]) line(ctx, { x: 20, y }, { x: 29, y: y - 4 }, '#101018', 3);
    for (let i = 0; i < 4; i++) {
      const u = (t * 3 + i / 4) % 1;
      disc(ctx, 34 + u * 10, -4 - Math.sin(u * Math.PI) * 18, 5 * (1 - u) + 2, '#8a6a42', '#101018', 1.5);
    }
  }

  const pose = FX.pose;
  FX.pose = function (ctx, p, t) {
    const mv = p.sig && p.sig.mv;
    const running = p.mvPose === 'head' || p.mvPose === 'skid';
    if (mv === 'oscar.freight' && running) {
      // He IS the locomotive: it is drawn in his place and the man is not.
      ctx.save();
      ctx.translate(Math.sin(t * 40) * 1.5, 0);
      ctx.scale(1.12, 1.12);
      const up = Math.abs(p.faceY || 0) > Math.abs(p.faceX || 0) * 1.3;
      if (up) engineEnd(ctx, p, t, p.faceY > 0);
      else engineSide(ctx, p, t);
      ctx.restore();
      ctx.globalAlpha = 0;
      return;
    }
    if (mv === 'c.charge' && running) blade(ctx, p, t);
    if (mv === 'loco.nap' && p.mvPose === 'nap') {
      poly(ctx, [[-82, -26], [-64, -22], [-30, -28], [-16, -16], [-22, 4], [-14, 18], [-36, 12], [-66, 18], [-84, 14], [-76, -4]], '#ffffff', '#3b2f6b', 3);
      for (const x of [-68, -54, -40, -26]) line(ctx, { x, y: -20 }, { x: x + 3, y: 10 }, '#c9b6ff', 3);
    }
    pose(ctx, p, t);
  };

  // ---------------------------------------------------------------- DRAWBRIDGE
  // A gate of planks and iron on chains. It leans back towards him, so it shows its
  // face even where it runs straight up the pitch.
  UNDER.bridge = function (ctx, m, e) {
    const down = clamp(e.t / e.rise, 0, 1);
    const up = e.t > e.rise + e.time ? clamp((e.t - e.rise - e.time) / 0.6, 0, 1) : 0;
    const lift = 110 * (1 - down * down) + 110 * up;
    const H = e.top;
    const lean = 16 + 52 * Math.abs(e.nx);
    // a: -1..1 along the gate. h: 0 at the bottom edge, 1 at the top.
    const at = (a, h, z) => pr(e.x - e.ny * e.half * a - e.nx * lean * h, e.y + e.nx * e.half * a - e.ny * lean * h, z === undefined ? H * h * 0.5 + lift : z);
    const end = (a) => ({ x: e.x - e.ny * e.half * a, y: e.y + e.nx * e.half * a });
    // Where it shuts, marked the whole time.
    ctx.lineCap = 'round';
    ctx.setLineDash([14, 8]);
    line(ctx, at(-1, 0, 0), at(1, 0, 0), '#101018', 9);
    line(ctx, at(-1, 0, 0), at(1, 0, 0), '#ffd24a', 5);
    ctx.setLineDash([]);
    for (const a of [-1, 1]) ring(ctx, end(a).x, end(a).y, 11, '#ffd24a');
    const post = (a) => {
      const foot = pr(end(a * 1.1).x, end(a * 1.1).y);
      const top = pr(end(a * 1.1).x, end(a * 1.1).y, H + 26);
      line(ctx, foot, top, '#101018', 13 * foot.s);
      line(ctx, foot, top, '#6b4423', 8 * foot.s);
      disc(ctx, top.x, top.y, 6 * foot.s, '#ffd24a', '#101018', 2);
    };
    const chain = (a) => {
      const from = pr(end(a * 1.1).x, end(a * 1.1).y, H + 26);
      const to = at(a * 0.9, 0.9);
      const n = 7;
      for (let i = 0; i <= n; i++) {
        const x = lerp(from.x, to.x, i / n);
        const y = lerp(from.y, to.y, i / n) + Math.sin((i / n) * Math.PI) * 4 * up;
        ctx.strokeStyle = '#101018';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(x, y, i % 2 ? 2.5 : 4.5, i % 2 ? 4.5 : 2.5, 0, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = '#cfd6e4';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    };
    // The far post and chain, the gate, then the near ones.
    const far = end(1).y < end(-1).y ? 1 : -1;
    post(far);
    chain(far);
    const boards = 8;
    for (let i = 0; i < boards; i++) {
      const j = far > 0 ? boards - 1 - i : i; // far boards first
      const a = -1 + (2 * j) / boards;
      const b = a + 2 / boards;
      poly(ctx, [at(a, 0), at(b, 0), at(b, 1), at(a, 1)], j % 2 ? '#a96c33' : '#8d5626', '#3a1f0c', 2);
    }
    for (const h of [0.2, 0.76]) {
      line(ctx, at(-1, h), at(1, h), '#101018', 9);
      line(ctx, at(-1, h), at(1, h), '#7d8598', 5);
      for (let i = 0; i < boards; i++) {
        const q = at(-1 + (2 * i + 1) / boards, h);
        disc(ctx, q.x, q.y, 2.2, '#f1f4fa');
      }
    }
    poly(ctx, [at(-1, 0), at(1, 0), at(1, 1), at(-1, 1)], null, '#101018', 4);
    post(-far);
    chain(-far);
    if (down >= 1 && e.t < e.rise + 0.25) for (const a of [-1, -0.4, 0.3, 1]) disc(ctx, at(a, 0, 0).x, at(a, 0, 0).y - 3, 9, 'rgba(216,210,196,' + (1 - (e.t - e.rise) / 0.25).toFixed(2) + ')');
  };

  // ---------------------------------------------------------------- INFERNOZILLA
  // Footprints of lava that cool from white-hot to dark. The broken orange edge is
  // where it still burns.
  const HEAT = [[0.3, '#fff6b0', '#ffb428'], [0.7, '#ffc22e', '#ff6a14'], [1.25, '#ff6a14', '#c22808'], [9, '#8a1e0a', '#3c0c06']];
  UNDER.inferno = function (ctx, m, e) {
    e.lava.forEach((q, i) => {
      const age = e.t - q.born;
      const g = pr(q.x, q.y);
      const [, core, rim] = HEAT.find((h) => age < h[0]);
      const next = e.lava[i + 1] || q;
      const prev = e.lava[i - 1] || q;
      const turn = Math.atan2((next.y - prev.y) * 0.55, next.x - prev.x);
      const side = Math.round(q.born / 0.22) % 2 ? 1 : -1;
      ctx.globalAlpha = clamp((2 - age) * 2.5, 0, 1);
      ctx.fillStyle = 'rgba(28,8,4,0.75)';
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, 24 * g.s, 13 * g.s, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ff7a1f';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(turn);
      ctx.scale(g.s, g.s * 0.7);
      for (const [dx, dy] of [[-8 * side, -7], [8 * side, 7]]) {
        ctx.fillStyle = core;
        ctx.strokeStyle = rim;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 9, 5.5, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        for (let t = -1; t <= 1; t++) disc(ctx, dx + 12, dy + t * 3.6, 2.2, core);
      }
      ctx.restore();
      if (age < 1) {
        const h = (10 + Math.sin(m.time * 12 + q.born * 9) * 4) * (1 - age) * g.s;
        for (const dx of [-13, 2, 14]) poly(ctx, [[g.x + (dx - 4) * g.s, g.y], [g.x + dx * g.s, g.y - h * 1.6], [g.x + (dx + 4) * g.s, g.y]], '#ff9a1f');
      }
      ctx.globalAlpha = 1;
    });
  };
  // Cracks of molten rock over him, and his hair on fire.
  also(OVER, 'inferno', (ctx, m, e, p) => {
    if (p.eff.star <= 0 || p.state !== 'free') return;
    const grown = FS.easeOutBack(clamp((p.sig.time - p.eff.star) / 0.5, 0, 1)) * clamp(p.eff.star / 0.5, 0, 1);
    const g = pr(p.x, p.y);
    const s = g.s * 1.08 * (1 + 0.75 * grown);
    ctx.translate(g.x, g.y - p.z * g.s);
    ctx.scale(s * (FS.VIEW.flip ? -p.dir : p.dir), s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const glow = Math.sin(m.time * 9) > 0 ? '#ffd23a' : '#ff8a1f';
    const cracks = [
      [[-7, -46], [-2, -40], [-6, -34], [0, -26]],
      [[-2, -40], [6, -37], [4, -30], [9, -25]],
      [[-6, -20], [-4, -12], [-8, -4]],
      [[6, -19], [8, -11], [4, -3]],
    ];
    for (const [w, c] of [[4.5, '#3c0c06'], [2, glow]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      for (const one of cracks) {
        ctx.beginPath();
        one.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
        ctx.stroke();
      }
    }
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI + 0.25 + (i * (Math.PI - 0.5)) / 6;
      const x = Math.cos(a) * 25;
      const y = -68 + Math.sin(a) * 23;
      const h = 17 + Math.sin(m.time * 13 + i * 2.4) * 6;
      const sway = Math.sin(m.time * 8 + i) * 4 - 6;
      poly(ctx, [[x - 7, y + 3], [x + sway, y - h], [x + 7, y + 3]], '#ff5a14', '#3c0c06', 1.5);
      poly(ctx, [[x - 3.5, y + 2], [x + sway * 0.6, y - h * 0.55], [x + 3.5, y + 2]], '#ffe36a');
    }
  });

  // ---------------------------------------------------------------- SATELLITE KICK
  const dish = (ctx, x, y, s, t, way) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * way, s);
    poly(ctx, [[-12, 0], [12, 0], [3, -22], [-3, -22]], '#59627a', '#101018', 3);
    ctx.translate(0, -30);
    ctx.rotate(0.6);
    ctx.fillStyle = '#e8ecf4';
    ctx.strokeStyle = '#101018';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 11, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    line(ctx, { x: 0, y: 0 }, { x: 0, y: -22 }, '#101018', 3);
    disc(ctx, 0, -23, 5, '#ff5a3c', '#101018', 2);
    for (let i = 0; i < 3; i++) {
      const u = (t * 1.8 + i / 3) % 1;
      ctx.strokeStyle = 'rgba(127,233,255,' + (1 - u).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -23, 8 + u * 28, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  };
  const satellite = (ctx, x, y, t) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 3) * 0.12);
    for (const s of [-1, 1]) {
      poly(ctx, [[s * 16, -12], [s * 54, -12], [s * 54, 12], [s * 16, 12]], '#2f6bff', '#101018', 3);
      for (const k of [28, 41]) line(ctx, { x: s * k, y: -12 }, { x: s * k, y: 12 }, '#9fd6ff', 1.5);
      line(ctx, { x: s * 16, y: 0 }, { x: s * 54, y: 0 }, '#9fd6ff', 1.5);
    }
    poly(ctx, [[-16, -17], [16, -17], [16, 15], [-16, 15]], '#ffd24a', '#101018', 3);
    disc(ctx, 0, 18, 8, '#e8ecf4', '#101018', 2.5);
    line(ctx, { x: 0, y: -17 }, { x: 0, y: -28 }, '#e8ecf4', 3);
    disc(ctx, 0, -30, 4, Math.sin(t * 14) > 0 ? '#ff5a3c' : '#ffffff', '#101018', 1.5);
    ctx.restore();
  };
  OVER.wind = (function (base) {
    return function (ctx, m, e, p) {
      if (p.sig.mv !== 'becks.satellite') return base(ctx, m, e, p);
      const u = clamp(e.t / 1.3, 0, 1);
      const way = (p.team === 0 ? 1 : -1) * (FS.VIEW.flip ? -1 : 1);
      // It passes over the ground while he winds up, its beam on where he will hit.
      const sx = 640 + way * lerp(-330, 250, u);
      const sy = 196 - Math.sin(u * Math.PI) * 24;
      const q = e.plan;
      if (q.x1 !== undefined) {
        const t = pr(q.x1, q.y1);
        poly(ctx, [[sx - 4, sy + 24], [t.x + 22, t.y], [t.x - 22, t.y], [sx + 4, sy + 24]], 'rgba(127,233,255,0.2)');
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -m.time * 130;
        line(ctx, { x: sx, y: sy + 24 }, t, '#101018', 5);
        line(ctx, { x: sx, y: sy + 24 }, t, '#7fe9ff', 2.5);
        ctx.setLineDash([]);
        const r = 26 - 8 * u;
        ring(ctx, q.x1, q.y1, r, '#7fe9ff');
        for (let i = 0; i < 4; i++) {
          const a = m.time * 2.5 + (i * Math.PI) / 2;
          line(ctx, { x: t.x + Math.cos(a) * r * 0.6, y: t.y + Math.sin(a) * r * 0.35 }, { x: t.x + Math.cos(a) * r * 1.7, y: t.y + Math.sin(a) * r }, '#ffffff', 3);
        }
      }
      satellite(ctx, sx, sy, m.time);
      const g = pr(p.x, p.y);
      dish(ctx, g.x - way * 44 * g.s, g.y, g.s, m.time, way);
      // 3 . 2 . 1, with a sweep that empties so it reads without the figure.
      const left = 3 - Math.min(2, Math.floor(u * 3));
      const part = (u * 3) % 1;
      const c = pr(p.x, p.y, 215);
      disc(ctx, c.x, c.y, 27, 'rgba(10,12,28,0.9)', '#ffffff', 2);
      ctx.strokeStyle = left === 1 ? '#ff5a3c' : '#7fe9ff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 22, -Math.PI / 2, -Math.PI / 2 + TAU * (u >= 1 ? 0 : 1 - part));
      ctx.stroke();
      R.txt(ctx, String(left), c.x, c.y + 2, 34 + 14 * Math.max(0, 1 - part * 4), '#ffffff', { lw: 5 });
      word(ctx, 'TACKLE HIM NOW!', p.x, p.y, 264, '#ff5a3c', 16);
    };
  })(OVER.wind);

  // Back out of the sky: fire and sparks behind the ball, none of it on the ball.
  function reentry(ctx, m) {
    const b = m.ball;
    const k = b.lastKicker;
    if (!b.shot || b.owner || !b.curve || b.curve.id !== b.kickId || !k || !k.sig || k.sig.mv !== 'becks.satellite') return;
    const G = m.ballG();
    const at = (t) => pr(b.x - b.vx * t, b.y - b.vy * t + 0.5 * b.curve.a * t * t, Math.max(0, b.z - b.vz * t - 0.5 * G * t * t));
    for (let i = 14; i >= 1; i--) {
      const q = at(0.008 + i * 0.012);
      const r = (20 - i) * q.s * 0.75 + Math.sin(m.time * 40 + i * 2) * 2;
      const y = q.y - 9.6 * q.s;
      disc(ctx, q.x, y, r, i > 9 ? 'rgba(120,120,135,0.35)' : i > 5 ? 'rgba(255,80,20,0.6)' : 'rgba(255,170,40,0.85)');
      if (i < 7) disc(ctx, q.x, y, r * 0.5, '#fff2a0');
      if (i % 3 === 0) {
        const side = Math.sin(i * 5.3 + Math.floor(m.time * 20)) * 22;
        star(ctx, q.x, y + side, 7, 2.5, 4, m.time * 9, '#ffffff');
      }
    }
  }
  const under = FX.under;
  FX.under = (ctx, m) => {
    under(ctx, m);
    if (!m.mvs) return;
    ctx.save();
    reentry(ctx, m);
    ctx.restore();
  };

  // ---------------------------------------------------------------- the curled ball
  // A ribbon laid along the bend it has come round, striped like a spinning thing.
  also(UNDER, 'waiting', (ctx, m, e, p) => {
    const b = m.ball;
    if (b.owner || b.kickId !== e.kick) return;
    const live = m.mvBall && m.mvBall.kick === e.kick ? m.mvBall : null;
    const q = e.cx !== undefined ? { x0: e.x0, y0: e.y0, cx: e.cx, cy: e.cy, x1: e.x, y1: e.y } : live;
    const T = live ? live.T : e.dur - 0.3;
    const u = clamp((live ? live.t : e.t) / T, 0, 1);
    const n = 12;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const back = 1 - i / n; // 1: the tail, 0: at the ball
      if (q) {
        const w = Math.max(0, u - back * 0.55);
        const at = FS.Moves.kit.path(q, w);
        pts.push(pr(at.x, at.y, 6 + 30 * Math.sin(Math.PI * w)));
      } else pts.push(pr(b.x - b.vx * back * 0.22, b.y - b.vy * back * 0.22, b.z));
    }
    const color = captain(p) ? p.sig.color || '#ffffff' : '#ffe94a';
    const edge = (i, s) => {
      const a = pts[Math.max(0, i - 1)];
      const c = pts[Math.min(n, i + 1)];
      const len = hyp(c.x - a.x, c.y - a.y) || 1;
      const wide = (2 + 9 * (i / n)) * s;
      return [pts[i].x - ((c.y - a.y) / len) * wide, pts[i].y + ((c.x - a.x) / len) * wide - 9];
    };
    // It stops short of the ball, which shows against the pitch.
    for (let i = 0; i < n - 1; i++) {
      const flip = (i + Math.floor(m.time * 22)) % 4 < 2 ? 1 : -1;
      poly(ctx, [edge(i, flip), edge(i + 1, flip), edge(i + 1, -flip), edge(i, -flip)], flip > 0 ? color : '#ffffff', '#101018', 1.5);
    }
  });

  // ---------------------------------------------------------------- BACKSPIN
  also(OVER, 'drop', (ctx, m, e, p) => {
    const b = m.ball;
    if (!e.back || b.owner || b.kickId !== e.kick) return;
    // Arrows round the ball turning against the way it was hit.
    const way = (p.team === 0 ? 1 : -1) * (FS.VIEW.flip ? -1 : 1);
    const g = pr(b.x, b.y, b.z);
    const y = g.y - 9.6 * g.s;
    const r = 9.6 * g.s + 10;
    for (let i = 0; i < 2; i++) {
      const a = -way * m.time * 13 + i * Math.PI;
      const tip = a - way * 2.1;
      for (const [w, c] of [[8, '#101018'], [4, '#7fe9ff']]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(g.x, y, r, a, tip, way > 0);
        ctx.stroke();
      }
      const at = (rad, off) => [g.x + Math.cos(tip - way * off) * rad, y + Math.sin(tip - way * off) * rad];
      poly(ctx, [at(r - 8, 0), at(r + 8, 0), at(r, 0.55)], '#7fe9ff', '#101018', 2);
    }
    word(ctx, '↺ SPIN', b.x, b.y, b.z + 52, '#7fe9ff', 14);
  });

  // ---------------------------------------------------------------- PINBALL
  also(UNDER, 'drop', (ctx, m, e) => {
    if (!e.bank) return;
    const inward = e.wy < FS.PITCH.h / 2 ? 1 : -1;
    const d1 = Math.abs(e.wy - e.y0);
    const tw = (e.T * d1) / (d1 + Math.abs(e.wy - e.y) / 0.7 || 1);
    const hit = e.t >= tw ? clamp(1 - (e.t - tw) / 0.4, 0, 1) : 0;
    if (e.landed && !hit) return;
    // Lamps that chase along the side board, lit ones bigger.
    for (let i = -4; i <= 4; i++) {
      const g = pr(clamp(e.wx + i * 46, 8, FS.PITCH.w - 8), e.wy, 8);
      const lit = (((i + Math.floor(m.time * 12)) % 3) + 3) % 3 === 0 || hit > 0.5;
      if (lit) disc(ctx, g.x, g.y, 13 * g.s, 'rgba(255,240,150,0.4)');
      disc(ctx, g.x, g.y, (lit ? 7 : 4.5) * g.s, lit ? '#fff6b0' : '#c4161c', '#101018', 2);
    }
    // Three bumpers below the point of impact.
    for (const [dx, dy, c] of [[-95, 42, '#ff5a3c'], [0, 66, '#ffd24a'], [95, 42, '#7fe9ff']]) {
      const x = clamp(e.wx + dx, 20, FS.PITCH.w - 20);
      const y = e.wy + inward * dy;
      const g = pr(x, y);
      const k = 1 + 0.18 * Math.max(0, Math.sin(m.time * 10 + dx)) + 0.3 * hit;
      for (const [r, fill, z] of [[17, '#101018', 0], [14, c, 4], [9, '#ffffff', 9], [5, c, 12]]) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.ellipse(g.x, g.y - z * g.s, r * k * g.s, r * k * g.s * 0.6, 0, 0, TAU);
        ctx.fill();
      }
    }
  });
  also(OVER, 'drop', (ctx, m, e) => {
    if (!e.bank) return;
    const d1 = Math.abs(e.wy - e.y0);
    const t = e.t - (e.T * d1) / (d1 + Math.abs(e.wy - e.y) / 0.7 || 1);
    if (t < 0 || t > 0.4) return;
    // The flash where it hits: a burst and an empty middle for the ball.
    const g = pr(e.wx, e.wy, 24);
    const u = t / 0.4;
    ctx.globalAlpha = 1 - u * u;
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10 + 0.3;
      const at = (r, w) => [g.x + Math.cos(a + w) * r, g.y + Math.sin(a + w) * r * 0.8];
      poly(ctx, [at(20 + 40 * u, -0.14), at((i % 2 ? 55 : 80) + 60 * u, 0), at(20 + 40 * u, 0.14)], i % 2 ? '#ffd24a' : '#ffffff', '#101018', 2);
    }
    word(ctx, 'PING!', e.wx, e.wy, 90, '#ffd24a', 24);
  });

  // ---------------------------------------------------------------- FLYING CIRCUS
  also(UNDER, 'drop', (ctx, m, e) => {
    if (!e.circus || e.landed) return;
    // The ring he has put it in: red and white kerb.
    const g = pr(e.x, e.y);
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16 + m.time * 0.8;
      const at = (r, w) => [g.x + Math.cos(a + w) * r * g.s, g.y + Math.sin(a + w) * r * g.s * 0.55];
      poly(ctx, [at(58, 0), at(72, 0), at(72, TAU / 16), at(58, TAU / 16)], i % 2 ? '#e0242c' : '#ffffff', '#101018', 1.5);
    }
  });
  also(OVER, 'drop', (ctx, m, e) => {
    if (!e.circus || e.landed) return;
    const g = pr(e.x, e.y);
    const x = 640 + (g.x - 640) * 0.35;
    poly(ctx, [[x - 10, 150], [g.x - 62 * g.s, g.y], [g.x + 62 * g.s, g.y], [x + 10, 150]], 'rgba(255,245,170,0.26)', 'rgba(255,245,170,0.8)', 3);
    disc(ctx, x, 148, 12, '#fff6b0', '#101018', 3);
    const colors = ['#ff7ad9', '#ffd24a', '#7fe9ff', '#ffffff'];
    for (let i = 0; i < 28; i++) {
      const u = (m.time * 0.45 + i * 0.137) % 1;
      const cx = g.x + Math.sin(i * 12.9) * 120 * g.s + Math.sin(m.time * 4 + i) * 7;
      const cy = g.y - (1 - u) * 190 + Math.cos(i * 7.7) * 20;
      const flat = Math.abs(Math.sin(m.time * 7 + i * 1.7));
      ctx.fillStyle = colors[i % 4];
      ctx.fillRect(cx - 4, cy - 3 * flat, 8, 6 * flat + 1);
    }
  });

  // ---------------------------------------------------------------- CAT NAP
  also(OVER, 'zzz', (ctx, m, e, p) => {
    if (p.mvPose !== 'nap') return;
    const g = pr(p.x, p.y);
    const s = g.s * 1.08;
    ctx.translate(g.x, g.y - p.z * g.s);
    ctx.scale(s * (FS.VIEW.flip ? -p.dir : p.dir), s);
    ctx.lineJoin = 'round';
    // A nightcap with a bobble, flopped over on the pillow.
    const bob = Math.sin(m.time * 2.4) * 2;
    ctx.translate(-12, 0);
    poly(ctx, [[-42, -24], [-60, -25 + bob], [-76, -10 + bob], [-78, 4 + bob], [-64, -8], [-48, 8], [-42, 8]], '#5b4bd6', '#101018', 3);
    for (const x of [-52, -63]) line(ctx, { x, y: -20 }, { x: x - 3, y: -5 }, '#ffffff', 4);
    poly(ctx, [[-44, -25], [-37, -23], [-39, 10], [-46, 9]], '#ffffff', '#101018', 2.5);
    disc(ctx, -78, 8 + bob, 7, '#ffffff', '#101018', 2.5);
  });

  // ---------------------------------------------------------------- the captain's power
  // c.basic is a ring and his sign; c.full is the whole sky in his colour.
  const aura = FS.StarFX.aura;
  FS.StarFX.aura = function (ctx, p, x, y, s) {
    aura.apply(this, arguments);
    const mv = p.sig && p.sig.mv;
    if (!now || (mv !== 'c.full' && mv !== 'c.basic')) return;
    const m = now;
    const w = p.sig.w;
    const full = mv === 'c.full';
    // Winding up, running it, his shot in the air, or just let off.
    const since = p.powGoal ? m.time - (p.powGoal - 3) : -1;
    const burst = since >= 0 && since < 1.3;
    const shot = m.shotBy === p;
    if (!burst && !shot && !(p.eff.star > 0) && p.trick !== 5) return;
    ctx.save();
    ctx.lineJoin = 'round';
    const turn = m.time * 1.6;
    if (full) {
      for (let i = 0; i < 14; i++) {
        const a = turn + (i * TAU) / 14;
        const at = (r, d) => [x + Math.cos(a + d) * r * s, y + Math.sin(a + d) * r * s * 0.5];
        poly(ctx, [at(30, -0.13), at(i % 2 ? 88 : 116, 0), at(30, 0.13)], i % 2 ? '#ffffff' : w.color, '#101018', 1.5);
      }
      poly(ctx, [[x - 26 * s, y], [x - 46 * s, y - 210 * s], [x + 46 * s, y - 210 * s], [x + 26 * s, y]], w.color + '40');
    }
    ctx.lineWidth = full ? 8 : 4;
    for (const [r, c] of full ? [[44, '#101018'], [40, w.color], [56, w.color]] : [[36, w.color]]) {
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.ellipse(x, y, r * s, r * s * 0.45, 0, 0, TAU);
      ctx.stroke();
    }
    if (burst) {
      // Rings running out from him.
      for (let i = 0; i < (full ? 3 : 1); i++) {
        const u = since / 0.9 - i * 0.18;
        if (u <= 0 || u >= 1) continue;
        const r = (60 + u * (full ? 300 : 130)) * s;
        ctx.globalAlpha = 1 - u;
        ctx.strokeStyle = i === 1 ? '#ffffff' : w.color;
        ctx.lineWidth = full ? 11 : 5;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.45, 0, 0, TAU);
        ctx.stroke();
        for (let n = 0; full && n < 8; n++) {
          const a = (n * TAU) / 8 + i;
          R.emoji(ctx, w.icon, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.45 - 12, 22 * s);
        }
        ctx.globalAlpha = 1;
      }
    }
    if (full) {
      const top = y - 160 * s + Math.sin(m.time * 5) * 3;
      star(ctx, x, top, 36 * s, 24 * s, 10, -turn, w.color, '#101018');
      badge(ctx, x, top, 19 * s, w.color, w.icon);
    } else badge(ctx, x, y - 116 * s, 9 * s, w.color, w.icon);
    if (shot) {
      const b = m.ball;
      for (let i = full ? 10 : 4; i >= 1; i--) {
        const t = 0.012 + i * 0.016;
        const g = pr(b.x - b.vx * t, b.y - b.vy * t, b.z);
        disc(ctx, g.x, g.y - 9.6 * g.s, ((full ? 18 : 9) - i * (full ? 1.3 : 1.4)) * g.s, i % 2 ? w.color : '#ffffff', '#101018', 1);
        if (full && i % 3 === 0) R.emoji(ctx, w.icon, g.x, g.y - 34 * g.s, 20 * g.s);
      }
    }
    ctx.restore();
  };
})();
