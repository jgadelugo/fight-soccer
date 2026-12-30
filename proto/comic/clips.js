'use strict';
// Comic players, prototype: how they move. A clip is a function of u (0 to 1) that gives a pose for
// rig.js. Pure: no clock, no chance, no memory, so a pause freezes it and a replay repeats it.
// The agreement between the files is docs/art/round-3/contract.md. Owner: animation.
//
// A new movement: write its landmarks as poses, put them in `keyed`, add a line to LIST. It then
// works for every build. A new character needs nothing here; who.style bends the clips to him:
//   style { lean: degrees more, crouch: units lower, stance: how much wider, arms: how much bigger the swing }
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const Rig = Comic.Rig;
  const { pose, REF, BUILDS, KEYS } = Rig;
  const TAU = Math.PI * 2;
  const STRIDE = 77.6; // figure units over the ground in one cycle of p.anim (js/game.js: 0.075 a unit, drawn at 1.08)

  // ---- curves
  // A value through its keys [[u, v], ...]; it rests at every turning point and never swings past one.
  // round: the end leads into the start again.
  function track(keys, round) {
    const n = keys.length;
    const at = (i) => {
      if (!round) return keys[Math.max(0, Math.min(n - 1, i))];
      const k = keys[((i % n) + n) % n];
      return [k[0] + Math.floor(i / n), k[1]];
    };
    const slope = (i) => {
      const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
      if (b[0] <= a[0] || c[0] <= b[0]) return 0;
      const p = (b[1] - a[1]) / (b[0] - a[0]);
      const q = (c[1] - b[1]) / (c[0] - b[0]);
      return p * q <= 0 ? 0 : (2 * p * q) / (p + q);
    };
    const m = keys.map((k, i) => slope(i));
    return (u) => {
      if (round) {
        u -= Math.floor(u);
        if (u < keys[0][0]) u += 1;
      } else if (u <= keys[0][0]) return keys[0][1];
      let i = n - 1;
      while (i > 0 && keys[i][0] > u) i--;
      if (!round && i === n - 1) return keys[i][1];
      const a = at(i);
      const b = at(i + 1);
      const w = b[0] - a[0];
      const t = (u - a[0]) / w;
      const t2 = t * t;
      const t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * w * m[i] + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * w * m[(i + 1) % n];
    };
  }

  // Landmarks [[u, pose], ...] into a clip: every number of the pose is a curve of its own, so a limb
  // arrives and rests by itself. Faces and hands change at the landmark they belong to (or at `cut`).
  const NUMS = ['lean', 'nod', 'hair', 'twist', 'turn', 'kneeN', 'kneeF'];
  const LISTS = { hip: 2, footN: 4, footF: 4, armN: 3, armF: 3 };
  function keyed(marks, round) {
    const T = {};
    const make = (get) => track(marks.map(([u, p]) => [u, get(p)]), round);
    for (const k of NUMS) T[k] = make((p) => p[k]);
    for (const k in LISTS) T[k] = Array.from({ length: LISTS[k] }, (_, i) => make((p) => (p[k][i] === undefined ? (k[0] === 'a' && i === 2 ? 1 : 0) : p[k][i])));
    return (u) => {
      const o = {};
      for (const k of NUMS) o[k] = T[k](u);
      for (const k in LISTS) o[k] = T[k].map((f) => f(u));
      let i = marks.length - 1;
      while (i > 0 && marks[i][0] > u + 1e-9) i--;
      const p = marks[i][1];
      o.handN = p.handN;
      o.handF = p.handF;
      o.face = p.face;
      return o;
    };
  }
  const mix = (a, b, t) => a + (b - a) * t;
  const like = (p, o) => Object.assign({}, p, o);
  // Up on the toes: the boot turns over a point near its tip, so the tip does not dig into the ground.
  // x is still where the ball of the foot would stand.
  const TIP = 1.45;
  const OVER = (TIP - 1) * REF.ball;
  const toe = (x, a) => [x + OVER, 0, a, TIP];

  // ---- running
  // One leg over its cycle, landing at 0.
  // On the ground it goes back in a straight line at the speed of the pitch, whatever the build, and
  // the boot turns over its tip. In the air the keys say where the ankle is (measured on the reference
  // build): that is where a stride opens up.
  //   on: how much of the cycle it is on the ground     from: where the ball of the foot lands
  //   up: [[phase, pitch], ...] of the sole on the ground     air: [[phase, x, y, pitch], ...] of the ankle after that
  const HEEL = TIP * REF.ball; // the ankle to the tip, along the sole
  const ankleOf = (tip, y, a) => {
    const q = Rig.turn(-HEEL, -REF.ankle, a * Rig.RAD);
    return [tip + q[0], y + q[1], a];
  };
  function stepper(o) {
    const pitch = track(o.up);
    const x0 = o.from + OVER;
    const off = o.up[o.up.length - 1][1];
    return (ph, travel) => {
      ph -= Math.floor(ph);
      const v = -travel;
      if (ph <= o.on) return [x0 + v * ph, 0, pitch(ph), TIP];
      // Leaves and lands at about the speed of the ground, so the foot never jerks.
      const ks = [[o.on, ...ankleOf(x0 + v * o.on, 0, off)], ...o.air, [1, ...ankleOf(x0, 0, o.up[0][1])]];
      let i = ks.length - 2;
      while (i > 0 && ks[i][0] > ph) i--;
      const w = ks[i + 1][0] - ks[i][0];
      const t = (ph - ks[i][0]) / w;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = [0, 0, 0];
      for (let c = 1; c < 4; c++) {
        const tan = (j) => {
          if (j === 0) return c === 1 ? v * 0.8 : c === 2 ? -30 : 120;
          if (j === ks.length - 1) return c === 1 ? v : 0;
          return (ks[j + 1][c] - ks[j - 1][c]) / (ks[j + 1][0] - ks[j - 1][0]);
        };
        at[c - 1] = (2 * t3 - 3 * t2 + 1) * ks[i][c] + (t3 - 2 * t2 + t) * w * tan(i) + (3 * t2 - 2 * t3) * ks[i + 1][c] + (t3 - t2) * w * tan(i + 1);
      }
      const q = Rig.turn(HEEL, REF.ankle, at[2] * Rig.RAD);
      return [at[0] + q[0], at[1] + q[1], at[2], TIP];
    };
  }
  // An arm that swings from back (q 1) to front (q -1), the elbow folding most as it passes the body.
  const saw = (q, back, front, len) => {
    const k = (1 - q) / 2;
    return [mix(back[0], front[0], k), mix(back[1], front[1], k) + 24 * (1 - q * q), len];
  };

  const lag = (u, by) => Math.cos(TAU * (u - by));
  // SPRINT. Contact, down, passing, up for each leg. The body falls forwards. As one leg pushes out
  // straight behind, the other thigh is high and the shin reaches: the long diagonal. The front fist
  // stays ahead of the chin, never over the face; the back elbow goes high.
  const runLeg = stepper({
    on: 0.44,
    from: 12.5,
    up: [[0, 0], [0.2, 3], [0.32, 15], [0.44, 40]],
    air: [[0.5, -28, -20.5, 62], [0.6, -24, -26, 78], [0.71, -6, -26, 48], [0.81, 14, -26, 8], [0.9, 21.5, -19, -14]],
  });
  const HIP = track([[0, -40.8], [0.07, -39], [0.22, -41.2], [0.4, -43.8]].concat([[0.5, -40.8], [0.57, -39], [0.72, -41.2], [0.9, -43.8]]), true);
  function sprint(u, who, S) {
    const s = lag(u, 0.94); // 1: the near leg in front, the far arm in front
    const q = lag(u, 0.97);
    const b = Math.cos(TAU * 2 * (u - 0.08)); // twice a cycle: 1 when the weight comes down
    return pose({
      hip: [0.5, HIP(u)],
      lean: 24 + b * 2.5,
      nod: 5 + b * 2.5,
      hair: 13 + Math.cos(TAU * 2 * (u - 0.18)) * 7,
      twist: 0.62 + q * 0.38,
      turn: 0.1 - s * 0.85,
      footN: runLeg(u, STRIDE / S),
      footF: runLeg(u + 0.5, STRIDE / S),
      armN: saw(q, [-100, 56], [47, 62], 1),
      armF: saw(-q, [-86, 58], [50, 66], 0.97),
    });
  }

  // DRIBBLE. Upright and quick: the foot dabs at the ball in front before it comes down, the arms
  // are out for balance, the near one behind him, and the eyes are on the ball.
  const dribLeg = stepper({
    on: 0.45,
    from: 11,
    up: [[0, 0], [0.22, 2], [0.33, 14], [0.45, 36]],
    air: [[0.52, -22, -17.5, 48], [0.64, -15, -22, 48], [0.75, 4, -20, 10], [0.86, 17.5, -15, -20], [0.93, 14, -12.6, -12]],
  });
  const BOB = track([[0, -41], [0.08, -39.6], [0.25, -42], [0.41, -43.6], [0.5, -41], [0.58, -39.6], [0.75, -42], [0.91, -43.6]], true);
  function dribble(u, who, S) {
    const s = lag(u, 0.95);
    const q = lag(u, 0.02);
    const b = Math.cos(TAU * 2 * (u - 0.1));
    return pose({
      hip: [-0.5, BOB(u)],
      lean: 9 + b * 2,
      nod: 13 + b * 3,
      hair: 5 + Math.cos(TAU * 2 * (u - 0.2)) * 6,
      twist: 0.8 + q * 0.2,
      turn: 0.3 - s * 0.6,
      footN: dribLeg(u, STRIDE / S),
      footF: dribLeg(u + 0.5, STRIDE / S),
      armN: [-84 - q * 8, 44 - q * 6, 1],
      armF: [48 + q * 15, 40 + q * 10, 0.85],
      handN: 'open',
      handF: 'open',
    });
  }
  // Getting going, or strolling back: no ball, no hurry.
  function jog(u, who, S) {
    const p = dribble(u, who, S);
    const q = lag(u, 0);
    return like(p, { lean: 9, nod: 3, armN: saw(q, [-66, 52], [28, 62], 1), armF: saw(-q, [-56, 52], [36, 62], 0.92), handN: 'fist', handF: 'fist' });
  }
  // Winding up a shot on the move: the far leg drives, the near one is cocked behind at every step.
  const cockLeg = stepper({
    on: 0.36,
    from: 9,
    up: [[0, 0], [0.18, 3], [0.36, 34]],
    air: [[0.48, -25, -31, 88], [0.62, -26, -42, 122], [0.74, -21, -34, 84], [0.84, 0, -22, 26], [0.92, 7.5, -13.5, 0]],
  });
  function windup(u, who, S) {
    const p = dribble(u, who, S);
    const q = lag(u, 0.08);
    return like(p, { lean: 17, nod: 8, twist: 0.9, turn: 0.35, footN: cockLeg(u, STRIDE / S), armN: [-100 + q * 8, 36, 0.95], armF: [60 - q * 8, 14, 0.8], handN: 'splay', handF: 'splay' });
  }

  // ---- standing
  // IDLE. On his toes: the weight goes from one leg to the other, the chest breathes a beat later,
  // the arms and the crest a beat after that.
  const ID = KEYS.idle;
  const idleClip = keyed([
    [0, like(ID, { hip: [2, -40.2], hair: 0 })],
    [0.25, like(ID, { hip: [3.3, -39.3], lean: 8.5, nod: 1, hair: 2, armN: [-53, 55, 1], armF: [-3, 64, 0.85] })],
    [0.5, like(ID, { hip: [2.4, -41], lean: 6, nod: -1, hair: -1.5, armN: [-57, 50, 1], armF: [-7, 58, 0.85] })],
    [0.75, like(ID, { hip: [0.8, -39.9], lean: 6.6, nod: 0, hair: -2.5, armN: [-58, 54, 1], armF: [-6, 63, 0.85] })],
  ], true);

  // READY. Chipi cannot wait: up on the back toes, the weight already over the front foot.
  const RD = pose({ hip: [5, -39.5], lean: 18, nod: 2, hair: 3, twist: 0.95, turn: 0.8, footN: toe(-12, 20), footF: [12, 0, 0, 0], armN: [-68, 72, 1], armF: [24, 72, 0.9] });
  const readyClip = keyed([
    [0, RD],
    [0.3, like(RD, { hip: [6.4, -37.9], lean: 20, nod: 3, hair: 6, footN: toe(-12, 15), armN: [-64, 76, 1], armF: [28, 76, 0.9] })],
    [0.55, like(RD, { hip: [5.8, -40.8], lean: 17, nod: 0, hair: -2, footN: toe(-12, 27), armN: [-72, 68, 1], armF: [21, 68, 0.9] })],
    [0.8, like(RD, { hip: [4.2, -39.8], lean: 17, nod: 1, hair: -3, footN: toe(-12, 21), armN: [-71, 74, 1], armF: [22, 75, 0.9] })],
  ], true);

  // BRACE. Oscar holds the middle: low, wide, chest out, fists hanging by his knees. The knees point
  // out to both sides because he is seen almost from the front.
  const BR = pose({ hip: [-1.5, -32], lean: 13, nod: 2, twist: 1, turn: 1, kneeN: -1, kneeF: 1, footN: [-22.5, 0, 0, 0], footF: [20.5, 0, 0, 0], armN: [-50, 18, 1.08], armF: [48, -19, 1.06] });
  const braceClip = keyed([
    [0, BR],
    [0.25, like(BR, { hip: [1.2, -30.9], lean: 14.5, nod: 1, hair: 2.5, armN: [-47, 19, 1.08], armF: [50, -16, 1.06] })],
    [0.5, like(BR, { hip: [-0.8, -33], lean: 12, nod: 0, hair: 0, armN: [-52, 15, 1.08], armF: [47, -22, 1.06] })],
    [0.75, like(BR, { hip: [-3.4, -31.4], lean: 11.5, nod: 3, hair: -2.5, armN: [-53, 21, 1.08], armF: [45, -19, 1.06] })],
  ], true);

  // ---- the shot. The far foot never moves from load to the end: everything turns over it.
  const FOOT = KEYS.plant.footF;
  const LOAD = pose({ hip: [-7, -34], lean: 36, nod: 4, hair: 3, turn: 0.8, footN: [-26, 0, 0, 0], footF: FOOT, armN: [-95, 52, 1], armF: [17, 36, 0.85], handN: 'fist', handF: 'open' });
  const READY = like(LOAD, { hip: [-6, -38.5], lean: 22, armN: [-80, 56, 1], armF: [8, 48, 0.82] });
  // The hips turn out and back, so that the thigh shows its whole length behind the shirt.
  const PLANT = like(KEYS.plant, { hair: 7, hip: [-7.5, -45], turn: 1.25, footN: [-28, -60.5, 154, 0] });
  const LIFT = pose({ hip: [-7, -40.5], lean: 25, hair: 5, turn: 0.8, footN: [-29, -20, 70, 0], footF: FOOT, armN: [-108, 48, 0.96], armF: [42, 24, 0.75], handN: 'open', handF: 'open' });
  const SWING = pose({ hip: [-4.5, -41], lean: 24, hair: 6, turn: 0, footN: [-17, -16, 52, 0], footF: FOOT, armN: [-101, 52, 0.95], armF: [58, 20, 0.72], handN: 'splay', handF: 'splay' });
  const STRIKE = like(KEYS.strike, { hair: -5, footN: [31, -4, -38, 0] });
  // The chest comes up and back, the leg goes through and shows the sole.
  const FOLLOW = pose({ hip: [12.5, -46], lean: -21, nod: -4, hair: -10, twist: 0.95, turn: -0.4, footN: [57, -49, -80, 0], footF: FOOT, armN: [-36, -12, 1], armF: [88, 20, 0.85], handN: 'open', handF: 'splay' });
  const RESET = pose({ hip: [11, -39.5], lean: 8, hair: 4, turn: -0.6, footN: [27, 0, 0, 0], footF: FOOT, armN: [-50, 40, 1], armF: [20, 50, 0.85], handN: 'fist', handF: 'fist' });
  const PASSED = pose({ hip: [4, -41.5], lean: 9, nod: 4, hair: -4, turn: -0.7, footN: [36, -14, -30, 0], footF: FOOT, armN: [-62, 34, 1], armF: [46, 24, 0.8], handN: 'open', handF: 'open' });
  const shootClip = keyed([[0, READY], [0.1, LOAD], [0.21, LIFT], [0.35, PLANT], [0.43, SWING], [0.5, STRIKE], [0.56, STRIKE], [0.73, FOLLOW], [0.84, like(FOLLOW, { hip: [12, -45.6], footN: [55, -46, -76, 0], hair: 4 })], [1, RESET]]);
  const passClip = keyed([[0, STRIKE], [0.12, STRIKE], [0.5, PASSED], [0.68, PASSED], [1, like(RESET, { hip: [8.5, -40.5], footN: [21, 0, 0, 0] })]]);
  // A keeper's throw, or a punt with nobody to throw to: over the top with the near arm.
  const TH = pose({ hip: [3, -40], lean: -10, twist: 1, footN: toe(-6.5, 0), footF: [13, 0, 0, 0], armN: [-160, 40, 1], armF: [70, 20, 0.9], handN: 'open', handF: 'open' });
  const throwClip = keyed([[0, TH], [0.35, like(TH, { hip: [7, -39], lean: 18, twist: -0.2, footN: toe(-6.5, 24), armN: [-242, 12, 1], armF: [10, 50, 0.9] })], [0.7, like(TH, { hip: [8, -38], lean: 26, twist: -0.4, footN: toe(-6.5, 38), armN: [-310, 10, 1], armF: [-20, 60, 0.9] })], [1, like(TH, { hip: [4, -40], lean: 9, twist: 0.6, armN: [-340, 30, 1], armF: [-5, 60, 0.9] })]]);

  // ---- the punch. The hips go first, then the shoulder, then the fist; it is all on the front foot.
  // The arm is out from 0.09 to 0.24 s of the 0.36 (u 0.25 to 0.67), while the match can land it.
  const PF = [17, 0, 0, 0];
  const PN = (a) => toe(-13, a);
  const WIND = pose({ hip: [-5, -38], lean: -8, nod: 6, hair: -4, twist: 1.25, turn: 1.1, footN: PN(0), footF: PF, armN: [-106, 146, 1], armF: [52, 84, 0.95] });
  const DRIVE = like(WIND, { hip: [6, -37], lean: 8, hair: 7, twist: 0.85, turn: -0.5, footN: PN(14), armN: [-70, 122, 1], armF: [36, 96, 0.95] });
  const PUSH = like(DRIVE, { hip: [9.6, -36.5], lean: 16, nod: -2, hair: 10, twist: 0, turn: -0.8, footN: PN(24), armN: [10, 78, 1.03], armF: [4, 106, 0.95] });
  const HIT = like(WIND, { hip: [11.6, -35.2], lean: 23, nod: -7, hair: 13, twist: -0.6, turn: -1, footN: PN(34), armN: [79, 5, 1.12], armF: [-30, 112, 0.95] });
  const HOLD = like(HIT, { hip: [12.6, -34.8], lean: 25, nod: -8, hair: -6, footN: PN(37), armN: [77, 7, 1.1], armF: [-34, 114, 0.95] });
  const BACK = like(WIND, { hip: [4, -38.5], lean: 9, nod: 1, hair: 2, twist: 0.9, turn: 0.6, footN: PN(6), armN: [-44, 74, 1], armF: [20, 72, 0.9] });
  const punchClip = keyed([[0, WIND], [0.05, like(WIND, { hip: [-4, -37.6], lean: -7 })], [0.115, DRIVE], [0.18, PUSH], [0.25, HIT], [0.4, HOLD], [0.67, like(HOLD, { hip: [12, -35], hair: 2, lean: 23 })], [0.82, like(BACK, { hip: [9, -37], lean: 19, twist: 0.2, turn: -0.2, footN: PN(20), armN: [30, 80, 1], armF: [-4, 92, 0.92] })], [1, BACK]]);

  // ---- stand-ins, so that a player keeps his new drawing through ordinary play. One pose or two each.
  // The renderer turns slide, down, dive and tuck over by itself: here the figure is upright.
  const still = (p) => () => p;
  const LYING = pose({ hip: [6, -41], lean: -6, nod: -12, hair: -8, twist: 1, footN: [1, -1, 8, 0], footF: [16, -7, -6, 0], armN: [14, 78, 0.95], armF: [40, 40, 0.9], handN: 'open', handF: 'open', face: 'react' });
  const EXTRA = {
    // Up with the knees, stretched at the top, reaching for the ground again.
    jump: keyed([[0, pose({ hip: [2, -41], lean: 10, hair: 8, footN: [-17, -7, 62, 1], footF: [10, -9, 18, 0], armN: [-48, 40, 1], armF: [70, 40, 0.9], handN: 'open', handF: 'open' })], [0.5, pose({ hip: [0, -42], lean: 4, hair: 0, footN: [-17, -13, 60, 1], footF: [9, -16, 10, 0], armN: [-112, 28, 1], armF: [112, 24, 0.9], handN: 'open', handF: 'open' })], [1, pose({ hip: [0, -42], lean: 8, hair: -10, footN: [-10, -4, 14, 0], footF: [9, -5, 6, 0], armN: [-88, 20, 1], armF: [86, 24, 0.9], handN: 'open', handF: 'open' })]]),
    slide: still(pose({ hip: [-3, -39], lean: 14, nod: 24, hair: 10, footN: [12, -2, -28, 0], footF: [-2, -13, 20, 0], armN: [-136, 34, 1], armF: [58, 30, 0.9], handN: 'open', handF: 'open' })),
    // On his back: a broad one lies higher, or he would sink into the grass.
    down: (u, who) => like(LYING, { hip: [6 + (buildOf(who).girth - 1) * 16, -41] }),
    dive: still(pose({ hip: [0, -43], lean: 6, nod: -14, hair: 12, footN: [-9, 0, 40, 0], footF: [6, -4, 34, 0], armN: [168, 6, 1.05], armF: [176, 4, 1.05], handN: 'splay', handF: 'splay' })),
    cheer: keyed([[0, pose({ hip: [0, -41], lean: -6, nod: -8, hair: 4, footN: toe(-1.5, 0), footF: toe(17.5, 0), armN: [-146, -18, 1], armF: [146, 18, 1], face: 'react' })], [0.5, pose({ hip: [0, -43.5], lean: -9, nod: -12, hair: -7, footN: toe(-1.5, 18), footF: toe(17.5, 14), armN: [-160, -8, 1.05], armF: [160, 8, 1.05], face: 'react' })]], true),
    guard: keyed([[0, pose({ hip: [1, -38.5], lean: 11, nod: 4, twist: 0.7, footN: toe(-6.5, 0), footF: [12, 0, 0, 0], armN: [26, 92, 1], armF: [58, 78, 0.95] })], [0.5, pose({ hip: [3, -40], lean: 13, nod: 3, hair: -4, twist: 0.55, footN: toe(-6.5, 14), footF: [12, 0, 0, 0], armN: [30, 88, 1], armF: [62, 74, 0.95] })]], true),
    feint: keyed([[0, pose({ hip: [-4, -37], lean: -10, hair: 8, footN: [-17, 0, 0, 0], footF: [15, -3, -14, 0], armN: [-70, 30, 1], armF: [62, 24, 0.9], handN: 'splay', handF: 'splay' })], [0.5, pose({ hip: [5, -36], lean: 17, hair: -8, footN: [-17, 0, 0, 0], footF: [17, 0, 0, 0], armN: [-84, 24, 1], armF: [40, 44, 0.9], handN: 'splay', handF: 'splay' })], [1, pose({ hip: [0, -39], lean: 6, footN: [-15, 0, 0, 0], footF: [14, 0, 0, 0], armN: [-60, 34, 1], armF: [40, 36, 0.9], handN: 'open', handF: 'open' })]]),
    flick: keyed([[0, pose({ hip: [0, -38], lean: 22, footN: [-16, -10, 50, 0], footF: FOOT, armN: [-78, 26, 1], armF: [70, 20, 0.85], handN: 'splay', handF: 'splay' })], [0.4, pose({ hip: [2, -42], lean: 28, nod: 8, hair: 6, footN: [-31, -34, 128, 0], footF: FOOT, armN: [-104, 24, 1], armF: [84, 14, 0.85], handN: 'splay', handF: 'splay' })], [1, pose({ hip: [2, -40], lean: 10, footN: toe(-13, 20), footF: FOOT, armN: [-56, 40, 1], armF: [40, 40, 0.85], handN: 'open', handF: 'open' })]]),
    spin: still(pose({ hip: [0, -40], lean: 5, footN: toe(-9, 24), footF: [10, -5, 10, 0], armN: [-84, 14, 1], armF: [84, 14, 1], handN: 'open', handF: 'open' })),
    tuck: still(pose({ hip: [-3, -37], lean: 30, nod: 22, footN: [6, -17, 24, 0], footF: [10, -19, 20, 0], armN: [28, 46, 1], armF: [40, 48, 0.9] })),
    hold: still(pose({ hip: [1, -41], lean: 6, footN: [-10, 0, 0, 0], footF: [9, 0, 0, 0], armN: [22, 74, 1], armF: [36, 66, 0.95], handN: 'open', handF: 'open' })),
    // NIGHTMARE: he sees a ghost and shrinks away from it.
    scared: still(pose({ hip: [-5, -35], lean: -9, nod: 6, hair: -12, footN: [-14, 0, 0, 0], footF: [8, 0, -10, 0], armN: [58, 76, 1], armF: [80, 62, 0.95], handN: 'splay', handF: 'splay' })),
  };

  // ---- who
  const NONE = {};
  const buildOf = (who) => (who && who.build ? (typeof who.build === 'string' ? BUILDS[who.build] : who.build) : BUILDS.pipoca) || BUILDS.pipoca;
  const legs = (B) => (B.thigh + B.shin + B.ankle) / (REF.thigh + REF.shin + REF.ankle);
  const FEET = ['footN', 'footF'];
  // His own way of doing it. The feet of a run stay on their line; a stance may be wider.
  function own(p, clip, st, u) {
    if (st === NONE) return p;
    const o = like(p, {});
    if (st.lean) o.lean += st.lean * (clip.gait ? 1 : 0.5);
    if (st.crouch) o.hip = [o.hip[0], o.hip[1] + st.crouch];
    if (st.stance && clip.wide) for (const k of FEET) o[k] = [o[k][0] * st.stance, o[k][1], o[k][2], o[k][3]];
    // The foot that kicked comes down as wide as he likes to stand.
    if (st.stance && u > clip.lands) {
      const far = (st.stance - 1) * 45 * ((u - clip.lands) / (1 - clip.lands));
      o.footN = [o.footN[0] + far, o.footN[1], o.footN[2], o.footN[3]];
      o.hip = [o.hip[0] + far / 2, o.hip[1] + far / 4];
    }
    if (st.arms && clip.gait) {
      o.armN = [o.armN[0] * st.arms, o.armN[1], o.armN[2]];
      o.armF = [o.armF[0] * st.arms, o.armF[1], o.armF[2]];
    }
    return o;
  }

  // frames: how many cached samples do it justice. secs: what the preview plays it at (a run goes by the ground).
  const LIST = {};
  const add = (id, label, action, loop, secs, frames, marks, make, more) => (LIST[id] = Object.assign({ id, label, action, loop, secs, frames, marks, make }, more));
  const STEPS = { contact: 0, down: 0.08, passing: 0.22, up: 0.4, 'contact far': 0.5, 'down far': 0.58, 'passing far': 0.72, 'up far': 0.9 };
  const cycle = TAU / 0.075; // world units a cycle
  add('idle', 'Idle', 'idle', true, 2.1, 12, { rest: 0, breathe: 0.25, rise: 0.5, shift: 0.75 }, idleClip, { wide: true });
  add('brace', 'Brace', 'idle', true, 2.6, 12, { rest: 0, weight: 0.25, rise: 0.5, back: 0.75 }, braceClip);
  add('ready', 'Ready', 'idle', true, 1.5, 12, { rest: 0, low: 0.3, high: 0.55 }, readyClip, { wide: true });
  add('sprint', 'Sprint', 'sprint', true, cycle / 282, 16, STEPS, sprint, { gait: true });
  add('dribble', 'Dribble', 'dribble', true, cycle / 190, 16, STEPS, dribble, { gait: true });
  add('shoot', 'Shoot', 'shoot', false, 0.72, 24, { load: 0.1, plant: 0.35, strike: 0.5, follow: 0.73, reset: 1 }, shootClip, { lands: 0.84 });
  add('punch', 'Punch', 'punch', false, 0.36, 12, { wind: 0, drive: 0.115, contact: 0.25, hold: 0.5, recover: 1 }, punchClip, { wide: true, hits: [0.25, 0.667] });
  add('jog', 'Jog', 'sprint', true, cycle / 110, 16, STEPS, jog, { gait: true, extra: true });
  add('windup', 'Wind up on the run', 'shoot', true, cycle / 133, 16, STEPS, windup, { gait: true, extra: true });
  add('pass', 'Pass', 'shoot', false, 0.16, 8, { strike: 0, follow: 0.5, reset: 1 }, passClip, { lands: 0.7, extra: true });
  add('throw', 'Throw', 'throw', false, 0.2, 8, { back: 0, release: 0.35, through: 0.7 }, throwClip, { extra: true });
  const more = { jump: ['Jump', false, 0.6, 6], slide: ['Slide', false, 0.46, 1], down: ['Down', false, 0.8, 1], dive: ['Dive', false, 0.5, 1], cheer: ['Cheer', true, 0.7, 8], guard: ['Guard', true, 0.7, 6], feint: ['Elastico', false, 0.42, 8], flick: ['Rainbow', false, 0.6, 8], spin: ['Roulette', false, 0.5, 1], tuck: ['Flip', false, 0.72, 1], hold: ['Hold the ball', false, 1, 1], scared: ['Scared', false, 1, 1] };
  for (const id in more) add(id, more[id][0], id, more[id][1], more[id][2], more[id][3], {}, EXTRA[id], { extra: true });

  const Clips = (Comic.Clips = {
    STRIDE,
    LIST,
    // The pose of clip `id` at u, on this player. An unknown clip is an idle.
    pose(id, u, who) {
      const c = LIST[id] || LIST.idle;
      u = c.loop ? u - Math.floor(u) : Math.max(0, Math.min(1, u));
      const size = (who && who.size) || 1;
      return own(c.make(u, who, legs(buildOf(who)) * size), c, (who && who.style) || NONE, u);
    },
    // Which clip this player uses for an action: Oscar's idle is a brace.
    of: (who, id) => (who && who.acts && LIST[who.acts[id]] ? who.acts[id] : id),
  });
  Clips.track = track;
  Clips.keyed = keyed;
})();
