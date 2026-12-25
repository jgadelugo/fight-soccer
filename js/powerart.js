'use strict';
// Fight Soccer — Rookie careers: a small moving picture of every special move,
// drawn from a few shared motifs. docs/legends/powers-interface.md
//   FS.PowerArt.draw(ctx, id, x, y, w, h, t, look)   look: who does it (a star's or captain's look)
//   FS.PowerArt.mystery / dull / shine / silent      for the album's cards
// Every picture is drawn in a little pitch of 200 by 110 with the ground at 94,
// facing right: your player in your colours, the other side in red.
(function () {
  const FS = window.FS;
  const A = (FS.PowerArt = {});
  const TAU = Math.PI * 2;
  const G = 94;
  const YOU = { c1: '#ffd60a', c2: '#1d3557', shorts: '#1d3557', socks: '#ffd60a' };
  const FOE = { c1: '#e63946', c2: '#ffffff', shorts: '#2b0d10', socks: '#e63946' };
  const KEEP = { c1: '#2ec4b6', c2: '#18181f', shorts: '#18181f', socks: '#2ec4b6' };
  const PLAIN = { skin: 2, hair: 'short', hc: '#1c1410', beard: '', stache: false, acc: 'none' };
  const YELLOW = '#ffe600';
  const WHITE = '#ffffff';
  const CYAN = '#4fe0ff';
  const PURPLE = '#c58bff';
  const ORANGE = '#ff8a2a';
  const GREEN = '#6dfc9a';
  const PINK = '#ff6fc0';
  const RED = '#ff5a4d';

  // Somebody who has asked their device for less movement gets one still moment.
  let calm = null;
  A.silent = () => {
    if (calm === null) calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    return calm;
  };

  let ctx = null;
  let who = PLAIN; // your player's look
  let kit = YOU;
  let p = 0; // 0 to 1, once through the move
  let u = 0; // the same, arriving early and holding there
  let T = 0;

  // ---------------------------------------------------------------- bits
  const lerp = (a, b, k) => a + (b - a) * k;
  const cl = (k) => (k < 0 ? 0 : k > 1 ? 1 : k);
  const part = (from, to) => cl((p - from) / (to - from));
  function stroke(color, lw, dash) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 2;
    ctx.setLineDash(dash || []);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function poly(pts, color, lw, dash) {
    ctx.beginPath();
    pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
    stroke(color, lw, dash);
  }
  function fill(pts, color) {
    ctx.beginPath();
    pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function disc(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function ring(x, y, rx, ry, color, lw, dash, from, to) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, from || 0, to === undefined ? TAU : to);
    stroke(color, lw, dash);
  }
  function faded(a, draw) {
    ctx.save();
    ctx.globalAlpha *= a;
    draw();
    ctx.restore();
  }
  function head(x, y, ang, color, r) {
    r = r || 6;
    fill([[x + Math.cos(ang) * r, y + Math.sin(ang) * r], [x + Math.cos(ang + 2.5) * r, y + Math.sin(ang + 2.5) * r], [x + Math.cos(ang - 2.5) * r, y + Math.sin(ang - 2.5) * r]], color);
  }
  function arrow(a, b, color, lw, dash) {
    poly([a, b], color, lw, dash);
    head(b[0], b[1], Math.atan2(b[1] - a[1], b[0] - a[0]), color);
  }
  function starShape(x, y, r, color, n) {
    n = n || 5;
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / n;
      const q = i % 2 ? r * 0.45 : r;
      pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]);
    }
    fill(pts, color);
  }
  // Your player, or with o.foe one of theirs. Feet at x, y.
  function man(x, y, pose, o) {
    o = o || {};
    if (!o.air && !o.noShadow) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, G, 9 * (o.sc || 0.52) * 2, 3, 0, 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    if (o.a !== undefined) ctx.globalAlpha *= o.a;
    if (o.rot) {
      ctx.translate(0, -20);
      ctx.rotate(o.rot);
      ctx.translate(0, 20);
    }
    const sc = o.sc || 0.52;
    ctx.scale((o.face || (o.foe ? -1 : 1)) * sc, sc);
    FS.Render.figure(ctx, { look: o.look || (o.foe || o.mate ? PLAIN : who), kit: o.foe ? FOE : o.kit || (o.mate ? YOU : kit), pose: pose || 'idle', t: T, a: T * 11, seed: x, gk: !!o.gk });
    ctx.restore();
  }
  const foe = (x, pose, o) => man(x, G, pose, Object.assign({ foe: true }, o));
  const mate = (x, pose, o) => man(x, G, pose, Object.assign({ mate: true }, o));
  function ball(x, y, fx, r) {
    r = r || 5;
    if (fx) {
      const c = fx === 'fire' ? 'rgba(255,120,30,' : fx === 'bolt' ? 'rgba(90,210,255,' : fx === 'dark' ? 'rgba(160,90,255,' : 'rgba(255,230,0,';
      disc(x, y, r * 2.2, c + '0.3)');
      disc(x, y, r * 1.5, c + '0.55)');
    }
    disc(x, y, r, WHITE);
    ring(x, y, r, r, '#111111', 1);
    disc(x, y, r * 0.38, '#111111');
  }
  // A goal seen from the side, its mouth at x. dir 1: the net goes right.
  function goal(x, dir) {
    dir = dir || 1;
    const b = x + 16 * dir;
    for (let i = 1; i < 6; i++) poly([[x, G - 52 + i * 9], [b, G - 46 + i * 8]], 'rgba(255,255,255,0.35)', 1);
    for (let i = 1; i < 3; i++) poly([[x + 5 * i * dir, G - 52], [x + 5 * i * dir, G]], 'rgba(255,255,255,0.35)', 1);
    poly([[x, G], [x, G - 52], [b, G - 46], [b, G]], WHITE, 3);
  }
  // A point along a bent line.
  const bend = (a, c, b, k) => [lerp(lerp(a[0], c[0], k), lerp(c[0], b[0], k), k), lerp(lerp(a[1], c[1], k), lerp(c[1], b[1], k), k)];
  function curve(a, c, b, color, lw, dash) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
    stroke(color, lw || 2, dash === undefined ? [5, 4] : dash);
    const q = bend(a, c, b, 0.94);
    head(b[0], b[1], Math.atan2(b[1] - q[1], b[0] - q[0]), color);
  }
  // A ball flying along a bent line, with its path drawn.
  function fly(a, c, b, color, fx, k) {
    curve(a, c, b, color);
    const q = bend(a, c, b, k === undefined ? u : k);
    ball(q[0], q[1], fx);
  }
  // Along straight pieces: a bank shot, a slalom.
  function along(pts, k) {
    const len = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
    let d = cl(k) * len.reduce((a, b) => a + b, 0);
    for (let i = 0; i < len.length; i++) {
      if (d <= len[i] || i === len.length - 1) {
        const f = len[i] ? cl(d / len[i]) : 1;
        return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)];
      }
      d -= len[i];
    }
    return pts[0];
  }
  function route(pts, color, fx, k) {
    poly(pts, color, 2, [5, 4]);
    const a = pts[pts.length - 2];
    const b = pts[pts.length - 1];
    head(b[0], b[1], Math.atan2(b[1] - a[1], b[0] - a[0]), color);
    const q = along(pts, k === undefined ? u : k);
    ball(q[0], q[1], fx);
  }
  // A marked strip of the ground from x0 to x1.
  function lane(x0, x1, color, deep) {
    const d = deep || 7;
    fill([[x0 + 5, G - d], [x1 + 5, G - d], [x1 - 5, G + d], [x0 - 5, G + d]], color);
    poly([[x0 + 5, G - d], [x1 + 5, G - d], [x1 - 5, G + d], [x0 - 5, G + d], [x0 + 5, G - d]], WHITE, 1.2, [4, 3]);
  }
  // The landing circle on the ground.
  function mark(x, r, color) {
    const k = 1 + 0.12 * Math.sin(p * TAU * 3);
    ring(x, G, r * k, r * 0.34 * k, color || RED, 2.5);
    ring(x, G, r * 0.55, r * 0.19, color || RED, 1.5, [3, 3]);
  }
  function speed(x, y, n, color, len) {
    for (let i = 0; i < n; i++) {
      const d = (p * 60 + i * 13) % 17;
      poly([[x - d, y + i * 9], [x - d - (len || 18), y + i * 9]], color || 'rgba(255,255,255,0.7)', 2);
    }
  }
  const sparks = (x, y, n, color, r) => {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + p * 2;
      starShape(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, 3 + ((i + Math.floor(p * 8)) % 2) * 1.5, color);
    }
  };
  function zig(a, b, color, lw, n) {
    const pts = [a];
    const m = n || 6;
    const nx = -(b[1] - a[1]);
    const ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1;
    for (let i = 1; i < m; i++) {
      const s = (i % 2 ? 6 : -6) * (Math.floor(p * 12) % 2 ? 1 : -0.6);
      pts.push([lerp(a[0], b[0], i / m) + (nx / l) * s, lerp(a[1], b[1], i / m) + (ny / l) * s]);
    }
    pts.push(b);
    poly(pts, color, (lw || 2.5) + 2, []);
    poly(pts, WHITE, 1, []);
  }
  function cloud(x, y, r, color) {
    for (const [dx, dy, q] of [[-1, 0.2, 0.7], [0, -0.2, 1], [1, 0.2, 0.75], [0.2, 0.3, 0.8]]) disc(x + dx * r, y + dy * r, r * q, color);
  }
  function eye(x, y, r, color) {
    ring(x, y, r, r * 0.6, color || WHITE, 2);
    disc(x + Math.sin(p * TAU) * r * 0.4, y, r * 0.3, color || WHITE);
  }
  function puff(x, y, k, color) {
    faded(1 - k, () => cloud(x, y, 4 + k * 9, color || '#c9c9d6'));
  }
  function crownShape(x, y, s, color) {
    fill([[x - s, y], [x - s * 1.15, y - s * 1.3], [x - s * 0.45, y - s * 0.65], [x, y - s * 1.6], [x + s * 0.45, y - s * 0.65], [x + s * 1.15, y - s * 1.3], [x + s, y]], color || '#ffd23a');
  }
  function whistle(x, y) {
    disc(x, y, 7, '#c9c9d6');
    fill([[x, y - 7], [x + 15, y - 7], [x + 15, y - 1], [x, y]], '#c9c9d6');
    disc(x, y, 2.5, '#111111');
    for (let i = 0; i < 3; i++) poly([[x - 9 - i * 2, y - 9 + i * 7], [x - 15 - i * 2, y - 11 + i * 8]], WHITE, 1.5);
  }
  function card(x, y, color) {
    fill([[x - 5, y - 8], [x + 5, y - 8], [x + 5, y + 8], [x - 5, y + 8]], color);
    poly([[x - 5, y - 8], [x + 5, y - 8], [x + 5, y + 8], [x - 5, y + 8], [x - 5, y - 8]], '#111111', 1);
  }
  function hat(x, y) {
    fill([[x - 9, y], [x - 8, y + 17], [x + 8, y + 17], [x + 9, y]], '#17131f');
    fill([[x - 14, y - 2], [x + 14, y - 2], [x + 14, y + 2], [x - 14, y + 2]], '#2c2540');
    poly([[x - 9, y], [x - 8, y + 17], [x + 8, y + 17], [x + 9, y]], PURPLE, 1.5);
  }
  function wall(x, h, color) {
    for (let r = 0; r < h / 8; r++) {
      for (let c = 0; c < 2; c++) {
        const bx = x + c * 9 - (r % 2) * 4;
        fill([[bx, G - r * 8 - 7], [bx + 8, G - r * 8 - 7], [bx + 8, G - r * 8], [bx, G - r * 8]], color || '#c8674a');
      }
    }
  }
  function notes(x, y, color) {
    for (let i = 0; i < 3; i++) {
      const k = (p + i / 3) % 1;
      const nx = x + i * 16 - 10 + Math.sin(k * TAU) * 4;
      const ny = y - k * 22;
      disc(nx, ny, 3, color);
      poly([[nx + 3, ny], [nx + 3, ny - 11], [nx + 8, ny - 8]], color, 1.8);
    }
  }
  const dizzy = (x, y) => sparks(x, y, 3, YELLOW, 11);

  // ---------------------------------------------------------------- keepers: a shot comes from the left
  function keeper(x, pose, o) {
    man(x, (o && o.y) || G, pose, Object.assign({ gk: true, kit: KEEP, look: who, face: -1 }, o));
  }
  const shooter = () => foe(16, p < 0.25 ? 'charge' : 'kick', { face: 1 });

  const S = {};
  // ---- Black Spider
  S['arana.arms'] = () => {
    goal(172);
    shooter();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * (0.55 + i * 0.13);
      const r = 34 + 6 * Math.sin(p * TAU + i);
      const e = [152 + Math.cos(a) * r, 66 + Math.sin(a) * r];
      poly([[152, 66], [(152 + e[0]) / 2, (60 + e[1]) / 2 - 6], e], '#111111', 4);
      disc(e[0], e[1], 3.5, WHITE);
    }
    keeper(154, 'guard');
    ball(lerp(30, 118, u), 68 - Math.sin(u * 3) * 14);
  };
  S['arana.web'] = () => {
    goal(172);
    shooter();
    for (let i = 0; i < 5; i++) poly([[146, 94], [112 + i * 18, 62]], WHITE, 1.2);
    for (const r of [10, 20, 30]) ring(146, 94, r * 1.3, r, WHITE, 1.2, [], Math.PI, TAU);
    keeper(160, 'slide');
    ball(lerp(30, 134, u), 84);
    arrow([64, 40], [64, 24], RED, 2);
    poly([[56, 24], [72, 40]], RED, 3); // no high reach
  };
  S['arana.thread'] = () => {
    goal(172);
    shooter();
    curve([172, 44], [148, 26], [116, 44], WHITE, 1.8, []);
    keeper(122, 'dive', { rot: -1.0, y: 74, air: true });
    ball(lerp(30, 108, u), 48);
    ring(160, 84, 9, 9, YELLOW, 2, [4, 3]);
    head(160, 74, Math.PI / 2, YELLOW, 7); // the middle is open
  };
  S['arana.dome'] = () => {
    goal(172);
    shooter();
    const k = Math.min(1, p * 2.5) * (p > 0.8 ? 1 - part(0.8, 1) : 1);
    for (const f of [1, 0.66, 0.33]) ring(158, G, 46 * k, 56 * k * f, 'rgba(255,255,255,0.85)', 1.5, [], Math.PI, TAU);
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI + (i * Math.PI) / 6;
      poly([[158, G], [158 + Math.cos(a) * 46 * k, G + Math.sin(a) * 56 * k]], 'rgba(255,255,255,0.6)', 1);
    }
    keeper(158, 'cheer');
    ball(lerp(30, 108, u), 60 - Math.sin(u * 3) * 8, 'glow');
  };
  // ---- El Loco
  S['loco.scorpion'] = () => {
    goal(172);
    shooter();
    keeper(142, 'flick', { rot: 1.25, y: 70, air: true });
    const q = p < 0.45 ? [lerp(30, 134, part(0, 0.45)), lerp(66, 48, part(0, 0.45))] : bend([134, 48], [110, -2], [44, 40], part(0.45, 0.85));
    curve([134, 46], [110, -2], [44, 40], YELLOW);
    ball(q[0], q[1]);
  };
  S['loco.nap'] = () => {
    goal(172);
    shooter();
    keeper(144, 'slide', { rot: -0.3 });
    ball(lerp(30, 140, u), 84);
    ctx.fillStyle = WHITE;
    for (let i = 0; i < 3; i++) {
      const k = (p + i / 3) % 1;
      const x = 122 - k * 22;
      const y = 56 - k * 30;
      const s = 4 + k * 6;
      poly([[x, y], [x + s, y], [x, y + s], [x + s, y + s]], WHITE, 1.8); // z z z
    }
  };
  S['loco.pinball'] = () => {
    goal(172);
    wall(6, 56, '#8a86b0');
    keeper(152, 'kick');
    route([[142, 80], [96, 34], [22, 66], [70, 90], [104, 72]], CYAN);
    for (const [x, y] of [[96, 34], [22, 66], [70, 90]]) starShape(x, y, 6, YELLOW, 6);
  };
  S['loco.circus'] = () => {
    goal(172);
    faded(0.6, () => ring(148, 70, 24, 24, PINK, 3, [6, 4]));
    keeper(148, 'tuck', { rot: -p * TAU, y: 82, air: true });
    fly([140, 66], [90, -30], [18, 80], PINK, 'glow');
    sparks(148, 60, 6, YELLOW, 30);
  };
  // ---- Dibu
  S['dibu.mind'] = () => {
    goal(172);
    const s = Math.sin(p * TAU * 2);
    keeper(150 + s * 9, 'cheer');
    ring(150, 32, 12, 8, PURPLE, 2);
    for (let i = 0; i < 3; i++) ring(150, 32, 4 + ((p * 24 + i * 8) % 24), 3 + ((p * 16 + i * 5) % 16), PURPLE, 1.2);
    foe(42, 'run', { face: 1 });
    arrow([52, 50], [30, 30], RED, 3);
    ball(62, 89);
  };
  S['dibu.fake'] = () => {
    goal(172);
    shooter();
    faded(0.4, () => keeper(148, 'dive', { rot: -1.3, y: 64, air: true }));
    keeper(154, p < 0.5 ? 'guard' : 'jump');
    arrow([142, 40], [112, 30], PURPLE, 2, [4, 3]);
    curve([134, 40], [158, 28], [156, 48], YELLOW, 2);
    ball(lerp(30, 130, u), 68);
  };
  S['dibu.stare'] = () => {
    goal(172);
    keeper(150, 'idle', { sc: 0.62 });
    eye(130, 38, 10, YELLOW);
    foe(34, 'hold', { face: 1 });
    ball(48, 89);
    curve([52, 82], [100, -4], [140, 62], 'rgba(255,255,255,0.8)', 2);
    arrow([56, 92], [132, 92], RED, 2, [3, 3]); // the low drive beats it
  };
  S['dibu.mirror'] = () => {
    goal(172);
    shooter();
    faded(0.45, () => keeper(146, 'dive', { rot: -1.2, y: 56, air: true }));
    faded(0.45, () => keeper(146, 'slide', { y: G }));
    poly([[126, 16], [126, 100]], CYAN, 1.5, [2, 3]);
    keeper(156, 'jump', { y: 84 });
    sparks(146, 34, 4, CYAN, 16);
    ball(lerp(30, 112, u), 66);
  };
  // ---- Il Capitano
  S['capitano.wall'] = () => {
    lane(46, 140, 'rgba(255,230,0,0.25)');
    speed(lerp(20, 110, u) - 12, 62, 3, YELLOW);
    man(lerp(28, 118, u), G, 'slide');
    foe(146, u > 0.85 ? 'down' : 'run', { rot: u > 0.85 ? 0.7 : 0 });
    ball(u > 0.85 ? 128 : 136, 89);
    wall(176, 40);
  };
  S['capitano.lockdown'] = () => {
    lane(70, 134, 'rgba(255,90,77,0.35)', 11);
    foe(22, 'kick', { face: 1 });
    foe(180, 'idle');
    man(102, G, 'guard', { sc: 0.6 });
    ball(lerp(36, 82, Math.min(1, u * 1.2)), 86);
    arrow([38, 60], [78, 74], WHITE, 1.5, [4, 3]);
    // a padlock
    ring(102, 24, 6, 8, YELLOW, 3, [], Math.PI, TAU);
    fill([[93, 24], [111, 24], [111, 38], [93, 38]], YELLOW);
    disc(102, 31, 2.5, '#111111');
  };
  S['capitano.sweep'] = () => {
    poly([[150, 72], [200, 72]], WHITE, 2.5); // the touch line
    for (let x = 152; x < 200; x += 12) poly([[x, 66], [x, 72]], WHITE, 1.5);
    foe(100, 'run', { face: -1 });
    man(lerp(36, 82, u), G, 'slide');
    curve([96, 89], [130, 40], [184, 62], CYAN);
    const q = bend([96, 89], [130, 40], [184, 62], part(0.35, 0.9));
    ball(q[0], q[1]);
    for (let i = 0; i < 3; i++) puff(80 - i * 10, G - 4, (p + i / 3) % 1);
  };
  S['capitano.rampart'] = () => {
    lane(24, 184, 'rgba(255,230,0,0.22)', 10);
    const x = lerp(34, 142, u);
    wall(8, 48, '#9a93b8');
    crownShape(17, 40, 7, '#c9c9d6');
    faded(0.3, () => man(x - 34, G, 'slide'));
    man(x, G, 'slide', { sc: 0.6 });
    speed(x - 24, 60, 3, YELLOW, 26);
    foe(166, u > 0.8 ? 'down' : 'run');
    ball(u > 0.8 ? 190 : 150, u > 0.8 ? 70 : 89);
  };
  // ---- Hombre Bala
  S['bala.banana'] = () => {
    goal(176);
    man(30, G, p < 0.2 ? 'charge' : 'kick');
    fly([44, 84], [120, -22], [180, 66], '#ffd23a', 'fire');
    foe(112, 'jump', { y: G });
    speed(52, 74, 2, ORANGE);
  };
  S['bala.ricochet'] = () => {
    wall(92, 24, '#c8674a');
    fill([[60, 6], [140, 6], [140, 14], [60, 14]], '#8a86b0');
    starShape(100, 14, 8, YELLOW, 6);
    mark(100, 12, YELLOW);
    goal(176);
    man(28, G, 'kick');
    foe(100, 'guard');
    route([[42, 82], [100, 16], [180, 70]], ORANGE, 'fire');
  };
  S['bala.fuse'] = () => {
    goal(176);
    man(26, G, 'kick');
    const k = p < 0.6 ? part(0, 0.6) * 0.3 : 0.3 + part(0.6, 0.85) * 0.7;
    arrow([46, 92], [172, 76], 'rgba(255,255,255,0.6)', 1.5, [3, 4]);
    const x = lerp(46, 176, k);
    ball(x, 86, p >= 0.6 ? 'fire' : '', 6);
    poly([[x, 80], [x + 4, 72], [x + 10, 70]], '#c9a070', 2);
    starShape(x + 11, 69, 4 + (Math.floor(p * 16) % 2) * 2, ORANGE, 6);
    foe(96, 'slide');
  };
  S['bala.corkscrew'] = () => {
    goal(176);
    man(24, G, 'kick');
    const pts = [];
    for (let i = 0; i <= 48; i++) {
      const k = i / 48;
      pts.push([lerp(38, 180, k) + Math.sin(k * TAU * 2.5) * 12, lerp(80, 58, k) + Math.cos(k * TAU * 2.5) * 20 * (1 - k * 0.4)]);
    }
    poly(pts, ORANGE, 2, [5, 4]);
    const q = along(pts, u);
    ball(q[0], q[1], 'fire');
    ring(180, 58, 10, 10, RED, 2, [3, 3]);
  };
  // ---- Tarzán
  S['tarzan.roar'] = () => {
    man(100, G, 'cheer', { sc: 0.66 });
    for (let i = 0; i < 3; i++) {
      const r = 14 + ((p + i / 3) % 1) * 70;
      ring(100, 56, r, r * 0.6, 'rgba(255,184,3,' + (1 - (r - 14) / 80) + ')', 3);
    }
    foe(36, 'down', { rot: 0.8, face: 1 });
    foe(166, 'down', { rot: -0.8 });
  };
  S['tarzan.leap'] = () => {
    mark(146, 24, RED);
    faded(0.3, () => man(30, G, 'idle'));
    curve([34, 68], [90, -22], [144, 68], GREEN);
    const q = bend([34, 92], [90, -12], [144, 92], u);
    man(q[0], q[1], u < 1 ? 'tuck' : 'cheer', { air: u < 1 });
    foe(150, u >= 1 ? 'down' : 'idle', { rot: u >= 1 ? -0.8 : 0 });
    poly([[8, 6], [20, 26], [30, 42]], GREEN, 2); // the vine
    disc(9, 8, 6, GREEN);
  };
  S['tarzan.call'] = () => {
    lane(48, 192, 'rgba(255,184,3,0.3)', 9);
    man(32, G, 'guard');
    for (let i = 0; i < 5; i++) {
      const x = 52 + ((p * 140 + i * 30) % 140);
      ring(x, 68, 6, 18, '#ffb703', 3, [], -1.2, 1.2);
    }
    foe(132, 'down', { rot: -0.6 });
    foe(120, 'run', { y: 60, sc: 0.4, air: true });
    arrow([106, 30], [130, 16], GREEN, 2); // step aside
  };
  S['tarzan.king'] = () => {
    man(30, G, p < 0.3 ? 'jump' : 'punch', { sc: 0.66 });
    crownShape(30, 34, 9);
    const x = 44 + part(0.25, 0.95) * 130;
    for (let i = 0; i < 3; i++) {
      const wx = x - i * 14;
      if (wx > 40) curve([wx - 12, G], [wx, G - 34 + i * 9], [wx + 12, G], '#ffb703', 3, []);
    }
    foe(132, x > 110 && x < 160 ? 'jump' : 'idle', { y: x > 110 && x < 160 ? 62 : G, air: x > 110 && x < 160 });
    foe(182, x > 165 ? 'down' : 'idle', { rot: x > 165 ? -0.8 : 0 });
  };
  // ---- Oscar Alba
  function giant(x, sc, hot) {
    ring(x, 56, 34, 48, hot, 2, [6, 4]);
    man(x, G, 'run', { sc });
  }
  S['oscar.zilla'] = () => {
    const x = lerp(46, 108, u);
    giant(x, 0.92, GREEN);
    foe(148, u > 0.6 ? 'spin' : 'idle', { y: u > 0.6 ? 56 : G, rot: u > 0.6 ? p * 9 : 0, air: u > 0.6 });
    foe(180, 'idle');
    for (let i = 0; i < 3; i++) puff(x - 20 - i * 14, G - 3, (p + i / 3) % 1);
    arrow([x + 30, 34], [x + 30, 12], GREEN, 3);
  };
  S['oscar.drawbridge'] = () => {
    for (const x of [62, 138]) poly([[x, G], [x, 26]], '#c9a070', 5);
    poly([[62, 30], [86, 62]], '#c9c9d6', 1.5, [3, 2]);
    poly([[138, 30], [114, 62]], '#c9c9d6', 1.5, [3, 2]);
    man(100, G, 'guard', { sc: 0.82 });
    arrow([82, 100], [60, 100], YELLOW, 3);
    arrow([118, 100], [140, 100], YELLOW, 3);
    foe(20, 'kick', { face: 1 });
    fly([34, 82], [100, -30], [182, 76], 'rgba(255,255,255,0.8)'); // a chip goes over
  };
  S['oscar.freight'] = () => {
    lane(30, 190, 'rgba(255,90,77,0.3)');
    const x = lerp(36, 130, u);
    man(x, G, 'run', { rot: 0.5, sc: 0.66 });
    speed(x - 20, 54, 4, WHITE, 24);
    for (let i = 0; i < 4; i++) puff(x - 6 - i * 16, 34 - i * 3, (p * 2 + i / 4) % 1);
    foe(162, u > 0.9 ? 'down' : 'idle', { rot: u > 0.9 ? -0.8 : 0 });
    ball(x + 18, 89);
    poly([[180, 60], [180, G]], RED, 3, [4, 3]); // slow to stop
  };
  S['oscar.inferno'] = () => {
    for (let i = 0; i < 5; i++) {
      const x = 16 + i * 22;
      if (x > lerp(46, 138, u) - 14) continue;
      disc(x, G + 2, 7, 'rgba(255,90,30,0.55)');
      fill([[x - 6, G], [x - 2, G - 10 - ((i + Math.floor(p * 8)) % 3) * 4], [x, G - 4], [x + 3, G - 14], [x + 6, G]], ORANGE);
    }
    giant(lerp(46, 138, u), 0.86, ORANGE);
    fill([[176, G], [186, 58], [192, 58], [200, G]], '#5a2b22');
    for (let i = 0; i < 5; i++) disc(189 + Math.sin(i * 2 + p * 6) * 8, 52 - ((p * 40 + i * 9) % 40), 2.5, i % 2 ? YELLOW : ORANGE);
  };
  // ---- Juancho
  function ghost(x, y, s, a) {
    faded(a === undefined ? 0.9 : a, () => {
      ctx.beginPath();
      ctx.arc(x, y, s, Math.PI, TAU);
      ctx.lineTo(x + s, y + s * 1.2);
      for (let i = 0; i < 4; i++) ctx.lineTo(x + s - (i + 0.5) * (s / 2), y + s * (i % 2 ? 1.25 : 0.8));
      ctx.lineTo(x - s, y + s * 1.2);
      ctx.closePath();
      ctx.fillStyle = '#eef0ff';
      ctx.fill();
      disc(x - s * 0.35, y - s * 0.1, s * 0.16, '#22143f');
      disc(x + s * 0.35, y - s * 0.1, s * 0.16, '#22143f');
      disc(x, y + s * 0.4, s * 0.2, '#22143f');
    });
  }
  S['juancho.spook'] = () => {
    goal(172);
    man(34, G, 'kick');
    ghost(116 + Math.sin(p * TAU) * 6, 42, 17);
    keeper(154, 'idle', { look: PLAIN });
    for (const dx of [-9, 0, 9]) poly([[154 + dx, 34], [154 + dx * 1.3, 24]], CYAN, 2); // frozen stiff
    ball(lerp(48, 176, part(0.35, 0.85)), 84);
  };
  S['juancho.haunted'] = () => {
    goal(176);
    man(24, G, 'kick');
    const k = u;
    const fake = [lerp(40, 172, k), 90 - Math.abs(Math.sin(k * 8)) * 44];
    faded(0.45, () => {
      ball(fake[0], fake[1], 'dark');
      ghost(fake[0] - 14, fake[1] - 6, 7, 1);
    });
    ball(lerp(40, 150, k), 89);
    poly([[40, 90], [150, 90]], WHITE, 1.2, [3, 4]);
    foe(178, 'guard');
  };
  S['juancho.boo'] = () => {
    foe(30, 'kick', { face: 1 });
    foe(176, 'idle');
    poly([[42, 88], [160, 88]], WHITE, 1.5, [4, 4]);
    disc(106, G, 14, 'rgba(10,4,30,0.75)'); // the shadow first
    faded(0.3, () => man(58, G, 'idle'));
    const up = part(0.4, 0.6);
    if (up > 0) man(108, G + (1 - up) * 20, 'cheer', { a: up });
    ghost(108, 30, 9, up);
    ball(lerp(44, 100, u), 88);
  };
  S['juancho.midnight'] = () => {
    fill([[0, 0], [200, 0], [200, G], [0, G]], 'rgba(5,2,24,0.55)');
    disc(34, 22, 12, '#fff2b0');
    disc(40, 18, 11, '#171238');
    for (const [x, y] of [[64, 12], [96, 30], [122, 10], [14, 46]]) starShape(x, y, 3, '#fff2b0');
    goal(172);
    man(30, G, 'kick');
    faded(0.5, () => {
      fly([46, 84], [100, -8], [172, 46], PURPLE, 'dark');
      fly([46, 88], [100, 118], [172, 80], PURPLE, 'dark');
    });
    fly([46, 86], [106, 40], [172, 66], WHITE);
    keeper(160, 'guard', { look: PLAIN });
  };
  // ---- Caroloca
  S['caroloca.warp'] = () => {
    const x = lerp(46, 150, u);
    man(x, G, 'run');
    zig([x - 44, 40], [x - 8, 70], CYAN);
    speed(x - 16, 66, 3, CYAN, 22);
    ball(x + 15, 89);
    faded(0.7, () => foe(100, 'run', { face: -1 }));
    // their clock hardly moves
    ring(170, 24, 13, 13, WHITE, 2);
    poly([[170, 24], [170, 15]], WHITE, 2);
    poly([[170, 24], [177, 27]], WHITE, 2);
  };
  S['caroloca.rewind'] = () => {
    mark(40, 18, CYAN);
    faded(0.35, () => man(150, G, 'run'));
    const k = part(0.3, 0.8);
    man(lerp(150, 40, k), G, k < 1 ? 'spin' : 'cheer');
    curve([146, 46], [96, -6], [44, 46], CYAN);
    for (const x of [84, 98]) fill([[x, 14], [x + 14, 6], [x + 14, 22]], WHITE); // rewind
    ball(168, 89);
    foe(114, 'run');
  };
  S['caroloca.rush'] = () => {
    lane(70, 184, 'rgba(255,230,0,0.25)');
    goal(182);
    man(30, G, 'kick', { look: PLAIN });
    const bx = lerp(44, 94, part(0, 0.3));
    const run = part(0.3, 0.75);
    man(100 + run * 46, G, p > 0.75 ? 'kick' : 'run');
    speed(90 + run * 46, 66, 3, YELLOW, 26);
    ball(p > 0.75 ? lerp(160, 186, part(0.75, 0.95)) : run > 0 ? 114 + run * 46 : bx, 89);
    fill([[92, 22], [130, 22], [126, 36], [96, 36]], '#ffd23a'); // the taxi
    disc(101, 38, 4, '#111111');
    disc(121, 38, 4, '#111111');
  };
  S['caroloca.tunnel'] = () => {
    lane(56, 176, 'rgba(197,139,255,0.35)', 11);
    for (let i = 0; i < 4; i++) ring(70 + i * 32, 66, 9, 30 - i * 2, PURPLE, 2.5);
    man(24, G, 'run');
    foe(108, 'run', { face: -1 });
    mate(160, 'run');
    ball(lerp(40, 100, u), 76);
    // an hourglass
    fill([[92, 6], [112, 6], [102, 18]], '#ffd23a');
    fill([[92, 30], [112, 30], [102, 18]], '#ffd23a');
    poly([[90, 6], [114, 6]], WHITE, 2);
    poly([[90, 30], [114, 30]], WHITE, 2);
  };
  // ---- jumps and volleys: the cross comes from the left
  function cross(x, y, color) {
    curve([8, 50], [60, -10], [x, y], color || 'rgba(255,255,255,0.7)', 1.6);
  }
  S['rei.rei'] = () => {
    goal(178);
    man(82, 72, 'flick', { rot: -2.2, sc: 0.6, air: true });
    curve([66, 88], [44, 40], [70, 24], WHITE, 1.6);
    if (p < 0.4) ball(lerp(66, 90, part(0, 0.4)), lerp(88, 26, part(0, 0.4)));
    else fly([92, 26], [140, 20], [184, 70], ORANGE, 'fire', part(0.4, 0.85));
    crownShape(34, 22, 10);
  };
  S['rei.royal'] = () => {
    goal(178);
    cross(84, 48);
    mark(88, 16, YELLOW);
    man(88, 74, 'kick', { rot: -0.6, air: true });
    const q = p < 0.45 ? bend([8, 50], [60, -10], [100, 50], part(0, 0.45)) : [lerp(100, 184, part(0.45, 0.85)), lerp(50, 72, part(0.45, 0.85))];
    ball(q[0], q[1]);
    crownShape(146, 24, 8);
    foe(132, 'idle');
  };
  S['rei.crown'] = () => {
    man(34, G, 'flick');
    foe(94, 'guard');
    mate(170, 'run');
    fly([48, 88], [92, -22], [156, 82], '#ffd23a');
    crownShape(94, 34, 9);
  };
  S['rei.solar'] = () => {
    disc(98, 40, 30 + Math.sin(p * TAU) * 3, 'rgba(255,150,30,0.45)');
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12 + p;
      poly([[98 + Math.cos(a) * 34, 40 + Math.sin(a) * 34], [98 + Math.cos(a) * 46, 40 + Math.sin(a) * 46]], '#ffb703', 2.5);
    }
    goal(178);
    man(84, 62, 'flick', { rot: -2.3, sc: 0.62, air: true });
    curve([106, 30], [150, 26], [186, 70], ORANGE, 3, [6, 3]);
    const q = bend([106, 30], [150, 26], [186, 70], part(0.45, 0.9));
    ball(q[0], q[1], 'fire', 6);
    mark(84, 18, ORANGE);
  };
  // ---- El Diez
  function hand(x, y, s) {
    disc(x, y, s, '#ffe0bd');
    for (let i = 0; i < 4; i++) poly([[x - s * 0.7 + i * s * 0.47, y - s * 0.4], [x - s * 0.9 + i * s * 0.6, y - s * 1.9]], '#ffe0bd', s * 0.38);
    poly([[x - s * 0.8, y + s * 0.2], [x - s * 1.7, y - s * 0.5]], '#ffe0bd', s * 0.38);
  }
  S['diez.hand'] = () => {
    goal(176);
    cross(108, 34);
    man(106, 74, 'jump', { air: true });
    keeper(144, 'jump', { look: PLAIN, y: 80, air: true });
    const q = p < 0.45 ? bend([8, 50], [60, -10], [116, 30], part(0, 0.45)) : bend([116, 30], [150, 6], [186, 76], part(0.45, 0.9));
    ball(q[0], q[1]);
    ring(116, 28, 12, 12, '#fff2b0', 2);
    hand(62, 24, 8);
    card(182, 16, YELLOW);
  };
  S['diez.switch'] = () => {
    man(104, G, 'kick');
    faded(0.45, () => curve([118, 80], [148, 46], [186, 62], WHITE, 2)); // the shot that never was
    foe(146, 'jump');
    mate(30, 'run');
    arrow([96, 90], [48, 90], GREEN, 3);
    ball(lerp(94, 44, part(0.3, 0.85)), 88);
  };
  S['diez.lawyer'] = () => {
    man(50, G, 'feint');
    foe(112, 'slide');
    mate(174, 'idle');
    route([[64, 88], [90, 70], [140, 90], [160, 86]], GREEN);
    whistle(98, 22);
    card(146, 26, YELLOW);
  };
  S['diez.divine'] = () => {
    man(46, 76, 'jump', { air: true });
    foe(100, 'guard');
    goal(178);
    keeper(160, 'idle', { look: PLAIN });
    fly([56, 72], [120, -40], [184, 62], '#fff2b0', 'glow');
    cloud(38, 22, 11, 'rgba(255,255,255,0.75)');
    whistle(96, 20);
  };
  // ---- La Pulga
  function slalom(pts, color, fx) {
    poly(pts, color, 2, [5, 4]);
    const q = along(pts, u);
    man(q[0] - 9, G, u < 1 ? 'run' : 'cheer');
    ball(q[0] + 4, q[1], fx);
    return q;
  }
  S['pulga.slalom'] = () => {
    foe(62, 'slide');
    foe(108, 'guard');
    foe(154, 'slide');
    slalom([[24, 90], [50, 76], [84, 100], [108, 76], [132, 100], [166, 82], [188, 88]], YELLOW);
    for (let x = 30; x < 180; x += 30) poly([[x, 108], [x + 14, 104]], 'rgba(255,255,255,0.6)', 2);
  };
  S['pulga.nutmeg'] = () => {
    man(36, G, 'kick');
    foe(102, 'guard', { sc: 0.72 });
    ring(102, 88, 17, 12, YELLOW, 2.5, [], Math.PI, TAU); // the tunnel
    arrow([50, 90], [160, 90], YELLOW, 2, [5, 4]);
    ball(lerp(50, 164, u), 89);
    ring(172, 89, 10, 7, RED, 1.5, [3, 3]); // loose
  };
  S['pulga.dime'] = () => {
    const k = part(0.2, 0.7);
    man(78, G, 'idle');
    ball(92, 89);
    disc(92, G + 5, 8, '#ffd23a');
    ring(92, G + 5, 8, 8, '#8a6a10', 1.5);
    faded(0.3, () => foe(lerp(150, 80, k) + 40, 'slide'));
    foe(lerp(168, 30, k), 'slide');
    arrow([120, 62], [44, 62], RED, 2, [5, 4]);
    for (const x of [62, 68]) poly([[x, 40], [x, 24]], WHITE, 3); // stop
  };
  S['pulga.firefly'] = () => {
    foe(70, 'slide');
    foe(120, 'slide');
    const pts = [[20, 88], [48, 70], [70, 102], [98, 68], [122, 100], [150, 74], [184, 88]];
    for (let i = 0; i < 14; i++) {
      const k = i / 14;
      if (k > u) break;
      const q = along(pts, k);
      disc(q[0], q[1], 5, 'rgba(190,255,90,0.3)');
      disc(q[0], q[1], 2, '#d8ff6a');
    }
    slalom(pts, '#d8ff6a', 'glow');
    sparks(100, 34, 7, '#d8ff6a', 48);
  };
  // ---- El Bicho
  function leap(x, y, pose, o) {
    man(x, y, pose || 'jump', Object.assign({ air: true }, o));
  }
  S['bicho.header'] = () => {
    goal(178);
    cross(84, 22);
    foe(104, 'jump', { y: 84, air: true });
    leap(82, 62, 'jump', { sc: 0.6 });
    arrow([72, 92], [72, 72], WHITE, 3);
    const q = p < 0.45 ? bend([8, 50], [60, -10], [88, 18], part(0, 0.45)) : [lerp(88, 184, part(0.45, 0.85)), lerp(18, 70, part(0.45, 0.85))];
    arrow([96, 22], [176, 68], YELLOW, 2, [5, 4]);
    ball(q[0], q[1]);
  };
  S['bicho.meteor'] = () => {
    goal(178);
    leap(68, 62);
    keeper(164, 'slide', { look: PLAIN });
    route([[76, 16], [142, 90], [156, 58], [120, 40]], ORANGE, 'fire', u);
    starShape(142, 92, 12 + (Math.floor(p * 10) % 2) * 3, ORANGE, 8);
    for (let i = 0; i < 3; i++) poly([[62 - i * 8, 12 + i * 2], [40 - i * 8, 2 + i * 3]], ORANGE, 2.5);
  };
  S['bicho.hang'] = () => {
    goal(178);
    cross(92, 30);
    leap(90, 66 + Math.sin(p * TAU) * 2, 'cheer');
    for (const dx of [-24, 26]) puff(90 + dx, 70, (p + (dx > 0 ? 0.5 : 0)) % 1, '#ffffff');
    disc(130, 20, 10, '#ff5a4d');
    poly([[130, 30], [126, 40], [132, 48]], WHITE, 1.2); // the balloon
    const k = part(0.6, 0.9);
    const q = p < 0.45 ? bend([8, 50], [60, -10], [100, 26], part(0, 0.45)) : [lerp(100, 184, k), lerp(26, 74, k)];
    ball(q[0], q[1]);
    foe(116, 'idle');
  };
  S['bicho.orbital'] = () => {
    for (const [x, y] of [[20, 14], [52, 30], [150, 12], [178, 34], [118, 40]]) starShape(x, y, 3, WHITE);
    disc(170, 18, 9, '#5cc8ff');
    ring(170, 18, 17, 5, '#c9c9d6', 1.5);
    mark(128, 20, RED);
    curve([30, 80], [78, -20], [126, 62], CYAN, 2.5);
    const q = bend([30, 92], [78, 0], [126, 66], u);
    man(q[0], q[1], u < 1 ? 'tuck' : 'jump', { air: true });
    ball(q[0] + 12, q[1] - 40, 'glow');
  };
  // ---- Dinho
  S['dinho.nolook'] = () => {
    man(62, G, 'kick', { face: -1 }); // looks one way
    eye(30, 36, 11);
    arrow([50, 44], [42, 40], WHITE, 2);
    mate(172, 'run');
    fly([76, 86], [120, 62], [158, 88], GREEN); // passes the other
    foe(116, 'run', { face: 1 });
    arrow([108, 34], [86, 22], RED, 3);
  };
  S['dinho.invisible'] = () => {
    man(40, G, 'feint');
    arrow([40, 34], [66, 14], WHITE, 2.5, [4, 3]); // the fake
    faded(0.3, () => ball(72, 70));
    mate(172, 'idle');
    foe(108, 'guard');
    ctx.save();
    const k = part(0.2, 0.85);
    ring(lerp(54, 156, k), 89, 9, 9, CYAN, 1.5, [3, 3]);
    faded(0.55, () => ball(lerp(54, 156, k), 89));
    ctx.restore();
    arrow([54, 100], [150, 100], CYAN, 2, [2, 4]);
  };
  S['dinho.samba'] = () => {
    const x = lerp(128, 62, u);
    man(x, G, 'feint');
    ball(x + 16, 89);
    arrow([x + 34, 56], [x - 36, 56], GREEN, 3, [6, 4]);
    foe(160, 'run');
    notes(x, 36, YELLOW);
    // no shooting while it lasts
    ring(178, 22, 13, 13, RED, 3);
    ball(178, 22);
    poly([[169, 13], [187, 31]], RED, 3);
  };
  S['dinho.carnival'] = () => {
    man(100, G, 'spin');
    ball(114, 89);
    [[30, 36, PINK], [66, 14, YELLOW], [140, 16, GREEN], [172, 40, CYAN]].forEach(([x, y, c], i) => {
      eye(x, y + Math.sin(p * TAU + i) * 4, 10, c);
      arrow([100 + (x - 100) * 0.25, 52 + (y - 52) * 0.25], [100 + (x - 100) * 0.68, 52 + (y - 52) * 0.68], c, 1.5, [3, 3]);
    });
    for (let i = 0; i < 24; i++) disc((i * 37) % 200, (i * 23 + p * 90) % 90, 1.8, [PINK, YELLOW, GREEN, CYAN][i % 4]);
    foe(38, 'idle', { face: 1 });
    foe(166, 'idle');
  };
  // ---- Zizou
  S['zizou.headbutt'] = () => {
    man(lerp(48, 94, part(0, 0.5)), G, 'charge', { rot: 0.75 });
    foe(122, p > 0.5 ? 'down' : 'guard', { rot: p > 0.5 ? -0.7 : 0 });
    if (p > 0.45) starShape(108, 56, 15, YELLOW, 8);
    if (p > 0.6) dizzy(128, 44);
    whistle(166, 20);
    poly([[152, 8], [186, 34]], RED, 3); // the ref does not see it
  };
  S['zizou.counter'] = () => {
    man(68, G, 'guard');
    ring(68, 68, 26, 32, CYAN, 2.5, [5, 4]);
    foe(lerp(152, 98, u), 'punch');
    if (u > 0.95) {
      starShape(92, 58, 13, YELLOW, 8);
      curve([98, 46], [130, 10], [160, 36], CYAN, 3, []);
    } else curve([160, 36], [130, 10], [98, 46], 'rgba(255,255,255,0.5)', 1.5);
  };
  S['zizou.turn'] = () => {
    foe(108, 'guard');
    curve([64, 96], [108, 130], [160, 92], YELLOW);
    const q = bend([60, G], [108, 122], [162, G], u);
    man(q[0], q[1], u < 1 ? 'spin' : 'run', { air: true });
    for (let i = 0; i < 2; i++) ring(q[0], q[1] - 24, 20, 8, WHITE, 1.5, [], p * 9 + i * Math.PI, p * 9 + i * Math.PI + 2);
    ball(q[0] + 13, Math.min(q[1], 90));
    ring(34, 89, 10, 7, RED, 1.5, [3, 3]); // the ball behind is open
    arrow([56, 89], [46, 89], RED, 2);
  };
  S['zizou.bull'] = () => {
    ring(100, G, 82, 13, RED, 2.5);
    man(54, G, 'idle');
    fill([[68, 52], [94 + Math.sin(p * TAU) * 5, 56], [90 + Math.sin(p * TAU) * 7, 82], [68, 76]], '#d4202a'); // the cape
    foe(lerp(176, 116, u), 'run', { rot: -0.3 });
    for (const dx of [-7, 7]) curve([lerp(174, 114, u) + dx * 0.5, 52], [lerp(174, 114, u) + dx * 1.6, 50], [lerp(174, 114, u) + dx * 1.8, 40], WHITE, 2.5, []);
    arrow([96, 24], [130, 24], YELLOW, 3);
    ball(64, 89);
  };
  // ---- Kyky
  function sprint(x, sc) {
    man(x, G, 'run', { rot: 0.3, sc });
    ball(x + 17, 89);
  }
  S['kyky.jet'] = () => {
    const x = lerp(50, 150, u);
    fill([[x - 8, 62], [x - 44 - (Math.floor(p * 14) % 2) * 8, 68], [x - 8, 76]], ORANGE);
    fill([[x - 8, 65], [x - 28, 69], [x - 8, 73]], YELLOW);
    speed(x - 46, 54, 4, WHITE, 24);
    sprint(x);
    faded(0.6, () => foe(x - 66 < 20 ? 20 : x - 66, 'run', { face: 1 }));
  };
  S['kyky.after'] = () => {
    man(42, G, 'feint');
    const k = part(0.2, 0.9);
    faded(0.45, () => man(58 + k * 110, G, 'run'));
    arrow([64, 96], [184, 96], PURPLE, 2, [4, 4]);
    curve([46, 40], [76, 2], [124, 22], GREEN, 3, []); // the real one cuts away
    ball(58, 89);
    foe(150, 'run');
  };
  S['kyky.sling'] = () => {
    poly([[26, G], [26, 66], [16, 48]], '#c9a070', 4);
    poly([[26, 66], [36, 48]], '#c9a070', 4);
    const k = part(0.4, 0.85);
    const x = 56 + k * 100;
    poly([[16, 48], [k > 0 ? 26 : x - 8, 60], [36, 48]], RED, 2.5);
    man(x, G, k > 0 ? 'run' : 'guard');
    if (k === 0) ball(lerp(186, 70, part(0, 0.4)), 89);
    else ball(x + 16, 89);
    if (k > 0) speed(x - 16, 62, 3, YELLOW, 28);
    arrow([182, 70], [96, 70], 'rgba(255,255,255,0.6)', 1.5, [3, 3]);
  };
  S['kyky.sonic'] = () => {
    const x = lerp(48, 146, u);
    lane(20, 176, 'rgba(79,224,255,0.22)');
    for (let i = 0; i < 4; i++) ring(x - 14 - i * 16, 66, 7 + i * 3, 18 + i * 8, 'rgba(255,255,255,' + (0.9 - i * 0.2) + ')', 3, [], -1.3, 1.3);
    sprint(x, 0.6);
    starShape(x + 26, 56, 8, CYAN, 8);
    poly([[184, 52], [184, G]], RED, 3, [4, 3]);
    foe(112, 'spin', { y: 40, rot: p * 8, air: true, sc: 0.4 });
  };
  // ---- A Rainha
  S['rainha.samba'] = () => {
    man(100, G, 'cheer');
    for (let i = 0; i < 3; i++) ring(100, 70, 20 + ((p + i / 3) % 1) * 62, 10 + ((p + i / 3) % 1) * 30, PINK, 2.5);
    notes(100, 34, YELLOW);
    for (const x of [34, 168]) {
      foe(x, 'spin', { rot: Math.sin(p * TAU * 2) * 0.3 });
      dizzy(x, 44);
    }
    ball(115, 89);
  };
  S['rainha.circle'] = () => {
    mark(66, 30, PINK);
    for (let i = 0; i < 6; i++) disc(66 + Math.cos((i * TAU) / 6 + p * TAU) * 26, G + Math.sin((i * TAU) / 6 + p * TAU) * 9, 3, YELLOW);
    man(66, G, 'feint');
    ball(80, 89);
    foe(lerp(14, 34, u), 'run', { face: 1 });
    foe(lerp(134, 108, u), 'run');
    arrow([80, 42], [182, 28], GREEN, 3, [6, 4]); // the way out
  };
  S['rainha.offbeat'] = () => {
    man(34, G, p < 0.45 ? 'hold' : 'kick');
    fly([48, 88], [112, -16], [180, 80], PINK, '', part(0.45, 0.9));
    for (let i = 0; i < 4; i++) {
      const on = Math.floor(p * 8) % 4 === i;
      if (i === 2) ring(42 + i * 18, 20, 6, 6, WHITE, 2, [3, 2]);
      else disc(42 + i * 18, 20, on ? 8 : 5, on ? YELLOW : WHITE);
    }
    foe(lerp(150, 110, u), 'run');
    goal(180);
  };
  S['rainha.parade'] = () => {
    const x = lerp(46, 162, u);
    for (let i = 0; i < 7; i++) {
      const tx = x - 16 - i * 17;
      if (tx < 6) break;
      disc(tx, G + 2, 7 - i * 0.4, [PINK, YELLOW, GREEN, CYAN][i % 4]);
      poly([[tx + 3, G - 6], [tx + 3, G - 18], [tx + 9, G - 14]], [PINK, YELLOW, GREEN, CYAN][i % 4], 2);
    }
    man(x, G, 'cheer');
    ball(x + 15, 89);
    foe(100, 'jump', { y: 70, air: true });
    for (let i = 0; i < 26; i++) disc((i * 41) % 200, (i * 17 + p * 70) % 62, 2, [PINK, YELLOW, GREEN, CYAN][i % 4]);
  };
  // ---- Becks
  S['becks.bend'] = () => {
    goal(178);
    man(28, G, 'kick');
    foe(100, 'jump');
    fly([42, 82], [108, -6], [182, 62], WHITE);
    arrow([120, 30], [120, 8], YELLOW, 3); // steer it
    arrow([120, 46], [120, 68], YELLOW, 3);
  };
  S['becks.corner'] = () => {
    man(30, G, 'kick');
    foe(100, 'guard');
    mate(170, 'idle');
    mark(166, 15, YELLOW);
    fly([44, 88], [106, 8], [158, 80], GREEN);
  };
  S['becks.backspin'] = () => {
    man(26, G, 'kick');
    mate(lerp(92, 136, u), 'run');
    keeper(184, 'run', { look: PLAIN });
    fly([40, 86], [112, -12], [140, 88], CYAN);
    const q = bend([40, 86], [112, -12], [140, 88], u);
    for (let i = 0; i < 2; i++) ring(q[0], q[1], 10, 10, CYAN, 2, [], -p * 14 + i * Math.PI, -p * 14 + i * Math.PI + 1.8);
    arrow([150, 66], [132, 70], CYAN, 2);
  };
  S['becks.satellite'] = () => {
    for (const [x, y] of [[30, 12], [88, 20], [190, 14]]) starShape(x, y, 3, WHITE);
    goal(178);
    man(28, G, p < 0.35 ? 'charge' : 'kick');
    if (p < 0.35) ring(28, 70, 26 - p * 40, 30 - p * 44, CYAN, 2.5);
    fly([42, 80], [112, -64], [182, 68], CYAN, 'bolt', part(0.35, 0.95));
    fill([[96, 8], [108, 8], [108, 18], [96, 18]], '#c9c9d6');
    for (const x of [82, 110]) fill([[x, 9], [x + 12, 9], [x + 12, 17], [x, 17]], '#3d6fd8');
    keeper(166, 'guard', { look: PLAIN });
  };
  // ---- Josedelu
  S['josedelu.onetime'] = () => {
    goal(178);
    mate(22, 'kick', { sc: 0.45 });
    man(104, G, 'kick');
    const k = part(0.45, 0.8);
    const q = p < 0.45 ? [lerp(34, 118, part(0, 0.45)), 84] : [lerp(118, 184, k), lerp(84, 64, k)];
    arrow([36, 92], [104, 92], 'rgba(255,255,255,0.7)', 1.5, [4, 3]);
    arrow([122, 76], [174, 62], YELLOW, 2.5);
    ball(q[0], q[1]);
    ring(118, 84, 12, 12, RED, 2);
    ring(118, 84, 5, 5, RED, 2);
    keeper(164, 'guard', { look: PLAIN });
  };
  S['josedelu.double'] = () => {
    goal(178);
    man(lerp(34, 112, part(0.15, 0.7)), G, p > 0.65 ? 'kick' : 'run');
    const q = p < 0.65 ? bend([48, 70], [92, -6], [128, 70], part(0, 0.65)) : [lerp(128, 184, part(0.65, 0.95)), lerp(70, 60, part(0.65, 0.95))];
    curve([48, 70], [92, -6], [128, 70], 'rgba(255,255,255,0.7)', 1.6);
    arrow([130, 70], [176, 60], YELLOW, 2.5);
    ball(q[0], q[1]);
    foe(96, 'idle');
    starShape(48, 66, 8, YELLOW, 6);
    starShape(134, 66, 8, YELLOW, 6);
  };
  S['josedelu.crash'] = () => {
    goal(176);
    poly([[170, 30], [170, G]], YELLOW, 4, [5, 4]); // the near post
    mate(20, 'kick', { sc: 0.45 });
    man(lerp(70, 152, u), G, 'run', { rot: 0.3 });
    mark(160, 16, YELLOW);
    fly([32, 84], [100, 12], [162, 72], 'rgba(255,255,255,0.85)');
    speed(lerp(56, 138, u), 64, 3, WHITE);
  };
  S['josedelu.thunder'] = () => {
    cloud(98, 12, 14, '#565a78');
    zig([96, 20], [106, 58], YELLOW, 3, 5);
    goal(178);
    cross(106, 68);
    man(92, G, 'kick', { rot: -0.3 });
    const q = p < 0.5 ? bend([8, 50], [60, -10], [106, 68], part(0, 0.5)) : [lerp(106, 186, part(0.5, 0.7)), 68];
    arrow([118, 68], [172, 68], YELLOW, 4);
    ball(q[0], q[1], p > 0.5 ? 'glow' : '');
    ring(106, 68, 9, 9, RED, 2, [2, 2]); // a tiny window
  };
  // ---- Magic Juan
  function wand(x, y) {
    poly([[x, y], [x + 16, y - 16]], '#111111', 4);
    poly([[x + 12, y - 12], [x + 16, y - 16]], WHITE, 4);
    sparks(x + 19, y - 19, 5, YELLOW, 10);
  }
  S['magic.magic'] = () => {
    goal(178);
    man(34, G, 'kick');
    wand(54, 52);
    ring(112, 48, 17, 17, YELLOW, 2.5);
    poly([[112, 26], [112, 70]], YELLOW, 1.5);
    poly([[90, 48], [134, 48]], YELLOW, 1.5);
    fill([[62, 104], [136, 104], [136, 109], [62, 109]], '#22143f'); // the power bar
    fill([[62, 104], [62 + 74 * u, 104], [62 + 74 * u, 109], [62, 109]], GREEN);
    fly([48, 86], [112, 30], [184, 58], PURPLE, 'dark', part(0.5, 0.95));
  };
  S['magic.vanish'] = () => {
    man(32, G, 'kick');
    hat(94, 66);
    hat(158, 34);
    const a = part(0, 0.4);
    if (a < 1) ball(lerp(46, 94, a), lerp(86, 66, a));
    if (p > 0.55) ball(lerp(158, 182, part(0.55, 0.9)), lerp(32, 80, part(0.55, 0.9)));
    sparks(94, 62, 5, PURPLE, 16);
    sparks(158, 30, 5, YELLOW, 16);
    curve([104, 54], [126, 8], [148, 32], PURPLE, 2, [2, 4]);
    foe(128, 'guard');
  };
  S['magic.card'] = () => {
    man(30, G, 'hold');
    const sel = Math.floor(p * 3) % 3;
    [[26, RED], [56, '#3d6fd8'], [86, '#1c1a32']].forEach(([y, c], i) => {
      arrow([52, 74], [144, y + 8], i === sel ? YELLOW : 'rgba(255,255,255,0.45)', i === sel ? 3 : 1.5, [5, 4]);
      card(158, y + 8, WHITE);
      starShape(158, y + 8, 4, c, i === 0 ? 5 : i === 1 ? 4 : 3);
      if (i === sel) ring(158, y + 8, 12, 14, YELLOW, 2);
    });
    mate(186, 'idle', { sc: 0.42 });
    const q = [[158, 34], [158, 64], [158, 94]][sel];
    ball(lerp(50, q[0] - 14, (p * 3) % 1), lerp(76, q[1], (p * 3) % 1));
  };
  S['magic.finale'] = () => {
    goal(178);
    [[50, 24, PINK], [96, 14, YELLOW], [142, 28, CYAN]].forEach(([x, y, c], i) => {
      const k = (p + i / 3) % 1;
      for (let j = 0; j < 8; j++) {
        const a = (j * TAU) / 8;
        poly([[x + Math.cos(a) * k * 8, y + Math.sin(a) * k * 8], [x + Math.cos(a) * (6 + k * 14), y + Math.sin(a) * (6 + k * 14)]], c, 2.5 * (1 - k * 0.6));
      }
    });
    man(34, G, 'flick');
    wand(52, 58);
    keeper(166, 'dive', { look: PLAIN, rot: -1.1, y: 74, air: true });
    fly([48, 86], [100, 4], [184, 54], '#ffd23a', 'glow');
  };
  // ---- Chipi
  S['chipi.triple'] = () => {
    [[-30, 0.55], [0, 1], [30, 0.55]].forEach(([dy, a], i) => {
      const x = lerp(36, 118, u);
      const y = G + dy * u * 0.8;
      faded(u < 0.5 ? 1 : a + 0.2, () => {
        man(x + (i === 1 ? 14 : 0), y, 'run', { air: i !== 1 });
        ball(x + (i === 1 ? 30 : 16), y - 4);
      });
    });
    goal(180);
    ring(170, 24, 11, 11, YELLOW, 2);
    poly([[166, 20], [170, 16], [174, 20], [170, 25], [170, 28]], YELLOW, 2.5);
    disc(170, 32, 1.8, YELLOW);
  };
  S['chipi.false'] = () => {
    man(28, G, 'kick');
    const ends = [[168, 30], [176, 62], [164, 92]];
    ends.forEach((e, i) => {
      faded(i === 1 ? 1 : 0.55, () => curve([42, 84], [100, e[1]], e, i === 1 ? GREEN : PURPLE, 2));
      const q = bend([42, 84], [100, e[1]], e, u);
      faded(i === 1 ? 1 : 0.4, () => ball(q[0], q[1]));
    });
    mate(184, 'idle', { sc: 0.42 });
    fill([[92, 10], [112, 10], [112, 28], [92, 28]], '#c9a070'); // the parcel
    poly([[102, 10], [102, 28]], RED, 2.5);
    poly([[92, 19], [112, 19]], RED, 2.5);
  };
  S['chipi.escape'] = () => {
    const k = part(0.15, 0.6);
    faded(0.45, () => {
      man(100 - k * 66, G, 'run', { face: -1 });
      man(100 + k * 66, G, 'run');
    });
    man(100, G - k * 30, p > 0.65 ? 'cheer' : 'run', { air: k > 0.2 });
    ball(114, G - k * 30 - 5);
    foe(72, 'guard', { face: 1 });
    poly([[100, 6], [100, 30]], CYAN, 1.5, [2, 3]);
    arrow([88, 18], [52, 18], CYAN, 2);
    arrow([112, 18], [148, 18], CYAN, 2);
  };
  S['chipi.verse'] = () => {
    for (let i = 0; i < 22; i++) disc((i * 53) % 200, (i * 29) % 78, i % 3 ? 1.2 : 2.2, WHITE);
    ring(100, 62, 88, 28, PURPLE, 2, [6, 5]);
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6 + p * TAU * 0.5;
      faded(0.35 + (Math.sin(a) + 1) * 0.15, () => man(100 + Math.cos(a) * 74, 76 + Math.sin(a) * 16, 'run', { sc: 0.4, air: true }));
    }
    man(100, G, 'hold', { sc: 0.6 });
    ball(116, 89);
  };
  // ---- Migueldinho
  S['migue.trueno'] = () => {
    goal(178);
    man(30, G, 'kick');
    const r = 6 + u * 9;
    const x = lerp(48, 164, u);
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + p * 7;
      zig([x, 58], [x + Math.cos(a) * r * 2.4, 58 + Math.sin(a) * r * 2.4], CYAN, 1.5, 4);
    }
    ball(x, 58, 'bolt', r);
    foe(100, 'down', { rot: -0.5 });
    keeper(184, 'down', { look: PLAIN });
  };
  S['migue.chain'] = () => {
    man(28, G, 'kick');
    foe(92, 'spin');
    foe(130, 'spin');
    foe(168, 'spin');
    const pts = [[44, 76], [90, 58], [128, 74], [166, 56]];
    for (let i = 0; i < 3; i++) if (u > i * 0.3) zig(pts[i], pts[i + 1], CYAN, 2, 5);
    ball(44, 84, 'bolt');
    for (let i = 1; i < 4; i++) if (u > i * 0.3 - 0.2) starShape(pts[i][0], pts[i][1], 6, CYAN, 6);
  };
  S['migue.wire'] = () => {
    man(26, G, 'kick');
    zig([40, 90], [188, 90], CYAN, 2, 14);
    ball(lerp(44, 176, u), 87, 'bolt');
    foe(112, 'jump', { y: 66, air: true });
    arrow([134, 74], [134, 44], GREEN, 3); // jump it
    disc(188, 90, 5, '#c9c9d6');
    disc(40, 90, 5, '#c9c9d6');
  };
  S['migue.thunderhead'] = () => {
    cloud(66, 18, 17 + u * 6, '#494d6c');
    zig([58, 30], [46, 56], YELLOW, 2.5, 4);
    zig([80, 28], [92, 50], YELLOW, 2.5, 4);
    goal(178);
    man(30, G, p < 0.55 ? 'charge' : 'kick');
    const k = part(0.55, 0.85);
    ball(lerp(52, 148, k), 74, 'bolt', 6 + part(0, 0.55) * 10);
    if (p > 0.82) route([[148, 74], [100, 90]], RED, '', part(0.82, 1));
    foe(160, 'guard');
  };
  // ---- the captain's own ten, in the colour of their power
  let paint = '#ff7a1f';
  S['c.basic'] = () => {
    man(62, G, 'cheer', { sc: 0.68 });
    for (let i = 0; i < 2; i++) ring(62, 62, 20 + ((p + i / 2) % 1) * 30, 26 + ((p + i / 2) % 1) * 30, paint, 2.5);
    starShape(132, 44, 20 + Math.sin(p * TAU * 2) * 3, paint);
    starShape(132, 44, 9, WHITE);
    ball(lerp(86, 182, u), 84, 'glow');
    sparks(132, 44, 5, YELLOW, 34);
  };
  S['c.cross'] = () => {
    man(28, G, 'kick');
    foe(100, 'guard');
    mate(172, 'jump', { y: 84, air: true });
    fly([42, 88], [96, -28], [168, 40], paint, 'glow');
  };
  S['c.lane'] = () => {
    lane(72, 138, 'rgba(255,184,3,0.3)', 11);
    foe(22, 'kick', { face: 1 });
    man(96, G, 'guard');
    ball(lerp(36, 76, u), 87);
    // the guard dog
    const x = 128 + Math.sin(p * TAU) * 4;
    fill([[x - 12, 76], [x + 10, 76], [x + 10, 88], [x - 12, 88]], '#a9713f');
    disc(x - 14, 72, 8, '#a9713f');
    fill([[x - 19, 68], [x - 16, 56], [x - 11, 66]], '#5c3620');
    disc(x - 17, 71, 1.8, '#111111');
    disc(x - 22, 75, 2.5, '#111111');
    for (const dx of [-10, -3, 4, 9]) poly([[x + dx, 87], [x + dx, G]], '#a9713f', 3);
    poly([[x + 10, 78], [x + 17, 66]], '#a9713f', 3);
    foe(180, 'idle');
  };
  S['c.bank'] = () => {
    wall(178, 66, '#c8674a');
    man(30, G, 'kick');
    foe(96, 'guard');
    mate(96, 'run', { sc: 0.4, y: 40 });
    route([[44, 82], [176, 36], [118, 12]], paint, 'glow');
    starShape(176, 36, 9, YELLOW, 6);
  };
  S['c.leap'] = () => {
    mark(142, 22, paint);
    curve([36, 70], [86, -18], [140, 66], paint);
    const q = bend([34, G], [88, -6], [142, G], u);
    man(q[0], q[1], u < 1 ? 'jump' : 'cheer', { air: u < 1 });
    faded(0.3, () => man(30, G, 'idle'));
    for (let i = 0; i < 3; i++) poly([[20, 96 - i * 5], [46, 93 - i * 5]], '#c9c9d6', 1.8); // the spring in his step
  };
  S['c.turn'] = () => {
    foe(104, 'punch');
    curve([52, 92], [104, 42], [166, 90], paint, 2.5);
    const q = bend([46, G], [104, 46], [166, G], u);
    man(q[0], q[1], u < 1 ? 'tuck' : 'run', { rot: u < 1 ? p * TAU * 1.3 : 0, air: true });
    ball(q[0] + 13, Math.min(90, q[1] + 6));
  };
  S['c.charge'] = () => {
    const x = lerp(36, 124, u);
    man(x, G, 'run', { rot: 0.25 });
    fill([[x + 16, 56], [x + 28, 60], [x + 34, G], [x + 20, G]], paint); // the blade
    poly([[x + 16, 56], [x + 28, 60], [x + 34, G], [x + 20, G], [x + 16, 56]], '#111111', 1.5);
    poly([[x + 6, 70], [x + 22, 76]], '#c9c9d6', 3);
    for (let i = 0; i < 3; i++) puff(x - 18 - i * 14, G - 3, (p + i / 3) % 1);
    foe(176, u > 0.9 ? 'down' : 'idle', { rot: u > 0.9 ? -0.8 : 0 });
    ball(x + 42, 89);
  };
  S['c.dink'] = () => {
    man(48, G, 'flick');
    foe(98, 'slide');
    mate(166, 'run');
    fly([62, 88], [96, 22], [142, 88], paint);
    // a cheeky wink
    ring(30, 28, 12, 12, YELLOW, 2.5);
    disc(26, 25, 2, YELLOW);
    poly([[32, 25], [37, 25]], YELLOW, 2);
    ring(30, 30, 6, 5, YELLOW, 2, [], 0.3, Math.PI - 0.3);
  };
  S['c.spring'] = () => {
    const k = part(0.35, 0.85);
    const x = 44 + k * 112;
    const h = k > 0 ? 22 : 10 + (1 - part(0, 0.35)) * 10;
    const pts = [];
    for (let i = 0; i <= 8; i++) pts.push([44 + (i % 2 ? 11 : -11), G + 8 - (i * h) / 8]);
    poly(pts, paint, 3);
    man(x, k > 0 ? G : G + 8 - h, k > 0 ? 'run' : 'guard');
    ball(k > 0 ? x + 16 : lerp(188, 58, part(0, 0.35)), 89);
    if (k > 0) speed(x - 16, 62, 3, paint, 26);
  };
  S['c.full'] = () => {
    disc(72, 56, 40 + Math.sin(p * TAU) * 3, 'rgba(255,230,0,0.22)');
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14 + p;
      poly([[72 + Math.cos(a) * 42, 58 + Math.sin(a) * 42], [72 + Math.cos(a) * 58, 58 + Math.sin(a) * 58]], paint, 3.5);
    }
    man(72, G, 'cheer', { sc: 0.78 });
    crownShape(72, 22, 9);
    for (let i = 0; i < 3; i++) ring(72, 70, 30 + ((p + i / 3) % 1) * 100, 16 + ((p + i / 3) % 1) * 40, paint, 2, [], -0.7, 0.7);
    foe(176, 'down', { rot: -0.8 });
  };

  // An upgrade is its star's first move with a golden frame and two arrows going up.
  function raised(star) {
    const first = S[FS.MoveList.first(star)];
    return () => {
      first();
      const g = 0.5 + 0.5 * Math.sin(p * TAU * 2);
      poly([[3, 3], [197, 3], [197, 107], [3, 107], [3, 3]], 'rgba(255,210,58,' + (0.55 + g * 0.45) + ')', 4);
      disc(178, 24, 17, '#ffd23a');
      ring(178, 24, 17, 17, '#111111', 2);
      for (const dy of [0, 9]) poly([[169, 24 + dy - g * 2], [178, 15 + dy - g * 2], [187, 24 + dy - g * 2]], '#111111', 4);
    };
  }
  const sceneOf = (id) => {
    if (typeof id !== 'string') return null;
    if (Object.prototype.hasOwnProperty.call(S, id)) return S[id];
    const star = id.slice(0, -4);
    return id.endsWith('.evo') && FS.MoveList.STARS.includes(star) && S[FS.MoveList.first(star)] ? raised(star) : null;
  };
  A.has = (id) => !!sceneOf(id);

  function pitch(x, y, w, h, ground) {
    ctx.fillStyle = '#171238';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#211a4a';
    ctx.fillRect(x, y + h * 0.42, w, h * 0.58);
    ctx.fillStyle = '#1f6b43';
    ctx.fillRect(x, ground, w, y + h - ground);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, ground, w, 1.5);
  }
  // Draws the picture for a move or an upgrade into the box. false: no such move.
  A.draw = function (c, id, x, y, w, h, t, look) {
    const scene = sceneOf(id);
    if (!scene) return false;
    ctx = c;
    const key = id.split('.')[0];
    const own = FS.STARS.find((s) => s.id === key);
    who = look || own || PLAIN;
    kit = own && own.pos === 'gk' ? KEEP : YOU;
    paint = (look && look.color) || '#ff7a1f';
    T = A.silent() ? 1.2 : (t || 0) + 0.0001;
    p = A.silent() ? 0.66 : ((t || 0) % 2.4) / 2.4;
    u = cl(p * 1.35);
    const s = Math.min(w / 200, h / 110);
    const dx = x + (w - 200 * s) / 2;
    const dy = y + (h - 110 * s) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    pitch(x, y, w, h, dy + G * s);
    ctx.translate(dx, dy);
    ctx.scale(s, s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    scene();
    ctx.restore();
    return true;
  };

  // A move nobody has seen: a shadow and a question mark, the same for all of them.
  A.mystery = function (c, x, y, w, h) {
    ctx = c;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#0c0a1a';
    ctx.fillRect(x, y, w, h);
    const s = Math.min(w / 120, h / 110);
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(s, s);
    ctx.fillStyle = '#3d3968';
    ctx.beginPath();
    ctx.ellipse(0, 46, 34, 7, 0, 0, TAU);
    ctx.fill();
    disc(0, -24, 17, '#4b467c');
    fill([[-18, -8], [18, -8], [24, 24], [10, 22], [15, 46], [4, 46], [0, 26], [-4, 46], [-15, 46], [-10, 22], [-24, 24]], '#4b467c');
    FS.Render.txt(ctx, '?', 0, 4, 58, '#ffffff', { stroke: '#111111', italic: true });
    ctx.restore();
  };
  // Seen but not got: the colour is taken out of what is there, inside a dashed line.
  A.dull = function (c, x, y, w, h) {
    ctx = c;
    ctx.save();
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    poly([[x + 4, y + 4], [x + w - 4, y + 4], [x + w - 4, y + h - 4], [x + 4, y + h - 4], [x + 4, y + 4]], '#ffffff', 2, [8, 6]);
  };
  // The shine of a foil card, going across. Still when asked for less movement.
  A.shine = function (c, x, y, w, h, t) {
    ctx = c;
    const k = A.silent() ? 0.3 : ((t || 0) % 2.6) / 1.6;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const at = x - h + k * (w + h * 2);
    fill([[at, y + h], [at + h * 0.7, y], [at + h * 0.7 + w * 0.12, y], [at + w * 0.12, y + h]], 'rgba(255,255,255,0.22)');
    fill([[at + w * 0.18, y + h], [at + w * 0.18 + h * 0.7, y], [at + w * 0.22 + h * 0.7, y], [at + w * 0.22, y + h]], 'rgba(160,240,255,0.25)');
    poly([[x + 3, y + 3], [x + w - 3, y + 3], [x + w - 3, y + h - 3], [x + 3, y + h - 3], [x + 3, y + 3]], '#ffd23a', 4);
    ctx.restore();
  };
})();
