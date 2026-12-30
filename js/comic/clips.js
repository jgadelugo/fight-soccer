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
  // A cycle of two steps takes GAIT turns of p.anim (js/game.js: 0.075 radians a world unit): long
  // strides with a moment in the air between them. All the gaits share it, so they stay in step.
  const GAIT = 1.35;
  const STRIDE = 77.6 * GAIT; // figure units over the ground in one cycle (drawn at 1.08)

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
  //   off: the pitch of the sole as it leaves           land: and as it lands (flat, if not said)
  //   air: [[phase, x, y, pitch], ...] of the ankle in between
  const HEEL = TIP * REF.ball; // the ankle to the tip, along the sole
  const ankleOf = (tip, y, a) => {
    const q = Rig.turn(-HEEL, -REF.ankle, a * Rig.RAD);
    return [tip + q[0], y + q[1], a];
  };
  function stepper(o) {
    const x0 = o.from + OVER;
    const pitch = (ph) => {
      const s = ph / o.on;
      const heel = Math.max(0, 1 - s / 0.3);
      return (o.land || 0) * heel * heel + o.off * s * s * s;
    };
    return (ph, travel) => {
      ph -= Math.floor(ph);
      const v = -travel;
      if (ph <= o.on) return [x0 + v * ph, 0, pitch(ph), TIP];
      // The ankle goes on into the air at the speed it has as it leaves, and lands at the speed it
      // will have, so the foot never jerks.
      const ground = (t) => ankleOf(x0 + v * t, 0, pitch(t));
      const speed = (t) => {
        const [a, b] = [ground(t - 1e-4), ground(t)];
        return [(b[0] - a[0]) / 1e-4, (b[1] - a[1]) / 1e-4, (b[2] - a[2]) / 1e-4];
      };
      const ks = [[o.on, ...ground(o.on)], ...o.air, [1, ...ground(0)]];
      let i = ks.length - 2;
      while (i > 0 && ks[i][0] > ph) i--;
      const w = ks[i + 1][0] - ks[i][0];
      const t = (ph - ks[i][0]) / w;
      const t2 = t * t;
      const t3 = t2 * t;
      const tan = (j, c) => {
        if (j === 0) return speed(o.on)[c - 1];
        if (j === ks.length - 1) return speed(1e-4)[c - 1];
        return (ks[j + 1][c] - ks[j - 1][c]) / (ks[j + 1][0] - ks[j - 1][0]);
      };
      const at = [1, 2, 3].map((c) => (2 * t3 - 3 * t2 + 1) * ks[i][c] + (t3 - 2 * t2 + t) * w * tan(i, c) + (3 * t2 - 2 * t3) * ks[i + 1][c] + (t3 - t2) * w * tan(i + 1, c));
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
  // The same swing, but quick through the middle and slow at the ends, so the two arms are apart
  // for most of the cycle. When they do cross, the near one passes low and behind, the far one high
  // and in front: the chest stays clear and both are readable.
  const snap = (q) => q * (1.2 - 0.2 * q * q); // a little quicker through the middle
  const NEAR_MID = [-45, 67];
  const FAR_MID = [-12, 100];
  // A broad trunk hides an arm that swings across it. By the id in art/cast.js: his near arm pumps
  // behind the chest and his far one in front of it, still one against the other.
  const BROAD = { oscar: { near: [[-100, 48], [-22, 62]], far: [[-30, 80], [56, 66]], mid: [[-58, 56], [16, 84]] } };
  function arms(q, near, far, who) {
    const own = who && BROAD[who.id];
    if (own) [near, far] = [[own.near[0], own.near[1], near[2]], [own.far[0], own.far[1], far[2]]];
    const [nm, fm] = own ? own.mid : [NEAR_MID, FAR_MID];
    const k = snap(q);
    const mid = 1 - k * k; // smooth through the middle: no hitch
    const one = (side, at, M) => {
      const a = saw(side, at[0], at[1], at[2]);
      return [mix(a[0], M[0], mid), mix(a[1], M[1], mid), a[2]];
    };
    return { armN: one(k, near, nm), armF: one(-k, far, fm) };
  }
  // SPRINT. Contact, down, passing, up for each leg. The body falls forwards. As one leg pushes out
  // straight behind, the other thigh is high and the shin reaches: the long diagonal. The front fist
  // stays ahead of the chin, never over the face; the back elbow goes high.
  const runLeg = stepper({
    on: 0.33,
    from: 12.5,
    off: 40,
    air: [[0.41, -29, -20.5, 62], [0.53, -26, -26, 76], [0.66, -8, -27, 48], [0.78, 13, -26, 10], [0.89, 23, -19, -14]],
  });
  // Lowest just after a foot lands, highest in the air between the steps.
  const bounce = (keys) => track(keys.concat(keys.map(([u, v]) => [u + 0.5, v])), true);
  const HIP = bounce([[0, -40.8], [0.07, -39], [0.22, -42], [0.42, -44.2]]);
  function sprint(u, who, S) {
    const own = who && SPRINTS[who.id];
    if (own) return own(u, who, S);
    const s = lag(u, 0.94); // 1: the near leg in front, the far arm in front
    const q = lag(u, 0.97);
    const b = Math.cos(TAU * 2 * (u - 0.08)); // twice a cycle: 1 when the weight comes down
    return pose(Object.assign({
      hip: [0.5, HIP(u)],
      lean: 24 + b * 2.5,
      nod: 5 + b * 2.5,
      hair: 13 + Math.cos(TAU * 2 * (u - 0.18)) * 7,
      twist: 0.8 + q * 0.2,
      turn: 0.1 - s * 0.85,
      footN: runLeg(u, STRIDE / S),
      footF: runLeg(u + 0.5, STRIDE / S),
    }, arms(q, [[-92, 58], [44, 60], 1], [[-88, 60], [50, 62], 0.97], who)));
  }

  // CHIPI'S SPRINT, as the kit sheet draws it: a deep lunge just after each foot lands, the front
  // knee bent square over a boot planted far ahead, the other leg long and straight behind, the
  // chest over the front leg, one fist by the chin and the other arm thrown back and up.
  // The bones are drawn longer at the two ends of the stride (long), as on the sheet; the hips lag
  // as she lands and drive on over the planted boot.
  const lungeLeg = stepper({
    on: 0.27,
    from: 37,
    land: -4,
    off: 32,
    air: [[0.46, -33, -21, 80], [0.57, -45, -18, 62], [0.71, -21, -25, 30], [0.85, 17, -16, 11], [0.91, 28, -15, 13]],
  });
  const LONG = track([[0, 1.2], [0.09, 1.28], [0.25, 1.02], [0.42, 1.18], [0.57, 1.22], [0.72, 1], [0.86, 1.02], [0.95, 1.12]], true);
  const LUNGE_Y = (u) => -37.4 + 3.5 * Math.cos(TAU * 2 * (u - 0.1)); // lowest at the two lunges
  const LUNGE_X = (u) => -4 * Math.cos(TAU * 2 * (u - 0.1));
  function lunge(u, who, S) {
    const s = lag(u, 0.1);
    const q = lag(u, 0.1);
    const b = Math.cos(TAU * 2 * (u - 0.1)); // 1 at the two lunges
    return pose(Object.assign({
      hip: [LUNGE_X(u), LUNGE_Y(u)],
      lean: 24 + b * 4,
      nod: 2 + b * 2,
      hair: 12 + Math.cos(TAU * 2 * (u - 0.18)) * 7,
      twist: 0.9 + q * 0.1,
      turn: 0.15 - s * 0.95,
      longN: LONG(u),
      longF: LONG(u + 0.5),
      footN: lungeLeg(u, STRIDE / S),
      footF: lungeLeg(u + 0.5, STRIDE / S),
    }, arms(q, [[-92, 74], [48, 62], 1.1], [[-80, 90], [56, 66], 0.96])));
  }
  // Whose sprint is his own, by the id in art/cast.js.
  const SPRINTS = { chipi: lunge };

  // DRIBBLE. Upright and quick: the foot dabs at the ball in front before it comes down, the arms
  // are out for balance, the near one behind him, and the eyes are on the ball.
  const dribLeg = stepper({
    on: 0.33,
    from: 12.5,
    off: 34,
    air: [[0.41, -23, -17.5, 48], [0.57, -17, -23, 48], [0.71, 4, -21, 10], [0.84, 19, -15, -20], [0.92, 15, -12.6, -12]],
  });
  const BOB = track([[0, -41], [0.07, -39.6], [0.22, -42.4], [0.42, -43.8], [0.5, -41], [0.57, -39.6], [0.72, -42.4], [0.92, -43.8]], true);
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
    // leans and swings like the sprint, only less, so that the two can change places unnoticed
    return like(p, Object.assign({ lean: 16, nod: 4, twist: 0.8 + q * 0.2, handN: 'fist', handF: 'fist' }, arms(q, [[-76, 56], [38, 62], 1], [[-66, 56], [44, 62], 0.95], who)));
  }
  // Winding up a shot on the move: the far leg drives, the near one is cocked behind at every step.
  const cockLeg = stepper({
    on: 0.26,
    from: 13,
    off: 34,
    air: [[0.35, -23, -27, 86], [0.55, -26, -40, 118], [0.7, -21, -34, 84], [0.82, -2, -22, 26], [0.91, 8, -13.5, 0]],
  });
  // The driving leg lands further ahead than a dribble's: the hips are turned here, the far one forward.
  const driveLeg = stepper({
    on: 0.3,
    from: 15,
    off: 32,
    air: [[0.38, -19, -18, 48], [0.55, -15, -23, 48], [0.71, 6, -21, 10], [0.84, 21, -15, -20], [0.92, 18, -12.6, -12]],
  });
  function windup(u, who, S) {
    const p = dribble(u, who, S);
    const q = lag(u, 0.08);
    return like(p, { lean: 17, nod: 8, twist: 0.9, turn: 0.35, footN: cockLeg(u, STRIDE / S), footF: driveLeg(u + 0.5, STRIDE / S), armN: [-100 + q * 8, 36, 0.95], armF: [60 - q * 8, 14, 0.8], handN: 'splay', handF: 'splay' });
  }

  // ---- standing
  // IDLE. On his toes: the weight goes from one leg to the other, the chest breathes a beat later,
  // the arms and the crest a beat after that.
  const ID = KEYS.idle;
  const idleClip = keyed([
    [0, like(ID, { hip: [2, -40.2], hair: 0 })],
    [0.25, like(ID, { hip: [4.2, -38.4], lean: 10, nod: 2, hair: 4, armN: [-50, 60, 1], armF: [1, 70, 0.85] })],
    [0.5, like(ID, { hip: [2.6, -41.6], lean: 5, nod: -2, hair: -3, armN: [-60, 46, 1], armF: [-10, 53, 0.85] })],
    [0.75, like(ID, { hip: [-0.4, -39.2], lean: 6.4, nod: 0.5, hair: -5, armN: [-62, 57, 1], armF: [-8, 68, 0.85] })],
  ], true);

  // READY. Chipi cannot wait: up on the back toes, the weight already over the front foot.
  const RD = pose({ hip: [5, -39.5], lean: 18, nod: 2, hair: 3, twist: 0.95, turn: 0.8, footN: toe(-12, 20), footF: [12, 0, 0, 0], armN: [-68, 72, 1], armF: [24, 72, 0.9] });
  const readyClip = keyed([
    [0, RD],
    [0.3, like(RD, { hip: [7.4, -36.8], lean: 22, nod: 4, hair: 9, footN: toe(-12, 12), armN: [-59, 82, 1], armF: [33, 82, 0.9] })],
    [0.55, like(RD, { hip: [6.2, -41.6], lean: 16, nod: -1, hair: -4, footN: toe(-12, 33), armN: [-77, 62, 1], armF: [17, 62, 0.9] })],
    [0.8, like(RD, { hip: [3.2, -39.6], lean: 17, nod: 1, hair: -5, footN: toe(-12, 22), armN: [-74, 76, 1], armF: [19, 78, 0.9] })],
  ], true);

  // BRACE. Oscar holds the middle, as the kit sheet draws him: low and very wide, the thighs nearly
  // level, the feet wider than the knees, the elbows pushed out to the sides and the fists hovering
  // beside and outside the knees. He is seen almost from the front, so the knees point out both ways.
  const BR = pose({ hip: [-1.5, -32.5], lean: 15, nod: 2, twist: 1, turn: 1, kneeN: -1, kneeF: 1, footN: [-27, 0, 0, 0], footF: [23, 0, 0, 0], armN: [-75, 46, 1.14], armF: [80, -44, 1.14] });
  // One weight shift: where the hips go, the chest, the hair, and the fists a little after.
  const shift = (x, y, lean, nod, hair, n, f) => like(BR, { hip: [BR.hip[0] + x, BR.hip[1] + y], lean: BR.lean + lean, nod: BR.nod + nod, hair, armN: [BR.armN[0] + n, BR.armN[1], BR.armN[2]], armF: [BR.armF[0] + f, BR.armF[1], BR.armF[2]] });
  const breathing = keyed([
    [0, BR],
    [0.25, shift(3.6, 2, 2.5, -1, 5, 7, 6)],
    [0.5, shift(0.6, -2, -2.5, -3, -1, -6, -7)],
    [0.75, shift(-3.4, 1, -2.5, 2, -5, -4, -2)],
  ], true);
  const braceClip = (u) => like(breathing(u), { longN: 1.12, longF: 1.12 }); // the sheet's legs are long

  // FLOURISH. Magic Juan has all the time in the world: tall, one hand on his hip, and now and then
  // two fingers to the brim of the hat.
  const FL = pose({ hip: [-1, -43.6], lean: -3, nod: 0, twist: 0.9, turn: 0.8, footN: [-9, 0, 0, 0], footF: [9, 0, 0, 0], armN: [-58, 104, 0.95], armF: [34, 52, 0.95], handF: 'open' });
  const BRIM = like(FL, { hip: [0.6, -42.6], lean: 1, nod: 9, hair: -3, armN: [-62, 108, 0.95], armF: [92, 72, 1] });
  const flourishClip = keyed([[0, FL], [0.3, like(FL, { hip: [-1.8, -43], lean: -5, nod: -3, hair: 2, armF: [70, 60, 0.98] })], [0.45, BRIM], [0.62, like(BRIM, { hip: [0.9, -42.2], nod: 11 })], [0.82, like(FL, { hip: [-0.4, -44], nod: -2, hair: 2, armF: [52, 40, 0.98] })]], true);

  // CHARGE UP. Migueldinho plants himself wide, fists low and away from the body, and taps the front
  // boot as if there were current in the ground.
  const ST = pose({ hip: [-1.5, -38.4], lean: 5, nod: 2, twist: 1, turn: 0.9, footN: [-17, 0, 0, 0], footF: [16, 0, 0, 0], armN: [-46, 30, 1.04], armF: [40, 26, 1] });
  const stormClip = keyed([[0, ST], [0.16, like(ST, { hip: [-2.4, -37.6], lean: 7, footF: [16, -2.4, -20, 0], armN: [-50, 36, 1.04], armF: [44, 32, 1] })], [0.32, like(ST, { hip: [-1.2, -38.8], hair: -3 })], [0.48, like(ST, { hip: [-2.2, -37.4], lean: 8, nod: 4, footF: [16, -2.4, -20, 0], armN: [-52, 38, 1.04], armF: [46, 34, 1] })], [0.66, like(ST, { hip: [0.4, -39.6], lean: 2, nod: -1, hair: -5, armN: [-40, 24, 1.04], armF: [33, 20, 1] })]], true);

  // HOP. Caroloca has done ten laps already and runs on the spot until something happens.
  const HP = pose({ hip: [1.5, -42], lean: 9, nod: 2, twist: 0.9, turn: 0.7, footN: toe(-3, 14), footF: toe(10, 14), armN: [-46, 82, 0.96], armF: [10, 88, 0.9] });
  const hopClip = keyed([
    [0, like(HP, { hip: [1.2, -39.6], hair: 7, footN: [-5, 0, 0, 0], footF: [11, -11, 26, 1], armN: [-22, 92, 0.96], armF: [-6, 82, 0.9] })],
    [0.25, like(HP, { hip: [1.5, -43], hair: -7, footN: toe(-3, 22), footF: toe(10, 22) })],
    [0.5, like(HP, { hip: [1.8, -39.6], hair: 7, footN: [-1, -11, 26, 1], footF: [8, 0, 0, 0], armN: [-66, 78, 0.96], armF: [32, 92, 0.9] })],
    [0.75, like(HP, { hip: [1.5, -43], hair: -7, footN: toe(-3, 22), footF: toe(10, 22) })],
  ], true);

  // SAMBA. The Queen hears music: the hips swing, the shoulders answer, the feet take little steps.
  const SB = pose({ hip: [0, -42], lean: 1, nod: 0, twist: 0.9, turn: 0.8, footN: [-7, 0, 0, 0], footF: [8, 0, 0, 0], armN: [-64, 74, 1], armF: [62, 58, 1], handN: 'open', handF: 'open' });
  const sambaClip = keyed([
    [0, like(SB, { hip: [4.6, -41], lean: -7, nod: 3, hair: -6, footN: toe(-9, 26), armN: [-42, 92, 1], armF: [84, 46, 1] })],
    [0.25, like(SB, { hip: [0.4, -43], lean: 0, nod: 0, hair: 4, footN: [-6, -5, 8, 0.6], armN: [-60, 78, 1], armF: [66, 62, 1] })],
    [0.5, like(SB, { hip: [-4.4, -41], lean: 9, nod: -4, hair: 8, footF: toe(10, 26), armN: [-88, 48, 1], armF: [42, 88, 1] })],
    [0.75, like(SB, { hip: [-0.4, -43], lean: 2, nod: 0, hair: -4, footF: [8, -5, 8, 0.6], armN: [-66, 72, 1], armF: [60, 66, 1] })],
  ], true);

  // CROSS IT IN. Josedelu keeps on his toes, one arm holding off a defender who is not there yet, the
  // other up in the air, asking for the ball.
  const CA = pose({ hip: [1, -40.6], lean: 6, nod: -2, twist: 1, turn: 0.8, footN: toe(-13, 12), footF: [12, 0, 0, 0], armN: [-62, 38, 1.02], armF: [36, 60, 0.95] });
  const UP = like(CA, { hip: [1.8, -42], lean: 2, nod: -7, armN: [-70, 30, 1.02], armF: [146, 14, 1.04], handF: 'open' });
  const callClip = keyed([[0, CA], [0.2, like(CA, { hip: [2.4, -39], lean: 9, nod: 1, hair: 4 })], [0.38, UP], [0.5, like(UP, { hip: [1.2, -41], hair: -4, armF: [132, 30, 1.02] })], [0.62, UP], [0.84, like(CA, { hip: [-0.4, -39.6], lean: 7, hair: -3 })]], true);

  // LOOM. Juancho rises slowly out of a crouch with his fingers spread, and holds it a little too long.
  const LO = pose({ hip: [-1, -36.6], lean: 20, nod: 6, twist: 1, turn: 0.9, footN: [-16, 0, 0, 0], footF: [15, 0, 0, 0], armN: [-26, 76, 1.02], armF: [44, 74, 1], handN: 'splay', handF: 'splay' });
  const BOO = like(LO, { hip: [0.6, -41], lean: 11, nod: 9, armN: [6, 84, 1], armF: [104, 46, 1.04] });
  const loomClip = keyed([[0, LO], [0.2, like(LO, { hip: [-1.6, -35.6], lean: 23, nod: 4, armN: [-32, 82, 1.02], armF: [38, 80, 1] })], [0.52, BOO], [0.66, like(BOO, { hip: [0.9, -40.4], nod: 11, armN: [12, 76, 1], armF: [109, 38, 1.04] })], [0.84, like(LO, { hip: [-0.4, -38], lean: 17, armN: [-8, 80, 1.02], armF: [66, 68, 1] })]], true);

  // FLEX. El Bicho stands as if for a photograph, feet wide and chest out, and shows one arm.
  const FX = pose({ hip: [0, -39.8], lean: -3, nod: 1, twist: 1, turn: 0.9, footN: [-18, 0, 0, 0], footF: [17, 0, 0, 0], armN: [-38, 18, 1.02], armF: [36, 16, 1] });
  const ARM = like(FX, { hip: [0.8, -40.6], lean: -5, nod: -3, armN: [-44, 26, 1.02], armF: [101, 68, 1.06] });
  const flexClip = keyed([[0, FX], [0.18, like(FX, { hip: [0, -41], lean: -7, nod: -4, hair: 2, armN: [-46, 14, 1.02], armF: [44, 12, 1] })], [0.36, like(FX, { hip: [0.4, -38.6], lean: 1, nod: 3, hair: -2, armF: [64, 62, 1] })], [0.5, ARM], [0.6, like(ARM, { hip: [0.9, -40], armF: [106, 84, 1.06] })], [0.7, ARM], [0.86, like(FX, { hip: [0.2, -39.2], lean: -1, nod: 2, armF: [58, 44, 1] })]], true);

  // GROOVE. Dinho has a song in his head: loose knees, two bounces to the bar, the hands go along.
  const GR = pose({ hip: [0, -41], lean: -3, nod: 2, twist: 1, turn: 0.8, footN: [-10, 0, 0, 0], footF: [11, 0, 0, 0], armN: [-34, 76, 1], armF: [52, 76, 1], handN: 'open', handF: 'open' });
  const grooveClip = keyed([
    [0, like(GR, { hip: [-2.8, -38.2], lean: 6, nod: -5, hair: 6, armN: [-58, 58, 1], armF: [78, 48, 1] })],
    [0.25, like(GR, { hip: [-0.4, -42], hair: -5, footF: [11, -3.4, 10, 0.6], armN: [-40, 78, 1], armF: [58, 72, 1] })],
    [0.5, like(GR, { hip: [2.8, -38.2], lean: -9, nod: 6, hair: 6, armN: [-10, 98, 1], armF: [30, 98, 1] })],
    [0.75, like(GR, { hip: [0.4, -42], hair: -5, footN: [-10, -3.4, 10, 0.6], armN: [-30, 80, 1], armF: [48, 80, 1] })],
  ], true);

  // SCUFF. La Pulga makes no fuss: he looks at the grass, brushes it with his boot, and then looks up.
  const SC = pose({ hip: [-0.6, -40.8], lean: 6, nod: 9, twist: 0.9, turn: 0.75, footN: [-7, 0, 0, 0], footF: [8, 0, 0, 0], armN: [-20, 24, 1], armF: [14, 28, 1], handN: 'open', handF: 'open' });
  const LOOK = like(SC, { hip: [0.4, -41.6], lean: 1, nod: -5, hair: -2, armN: [-24, 32, 1], armF: [18, 36, 1] });
  const scuffClip = keyed([[0, SC], [0.14, like(SC, { hip: [-1.4, -40.6], footF: [12, -2.8, -16, 0], armN: [-26, 28, 1] })], [0.26, like(SC, { hip: [-1, -41], hair: 2, footF: [4, -2.6, 16, 0], armN: [-14, 22, 1] })], [0.38, like(SC, { hip: [-0.4, -40.2] })], [0.56, LOOK], [0.76, like(LOOK, { hip: [0.6, -41.1], nod: -4 })], [0.9, like(SC, { hip: [0, -40.6], lean: 5, nod: 6 })]], true);

  // COURT. O Rei stands tall, opens his arms to the whole stadium and thanks it with a small bow.
  const KG = pose({ hip: [-0.6, -43.4], lean: -4, nod: -2, twist: 1, turn: 0.8, footN: [-10, 0, 0, 0], footF: [10, 0, 0, 0], armN: [-30, 34, 1], armF: [28, 34, 1], handN: 'open', handF: 'open' });
  const WIDE = like(KG, { hip: [-0.8, -43.8], lean: -8, nod: -5, armN: [-84, 14, 1.02], armF: [88, 14, 1.02] });
  const BOW = like(KG, { hip: [-2.6, -41], lean: 22, nod: 9, hair: 3, armN: [-64, 26, 1], armF: [24, 96, 1] });
  const courtClip = keyed([[0, KG], [0.2, WIDE], [0.36, like(WIDE, { hip: [-0.4, -43.2], armN: [-90, 10, 1.02], armF: [95, 10, 1.02] })], [0.56, BOW], [0.68, like(BOW, { hip: [-2.8, -40.6], lean: 24 })], [0.86, like(KG, { hip: [-0.8, -42.8], lean: -2, nod: 0 })]], true);

  // HEART. El Diez cannot stand still either: he beats his chest twice with his fist, and up goes the chin.
  const HE = pose({ hip: [0.4, -36.6], lean: 3, nod: 0, twist: 1, turn: 0.85, footN: [-12, 0, 0, 0], footF: [12, 0, 0, 0], armN: [-34, 104, 1], armF: [40, 40, 1] });
  const BEAT = like(HE, { hip: [1, -37.2], lean: -2, nod: -4, hair: 3, armN: [-16, 132, 1] });
  const heartClip = keyed([[0, HE], [0.14, BEAT], [0.26, like(HE, { hip: [0.2, -36.2], lean: 4, hair: -3, armN: [-44, 96, 1] })], [0.38, BEAT], [0.6, like(HE, { hip: [1.2, -38], lean: -6, nod: -8, armN: [-42, 60, 1], armF: [58, 30, 1] })], [0.8, like(HE, { hip: [-0.8, -36.4], lean: 5, nod: 2, hair: -2, armN: [-46, 66, 1], armF: [30, 52, 1] })]], true);

  // CALM. Zizou, both hands on his hips. He breathes. Once in a while he nods: he has seen the pass.
  const CM = pose({ hip: [-0.8, -44.4], lean: -3, nod: 0, twist: 1, turn: 0.8, footN: [-9, 0, 0, 0], footF: [10, 0, 0, 0], armN: [-56, 100, 0.98], armF: [54, -96, 0.98] });
  const calmClip = keyed([[0, CM], [0.3, like(CM, { hip: [-0.6, -45], lean: -5, nod: -2, armN: [-59, 102, 0.98], armF: [57, -98, 0.98] })], [0.52, like(CM, { hip: [-1, -44.2], lean: -2, nod: 1 })], [0.62, like(CM, { hip: [-0.8, -44], lean: 0, nod: 11 })], [0.74, like(CM, { hip: [-0.8, -44.4], nod: -2 })]], true);

  // WAIT. Kyky has been here for ages: arms folded, one foot tapping, a look over to the others.
  const WT = pose({ hip: [-1.2, -44.2], lean: -4, nod: 0, twist: 0.9, turn: 0.8, footN: [-9, 0, 0, 0], footF: [10, 0, 0, 0], armN: [-8, 100, 0.98], armF: [34, -122, 0.94] });
  const TAP = like(WT, { footF: [10, -2.2, -18, 0] });
  const waitClip = keyed([[0, WT], [0.1, TAP], [0.2, WT], [0.3, TAP], [0.4, WT], [0.6, like(WT, { hip: [0.6, -43.8], lean: 1, nod: 7 })], [0.8, like(WT, { hip: [-1.6, -44.4], lean: -7, nod: -6 })]], true);

  // POINT. Becks sees the run before the runner does: a look, an arm out, a nod.
  const PT = pose({ hip: [0, -41.4], lean: 4, nod: 0, twist: 1, turn: 0.8, footN: [-11, 0, 0, 0], footF: [11, 0, 0, 0], armN: [-40, 50, 1], armF: [24, 56, 0.95] });
  const THERE = like(PT, { hip: [1.6, -41.8], lean: 6, nod: -3, armN: [-52, 46, 1], armF: [88, 4, 1.06], handF: 'open' });
  const pointClip = keyed([[0, PT], [0.2, like(PT, { hip: [-0.8, -40.6], lean: 6, nod: 3, hair: 2 })], [0.36, THERE], [0.48, like(THERE, { hip: [2, -41.2], nod: 2, armF: [94, 2, 1.08] })], [0.6, THERE], [0.82, like(PT, { hip: [0.4, -40.8], lean: 3, hair: -2 })]], true);

  // LINE. Il Capitano holds the back four with his arms: nobody past this one, nobody ahead of that.
  const LI = pose({ hip: [0, -37.6], lean: 8, nod: 0, twist: 1, turn: 0.9, footN: [-19, 0, 0, 0], footF: [18, 0, 0, 0], armN: [-70, 14, 1.04], armF: [62, 26, 1], handN: 'open', handF: 'open' });
  const lineClip = keyed([[0, LI], [0.25, like(LI, { hip: [3.4, -37], lean: 10, nod: 2, hair: 5, armN: [-62, 20, 1.04], armF: [72, 18, 1.02] })], [0.5, like(LI, { hip: [0.4, -38.6], lean: 5, nod: -3, hair: -2 })], [0.75, like(LI, { hip: [-3.2, -37], lean: 6, nod: 1, hair: -5, armN: [-80, 8, 1.06], armF: [54, 36, 1] })]], true);

  // FUSE. Hombre Bala paws the ground behind him like a bull and shakes: any moment now.
  const FU = pose({ hip: [2, -37.4], lean: 20, nod: 2, twist: 1, turn: 0.8, footN: toe(-16, 16), footF: [13, 0, 0, 0], armN: [-62, 66, 1], armF: [28, 74, 0.95] });
  const fuseClip = keyed([[0, FU], [0.16, like(FU, { hip: [2.6, -38], footN: [-10, -5, 24, 1], armN: [-70, 72, 1] })], [0.32, like(FU, { hip: [1.6, -36.8], lean: 23, footN: [-22, -3.4, 44, 1], armN: [-54, 62, 1] })], [0.46, like(FU, { hip: [2.6, -38], footN: [-10, -5, 24, 1], armN: [-70, 72, 1] })], [0.62, like(FU, { hip: [1.6, -36.8], lean: 23, footN: [-22, -3.4, 44, 1], armN: [-54, 62, 1] })], [0.78, like(FU, { hip: [3, -36.6], lean: 25, nod: 5 })], [0.88, like(FU, { hip: [2.4, -37.4], lean: 21, nod: 0 })]], true);

  // ROAR. Tarzán gathers himself, throws the arms apart and tells the whole jungle.
  const RO = pose({ hip: [0, -36.8], lean: 16, nod: 4, twist: 1, turn: 0.9, footN: [-18, 0, 0, 0], footF: [17, 0, 0, 0], armN: [-34, 50, 1.02], armF: [36, 54, 1] });
  const LOUD = like(RO, { hip: [0.6, -39.4], lean: -6, nod: -12, hair: 6, armN: [-86, -64, 1.02], armF: [96, 58, 1.02], face: 'react' });
  const roarClip = keyed([[0, RO], [0.2, like(RO, { hip: [-0.8, -35.2], lean: 24, nod: 9, hair: -4, armN: [-24, 70, 1.02], armF: [44, 78, 1] })], [0.36, LOUD], [0.46, like(LOUD, { hip: [0.9, -39], nod: -9, hair: 9 })], [0.56, like(LOUD, { hip: [0.3, -39.6], nod: -13, hair: 4 })], [0.66, like(LOUD, { hip: [0.8, -39], nod: -10, hair: 8 })], [0.82, like(RO, { hip: [0.4, -37.6], lean: 10, nod: 0 })]], true);

  // WEB. The Spider fills the goal: low, long arms out, the fingers never quite still.
  const WB = pose({ hip: [0, -37.8], lean: 9, nod: 1, twist: 1, turn: 0.95, footN: [-17, 0, 0, 0], footF: [16, 0, 0, 0], armN: [-66, 34, 1.06], armF: [68, 30, 1.06], handN: 'splay', handF: 'splay' });
  const webClip = keyed([[0, WB], [0.25, like(WB, { hip: [2.4, -37.2], lean: 11, armN: [-52, 40, 1.06], armF: [86, 24, 1.06] })], [0.5, like(WB, { hip: [0, -38.6], lean: 7, nod: -1, armN: [-72, 22, 1.08], armF: [74, 18, 1.08] })], [0.75, like(WB, { hip: [-2.4, -37.2], lean: 7, armN: [-84, 24, 1.06], armF: [54, 40, 1.06] })]], true);

  // HEEL. El Loco is bored: he kicks up a heel behind his back and laughs about it.
  const HL = pose({ hip: [0.6, -40.6], lean: 6, nod: 0, twist: 0.95, turn: 0.8, footN: [-10, 0, 0, 0], footF: [9, 0, 0, 0], armN: [-46, 62, 1], armF: [46, 60, 1], handN: 'open', handF: 'open' });
  const KICK = like(HL, { hip: [4, -41], lean: 24, nod: 2, hair: 6, footN: [-21, -25, 96, 0], armN: [-88, 20, 1.02], armF: [84, 22, 1.02], face: 'react' });
  const heelClip = keyed([[0, HL], [0.16, like(HL, { hip: [-1.4, -39.6], lean: 0, nod: 3, hair: -3, armN: [-36, 80, 1], armF: [58, 80, 1] })], [0.36, KICK], [0.48, like(KICK, { hip: [4.2, -40.4], footN: [-22, -29, 108, 0] })], [0.66, like(HL, { hip: [0.8, -39.8], lean: 8, hair: -4, face: 'react' })], [0.84, like(HL, { hip: [-0.8, -41.2], lean: 2, nod: -4 })]], true);

  // TEASE. Dibu dances for the man at the penalty spot: elbows out, forearms swinging, hips the other way.
  const TE = pose({ hip: [0, -39], lean: 3, nod: 0, twist: 1, turn: 0.9, footN: [-14, 0, 0, 0], footF: [14, 0, 0, 0], armN: [-72, 72, 0.98], armF: [72, -72, 0.98], handN: 'open', handF: 'open' });
  const teaseClip = keyed([
    [0, like(TE, { hip: [4.4, -37.6], lean: -7, nod: 6, armN: [-78, 34, 0.98], armF: [66, -30, 0.98], face: 'react' })],
    [0.25, like(TE, { hip: [0, -40] })],
    [0.5, like(TE, { hip: [-4.4, -37.6], lean: 13, nod: -6, armN: [-66, 104, 0.98], armF: [78, -108, 0.98] })],
    [0.75, like(TE, { hip: [0, -40] })],
  ], true);

  // ---- the shot. The far foot never moves from load to the end: everything turns over it.
  const FOOT = KEYS.plant.footF;
  // The rear heel is up: the shin stands, or he looks as if he knelt.
  const LOAD = pose({ hip: [-5.5, -38.5], lean: 37, nod: 2, hair: 3, turn: 0.8, footN: toe(-20, 24), footF: FOOT, armN: [-95, 52, 1], armF: [17, 36, 0.85], handN: 'fist', handF: 'open' });
  const READY = like(LOAD, { hip: [-6, -38.5], lean: 22, armN: [-80, 56, 1], armF: [8, 48, 0.82] });
  // The hips turn out and back, so that the thigh shows its whole length behind the shirt.
  const PLANT = like(KEYS.plant, { hair: 7, hip: [-7.5, -45], turn: 1.25, footN: [-28, -60.5, 154, 0] });
  const LIFT = pose({ hip: [-7, -40.5], lean: 25, hair: 5, turn: 0.8, footN: [-29, -20, 70, 0], footF: FOOT, armN: [-108, 48, 0.96], armF: [42, 24, 0.75], handN: 'open', handF: 'open' });
  const SWING = pose({ hip: [-4.5, -41], lean: 24, hair: 6, turn: 0, footN: [-17, -16, 52, 0], footF: FOOT, armN: [-101, 52, 0.95], armF: [58, 20, 0.72], handN: 'splay', handF: 'splay' });
  // The toe goes down into the ball, as on the sheet.
  const STRIKE = like(KEYS.strike, { hair: -5, footN: [28.2, -4.5, -26, 0] });
  // The boot comes through over the standing one, never across it.
  const PASSING = like(SWING, { hip: [-4.2, -40], footN: [5, -20, 16, 0], armN: [-97, 61, 0.97], armF: [54, 28, 0.74] });
  // The chest comes up and back, the leg goes through and shows the sole.
  const FOLLOW = pose({ hip: [12.5, -45.5], lean: -12, nod: -2, hair: -10, twist: 0.95, turn: -1, footN: [57, -49, -80, 0], footF: FOOT, armN: [-36, -12, 1], armF: [88, 20, 0.85], handN: 'open', handF: 'splay' });
  const RESET = pose({ hip: [11, -39.5], lean: 8, hair: 4, turn: -0.6, footN: [27, 0, 0, 0], footF: FOOT, armN: [-50, 40, 1], armF: [20, 50, 0.85], handN: 'fist', handF: 'fist' });
  const PASSED = pose({ hip: [4, -41.5], lean: 9, nod: 4, hair: -4, turn: -0.7, footN: [36, -14, -30, 0], footF: FOOT, armN: [-62, 34, 1], armF: [46, 24, 0.8], handN: 'open', handF: 'open' });
  const shootClip = keyed([[0, READY], [0.1, LOAD], [0.21, LIFT], [0.35, PLANT], [0.43, SWING], [0.465, PASSING], [0.5, STRIKE], [0.56, STRIKE], [0.73, FOLLOW], [0.84, like(FOLLOW, { hip: [12, -45.6], footN: [55, -46, -76, 0], hair: 4 })], [1, RESET]]);
  // Held charged: he stands on the plant and trembles with it, the cocked boot and the arms most.
  const tense = (x, y, lean, n, a) => like(PLANT, { hip: [PLANT.hip[0] + x, PLANT.hip[1] + y], lean: PLANT.lean + lean, hair: PLANT.hair + n, footN: [PLANT.footN[0] - n * 0.3, PLANT.footN[1] + y * 1.6, PLANT.footN[2] + a, 0], armN: [PLANT.armN[0] - a, PLANT.armN[1], PLANT.armN[2]], armF: [PLANT.armF[0] + a, PLANT.armF[1], PLANT.armF[2]] });
  const chargedClip = keyed([[0, PLANT], [0.25, tense(-0.8, 1.4, 3, 4, 5)], [0.5, tense(0.2, -0.3, -0.5, -2, -2)], [0.75, tense(-0.5, 1, 2, 3, 3)]], true);
  const passClip = keyed([[0, STRIKE], [0.12, STRIKE], [0.5, PASSED], [0.68, PASSED], [1, like(RESET, { hip: [8.5, -40.5], footN: [21, 0, 0, 0] })]]);
  // A keeper's throw, or a punt with nobody to throw to: over the top with the near arm.
  const TH = pose({ hip: [3, -40], lean: -10, twist: 1, footN: toe(-6.5, 0), footF: [13, 0, 0, 0], armN: [-160, 40, 1], armF: [70, 20, 0.9], handN: 'open', handF: 'open' });
  const throwClip = keyed([[0, TH], [0.35, like(TH, { hip: [7, -39], lean: 18, twist: -0.2, footN: toe(-6.5, 24), armN: [-242, 12, 1], armF: [10, 50, 0.9] })], [0.7, like(TH, { hip: [8, -38], lean: 26, twist: -0.4, footN: toe(-6.5, 38), armN: [-310, 10, 1], armF: [-20, 60, 0.9] })], [1, like(TH, { hip: [4, -40], lean: 9, twist: 0.6, armN: [-340, 30, 1], armF: [-5, 60, 0.9] })]]);

  // ---- the punch. The hips go first, then the shoulder, then the fist; it is all on the front foot.
  // The arm is out from 0.09 to 0.24 s of the 0.36 (u 0.25 to 0.67), while the match can land it.
  const PF = [17, 0, 0, 0];
  const PN = (a) => toe(-13, a);
  const WIND = pose({ hip: [-5, -38], lean: -8, nod: 6, hair: -4, twist: 1.25, turn: 1.1, footN: PN(0), footF: PF, armN: [-106, 146, 1], armF: [52, 84, 0.95] });
  // The fist is cocked high by the ribs, then comes through ahead of the chest, under the chin, while
  // the other arm pulls back: one path to follow, never two fists in a heap.
  const DRIVE = like(WIND, { hip: [6, -37], lean: 8, hair: 7, twist: 0.85, turn: -0.5, footN: PN(14), armN: [-52, 128, 1], armF: [16, 98, 0.95] });
  const PUSH = like(DRIVE, { hip: [9.6, -36.5], lean: 16, nod: -2, hair: 10, twist: 0.1, turn: -0.8, footN: PN(24), armN: [26, 68, 1.12], armF: [-14, 108, 0.95] });
  const HIT = like(WIND, { hip: [11.6, -35.2], lean: 23, nod: -7, hair: 13, twist: -0.6, turn: -1, footN: PN(34), armN: [79, 5, 1.12], armF: [-30, 112, 0.95] });
  // Follow-through: the weight runs on past the fist, the hair whips over, then he gathers himself.
  const OVER_ = like(HIT, { hip: [14.4, -33.8], lean: 29, nod: -10, hair: -2, footN: PN(40), armN: [82, 3, 1.13], armF: [-44, 112, 0.95] });
  const HOLD = like(HIT, { hip: [12.6, -34.8], lean: 23, nod: -5, hair: -10, footN: PN(36), armN: [73, 11, 1.08], armF: [-30, 108, 0.95] });
  const BACK = like(WIND, { hip: [4, -38.5], lean: 9, nod: 1, hair: 2, twist: 0.9, turn: 0.6, footN: PN(6), armN: [-44, 74, 1], armF: [20, 72, 0.9] });
  const punchClip = keyed([[0, WIND], [0.05, like(WIND, { hip: [-4, -37.6], lean: -7 })], [0.115, DRIVE], [0.18, PUSH], [0.25, HIT], [0.36, OVER_], [0.52, HOLD], [0.67, like(HOLD, { hip: [11.6, -35.4], hair: 3, lean: 21, armN: [78, 8, 1.1] })], [0.82, like(BACK, { hip: [9, -37], lean: 19, twist: 0.2, turn: -0.2, footN: PN(20), armN: [30, 80, 1], armF: [-4, 92, 0.92] })], [1, BACK]]);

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
  const RAISE = { oscar: 17 }; // degrees, by the id in art/cast.js
  // His own way of doing it. The feet of a run stay on their line; a stance may be wider.
  function own(p, clip, st, u, id) {
    if (st === NONE && !RAISE[id]) return p;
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
    // Hands that are spread for balance stay up and wide on a low, broad man.
    const up = RAISE[id];
    if (up && clip.spread) {
      for (const k of ['armN', 'armF']) o[k] = [o[k][0] + up * Math.max(-1, Math.min(1, o[k][0] / 30)), o[k][1], o[k][2]];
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
  const STEPS = { contact: 0, down: 0.07, passing: 0.17, up: 0.42, 'contact far': 0.5, 'down far': 0.57, 'passing far': 0.67, 'up far': 0.92 };
  const cycle = (TAU / 0.075) * GAIT; // world units a cycle
  add('idle', 'Idle', 'idle', true, 2.1, 12, { rest: 0, breathe: 0.25, rise: 0.5, shift: 0.75 }, idleClip, { wide: true });
  add('brace', 'Brace', 'idle', true, 2.6, 12, { rest: 0, weight: 0.25, rise: 0.5, back: 0.75 }, braceClip);
  add('ready', 'Ready', 'idle', true, 1.5, 12, { rest: 0, low: 0.3, high: 0.55 }, readyClip, { wide: true });
  add('flourish', 'Flourish', 'idle', true, 3.4, 16, { rest: 0, tip: 0.45 }, flourishClip);
  add('storm', 'Charge up', 'idle', true, 1.7, 14, { rest: 0, tap: 0.16 }, stormClip);
  add('hop', 'Hop', 'idle', true, 0.72, 12, { near: 0, far: 0.5 }, hopClip);
  add('samba', 'Samba', 'idle', true, 1.1, 14, { near: 0, far: 0.5 }, sambaClip, { wide: true });
  add('call', 'Call for it', 'idle', true, 2.8, 16, { rest: 0, up: 0.38 }, callClip, { wide: true });
  add('loom', 'Loom', 'idle', true, 3.2, 16, { rest: 0, boo: 0.52 }, loomClip, { wide: true });
  add('flex', 'Flex', 'idle', true, 3.4, 16, { rest: 0, arm: 0.5 }, flexClip, { wide: true });
  add('groove', 'Groove', 'idle', true, 1.1, 14, { left: 0, right: 0.5 }, grooveClip);
  add('scuff', 'Scuff', 'idle', true, 3.4, 16, { rest: 0, look: 0.56 }, scuffClip);
  add('court', 'Court', 'idle', true, 4, 18, { rest: 0, bow: 0.56 }, courtClip, { wide: true });
  add('heart', 'Heart', 'idle', true, 2.2, 18, { rest: 0, beat: 0.14 }, heartClip);
  add('calm', 'Calm', 'idle', true, 4, 12, { rest: 0, nod: 0.62 }, calmClip);
  add('wait', 'Wait', 'idle', true, 3, 20, { rest: 0, tap: 0.1 }, waitClip);
  add('point', 'Point', 'idle', true, 3.2, 16, { rest: 0, there: 0.36 }, pointClip);
  add('line', 'Line', 'idle', true, 2.6, 14, { rest: 0, up: 0.25, back: 0.75 }, lineClip, { wide: true });
  add('fuse', 'Fuse', 'idle', true, 1.9, 18, { rest: 0, paw: 0.32 }, fuseClip);
  add('roar', 'Roar', 'idle', true, 3.6, 18, { rest: 0, roar: 0.36 }, roarClip, { wide: true });
  add('web', 'Web', 'idle', true, 2.8, 14, { rest: 0, up: 0.25, down: 0.75 }, webClip, { wide: true });
  add('heel', 'Heel', 'idle', true, 2.4, 18, { rest: 0, heel: 0.48 }, heelClip);
  add('tease', 'Tease', 'idle', true, 1.1, 14, { left: 0, right: 0.5 }, teaseClip);
  add('sprint', 'Sprint', 'sprint', true, cycle / 282, 16, STEPS, sprint, { gait: true });
  add('dribble', 'Dribble', 'dribble', true, cycle / 190, 16, STEPS, dribble, { gait: true, spread: true });
  add('shoot', 'Shoot', 'shoot', false, 0.72, 24, { load: 0.1, plant: 0.35, strike: 0.5, follow: 0.73, reset: 1 }, shootClip, { lands: 0.84, spread: true });
  add('punch', 'Punch', 'punch', false, 0.36, 12, { wind: 0, cock: 0.082, drive: 0.115, reach: 0.218, contact: 0.25, hold: 0.5, recover: 1 }, punchClip, { wide: true, hits: [0.25, 0.667] });
  add('jog', 'Jog', 'sprint', true, cycle / 110, 16, STEPS, jog, { gait: true, extra: true });
  add('windup', 'Wind up on the run', 'shoot', true, cycle / 133, 16, STEPS, windup, { gait: true, extra: true, spread: true });
  add('charged', 'Shot held', 'shoot', true, 0.25, 8, {}, chargedClip, { extra: true, spread: true });
  add('pass', 'Pass', 'shoot', false, 0.16, 8, { strike: 0, follow: 0.5, reset: 1 }, passClip, { lands: 0.7, extra: true, spread: true });
  add('throw', 'Throw', 'throw', false, 0.2, 8, { back: 0, release: 0.35, through: 0.7 }, throwClip, { extra: true });
  const more = { jump: ['Jump', false, 0.6, 6], slide: ['Slide', false, 0.46, 1], down: ['Down', false, 0.8, 1], dive: ['Dive', false, 0.5, 1], cheer: ['Cheer', true, 0.7, 8], guard: ['Guard', true, 0.7, 6], feint: ['Elastico', false, 0.42, 8], flick: ['Rainbow', false, 0.6, 8], spin: ['Roulette', false, 0.5, 1], tuck: ['Flip', false, 0.72, 1], hold: ['Hold the ball', false, 1, 1], scared: ['Scared', false, 1, 1] };
  for (const id in more) add(id, more[id][0], id, more[id][1], more[id][2], more[id][3], {}, EXTRA[id], { extra: true });

  const Clips = (Comic.Clips = {
    STRIDE,
    GAIT,
    LIST,
    // The pose of clip `id` at u, on this player. An unknown clip is an idle.
    pose(id, u, who) {
      const c = LIST[id] || (Comic.Gestures && Comic.Gestures.make(id)) || LIST.idle;
      u = c.loop ? u - Math.floor(u) : Math.max(0, Math.min(1, u));
      const size = (who && who.size) || 1;
      return own(c.make(u, who, legs(buildOf(who)) * size), c, (who && who.style) || NONE, u, who && who.id);
    },
    // Which clip this player uses for an action: Oscar's idle is a brace.
    of: (who, id) => (who && who.acts && LIST[who.acts[id]] ? who.acts[id] : id),
  });
  Clips.track = track;
  Clips.keyed = keyed;
})();
