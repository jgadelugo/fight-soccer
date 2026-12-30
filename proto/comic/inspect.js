'use strict';
// The inspector: one character, one action, as slowly as you like. Keys: space play/stop, left and
// right a frame, up and down an action, F turns him round. In the address: who, clip, kit, u, view,
// px (size), stop, bare (no panel).
(function () {
  const FS = window.FS;
  const Comic = FS.Comic;
  const ask = new URLSearchParams(location.search);
  FS.App = FS.App || {}; // the picture tools wait for it
  Comic.set.generic = true; // everybody can be looked at here, drawn for or not
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const side = document.getElementById('side');
  const PEOPLE = {
    pipoca: { label: 'Pipoca', team: 0, look: { n: 'Pipoca', skin: 2, hair: 'mohawk', hc: '#f5e642' } },
    oscar: { label: 'Oscar Alba', team: 0, look: { n: 'Oscar Alba', skin: 2, hair: 'mane', hc: '#2a1a0e' } },
    chipi: { label: 'Chipi', team: 1, look: { n: 'Chipi', skin: 1, hair: 'buns', hc: '#2b1a0e' } },
    magic: { label: 'Magic Juan', team: 2, look: { n: 'Magic Juan', skin: 2, hair: 'tophat', hc: '#17100a' } },
    migue: { label: 'Migueldinho', team: 3, look: { n: 'Migueldinho', skin: 2, hair: 'band', hc: '#17100a' } },
    caroloca: { label: 'Caroloca', team: 1, look: { n: 'Caroloca', skin: 1, hair: 'long', hc: '#7a3b1d' } },
    rainha: { label: 'A Rainha', team: 0, look: { n: 'A Rainha', skin: 3, hair: 'pony', hc: '#17100a' } },
    josedelu: { label: 'Josedelu', team: 1, look: { n: 'Josedelu', skin: 1, hair: 'quiff', hc: '#2a1a0c', beard: '#3a2414' } },
    juancho: { label: 'Juancho', team: 3, look: { n: 'Juancho', skin: 2, hair: 'short', hc: '#17100a', beard: '#17100a' } },
    bicho: { label: 'El Bicho', team: 2, look: { n: 'El Bicho', skin: 1, hair: 'quiff', hc: '#17100a' } },
    dinho: { label: 'Dinho', team: 0, look: { n: 'Dinho', skin: 3, hair: 'tail', hc: '#17100a' } },
    pulga: { label: 'La Pulga', team: 1, look: { n: 'La Pulga', skin: 0, hair: 'short', hc: '#6b3f1d', beard: '#8a5426' } },
    rei: { label: 'O Rei', team: 0, look: { n: 'O Rei', skin: 5, hair: 'short', hc: '#120c06' } },
    diez: { label: 'El Diez', team: 1, look: { n: 'El Diez', skin: 1, hair: 'curls', hc: '#17100a' } },
    zizou: { label: 'Zizou', team: 4, look: { n: 'Zizou', skin: 1, hair: 'ring', hc: '#2a1a0c' } },
    kyky: { label: 'Kyky', team: 2, look: { n: 'Kyky', skin: 4, hair: 'short', hc: '#0f0b08' } },
    becks: { label: 'Becks', team: 4, look: { n: 'Becks', skin: 0, hair: 'mohawk', hc: '#d9b45a' } },
    capitano: { label: 'Il Capitano', team: 1, look: { n: 'Il Capitano', skin: 0, hair: 'long', hc: '#2b1a0e' } },
    bala: { label: 'Hombre Bala', team: 0, look: { n: 'Hombre Bala', skin: 3, hair: 'bald', hc: '#111111' } },
    tarzan: { label: 'Tarzán', team: 3, look: { n: 'Tarzán', skin: 1, hair: 'curls', hc: '#4a2c14' } },
    arana: { label: 'Black Spider', team: 0, look: { n: 'Black Spider', skin: 0, hair: 'cap', hc: '#15151c' } },
    loco: { label: 'El Loco', team: 1, look: { n: 'El Loco', skin: 3, hair: 'curls', hc: '#17100a', stache: true } },
    dibu: { label: 'Dibu', team: 1, look: { n: 'Dibu', skin: 1, hair: 'short', hc: '#2a1a0c', beard: '#3a2414' } },
    trovao: { label: 'Trovão', team: 0, look: FS.TEAMS[0].players[1] },
    zezinho: { label: 'Zezinho', team: 0, look: FS.TEAMS[0].players[3] },
    flaco: { label: 'Flaco', team: 1, look: FS.TEAMS[1].players[3] },
    muralha: { label: 'Muralha', team: 0, look: FS.TEAMS[0].players[0] },
    tanque: { label: 'Tanque', team: 1, look: FS.TEAMS[1].players[1] },
    kiko: { label: 'Kiko', team: 4, look: FS.TEAMS[4].players[2] },
    jet: { label: 'Jet', team: 4, look: FS.TEAMS[4].players[3] },
    custom: { label: 'Custom', team: 2, look: { n: 'Custom', skin: 5, hair: 'mohawk', hc: '#19e6ff' } },
  };
  const S = { who: 'pipoca', kit: -1, clip: 'idle', u: 0, play: !ask.has('stop'), speed: 1, view: 'both', flip: false, joints: false, ground: 'paper', face: '', px: 0 };
  for (const k of ['who', 'clip', 'view', 'ground', 'face']) if (ask.has(k)) S[k] = ask.get(k);
  for (const k of ['kit', 'u', 'speed', 'px']) if (ask.has(k)) S[k] = Number(ask.get(k));
  S.flip = ask.has('flip');
  S.joints = ask.has('joints');
  if (ask.has('bare')) side.style.display = 'none';
  window.Inspect = S;

  const clips = () => Object.values(Comic.Clips.LIST);
  const kitOf = () => FS.TEAMS[S.kit < 0 ? PEOPLE[S.who].team : S.kit];
  const look = () => PEOPLE[S.who].look;

  // The old figure at the same moment, as the match would have asked for it.
  function old(c, id, u) {
    const TAU = Math.PI * 2;
    const f = { look: look(), kit: kitOf(), pose: 'idle', a: 0, t: u * 2.1, seed: 0 };
    if (id === 'sprint' || id === 'dribble') Object.assign(f, { pose: 'run', a: u * TAU });
    else if (id === 'shoot') f.pose = u < 0.45 ? 'charge' : u < 0.95 ? 'kick' : 'idle';
    else if (id === 'punch') Object.assign(f, { pose: 'punch', ext: u * 0.36 > 0.08 && u * 0.36 < 0.27, angry: true });
    else if (id !== 'idle' && id !== 'brace') f.pose = id;
    FS.Render.plain(c, f);
  }
  function put(x, y, px, fn, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -px : px, px);
    fn(ctx);
    ctx.restore();
  }
  const GROUND = { paper: ['#fff8ec', '#8a8378', '#222'], pitch: ['#27a566', '#127a45', '#fff'], night: ['#1c1a2b', '#3a3654', '#fff'] };

  function frame() {
    const k = Math.min(3, window.devicePixelRatio || 1);
    const W = cv.parentNode.clientWidth;
    const H = cv.parentNode.clientHeight;
    if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) {
      cv.width = Math.round(W * k);
      cv.height = Math.round(H * k);
    }
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const [bg, line, ink] = GROUND[S.ground] || GROUND.paper;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const who = Comic.Cast.of(look());
    const kit = kitOf();
    const pal = Comic.paletteOf(who, look(), kit, false);
    const stripH = Math.min(150, H * 0.27);
    const base = H - stripH - 26;
    const both = S.view === 'both';
    const px = S.px || Math.min((base - 26) / 104, W / (both ? 210 : 120));
    const clip = Comic.Clips.LIST[S.clip];
    const o = (p, c) => ({ lod: Comic.lod(p * k), face: S.face || (Comic.Clips.pose(S.clip, S.u, who).face), live: !c });
    const label = (s, x, y) => {
      ctx.fillStyle = ink;
      ctx.font = '700 12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(s, x, y);
    };
    const live = (c, id, u, p) => {
      Comic.live(c, who, pal, id, u, o(p));
      if (S.joints) Comic.Rig.sticks(c, Comic.Rig.solve(Comic.Clips.pose(id, u, who), who.build), { w: 0.9 });
    };
    ctx.fillStyle = line;
    ctx.fillRect(0, base, W, 1.5);
    const at = both ? [W * 0.27, W * 0.73] : [W / 2];
    if (both || S.view === 'old') {
      put(at[0], base, px, (c) => old(c, S.clip, S.u), S.flip);
      label('ORIGINAL', at[0], 16);
    }
    if (S.view === 'cached') {
      put(at[0], base, px, (c) => {
        const op = o(px, true);
        if (!Comic.Frames.draw(c, who, pal, S.clip, S.u, op)) {
          Comic.Frames.pump(50);
          if (!Comic.Frames.draw(c, who, pal, S.clip, S.u, op)) live(c, S.clip, S.u, px);
        }
      }, S.flip);
      label('CACHED SPRITE', at[0], 16);
    } else if (S.view !== 'old') {
      const x = at[at.length - 1];
      if (S.view === 'ghosts') {
        for (const d of [-0.16, -0.08]) {
          ctx.globalAlpha = 0.22;
          put(x, base, px, (c) => live(c, S.clip, (S.u + d + 1) % 1, px), S.flip);
        }
        ctx.globalAlpha = 1;
      }
      put(x, base, px, (c) => live(c, S.clip, S.u, px), S.flip);
      label('NEW · ' + clip.label.toUpperCase(), x, 16);
    }
    // At the size of a phone: 1.25 and 0.8 device pixels a unit on the pitch's green.
    ctx.fillStyle = '#27a566';
    ctx.fillRect(8, base - 74, 86, 68);
    put(34, base - 14, 0.62, (c) => live(c, S.clip, S.u, 0.62), S.flip);
    put(74, base - 14, 0.42, (c) => live(c, S.clip, S.u, 0.42), S.flip);
    // The whole action, frame by frame.
    const n = clip.loop ? 8 : Math.max(5, clip.frames);
    const sp = Math.min((stripH - 24) / 100, W / n / 74);
    for (let i = 0; i < n; i++) {
      const u = clip.loop ? i / n : i / (n - 1);
      const x = ((i + 0.5) * W) / n;
      const on = clip.loop ? Math.floor(S.u * n) === i : Math.round(S.u * (n - 1)) === i;
      ctx.fillStyle = on ? 'rgba(255,230,0,0.35)' : 'rgba(127,127,127,0.12)';
      ctx.fillRect(x - W / n / 2 + 2, base + 10, W / n - 4, stripH + 10);
      put(x, base + stripH + 8, sp, (c) => live(c, S.clip, u, sp), S.flip);
    }
  }

  const b = (k, v, text, on) => '<button data-k="' + k + '" data-v="' + v + '"' + (on ? ' class="on"' : '') + '>' + text + '</button>';
  function panel() {
    const marks = Comic.Clips.LIST[S.clip].marks || {};
    side.innerHTML =
      '<div class="row"><b>WHO</b>' + Object.keys(PEOPLE).map((k) => b('who', k, PEOPLE[k].label, S.who === k)).join('') + '</div>' +
      '<div class="row"><b>ACTION</b>' + clips().map((c) => b('clip', c.id, c.label, S.clip === c.id)).join('') + '</div>' +
      '<div class="row"><b>TIME</b>' + b('play', '', S.play ? '❚❚' : '▶', S.play) + b('move', -1, '◀❘') + b('move', 1, '❘▶') + [1, 0.5, 0.25, 0.1].map((v) => b('speed', v, v + '×', S.speed === v)).join('') + '<input type="range" id="u" min="0" max="1" step="0.001">' + Object.keys(marks).map((k) => b('mark', marks[k], k)).join('') + '</div>' +
      '<div class="row"><b>SHOW</b>' + [['both', 'Old and new'], ['new', 'New'], ['cached', 'Sprite'], ['old', 'Old'], ['ghosts', 'Trail']].map(([v, t]) => b('view', v, t, S.view === v)).join('') + b('flip', '', 'Turn', S.flip) + b('joints', '', 'Joints', S.joints) + '</div>' +
      '<div class="row"><b>KIT</b>' + b('kit', -1, 'Own', S.kit < 0) + FS.TEAMS.map((t, i) => b('kit', i, t.short, S.kit === i)).join('') + '</div>' +
      '<div class="row"><b>FACE · GROUND</b>' + [['', 'Action'], ['set', 'Match'], ['react', 'Reaction']].map(([v, t]) => b('face', v, t, S.face === v)).join('') + Object.keys(GROUND).map((v) => b('ground', v, v, S.ground === v)).join('') + '</div>' +
      '<div id="note"></div><div class="row"><a href="./">Play the trial match</a></div>';
  }
  const STEP = () => 1 / 60 / Comic.Clips.LIST[S.clip].secs;
  function move(d) {
    S.play = false;
    const loop = Comic.Clips.LIST[S.clip].loop;
    S.u = loop ? (S.u + d * STEP() + 1) % 1 : FS.clamp(S.u + d * STEP(), 0, 1);
  }
  function press(k, v) {
    if (k === 'play') S.play = !S.play;
    else if (k === 'move') move(Number(v));
    else if (k === 'mark') (S.u = Number(v)), (S.play = false);
    else if (k === 'flip' || k === 'joints') S[k] = !S[k];
    else S[k] = k === 'kit' || k === 'speed' ? Number(v) : v;
    if (k === 'clip') S.u = 0;
    panel();
  }
  side.addEventListener('click', (e) => {
    const t = e.target.closest('[data-k]');
    if (t) press(t.dataset.k, t.dataset.v);
  });
  side.addEventListener('input', (e) => {
    if (e.target.id !== 'u') return;
    S.u = Number(e.target.value);
    S.play = false;
  });
  window.addEventListener('keydown', (e) => {
    const list = clips().map((c) => c.id);
    const at = list.indexOf(S.clip);
    if (e.code === 'Space') press('play');
    else if (e.code === 'ArrowLeft') press('move', -1);
    else if (e.code === 'ArrowRight') press('move', 1);
    else if (e.code === 'ArrowDown') press('clip', list[(at + 1) % list.length]);
    else if (e.code === 'ArrowUp') press('clip', list[(at + list.length - 1) % list.length]);
    else if (e.code === 'KeyF') press('flip');
    else return;
    e.preventDefault();
  });

  let last = 0;
  let rest = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const c = Comic.Clips.LIST[S.clip];
    if (S.play) {
      if (!c.loop && S.u >= 1) {
        if ((rest += dt) > 0.6) S.u = rest = 0; // a breath between two shots
      } else S.u = c.loop ? (S.u + (dt * S.speed) / c.secs) % 1 : Math.min(1, S.u + (dt * S.speed) / c.secs);
    }
    frame();
    const u = document.getElementById('u');
    if (u && document.activeElement !== u) u.value = S.u;
    const note = document.getElementById('note');
    if (note) note.textContent = c.label + '  ' + (S.u * c.secs).toFixed(3) + ' s of ' + c.secs + '\nphase ' + S.u.toFixed(3) + '   frame ' + Math.round((S.u * c.secs) * 60) + ' at 60 a second';
  }
  Inspect.frame = frame;
  panel();
  requestAnimationFrame(tick);
})();
