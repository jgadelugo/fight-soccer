'use strict';
// The trial match: Rio, the real match engine, with Pipoca and Oscar Alba against Chipi. It goes
// straight into play, has a panel for comparing the drawings, and never reaches the menus, a real
// save or another device. In the address: art=old|new draw=live|cached kits=swap|0-5,0-5 speed=0.25
// auto (the computer plays both sides) scene=rio (a still) generic (everybody new) seed=7 panel
(function () {
  const FS = window.FS;
  const App = FS.App;
  const Comic = FS.Comic;
  const Clock = window.ComicClock;
  const ask = new URLSearchParams(location.search);
  const LOOKS = {
    pipoca: { n: 'Pipoca', skin: 2, hair: 'mohawk', hc: '#f5e642' },
    oscar: { n: 'Oscar Alba', skin: 2, hair: 'mane', hc: '#2a1a0e' },
    chipi: { n: 'Chipi', skin: 1, hair: 'buns', hc: '#2b1a0e' },
    magic: { n: 'Magic Juan', skin: 2, hair: 'tophat', hc: '#17100a' },
    migue: { n: 'Migueldinho', skin: 2, hair: 'band', hc: '#17100a' },
    caroloca: { n: 'Caroloca', skin: 1, hair: 'long', hc: '#7a3b1d' },
    rainha: { n: 'A Rainha', skin: 3, hair: 'pony', hc: '#17100a' },
    josedelu: { n: 'Josedelu', skin: 1, hair: 'quiff', hc: '#2a1a0c', beard: '#3a2414' },
    juancho: { n: 'Juancho', skin: 2, hair: 'short', hc: '#17100a', beard: '#17100a' },
    bicho: { n: 'El Bicho', skin: 1, hair: 'quiff', hc: '#17100a' },
    dinho: { n: 'Dinho', skin: 3, hair: 'tail', hc: '#17100a' },
    pulga: { n: 'La Pulga', skin: 0, hair: 'short', hc: '#6b3f1d', beard: '#8a5426' },
    rei: { n: 'O Rei', skin: 5, hair: 'short', hc: '#120c06' },
    diez: { n: 'El Diez', skin: 1, hair: 'curls', hc: '#17100a' },
    zizou: { n: 'Zizou', skin: 1, hair: 'ring', hc: '#2a1a0c' },
    kyky: { n: 'Kyky', skin: 4, hair: 'short', hc: '#0f0b08' },
    becks: { n: 'Becks', skin: 0, hair: 'mohawk', hc: '#d9b45a' },
    capitano: { n: 'Il Capitano', skin: 0, hair: 'long', hc: '#2b1a0e' },
    bala: { n: 'Hombre Bala', skin: 3, hair: 'bald', hc: '#111111' },
    tarzan: { n: 'Tarzán', skin: 1, hair: 'curls', hc: '#4a2c14' },
    arana: { n: 'Black Spider', skin: 0, hair: 'cap', hc: '#15151c' },
    loco: { n: 'El Loco', skin: 3, hair: 'curls', hc: '#17100a', stache: true },
    dibu: { n: 'Dibu', skin: 1, hair: 'short', hc: '#2a1a0c', beard: '#3a2414' },
  };
  const NUM = { oscar: 3, chipi: 12, pipoca: 10, magic: 8, migue: 21, caroloca: 11, rainha: 14, josedelu: 9, juancho: 4, bicho: 7, dinho: 80, pulga: 10, rei: 10, diez: 10, zizou: 5, kyky: 9, becks: 23, capitano: 3, bala: 6, tarzan: 5, arana: 1, loco: 22, dibu: 23 };
  // Who stands where: player 0 to 7 of the match, 0 and 4 are the keepers. Only the looks and names change, not a single number
  // the engine plays with.
  const LINES = [
    ['Newest', { 0: 'arana', 1: 'capitano', 2: 'kyky', 3: 'becks', 4: 'loco', 5: 'bala', 6: 'tarzan', 7: 'zizou' }],
    ['First six', { 1: 'oscar', 2: 'pipoca', 3: 'migue', 5: 'magic', 6: 'chipi', 7: 'caroloca' }],
    ['Mixed', { 0: 'dibu', 1: 'tarzan', 2: 'rei', 3: 'pulga', 4: 'arana', 5: 'bicho', 6: 'kyky', 7: 'rainha' }],
  ];
  let line = LINES[Number(ask.get('team'))] ? Number(ask.get('team')) : 0;
  let CAST = LINES[line][1];
  const Host = (window.ComicHost = { LOOKS, scenes: {}, times: { draw: [] } });

  // ---- shirts
  const PLAIN = FS.TEAMS.map((t) => ({ c1: t.c1, c2: t.c2, shorts: t.shorts, socks: t.socks, gk: t.gk, stripes: !!t.stripes }));
  const KITS = [[0, 1, 'HOME'], [1, 0, 'SWAPPED'], [2, 4, 'PARIS v TOKYO'], [3, 5, 'LAGOS v BROOKLYN'], [0, 2, 'RIO v PARIS']];
  let kits = 0;
  function dress(m) {
    m.teams.forEach((t, i) => (t.def = Object.assign({}, t.def, PLAIN[KITS[kits][i]])));
  }

  // ---- the match
  function make() {
    const auto = ask.has('auto');
    const m = new FS.Match({ venue: 'rio', teams: [0, 1], humans: auto ? [null, null] : [0, null], difficulty: ask.get('level') || 'normal', duration: 150, replay: !ask.has('noreplay'), ending: 'golden' });
    for (const i in CAST) {
      const p = m.players[i];
      p.look = LOOKS[CAST[i]];
      p.name = p.look.n;
      p.num = NUM[CAST[i]];
    }
    dress(m);
    return m;
  }
  function start() {
    if (ask.has('seed')) Math.random = FS.rng(Number(ask.get('seed')) || 1); // the same match again
    App.enter(make());
    warm();
    if (ask.has('scene')) scene(ask.get('scene') || 'rio');
  }
  // Every way out of the match leads into a new one: there are no menus, saves or friends here.
  App.toTitle = App.startMatch = App.quitMatch = App.kick = start;
  Host.start = start;

  // Draws the likely frames before they are needed.
  function warm() {
    const F = Comic.Frames;
    if (!F || !F.warm || !Comic.Cast) return;
    const m = App.match;
    const list = [];
    const k = App.k * FS.VIEW.zoom * 1.08; // device pixels a unit at the near line
    for (const p of m.players) {
      const who = Comic.Cast.of(p.look);
      if (!who || (who.generic && !Comic.set.generic)) continue;
      const gk = p.role === 'gk';
      list.push({ who, pal: Comic.paletteOf(who, p.look, FS.Render.kitOf(p, m.teams[p.team].def), gk), gk, k });
    }
    F.keep(list.map((q) => q.pal.key)); // the shirts nobody wears any more
    if (F.offThread && !ask.has('noworker')) F.offThread(); // frames are drawn beside the match
    F.warm(list);
  }

  // ---- stills for comparing: everybody put somewhere and the clock stopped.
  Host.scenes.rio = [ // the moment of docs/art/round-2/rio-740x340.png
    [0, 60, 284], [1, 300, 235, { dir: 1 }], [2, 520, 235, { dir: 1, ball: 1, charging: true, charge: 0.6 }], [3, 505, 430],
    [4, 1190, 284, { dir: -1 }], [5, 628, 25], [6, 820, 235, { dir: -1, run: 6.2 }], [7, 595, 480, { dir: -1 }],
  ];
  Host.scenes.dribble = [ // a crowded dribble between two defenders
    [0, 60, 284], [1, 420, 380, { dir: 1, run: 2.5 }], [2, 640, 300, { dir: 1, ball: 1, run: 0.7 }], [3, 700, 120, { run: 2 }],
    [4, 1190, 284, { dir: -1 }], [5, 700, 330, { dir: -1, run: 1 }], [6, 605, 262, { dir: 1, run: 2.2 }], [7, 900, 200, { dir: -1 }],
  ];
  Host.scenes.wall = [ // the same three at the far wall
    [0, 60, 284], [1, 430, 12, { dir: 1 }], [2, 560, 10, { dir: 1, ball: 1, run: 0.8 }], [3, 400, 400],
    [4, 1190, 284, { dir: -1 }], [5, 900, 300, { dir: -1 }], [6, 690, 12, { dir: -1, run: 1.2 }], [7, 800, 450, { dir: -1 }],
  ];
  Host.scenes.punch = [
    [0, 60, 284], [1, 560, 330, { dir: 1, state: 'punch', st: 0.2 }], [2, 420, 180, { run: 1 }], [3, 500, 470],
    [4, 1190, 284, { dir: -1 }], [5, 612, 330, { dir: -1 }], [6, 760, 230, { dir: -1, state: 'punch', st: 0.2 }], [7, 900, 450, { dir: -1 }],
  ];
  function scene(name) {
    const m = App.match;
    const list = Host.scenes[name] || Host.scenes.rio;
    m.phase = 'play';
    m.first = false;
    m.banner = null;
    m.texts = [];
    m.items = [];
    m.clock = 148;
    m.time = 2.4;
    for (const [i, x, y, o] of list) {
      const p = m.players[i];
      Object.assign(p, { x, y, z: 0, vx: 0, vy: 0, state: 'free', st: 0, moving: false, charging: false, charge: 0, anim: 0, seed: i });
      if (!o) continue;
      if (o.dir) p.dir = p.faceX = o.dir;
      if (o.state) Object.assign(p, { state: o.state, st: o.st });
      if (o.run !== undefined) Object.assign(p, { moving: true, anim: o.run, vx: 200 * p.dir });
      if (o.charging) Object.assign(p, { charging: true, charge: o.charge });
      if (o.ball) {
        m.give(p);
        m.ball.x = x + 21 * p.dir;
        m.ball.y = y + 4;
        if (m.teams[0].human !== null) m.teams[0].ctrl = p;
      }
    }
    speed(0);
  }
  Host.scene = scene;

  // ---- how long a picture takes
  const draw = FS.Render.match;
  FS.Render.match = function (ctx, m, o) {
    Comic.count.clear();
    const t = performance.now();
    draw(ctx, m, o);
    const T = Host.times.draw;
    T.push(performance.now() - t);
    if (T.length > 240) T.shift();
    // New frames are made by a worker. Without one, here after the picture, a little at a time, and
    // not while a shot is on its way out.
    if (Comic.Frames && Comic.Frames.pump && Comic.set.on && Comic.set.mode === 'cached') Comic.Frames.pump(m.phase === 'kickoff' || !Clock.speed ? 8 : m.players.some((p) => p.charging || p.state === 'kick' || p.state === 'punch') ? 0 : 3);
  };

  // ---- the panel
  const css = document.createElement('style');
  css.textContent = `
  #cx { position: fixed; z-index: 7; left: calc(env(safe-area-inset-left) + 6px); top: calc(env(safe-area-inset-top) + 6px); font: 700 13px/1.2 Arial, sans-serif; color: #fff; touch-action: manipulation; }
  body.touch #cx { top: calc(env(safe-area-inset-top) + calc(14 * var(--u))); }
  #cx button { min-width: 44px; min-height: 40px; margin: 0; padding: 6px 9px; border: 2px solid rgba(255,255,255,.55); border-radius: 8px; background: rgba(10,10,18,.82); color: #fff; font: inherit; cursor: pointer; touch-action: manipulation; }
  #cx button.on { background: #ffe600; color: #111; border-color: #111; }
  #cx .bar { display: flex; flex-direction: column; gap: 5px; width: 54px; }
  #cx .bar button { padding: 4px 2px; font-size: 11px; }
  #cx .box { display: none; position: absolute; left: 62px; top: 0; width: 292px; max-height: calc(100vh - 24px); overflow: auto; box-sizing: border-box; padding: 10px; border-radius: 10px; background: rgba(12,10,22,.94); border: 2px solid #ffe600; }
  body.touch #cx .box { top: calc(-13 * var(--u)); }
  #cx.open .box { display: block; }
  #cx .row { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 8px; align-items: center; }
  #cx .row > b { width: 100%; font-size: 11px; color: #ffe600; letter-spacing: .04em; }
  #cx pre { margin: 0; font: 11px/1.35 Consolas, monospace; white-space: pre-wrap; }
  #cx a { color: #7fe9ff; }`;
  document.head.appendChild(css);
  const el = document.createElement('div');
  el.id = 'cx';
  el.innerHTML = '<div class="bar"><button data-do="art" id="cxArt"></button><button data-do="open">TRIAL</button></div><div class="box"></div>';
  document.body.appendChild(el);
  const box = el.querySelector('.box');
  // A press on the panel is not a press on the pitch.
  for (const k of ['touchstart', 'pointerdown', 'mousedown']) el.addEventListener(k, (e) => e.stopPropagation());

  const speed = (v) => (Clock.speed = v);
  const ACTS = {
    art: () => (Comic.set.on = !Comic.set.on),
    open: () => el.classList.toggle('open'),
    live: () => (Comic.set.mode = 'live'),
    cached: () => ((Comic.set.mode = 'cached'), warm()),
    sticks: () => (Comic.set.sticks = !Comic.set.sticks),
    blend: () => (Comic.set.blend = !Comic.set.blend),
    generic: () => ((Comic.set.generic = !Comic.set.generic), warm()),
    again: start,
    step: () => ((Clock.speed = 0), (Clock.step = 1000 / 60)),
    kits: () => ((kits = (kits + 1) % KITS.length), dress(App.match), warm()),
  };
  function act(what) {
    const [k, v] = what.split(':');
    if (k === 'speed') speed(Number(v));
    else if (k === 'team') {
      CAST = LINES[(line = Number(v))][1];
      start();
    }
    else if (k === 'kit') {
      kits = Number(v);
      dress(App.match);
      warm();
    } else if (k === 'scene') scene(v);
    else ACTS[k]();
    show();
  }
  Host.act = act;
  const b = (what, text, on) => '<button data-do="' + what + '"' + (on ? ' class="on"' : '') + '>' + text + '</button>';
  function show() {
    const S = Comic.set;
    const art = el.querySelector('#cxArt');
    art.textContent = S.on ? 'NEW ART' : 'OLD ART';
    art.className = S.on ? 'on' : '';
    box.innerHTML =
      '<div class="row"><b>GRAPHICS (1)</b>' + b('art', S.on ? 'New' : 'Original', S.on) + b('generic', 'Everybody', S.generic) + b('sticks', 'Joints', S.sticks) + b('blend', 'Smooth changes', S.blend) + '</div>' +
      '<div class="row"><b>NEW ART IS DRAWN AS (2)</b>' + b('cached', 'Cached sprites', S.mode === 'cached') + b('live', 'Live skeleton', S.mode === 'live') + '</div>' +
      '<div class="row"><b>SPEED (4) · FREEZE (5) · STEP (6)</b>' + [[1, '1×'], [0.5, '½'], [0.25, '¼'], [0.1, '⅒'], [0, '❚❚']].map(([v, t]) => b('speed:' + v, t, Clock.speed === v)).join('') + b('step', '▶❘') + '</div>' +
      '<div class="row"><b>PLAYERS (starts a new match)</b>' + LINES.map((l, i) => b('team:' + i, l[0], line === i)).join('') + '</div>' +
      '<div class="row"><b>KITS (3)</b>' + KITS.map((k, i) => b('kit:' + i, k[2], kits === i)).join('') + '</div>' +
      '<div class="row"><b>STILLS</b>' + Object.keys(Host.scenes).map((k) => b('scene:' + k, k)).join('') + b('again', 'New match') + '</div>' +
      '<div class="row"><a href="inspect">Character and animation inspector</a></div><pre></pre>';
  }
  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-do]');
    if (!t) return;
    act(t.dataset.do);
    t.blur(); // or the space bar would press it again
  });
  window.addEventListener('keydown', (e) => {
    const k = { Digit0: 'open', Digit1: 'art', Digit2: Comic.set.mode === 'live' ? 'cached' : 'live', Digit3: 'kits', Digit5: 'speed:' + (Clock.speed ? 0 : 1), Digit6: 'step' }[e.code];
    if (k && !e.repeat) act(k);
    if (e.code === 'Digit6' && e.repeat) act('step');
    if (e.code === 'Digit4' && !e.repeat) {
      const s = [1, 0.5, 0.25, 0.1];
      act('speed:' + s[(s.indexOf(Clock.speed) + 1) % s.length]);
    }
  });

  const mid = (a, q) => (a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] : 0);
  Host.report = function () {
    const c = Comic.count;
    const f = Comic.Frames && Comic.Frames.stats ? Comic.Frames.stats() : null;
    const n = (v) => v.toFixed(1);
    return {
      gap: [mid(Clock.gaps, 0.5), mid(Clock.gaps, 0.95)].map(n), draw: [mid(Host.times.draw, 0.5), mid(Host.times.draw, 0.95), mid(Host.times.draw, 1)].map(n),
      live: c.live, cached: c.cached, old: c.old, missing: Object.assign({}, c.missing), frames: f,
    };
  };
  let turns = 0;
  Clock.after.push(() => {
    if (++turns % 20 || !el.classList.contains('open')) return;
    const r = Host.report();
    const f = r.frames;
    box.querySelector('pre').textContent = 'picture every ' + r.gap[0] + ' ms (95%: ' + r.gap[1] + ')\nscript for it ' + r.draw[0] + ' ms (95%: ' + r.draw[1] + ', worst ' + r.draw[2] + ')\nplayers: ' + r.live + ' live, ' + r.cached + ' cached, ' + r.old + ' original' + (f ? '\nsprites: ' + f.frames + ', ' + (f.bytes / 1048576).toFixed(1) + ' MB, hits ' + f.hits + ', misses ' + f.misses : '');
  });

  // ---- off we go
  if (ask.get('art') === 'old') Comic.set.on = false;
  if (ask.get('draw')) Comic.set.mode = ask.get('draw') === 'live' ? 'live' : 'cached';
  if (ask.has('generic')) Comic.set.generic = true;
  if (ask.has('noblend')) Comic.set.blend = false;
  if (ask.get('kits') === 'swap') kits = 1;
  else if (KITS[ask.get('kits')]) kits = Number(ask.get('kits'));
  if (ask.has('speed')) speed(Number(ask.get('speed')) || 0);
  if (ask.has('panel')) el.classList.add('open');
  if (ask.has('nopanel')) el.style.display = 'none';
  start();
  show();
})();
