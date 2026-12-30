'use strict';
// Comic players, prototype: the shared skeleton. A pose is plain data; solve() turns a pose and a
// build into joints. Nothing here draws a character or knows about a match.
// The agreement between the files is docs/art/round-3/contract.md. Owner: lead.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const RAD = Math.PI / 180;

  // Lengths in figure units (feet at the origin, facing +x, y down, about 80 tall in a ready stance).
  // Measured from docs/art/round-2: 5.7 px a unit on pipoca-shot.png, 8.17 on pipoca-contact.png.
  const REF = {
    thigh: 17, shin: 17.5, ankle: 11, // ankle: how high the ankle sits over the sole
    ball: 8.5, heel: -6.5, toe: 14, // along the sole, from under the ankle
    torso: 24, // middle of the hips to the base of the neck
    neck: 4.5, // base of the neck to the pivot of the head (under the ear)
    upper: 13, fore: 11.5,
    shN: [-7.6, 2.3], shF: [6, 5.2], // shoulders from the base of the neck, chest upright
    hipN: [-4, 0], hipF: [4, 0],
    head: 1, // size of the head
    girth: 1, // thickness of the limbs
    chest: 1, // breadth of the trunk
    boot: 1,
  };
  const BUILDS = {
    pipoca: {},
    oscar: { thigh: 16, shin: 16, torso: 28, neck: 3, upper: 14.5, fore: 12.5, shN: [-14.5, 3], shF: [13.5, 4], hipN: [-6, 0], hipF: [6, 0], girth: 1.45, chest: 1.45, boot: 1.02 },
    chipi: { thigh: 18, shin: 18, torso: 21.5, shN: [-6.4, 2.2], shF: [5.4, 4.6], upper: 12.5, fore: 11.5, girth: 0.95, chest: 0.88, boot: 0.86, ankle: 9.2 },
  };
  // Magic Juan is slim and stands tall; Migueldinho is a striker, all thigh; Caroloca is long legs.
  Object.assign(BUILDS, {
    magic: { thigh: 17.4, shin: 18.6, torso: 23, upper: 12.6, fore: 11.6, shN: [-7, 2.4], shF: [5.6, 4.8], girth: 0.94, chest: 0.96, head: 1.1 },
    migue: { thigh: 17, shin: 17, torso: 24, shN: [-9.4, 2.4], shF: [7.8, 4.8], girth: 1.14, chest: 1.12 },
    caroloca: { thigh: 19.4, shin: 19.4, torso: 21, shN: [-6.4, 2.2], shF: [5.4, 4.6], upper: 12.4, fore: 11.6, girth: 0.88, chest: 0.86, boot: 0.88, ankle: 9.4 },
  });
  // The Queen dances from the hips; Josedelu is a nine who holds off defenders; Juancho is a wall that looms.
  Object.assign(BUILDS, {
    rainha: { thigh: 19, shin: 18.6, torso: 21.5, shN: [-6.6, 2.2], shF: [5.6, 4.6], upper: 12.6, fore: 11.8, girth: 0.96, chest: 0.9, boot: 0.88, ankle: 9.4 },
    josedelu: { thigh: 17.4, shin: 17.6, torso: 24.6, shN: [-9, 2.4], shF: [7.4, 4.8], girth: 1.1, chest: 1.1 },
    juancho: { thigh: 17, shin: 17, torso: 26.5, neck: 3.6, upper: 14.4, fore: 12.8, shN: [-11.6, 3], shF: [10, 4.8], hipN: [-5, 0], hipF: [5, 0], girth: 1.28, chest: 1.28, head: 1.04, boot: 1.04 },
  });
  // El Bicho is built in the gym; Dinho is loose and light; La Pulga is short in the leg, close to the ball.
  Object.assign(BUILDS, {
    bicho: { thigh: 18, shin: 18, torso: 24.6, shN: [-9.8, 2.4], shF: [8.2, 4.8], girth: 1.12, chest: 1.16 },
    dinho: { thigh: 17.8, shin: 18.2, torso: 23.2, shN: [-7.8, 2.4], shF: [6.2, 5], girth: 0.98, chest: 1 },
    pulga: { thigh: 16.2, shin: 16.6, torso: 22.8, shN: [-7.8, 2.4], shF: [6.2, 5], girth: 1.06, chest: 1.03, head: 1.05 },
  });
  // O Rei has it all in balance; El Diez is short, broad and hard to push over; Zizou is long and upright.
  Object.assign(BUILDS, {
    rei: { thigh: 18, shin: 18, torso: 24, shN: [-9, 2.4], shF: [7.4, 4.8], girth: 1.07, chest: 1.08 },
    diez: { thigh: 15.8, shin: 16, torso: 23.8, shN: [-9.8, 2.6], shF: [8.2, 5], girth: 1.2, chest: 1.2, head: 1.04 },
    zizou: { thigh: 18.6, shin: 19, torso: 25, shN: [-8.8, 2.4], shF: [7.2, 4.8], girth: 1.04, chest: 1.07 },
  });
  // The last eight. Kyky is a sprinter, Becks slim, the captain long, Hombre Bala all thigh, Tarzán all
  // shoulder; of the keepers the Spider is long in the arm, El Loco small and quick, Dibu a wardrobe.
  Object.assign(BUILDS, {
    kyky: { thigh: 19, shin: 19, torso: 23, shN: [-8, 2.4], shF: [6.4, 5], girth: 1, chest: 1 },
    becks: { thigh: 17.8, shin: 18.4, torso: 23.6, shN: [-8, 2.4], shF: [6.4, 5], girth: 0.98, chest: 1.01 },
    capitano: { thigh: 18.4, shin: 18.6, torso: 25, shN: [-9, 2.4], shF: [7.4, 4.8], girth: 1.05, chest: 1.08 },
    bala: { thigh: 16.4, shin: 16.6, torso: 24.6, shN: [-10.4, 2.6], shF: [8.8, 5], girth: 1.24, chest: 1.22 },
    tarzan: { thigh: 17, shin: 17.4, torso: 26.4, neck: 3.8, upper: 14.2, fore: 12.6, shN: [-12, 3], shF: [10.4, 4.8], hipN: [-5, 0], hipF: [5, 0], girth: 1.28, chest: 1.3 },
    arana: { thigh: 18.8, shin: 19, torso: 24.6, upper: 14.4, fore: 13, shN: [-8.4, 2.4], shF: [6.8, 5], girth: 0.98, chest: 1.02 },
    loco: { thigh: 16.6, shin: 17, torso: 23, shN: [-8, 2.4], shF: [6.4, 5], girth: 1.02, chest: 1.02 },
    dibu: { thigh: 18, shin: 18, torso: 25.6, upper: 13.8, fore: 12.2, shN: [-10, 2.6], shF: [8.4, 5], girth: 1.14, chest: 1.17 },
  });
  for (const k in BUILDS) BUILDS[k] = Object.freeze(Object.assign({}, REF, BUILDS[k], { id: k }));

  // ---- poses. Angles in degrees. A limb's angle is from straight down, + is forwards.
  // N is the limb nearer to the viewer, F the far one. The near leg kicks, the near arm punches.
  //   hip   [x, y] middle of the hips            lean  of the chest, + forwards
  //   nod   of the head (0 is upright whatever the chest does)    hair  how far the hair trails, + back
  //   footN [x, y, a, k]  the sole's pivot on the ground, the pitch of the sole (+ toes down), and
  //                       where on the sole the pivot is: 0 under the ankle, 1 the ball of the foot
  //   kneeN 1 the knee bends forwards, -1 backwards, between: it points at the viewer
  //   longN, longF  optional: the leg's bones drawn longer than the build's, as a comic lunge asks
  //   armN  [angle of the upper arm, bend of the elbow, length] length is optional: under 1 it points at the viewer
  //   handN 'fist' | 'open' | 'splay' | 'point'            face  'set' | 'react'
  //   twist 1 the chest is open to the viewer, 0 side on, -1 turned away. Hips have their own: turn
  const BASE = { hip: [0, -42], lean: 0, nod: 0, hair: 0, twist: 1, turn: 1, footN: [-6, 0, 0, 0], footF: [6, 0, 0, 0], kneeN: 1, kneeF: 1, armN: [-10, 20, 1], armF: [10, 20, 1], handN: 'fist', handF: 'fist', face: 'set' };
  const pose = (o) => Object.assign({}, BASE, o);

  // Pipoca's three test poses, read off the approved sheets. Everybody checks against these.
  const KEYS = {
    idle: pose({ hip: [2, -40.5], lean: 7, footN: [-18, 0, 0, 0], footF: [12.6, 0, 0, 0], armN: [-55, 52, 1], armF: [-5, 61, 0.85] }),
    plant: pose({ hip: [-5.5, -45], lean: 17, turn: 0.75, footN: [-26.5, -59.5, 154, 0], footF: [0.3, 0, 0, 0], armN: [-109, 39, 0.92], armF: [65, 10, 0.72], handN: 'splay', handF: 'splay' }),
    strike: pose({ hip: [-4, -39.5], lean: 24, turn: -0.7, footN: [31, -3, -38, 0], footF: [0.3, 0, 0, 0], armN: [-93, 70, 1], armF: [50, 35, 0.75], handN: 'open', handF: 'splay' }),
  };

  // ---- mixing
  const mix = (a, b, t) => a + (b - a) * t;
  const mixA = (a, b, t) => { // the short way round
    let d = (b - a) % 360;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return a + d * t;
  };
  function lerp(a, b, t) {
    if (t <= 0) return a;
    if (t >= 1) return b;
    const o = { face: t < 0.5 ? a.face : b.face, handN: t < 0.5 ? a.handN : b.handN, handF: t < 0.5 ? a.handF : b.handF };
    for (const k of ['lean', 'nod', 'hair', 'twist', 'turn', 'kneeN', 'kneeF']) o[k] = mix(a[k], b[k], t);
    o.hip = [mix(a.hip[0], b.hip[0], t), mix(a.hip[1], b.hip[1], t)];
    for (const k of ['footN', 'footF']) o[k] = [mix(a[k][0], b[k][0], t), mix(a[k][1], b[k][1], t), mixA(a[k][2], b[k][2], t), mix(a[k][3] || 0, b[k][3] || 0, t)];
    // Arms turn through their own angles, so that 170 to -170 goes over the head only if a clip says so.
    for (const k of ['armN', 'armF']) o[k] = [mix(a[k][0], b[k][0], t), mix(a[k][1], b[k][1], t), mix(a[k][2] === undefined ? 1 : a[k][2], b[k][2] === undefined ? 1 : b[k][2], t)];
    return o;
  }

  // ---- joints
  const turn = (x, y, a) => { // + a tips the top forwards (clockwise on screen)
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [x * c - y * s, x * s + y * c];
  };
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];

  // The knee between hip and ankle. Bones keep their length up to STRETCH; a leg that is asked to reach
  // further than that points at the target and says so (short by how much).
  const STRETCH = 1.12;
  function knee(hip, ankle, l1, l2, way) {
    const dx = ankle[0] - hip[0];
    const dy = ankle[1] - hip[1];
    const d = Math.hypot(dx, dy) || 1e-6;
    const pull = Math.min(STRETCH, Math.max(1, d / ((l1 + l2) * 0.985))); // a full kick stretches a little, as drawn
    l1 *= pull;
    l2 *= pull;
    const reach = Math.min(d, (l1 + l2) * 0.999);
    const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
    const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * way;
    const ux = dx / d;
    const uy = dy / d;
    return { p: [hip[0] + ux * along + uy * off, hip[1] + uy * along - ux * off], short: Math.max(0, d - (l1 + l2)) };
  }

  // Joints of a pose on a build (or its name in BUILDS). Points are [x, y]; angles are radians, the same way round as canvas.
  function solve(ps, build) {
    const B = (typeof build === 'string' ? BUILDS[build] : build) || BUILDS.pipoca;
    const S = (B.thigh + B.shin + B.ankle) / (REF.thigh + REF.shin + REF.ankle); // a longer leg takes a longer step
    const J = { pose: ps, build: B, scale: S };
    J.hip = [ps.hip[0] * S, ps.hip[1] * S];
    J.lean = ps.lean * RAD;
    const side = (o, w, a) => turn(o[0] * w, o[1], a);
    J.hipN = add(J.hip, side(B.hipN, ps.turn, J.lean * 0.35));
    J.hipF = add(J.hip, side(B.hipF, ps.turn, J.lean * 0.35));
    J.neck = add(J.hip, turn(0, -B.torso, J.lean));
    J.shN = add(J.neck, side(B.shN, ps.twist, J.lean));
    J.shF = add(J.neck, side(B.shF, ps.twist, J.lean));
    J.nod = ps.nod * RAD;
    J.head = add(J.neck, turn(2.2, -B.neck, J.lean * 0.8)); // the pivot of the head: under the ear
    J.hair = ps.hair * RAD;
    for (const n of ['N', 'F']) {
      const f = ps['foot' + n];
      const a = f[2] * RAD;
      const k = f[3] || 0;
      const sole = [f[0] * S, f[1] * S];
      J['foot' + n] = { a, sole };
      J['ankle' + n] = add(sole, turn(-k * B.ball * B.boot, -B.ankle, a));
      J['toe' + n] = add(sole, turn((B.toe - k * B.ball) * B.boot, -B.ankle * 0.35, a));
      const long = ps['long' + n] || 1;
      const q = knee(J['hip' + n], J['ankle' + n], B.thigh * long, B.shin * long, ps['knee' + n]);
      J['knee' + n] = q.p;
      J['short' + n] = q.short;
      const m = ps['arm' + n];
      const l = m[2] === undefined ? 1 : m[2];
      const u = m[0] * RAD;
      const w = (m[0] + m[1]) * RAD;
      J['elbow' + n] = add(J['sh' + n], [Math.sin(u) * B.upper * l, Math.cos(u) * B.upper * l]);
      J['wrist' + n] = add(J['elbow' + n], [Math.sin(w) * B.fore * l, Math.cos(w) * B.fore * l]);
      J['hand' + n] = w; // the way the hand points, from straight down, + forwards
    }
    return J;
  }

  // Sticks and dots, for checking a pose without any art.
  function sticks(ctx, J, o) {
    o = o || {};
    const line = (c, w, ...ps) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ps.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.stroke();
    };
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    const w = o.w || 1.4;
    for (const [n, c] of [['F', o.far || '#7a7a92'], ['N', o.near || '#e0218a']]) {
      line(c, w, J['hip' + n], J['knee' + n], J['ankle' + n]);
      const f = J['foot' + n];
      const at = (x) => add(J['ankle' + n], turn(x * J.build.boot, J.build.ankle, f.a));
      line(c, w, J['ankle' + n], at(J.build.heel), at(J.build.toe), J['ankle' + n]);
      line(c, w, J['sh' + n], J['elbow' + n], J['wrist' + n]);
    }
    line(o.trunk || '#00a7c7', w, J.hipN, J.hipF, J.shF, J.shN, J.hipN);
    line(o.trunk || '#00a7c7', w, J.hip, J.neck, J.head);
    const h = add(J.head, turn(3.5, -4.5, J.nod));
    ctx.beginPath();
    ctx.arc(h[0], h[1], 9 * J.build.head, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  Comic.Rig = { REF, STRETCH, BUILDS, BASE, KEYS, RAD, pose, lerp, solve, knee, turn, add, sticks };
})();
