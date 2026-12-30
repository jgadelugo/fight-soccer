'use strict';
// Comic players: the gestures of js/personaart.js on the comic skeleton. A gesture there is four
// points and a lean, made for the round figure; here the same points steer the joints. Each becomes
// a clip that closes, one for every style, so its frames are kept and used again like any other.
//   Gestures.clip(pose, look) → the name of the clip, or null when nobody knows that gesture
//   Gestures.make(name)       → the clip itself; also in the worker, which hears only its name
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const { REF, RAD, pose } = Comic.Rig;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = (k) => k * k * (3 - 2 * k);

  // Drawn by hand already, as somebody's way of waiting: from one moment of it to another and back.
  const DRAWN = { fold: ['wait', 0.3, 0.9] };
  // One hand does it, in front of him: the near arm, and he turns a little so that it shows.
  // Everything else is both arms spread, seen from the front: a raised one is behind the face.
  const FRONT = new Set(['bow', 'point', 'shush', 'nod', 'salute', 'clap', 'scope', 'boo', 'stomp', 'rev']);
  const FIST = new Set(['pump', 'flex', 'roar', 'stomp', 'rocket', 'rev', 'tap', 'hero', 'thumb']);
  const FINGER = new Set(['point', 'one', 'sky', 'bolt']);
  // A hand at the face: the arm itself, as rig.js has it, so that it stays in front of the nose.
  const FACE = { salute: [95, 80, 1.14], scope: [104, 66, 1.18], shush: [62, 22, 1] };
  // SHUSH is a flat hand that says calm down: a finger at the lips, seen from this side, is another finger.
  const SPLAY = new Set(['wide', 'boo', 'shrug', 'wall', 'spider', 'surf', 'plane', 'kneeslide', 'bow']);
  const LOUD = new Set(['pump', 'roar', 'wide', 'shake', 'dance', 'plane', 'kneeslide', 'samba', 'sky', 'boo', 'rocket', 'one', 'bolt', 'surf', 'clap']);
  // b.t runs over this much in one loop, so that these come round as well.
  const SPAN = { wand: (2 * TAU) / 5, rev: (5 * TAU) / 13 };
  const LOOP = TAU / 3; // two beats of js/personaart.js

  const turn = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
  const L1 = REF.upper;
  const L2 = REF.fore;
  // The arm that puts a hand at (x, y) from its shoulder. The elbow hangs: under a raised hand,
  // behind one that is low.
  function reach(x, y) {
    const all = Math.hypot(x, y);
    const d = clamp(all - 3.5, 7, L1 + L2 - 0.3); // the wrist is short of the hand
    const way = Math.atan2(x, y);
    const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const b = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    const s = x < 0 && y < 0 ? -1 : 1;
    return [(way - s * a) / RAD, (s * b) / RAD, 1];
  }
  // q: { fa, fb, ha, hb, lean, bob } of the round figure.
  function convert(id, q) {
    const front = FRONT.has(id);
    const world = (p) => {
      const w = turn(p, q.lean);
      return [w[0], w[1] + q.bob];
    };
    const [fa, fb] = [world(q.fa), world(q.fb)];
    const hip = world([0, -30]);
    const low = Math.max(0, -(fa[1] + fb[1]) / 2); // both feet off the ground: he goes with them
    const lean = q.lean / RAD;
    // Bent far over, the hips go back, or he would fall on his face.
    const back = Math.max(0, lean - 14) * 0.28;
    const arm = (h, sx) => {
      const v = turn([h[0] - sx, h[1] + 54], (lean * 1.15) * RAD);
      return reach(v[0], v[1] < 0 ? v[1] * 0.92 : v[1]);
    };
    const A = arm(q.ha, front ? -2 : -7);
    const B = FACE[id] || arm(id === 'nod' || id === 'clap' ? [q.hb[0], q.hb[1] + 6] : q.hb, front ? 2 : 7);
    // He stands over his feet: the round figure moves them under its hips as it leans.
    const foot = (p) => {
      const up = Math.max(0, -p[1] - 1);
      return [(p[0] - hip[0]) * 1.35, Math.min(0, p[1]), clamp(up * (p[0] < hip[0] ? 3.2 : 0.8), 0, 80), 0];
    };
    const hand = FINGER.has(id) ? 'point' : FIST.has(id) ? 'fist' : SPLAY.has(id) ? 'splay' : 'open';
    const o = pose({
      hip: [-back, -41.5 + q.bob * (q.bob > 0 ? 1.4 : 1) + Math.min(0, -low * 0.2)],
      lean: lean * 1.15 + 2, nod: lean * 0.35, hair: clamp(-q.bob * 2, -8, 12),
      twist: front ? 0.15 : 1, turn: front ? 0.4 : 0.9,
      footN: foot(fa), footF: foot(fb),
      armN: front ? B : A, armF: front ? A : B,
      handN: hand, handF: hand === 'point' && (front || id === 'bolt') ? 'fist' : front && hand !== 'fist' ? 'open' : hand,
      face: LOUD.has(id) ? 'react' : 'set',
    });
    if (id === 'shush') Object.assign(o, { armN: [62 + 9 * q.lean / 0.08, 22, 1], handN: 'splay' });
    if (id === 'one' || id === 'bolt') [o.handN, o.handF] = ['fist', 'point']; // the hand that is up
    if (id === 'scorpion') {
      // The heel comes up over his back.
      const up = clamp((-q.fa[1] - 34) / 14, 0, 1);
      Object.assign(o, { hip: [3, -44], lean: 26 + 14 * up, nod: 8, footN: [-22 - 4 * up, -34 - 30 * up, 95 + 60 * up, 0], footF: [2, 0, 0, 0], armN: [-88 - 20 * up, 30, 1], armF: [70, 18, 0.9], handN: 'splay', handF: 'splay' });
    }
    return o;
  }

  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const NAME = /^g:([a-z]+):([a-z]+)$/;
  function make(name) {
    const L = Comic.Clips.LIST;
    if (L[name]) return L[name];
    const A = FS.PersonaArt;
    const m = NAME.exec(name);
    if (!m || !A || !A.at || !has(A.POSES, m[1]) || !has(A.STYLES, m[2])) return null;
    const id = m[1];
    const s = A.STYLES[m[2]];
    const span = SPAN[id] || LOOP;
    const secs = span / s.v;
    const beat = (u) => {
      const w = Math.sin(TAU * 2 * u);
      return { k: clamp(w * s.sharp, -1, 1) * s.amp, e: u < 0.2 ? ease(u / 0.2) : u < 0.8 ? 1 : ease((1 - u) / 0.2), hop: Math.abs(w) * s.hop, shake: s.shake * Math.sin(TAU * 10 * u), t: u * span };
    };
    const own = DRAWN[id];
    return (L[name] = {
      id: name, label: id, action: 'cheer', loop: true, secs, frames: clamp(Math.round(secs * 14), 16, 36), marks: {}, extra: true,
      make: own ? (u, who, S) => L[own[0]].make(own[1] + ((own[2] - own[1]) * (1 - Math.cos(TAU * u))) / 2, who, S) : (u) => convert(id, Object.assign({ fa: [-5, 0], fb: [5, 0], ha: [-9, -33], hb: [9, -33], lean: 0, bob: 0 }, A.at(id, beat(u)))),
    });
  }
  Comic.Gestures = {
    make,
    clip(id, look) {
      const A = FS.PersonaArt;
      if (!A || !has(A.POSES, id)) return null;
      const style = look && FS.Persona ? FS.Persona.of(look).style : '';
      const c = make('g:' + id + ':' + (has(A.STYLES, style) ? style : 'smooth'));
      return c && c.id;
    },
  };
})();
