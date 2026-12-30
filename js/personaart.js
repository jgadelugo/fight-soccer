'use strict';
// Fight Soccer — Rookie careers: the gestures of js/persona.js, made of the same limbs as
// figure() in js/render.js (about 83 tall, feet at 0, facing +x). Each pose loops over f.t
// seconds, at the pace of whoever makes it. Asked for less movement, it is one still picture.
//   PersonaArt.POSES[id](f) → { fa, fb, ha, hb, lean, bob }
// fa, fb are the feet, ha the far hand, hb the near one.
(function () {
  const FS = window.FS;
  const A = (FS.PersonaArt = {});
  const has = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const ease = (k) => k * k * (3 - 2 * k);

  // The five ways a gesture moves. v: pace. amp: how big. hop: how high on every beat.
  const STYLES = {
    bouncy: { v: 1.1, amp: 1, hop: 4.5, sharp: 1, shake: 0 },
    snappy: { v: 1.35, amp: 1, hop: 1.5, sharp: 2.4, shake: 0 },
    smooth: { v: 0.8, amp: 0.85, hop: 0, sharp: 1, shake: 0 },
    calm: { v: 0.5, amp: 0.45, hop: 0, sharp: 1, shake: 0 },
    wild: { v: 1.5, amp: 1.25, hop: 2.5, sharp: 1.4, shake: 0.03 },
  };
  A.STYLES = STYLES;

  // k: swings between -1 and 1. e: goes out and holds (0 to 1). hop: lift off the ground.
  function beat(f) {
    const who = !f.style && f.look && FS.Persona ? FS.Persona.of(f.look).style : f.style;
    const s = has(STYLES, who) ? STYLES[who] : STYLES.smooth;
    if (FS.PowerArt && FS.PowerArt.silent()) return { k: s.amp, e: 1, hop: 0, shake: 0, t: 0 };
    const t = (Number(f.t) || 0) * s.v + (Number(f.seed) || 0) * 0.13;
    const c = (((t / 2) % 1) + 1) % 1;
    return {
      k: clamp(Math.sin(t * 6) * s.sharp, -1, 1) * s.amp,
      e: c < 0.2 ? ease(c / 0.2) : c < 0.8 ? 1 : ease((1 - c) / 0.2),
      hop: Math.abs(Math.sin(t * 6)) * s.hop,
      shake: s.shake ? Math.sin(t * 31) * s.shake : 0,
      t,
    };
  }

  // Feet that stay on the ground under the hips while the body tips forward or back.
  // apart: from the middle to each foot.
  function stand(lean, apart, bob) {
    const hip = 30 * Math.sin(lean);
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    const foot = (x) => [x * c - (bob || 0) * s, -x * s - (bob || 0) * c];
    return { fa: foot(hip - apart), fb: foot(hip + apart) };
  }
  const pose = (ha, hb, lean, apart, bob) => Object.assign({ ha, hb, lean: lean || 0, bob: bob || 0 }, stand(lean || 0, apart === undefined ? 6 : apart, bob || 0));

  const HIP = [-12, -37]; // the far hand on his hip
  const GESTURES = {
    // A deep bow, one arm across and the other flung out behind.
    bow: (b) => pose(mix([-13, -40], [-25, -58], b.e), mix([13, -40], [13, -33], b.e), 0.12 + 0.55 * b.e, 6),
    // Hand to the brim, then the hat comes off with a flourish.
    tiphat: (b) => pose(HIP, mix([12, -80], [27, -71], b.e), 0.02 + 0.16 * b.e, 6, b.e * 1.5),
    // "You!" A long arm at the runner.
    point: (b) => pose(HIP, [29 + 2.5 * b.k, -59 - b.k], 0.1 + 0.03 * b.k, 9, -b.hop * 0.4),
    // Fist high, then pulled hard down.
    pump: (b) => {
      const down = b.k > 0 ? 1 : 0;
      const p = pose([-15, -42], down ? [13, -45] : [18, -76], down ? 0.16 : -0.04, 8, down * 3);
      p.fb = [p.fb[0], p.fb[1] - (down ? 0 : 9)];
      return p;
    },
    // Fists low and wide, everything squeezed.
    flex: (b) => pose([-22, -43 + 3 * b.k], [22, -43 + 3 * b.k], 0.08 + b.shake, 13, 3 + 2.5 * b.k),
    // One finger to the lips.
    shush: (b) => pose([-11, -36], [14.5, -65], 0.08 + 0.04 * b.k, 6),
    // Arms as wide as they go.
    wide: (b) => pose([-28, -63 - 3 * b.k], [29, -63 - 3 * b.k], -0.1, 11, -b.hop),
    // Beating his chest.
    roar: (b) => pose(b.k > 0 ? [-22, -44] : [-22, -72], b.k > 0 ? [7, -47] : [24, -68], -0.09 + b.shake, 13, b.k > 0 ? 2 : 0),
    // Fingertips together, and a small nod.
    nod: (b) => pose([16, -44], [18, -49], 0.01 + 0.11 * Math.max(0, b.k), 7),
    // Arms folded, chin up, feet wide.
    fold: (b) => pose([14, -57], [-10, -55], -0.11 + 0.02 * b.k, 11),
    wave: (b) => pose([-9, -35], [25 + 5 * b.k, -77], 0.03, 6),
    // A hand behind the head and a little wave: oops.
    sheepish: (b) => pose([-14, -76], [20 + 2 * b.k, -52 - 6 * Math.max(0, b.k)], -0.09 + 0.03 * b.k, 2.5, 1.5),
    dance: (b) => {
      const p = pose([-19, -62 + 15 * b.k], [19, -62 - 15 * b.k], 0.13 * b.k, 9, -b.hop);
      p.fa = [p.fa[0], p.fa[1] - 9 * Math.max(0, b.k)];
      p.fb = [p.fb[0], p.fb[1] - 9 * Math.max(0, -b.k)];
      return p;
    },
    // Aeroplane: arms out, banking, one foot in the air.
    plane: (b) => {
      const p = pose([-29, -54 - 11 * b.k], [29, -54 + 11 * b.k], 0.2, 5, -b.hop);
      p.fa = [-21, -11];
      return p;
    },
    // Two knocks on the cage.
    tap: (b) => pose(HIP, [b.k > 0 ? 30 : 21, -57], b.k > 0 ? 0.17 : 0.09, 9),
    // Down on both knees, sliding, arms in a V.
    kneeslide: (b) => ({ ha: [-25, -72 - 2 * b.k], hb: [25, -72 - 2 * b.k], lean: -0.2, bob: 13, fa: [-23, -16], fb: [-10, -13] }),
    shrug: (b) => pose([-23, -48 - 7 * b.e], [23, -48 - 7 * b.e], 0.07 * b.k * b.e, 6, -2 * b.e),
    // Stamping, fists clenched.
    stomp: (b) => {
      const p = pose([-15, -32], [15, -32], 0.17, 8, b.k > 0 ? 0 : 2);
      p.fb = [p.fb[0] + 3, p.fb[1] - 13 * Math.max(0, b.k)];
      return p;
    },
    salute: (b) => pose([-7, -31], mix([13, -70], [13, -76], b.e), -0.03, 3),
    clap: (b) => {
      const gap = 6 * Math.max(0, b.k);
      return pose([19 - gap * 0.3, -52 + gap], [20 + gap * 0.3, -55 - gap], 0.07, 6, -b.hop * 0.5);
    },
    // One finger to the sky.
    one: (b) => pose([-9, -33], [25, -83 - b.k], -0.04, 7),
    // A kiss off the fingers to the crowd.
    kiss: (b) => pose([-13, -38], mix([14, -65], [29, -73], b.e), -0.02 - 0.08 * b.e, 6),
    // Drawing circles with a wand.
    wand: (b) => pose([-18, -54], [22 + 7 * Math.cos(b.t * 5), -65 + 7 * Math.sin(b.t * 5)], 0.05, 8),
    // Head down, the back heel flicked up over it.
    scorpion: (b) => {
      const p = pose([15, -37], [23, -41], 0.55 + 0.08 * b.e, 2, 0);
      p.fa = [-26 + 2 * b.k, -34 - 14 * b.e];
      return p;
    },
    shake: (b) => pose([-18 + 2 * b.k, -66 - 6 * b.k], [19 + 2 * b.k, -66 + 6 * b.k], -0.05 + b.shake, 10, -b.hop),
    thumb: (b) => pose([-9, -33], [22, -54 - 1.5 * b.k], 0.03, 6),
    // Eight arms: well, two that never stop.
    spider: (b) => pose([-25, -54 + 17 * b.k], [25, -54 - 17 * b.k], 0.04 * b.k, 14, 4),
    // Setting the crown straight.
    crown: (b) => pose([-12, -84 - b.e], [20, -84 - b.e], -0.06, 6, -b.hop * 0.3),
    rocket: (b) => {
      const p = pose([-14, -36], mix([15, -50], [22, -91], b.e), -0.05, 7, (1 - b.e) * 5);
      p.fb = [p.fb[0] + 2, p.fb[1] - 10 * b.e];
      return p;
    },
    // Both arms out, wriggling like a ghost.
    boo: (b) => pose([23, -53 - 6 * b.k], [29, -62 + 6 * b.k], 0.2 + b.shake, 7, -2 - 2 * b.k),
    // Running on the spot.
    rev: (b) => {
      const s = Math.sin(b.t * 13);
      const p = pose([-s * 12, -42 - Math.abs(s) * 4], [s * 14, -44 - Math.abs(s) * 4], 0.14, 5, -b.hop);
      p.fa = [s * 11, -Math.max(0, s) * 14];
      p.fb = [-s * 11, -Math.max(0, -s) * 14];
      return p;
    },
    // Both fingers to the sky, feet together.
    sky: (b) => pose([-18, -85 - b.e], [23, -86 - b.e], -0.07, 2.5),
    surf: (b) => pose([-24, -50 - 8 * b.k], [25, -60 + 8 * b.k], 0.1 * b.k, 13, 3),
    // Arms swept back, ready for take off.
    jet: (b) => {
      const p = pose([-26, -41 + 2 * b.k], [-21, -36 - 2 * b.k], 0.34, 9, 2);
      p.fa = [p.fa[0] - 5, p.fa[1]];
      return p;
    },
    samba: (b) => {
      const p = pose([-23, -60 - 8 * b.k], [23, -60 + 8 * b.k], 0.1 * b.k, 7, -b.hop);
      p.fa = [p.fa[0] - 2 * b.k, p.fa[1] - 6 * Math.max(0, b.k)];
      p.fb = [p.fb[0] - 2 * b.k, p.fb[1] - 6 * Math.max(0, -b.k)];
      return p;
    },
    // Hand over the eyes, looking for the next one.
    scope: (b) => pose(HIP, [18 + 2 * b.k, -76], 0.14, 10, 1),
    // The last man: low, wide, nothing gets by.
    wall: (b) => pose([-26, -50 - b.k], [27, -50 - b.k], 0.03, 16, 5),
    // Lands the jump with his chest out and arms stiff.
    hero: (b) => pose([-24, -34], [24, -34], -0.14, 15, -10 * Math.max(0, 1 - b.e * 1.4)),
    // One hand to the sky, one to the ground: lightning.
    bolt: (b) => pose([-24, -37 + 3 * b.k], [25, -84 - 3 * b.k], -0.05 + b.shake, 13),
  };

  A.POSES = {};
  for (const id of Object.keys(GESTURES)) A.POSES[id] = (f) => GESTURES[id](beat(f));
  // The same with a beat that somebody else keeps: js/comic/gestures.js.
  A.at = (id, b) => GESTURES[id](b);

  // What a gesture is called where one is picked.
  A.NAMES = { bow: 'TAKE A BOW', wide: 'ARMS WIDE', dance: 'DANCE', shrug: 'BIG SHRUG', roar: 'BIG ROAR', pump: 'FIST PUMP', one: 'ONE FINGER', nod: 'COOL NOD', clap: 'CLAP ALL', point: 'POINT', shake: 'SHAKE FISTS', stomp: 'STOMP', thumb: 'THUMB UP' };
})();
