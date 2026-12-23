'use strict';
// Fight Soccer — app shell: screens, the fixed-step loop, canvas sizing.
(function () {
  const FS = window.FS;
  const UI = FS.UI;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const STEP = 1 / 120;

  const App = (FS.App = {
    state: 'title',
    t: 0,
    k: 1,
    match: null,
    paused: false,
    row: 0,
    cfg: { mode: 0, venue: 0, t1: 0, t2: 1, diff: 1, len: 1 },
  });

  function fit() {
    const dpr = window.devicePixelRatio || 1;
    const sc = Math.min(window.innerWidth / FS.W, window.innerHeight / FS.H);
    canvas.style.width = Math.floor(FS.W * sc) + 'px';
    canvas.style.height = Math.floor(FS.H * sc) + 'px';
    const k = FS.clamp(sc * dpr, 1, 2);
    canvas.width = Math.round(FS.W * k);
    canvas.height = Math.round(FS.H * k);
    App.k = canvas.width / FS.W;
  }
  window.addEventListener('resize', fit);
  fit();

  function newAttract() {
    const a = Math.floor(Math.random() * FS.TEAMS.length);
    let b = Math.floor(Math.random() * FS.TEAMS.length);
    if (b === a) b = (a + 1) % FS.TEAMS.length;
    App.match = new FS.Match({ venue: FS.pick(FS.VENUE_ORDER), teams: [a, b], attract: true, duration: 120 });
  }

  App.toTitle = function () {
    App.state = 'title';
    App.t = 0;
    App.paused = false;
    newAttract();
    FS.Audio.music('rio');
    FS.Audio.crowd(0.5);
  };

  App.startMatch = function () {
    const c = App.cfg;
    const two = c.mode === 1;
    FS.Input.solo = !two;
    App.match = new FS.Match({
      venue: FS.VENUE_ORDER[c.venue],
      teams: [c.t1, c.t2],
      humans: [0, two ? 1 : null],
      difficulty: UI.DIFFS[c.diff],
      duration: UI.LENS[c.len],
    });
    App.state = 'match';
    App.paused = false;
    App.t = 0;
    FS.Audio.music(App.match.venueKey);
    FS.Audio.crowd(1);
  };

  function cycle(v, n, d) {
    return (v + d + n) % n;
  }

  function setupInput(M) {
    const c = App.cfg;
    const rows = UI.ROWS.length;
    if (M.up) {
      App.row = cycle(App.row, rows, -1);
      if (App.row === 4 && c.mode === 1) App.row = 3;
      FS.Audio.sfx('menu');
    }
    if (M.down) {
      App.row = cycle(App.row, rows, 1);
      if (App.row === 4 && c.mode === 1) App.row = 5;
      FS.Audio.sfx('menu');
    }
    change(M.right ? 1 : M.left ? -1 : 0);
  }

  // Step the selected setup row left (-1) or right (1).
  function change(d) {
    const c = App.cfg;
    if (d) {
      const nT = FS.TEAMS.length;
      switch (UI.ROWS[App.row]) {
        case 'mode': c.mode = cycle(c.mode, 2, d); break;
        case 'venue': c.venue = cycle(c.venue, FS.VENUE_ORDER.length, d); break;
        case 't1':
          c.t1 = cycle(c.t1, nT, d);
          if (c.t1 === c.t2) c.t1 = cycle(c.t1, nT, d);
          break;
        case 't2':
          c.t2 = cycle(c.t2, nT, d);
          if (c.t2 === c.t1) c.t2 = cycle(c.t2, nT, d);
          break;
        case 'diff': c.diff = cycle(c.diff, 3, d); break;
        case 'len': c.len = cycle(c.len, UI.LENS.length, d); break;
      }
      FS.Audio.sfx('menu');
    }
  }

  App.togglePause = function () {
    if (App.state !== 'match' || App.match.done) return;
    App.paused = !App.paused;
    if (FS.Touch && FS.Touch.reset) FS.Touch.reset();
    FS.Audio.sfx('menu');
  };

  // A tap or click at (x, y) in the game's 1280x720 space.
  App.tap = function (x, y) {
    const c = App.cfg;
    switch (App.state) {
      case 'title':
        App.state = 'setup';
        App.t = 0;
        FS.Audio.sfx('ok');
        break;
      case 'setup': {
        if (UI.hit('kick', x, y)) {
          FS.Audio.sfx('ok');
          App.startMatch();
          break;
        }
        if (UI.hit('back', x, y)) {
          FS.Audio.sfx('back');
          App.toTitle();
          break;
        }
        const r = UI.ROW;
        const i = Math.floor((y - r.y) / r.gap);
        if (x < r.x || x > r.x + r.w || i < 0 || i >= UI.ROWS.length || y - r.y - i * r.gap > r.h) break;
        if (i === 4 && c.mode === 1) break;
        App.row = i;
        change(x < r.x + r.w * 0.35 ? -1 : 1);
        break;
      }
      case 'match':
        if (!App.paused) break;
        if (UI.hit('resume', x, y)) App.togglePause();
        else if (UI.hit('quit', x, y)) App.toTitle();
        else if (UI.hit('mute', x, y)) FS.Audio.toggleMute();
        break;
      case 'result':
        if (App.t < 0.6) break;
        if (UI.hit('rematch', x, y)) App.startMatch();
        else if (UI.hit('menu', x, y)) App.toTitle();
        break;
    }
  };
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    App.tap(((e.clientX - r.left) / r.width) * FS.W, ((e.clientY - r.top) / r.height) * FS.H);
  });

  function update(dt) {
    const M = FS.Input.menu;
    App.t += dt;
    if (M.mute) FS.Audio.toggleMute();
    switch (App.state) {
      case 'title':
        App.match.update(dt);
        if (App.match.done) newAttract();
        if (M.ok) {
          App.state = 'setup';
          App.t = 0;
          FS.Audio.sfx('ok');
        }
        break;
      case 'setup':
        setupInput(M);
        if (M.back) {
          FS.Audio.sfx('back');
          App.toTitle();
        } else if (FS.Input.menu.ok) {
          FS.Audio.sfx('ok');
          App.startMatch();
        }
        break;
      case 'match':
        if (M.pause) App.togglePause();
        if (App.paused) {
          if (M.quit) App.toTitle();
          break;
        }
        App.match.update(dt);
        if (App.match.done) {
          App.state = 'result';
          App.t = 0;
          FS.Audio.music(null);
        }
        break;
      case 'result':
        if (App.t < 0.6) break;
        if (M.back) App.toTitle();
        else if (M.ok) App.startMatch();
        break;
    }
  }

  let cls = '';
  function render() {
    // Tells the page's CSS when to show the touch buttons.
    const want = App.state === 'match' ? (App.paused || App.match.done ? 'match' : 'match play') : '';
    if (want !== cls) {
      const bl = document.body.classList;
      bl.toggle('match', want !== '');
      bl.toggle('play', want === 'match play');
      cls = want;
    }
    ctx.setTransform(App.k, 0, 0, App.k, 0, 0);
    switch (App.state) {
      case 'title':
        FS.Render.match(ctx, App.match, { attract: true });
        UI.title(ctx, App);
        break;
      case 'setup':
        UI.setup(ctx, App);
        break;
      case 'match':
        FS.Render.match(ctx, App.match, {});
        if (App.paused) UI.pause(ctx, App);
        break;
      case 'result':
        FS.Render.match(ctx, App.match, { attract: true });
        UI.result(ctx, App);
        break;
    }
  }

  let last = performance.now();
  let acc = 0;
  let broken = false;
  function frame(now) {
    if (broken) return;
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    FS.Input.poll();
    acc += dt;
    let first = true;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
      if (first) {
        FS.Input.clearEdges();
        first = false;
      }
    }
    FS.Audio.tick();
    render();
  }

  window.addEventListener('error', (e) => {
    broken = true;
    const el = document.getElementById('err');
    el.style.display = 'block';
    el.textContent = 'Fight Soccer hit an error: ' + e.message + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')';
  });

  // Handy from the browser console and for scripted checks.
  App.render = render;
  App.fit = fit;

  App.toTitle();
  requestAnimationFrame(frame);
})();
