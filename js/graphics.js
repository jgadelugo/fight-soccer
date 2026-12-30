'use strict';
// Fight Soccer — the player graphics: the original figures, or the new comic ones of js/comic/.
// Off until somebody turns them on in SETTINGS; remembered on this device and in no save. They
// are looks only: a match is the same match either way, also between two devices that differ.
//   Graphics.on                 what was chosen
//   Graphics.state              'off' 'loading' 'on' 'failed'
//   Graphics.turn(yes)          the switch, at any moment, also during a match
// index.html lists the files with <link rel="later">: the page leaves them alone until they are
// wanted. (sw.js fetches them with everything else, for its copy for playing with no internet.)
// Whatever goes wrong in here, the original figures are drawn and the game plays on.
(function () {
  const FS = window.FS;
  const KEY = 'fightsoccer.graphics';
  const G = (FS.Graphics = { on: false, state: 'off', kept: true, onChange: null });

  function tell(state) {
    G.state = state;
    if (G.onChange) G.onChange();
  }

  // ---------------------------------------------------------------- fetching them, once
  let loading = null;
  function load() {
    if (loading) return loading;
    const files = [...document.querySelectorAll('link[rel="later"]')].map((l) => l.getAttribute('href'));
    const one = (src) =>
      new Promise((go, no) => {
        const s = document.createElement('script');
        s.async = false; // in the order of the page
        s.onload = go;
        s.onerror = () => no(new Error(src));
        s.src = src;
        document.body.appendChild(s);
      });
    loading = Promise.all(files.map(one)).then(() => {
      if (!FS.Comic || !FS.Comic.figure) throw new Error('js/comic is not there');
      FS.Comic.set.generic = true; // everybody, not only the stars
    });
    loading.catch(() => (loading = null)); // the next press tries again
    return loading;
  }

  // ---------------------------------------------------------------- drawing
  function artist(ctx, f) {
    try {
      return FS.Comic.figure(ctx, f);
    } catch (e) {
      stop('failed');
      console.warn('The new player graphics stopped: ' + (e && e.message));
      // It broke off in the middle: this picture is spoilt, the next one starts clean.
      if (ctx.reset) ctx.reset();
      return true;
    }
  }
  function stop(state) {
    FS.Render.artist = null;
    warmed = null;
    if (FS.Comic && FS.Comic.Frames) FS.Comic.Frames.clear();
    tell(state);
  }
  function start() {
    FS.Render.artist = artist;
    FS.Comic.Frames.offThread(); // where there is a worker, frames are made beside the game
    tell('on');
    requestAnimationFrame(tick);
  }

  // The frames a match will want are made as it begins, at the size it is drawn in.
  let warmed = null;
  let size = 0;
  function warm(m) {
    const C = FS.Comic;
    const list = [];
    for (const p of m.players) {
      const who = C.Cast.of(p.look);
      if (!who) continue;
      const gk = p.role === 'gk';
      list.push({ who, pal: C.paletteOf(who, p.look, FS.Render.kitOf(p, m.teams[p.team].def), gk, !!(m.prac && m.prac.heads)), gk, k: size * 1.08 });
    }
    C.Frames.keep(list.map((q) => q.pal.key)); // the shirts nobody wears any more
    C.Frames.warm(list);
  }
  function tick() {
    if (G.state !== 'on') return;
    requestAnimationFrame(tick);
    try {
      const App = FS.App;
      const m = App && App.match;
      const plays = !!m && App.state === 'match';
      if (plays) {
        const k = App.k * FS.VIEW.zoom;
        if (m !== warmed || Math.abs(k / size - 1) > 0.15) {
          warmed = m;
          size = k;
          warm(m);
        }
      }
      // Without a worker a few milliseconds a picture, and none while a shot or a punch is on its way.
      const busy = plays && m.phase === 'play' && m.players.some((p) => p.charging || p.state === 'kick' || p.state === 'punch');
      FS.Comic.Frames.pump(busy ? 0 : plays && m.phase === 'kickoff' ? 8 : 3);
    } catch (e) {
      stop('failed');
      console.warn('The new player graphics stopped: ' + (e && e.message));
    }
  }

  // ---------------------------------------------------------------- the switch
  function apply() {
    if (!G.on) {
      if (G.state !== 'off') stop('off');
      return Promise.resolve();
    }
    if (G.state === 'on' || G.state === 'loading') return loading || Promise.resolve();
    tell('loading');
    return load().then(
      () => {
        if (G.on && G.state === 'loading') start();
      },
      () => {
        if (G.on) tell('failed');
      }
    );
  }
  G.turn = function (yes) {
    G.on = !!yes;
    try {
      if (G.on) localStorage.setItem(KEY, 'new');
      else localStorage.removeItem(KEY);
      G.kept = true;
    } catch (e) {
      G.kept = false; // for as long as this page is open
    }
    return apply();
  };

  try {
    G.on = localStorage.getItem(KEY) === 'new';
  } catch (e) {
    // No storage here: the original, until he says otherwise.
  }
  if (G.on) apply();
})();
