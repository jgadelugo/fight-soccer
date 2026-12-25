'use strict';
// Fight Soccer — core: shared namespace, math helpers, projection, input.
(function () {
  const FS = (window.FS = window.FS || {});

  FS.W = 1280;
  FS.H = 720;
  // World units. x runs goal to goal, y is depth (0 = far wall), z is height.
  // The goal is 140 wide, in the middle of the goal line.
  // This is the usual size. FS.setPitch makes it bigger when more people play.
  FS.PITCH = { size: 1, w: 1250, h: 568, goalY0: 214, goalY1: 354, goalH: 100, goalDepth: 50 };
  FS.TAU = Math.PI * 2;

  FS.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  FS.lerp = (a, b, t) => a + (b - a) * t;
  FS.rand = (a, b) => (a === undefined ? Math.random() : b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  FS.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  FS.easeOutBack = (t) => {
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  };
  FS.easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  // Small seeded generator so the street backdrops look the same every time.
  FS.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Side-on arcade camera: the far touchline is narrower and higher on screen.
  const FAR_Y = 318;
  const NEAR_Y = 650;
  const FAR_S = 0.76;
  // The pitch always fills the same 1100-wide strip of the screen, so a bigger
  // pitch means everything on it is drawn a little smaller.
  let ZOOM = 1100 / FS.PITCH.w;
  // flip: this screen shows the pitch mirrored, so the team that plays towards
  // the left goal is seen shooting right. Only the picture and this screen's
  // stick change (js/main.js sets it every frame); the match itself never does.
  FS.VIEW = { farY: FAR_Y, nearY: NEAR_Y, farS: FAR_S, zoom: ZOOM, flip: false };

  // How big the pitch is for this many people: a step more for every two.
  const SIZES = [1, 1.08, 1.15, 1.2];
  FS.pitchFor = (people) => SIZES[clampInt(Math.ceil(people / 2) - 1, 0, SIZES.length - 1)];
  function clampInt(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  // The server runs several matches side by side, each with a pitch of its own,
  // so whatever works on a match first says which size it is (m.size). The goals
  // stay the same. FS.onPitch: a file that keeps its own copy of the size.
  const copies = [];
  FS.onPitch = function (fn) {
    copies.push(fn);
    fn(FS.PITCH.w, FS.PITCH.h);
  };
  FS.setPitch = function (size) {
    const P = FS.PITCH;
    if (P.size === size) return;
    P.size = size;
    P.w = Math.round(1250 * size);
    P.h = Math.round((568 * size) / 2) * 2;
    P.goalY0 = P.h / 2 - 70;
    P.goalY1 = P.h / 2 + 70;
    FS.VIEW.zoom = ZOOM = 1100 / P.w;
    for (const fn of copies) fn(P.w, P.h);
  };
  FS.project = function (x, y, z) {
    const t = y / FS.PITCH.h;
    const s = (FAR_S + (1 - FAR_S) * t) * ZOOM;
    return { x: 640 + (x - FS.PITCH.w / 2) * (FS.VIEW.flip ? -s : s), y: FAR_Y + (NEAR_Y - FAR_Y) * t - (z || 0) * s, s };
  };

  // ---------------------------------------------------------------- input
  FS.now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  // When an input event really happened, which is a little before the game sees it.
  FS.stamp = function (e) {
    const now = FS.now();
    return e && e.timeStamp > now - 1000 && e.timeStamp <= now ? e.timeStamp : now;
  };
  const down = new Set();
  const edge = new Set();
  const edgeAt = {}; // when each key went down, for judging taps in a fight
  const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Enter', 'Tab', 'Backspace']);

  window.addEventListener('keydown', (e) => {
    if (PREVENT.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    edge.add(e.code);
    edgeAt[e.code] = FS.stamp(e);
    if (FS.Audio) FS.Audio.unlock();
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  window.addEventListener('pointerdown', () => FS.Audio && FS.Audio.unlock());

  const MAPS = [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], shoot: ['KeyJ'], pass: ['KeyK'], punch: ['KeyL'], jump: ['Space'], sprint: ['ShiftLeft'] },
    {
      up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
      shoot: ['Comma', 'Numpad1'], pass: ['Period', 'Numpad2'], punch: ['Slash', 'Numpad3'],
      jump: ['ShiftRight', 'Numpad0'], sprint: ['Enter', 'NumpadEnter'],
    },
  ];
  const ARROWS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

  // aim: where the shot points along the goal, -1 (far post) to 1 (near post), when
  // a thumb or an analog stick says so; null means the up/down keys slide it.
  // seen: only for an online joiner, how full their screen showed the power bar.
  function blank() {
    return { aim: null, seen: undefined, mx: 0, my: 0, shoot: false, pass: false, punch: false, jump: false, sprint: false, shootP: false, passP: false, punchP: false, jumpP: false, tapAt: 0, lead: 0, src: 'key' };
  }
  const any = (codes, set) => codes.some((c) => set.has(c));
  const padPrev = [{}, {}];

  function readPad(i) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const g = navigator.getGamepads()[i];
    if (!g || !g.connected) return null;
    const b = (n) => !!(g.buttons[n] && g.buttons[n].pressed);
    let x = g.axes[0] || 0;
    let y = g.axes[1] || 0;
    if (Math.hypot(x, y) < 0.3) x = y = 0;
    const aim = b(12) || b(13) ? null : FS.clamp(y * 1.1, -1, 1); // the d-pad aims like keys
    if (b(14)) x = -1;
    if (b(15)) x = 1;
    if (b(12)) y = -1;
    if (b(13)) y = 1;
    return { x, y, aim, shoot: b(2), pass: b(3), punch: b(1), jump: b(0), sprint: b(5) || b(7), start: b(9) };
  }

  // One colour for each person in a family match (server/PROTOCOL.md). The first two are the old player 1 and 2.
  FS.SEAT_COLS = ['#ffe600', '#19e6ff', '#ff5ad1', '#7cff4f', '#ff8a1f', '#b18cff', '#ffffff', '#ff4b4b'];
  FS.ROOM_V = 8; // bump when the messages in server/PROTOCOL.md change

  const Input = (FS.Input = {
    blank,
    p: [blank(), blank()],
    solo: true, // one human: arrow keys also move player 1
    remote: null, // online host: player 2's controls arrive over the network (js/net.js)
    menu: { up: false, down: false, left: false, right: false, ok: false, back: false, pause: false, mute: false, quit: false },
    hasPad: [false, false],
  });

  // ---- tap timing. Screens and touch panels run late, each by its own amount,
  // so the game learns how late every device's taps are and takes that off.
  const FIX_START = { touch: 0.045, key: 0.02, pad: 0.025 };
  const FIX_MIN = -0.02;
  const FIX_MAX = 0.13;
  const FIX_KEY = 'fightSoccerTapFix';
  let fixes = null;
  const fixName = (i) => Input.p[i].src + i;
  function loadFixes() {
    if (fixes) return fixes;
    fixes = {};
    try {
      const o = JSON.parse(window.localStorage.getItem(FIX_KEY)) || {};
      for (const k in o) if (Number.isFinite(o[k])) fixes[k] = FS.clamp(o[k], FIX_MIN, FIX_MAX);
    } catch (err) {
      // no storage here: start fresh each time
    }
    return fixes;
  }
  // Seconds to take off this player's taps.
  Input.tapFix = function (i) {
    const v = loadFixes()[fixName(i)];
    return v === undefined ? FIX_START[Input.p[i].src] : v;
  };
  // off: how late the uncorrected tap was against the middle of the zone.
  Input.learnTap = function (i, off) {
    if (Math.abs(off) > 0.18) return; // a wild tap says nothing about the device
    const v = Input.tapFix(i);
    fixes[fixName(i)] = FS.clamp(v + (off - v) * 0.12, FIX_MIN, FIX_MAX);
    try {
      window.localStorage.setItem(FIX_KEY, JSON.stringify(fixes));
    } catch (err) {
      // not saved: fine
    }
  };

  // Called once per rendered frame. simAt: the clock time the match has been
  // played up to, so a tap can be placed exactly between two steps. "P" flags are press edges and pile up
  // until the simulation consumes them with clearEdges().
  Input.poll = function (simAt) {
    const M = Input.menu;
    // Remember the first press the match has not seen yet.
    const pressed = (s, at, src) => {
      if (s.tapAt) return;
      s.tapAt = at;
      s.src = src;
      s.lead = simAt === undefined ? 0 : FS.clamp((at - simAt) / 1000, 0, 0.12);
    };
    for (let i = 0; i < 2; i++) {
      const m = MAPS[i];
      const s = Input.p[i];
      const far = Input.remote;
      if (i === 1 && far) {
        s.mx = far.mx;
        s.my = far.my;
        s.sprint = far.sprint;
        s.aim = far.aim;
        s.seen = far.charge;
        for (const k of ['shoot', 'pass', 'punch', 'jump']) {
          s[k] = far[k];
          if (far.edge[k]) {
            s[k + 'P'] = true;
            far.edge[k] = false;
          }
        }
        Input.hasPad[1] = false;
        continue;
      }
      s.aim = null;
      s.seen = undefined;
      let mx = 0;
      let my = 0;
      const solo = i === 0 && Input.solo;
      if (any(m.left, down) || (solo && down.has(ARROWS.left))) mx -= 1;
      if (any(m.right, down) || (solo && down.has(ARROWS.right))) mx += 1;
      if (any(m.up, down) || (solo && down.has(ARROWS.up))) my -= 1;
      if (any(m.down, down) || (solo && down.has(ARROWS.down))) my += 1;
      s.shoot = any(m.shoot, down);
      s.pass = any(m.pass, down);
      s.punch = any(m.punch, down);
      s.jump = any(m.jump, down);
      s.sprint = any(m.sprint, down);
      s.shootP = s.shootP || any(m.shoot, edge);
      s.passP = s.passP || any(m.pass, edge);
      s.punchP = s.punchP || any(m.punch, edge);
      s.jumpP = s.jumpP || any(m.jump, edge);
      for (const k of ['shoot', 'pass', 'punch', 'jump']) for (const c of m[k]) if (edge.has(c)) pressed(s, edgeAt[c], 'key');

      const pad = readPad(i);
      Input.hasPad[i] = !!pad;
      if (pad) {
        const prev = padPrev[i];
        if (pad.x || pad.y) {
          mx = pad.x;
          my = pad.y;
        }
        for (const k of ['shoot', 'pass', 'punch', 'jump']) {
          if (pad[k]) {
            s[k] = true;
            if (!prev[k]) {
              s[k + 'P'] = true;
              pressed(s, FS.now(), 'pad');
            }
          }
        }
        if (pad.sprint) s.sprint = true;
        if (pad.shoot || prev.shoot) s.aim = pad.aim;
        if (i === 0) {
          const dx = pad.x > 0.5 ? 1 : pad.x < -0.5 ? -1 : 0;
          const dy = pad.y > 0.5 ? 1 : pad.y < -0.5 ? -1 : 0;
          if (dx !== prev.dx) {
            if (dx > 0) M.right = true;
            if (dx < 0) M.left = true;
          }
          if (dy !== prev.dy) {
            if (dy > 0) M.down = true;
            if (dy < 0) M.up = true;
          }
          if (pad.jump && !prev.jump) M.ok = true;
          if (pad.punch && !prev.punch) M.back = true;
          if (pad.start && !prev.start) M.pause = true;
          pad.dx = dx;
          pad.dy = dy;
        }
        padPrev[i] = pad;
      }
      const T = FS.Touch;
      if (i === 0 && T && T.on) {
        // The shooting thumb aims, so the stick only moves. It keeps its last
        // value after the thumb lifts, for the frame that takes the shot.
        if (any(m.shoot, edge)) T.aim = null;
        if (T.aim !== null) s.aim = T.aim;
        if (T.mx || T.my) {
          mx = T.mx;
          my = T.my;
        }
        if (T.sprint) s.sprint = true;
        for (const k of ['shoot', 'pass', 'punch', 'jump']) {
          if (T.held[k]) s[k] = true;
          if (T.edge[k]) {
            s[k + 'P'] = true;
            T.edge[k] = false;
            pressed(s, T.at || FS.now(), 'touch');
          }
        }
      }
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      s.mx = FS.VIEW.flip ? -mx : mx; // on a mirrored screen, left is right
      s.my = my;
    }
    M.up = M.up || edge.has('ArrowUp') || edge.has('KeyW');
    M.down = M.down || edge.has('ArrowDown') || edge.has('KeyS');
    M.left = M.left || edge.has('ArrowLeft') || edge.has('KeyA');
    M.right = M.right || edge.has('ArrowRight') || edge.has('KeyD');
    M.ok = M.ok || edge.has('Enter') || edge.has('Space') || edge.has('KeyJ');
    M.back = M.back || edge.has('Escape') || edge.has('Backspace');
    M.pause = M.pause || edge.has('KeyP') || edge.has('Escape');
    M.mute = M.mute || edge.has('KeyM');
    M.quit = M.quit || edge.has('KeyQ');
    edge.clear();
  };

  Input.clearEdges = function () {
    for (const s of Input.p) {
      s.shootP = s.passP = s.punchP = s.jumpP = false;
      s.tapAt = s.lead = 0;
    }
    const M = Input.menu;
    for (const k in M) M[k] = false;
  };
})();
