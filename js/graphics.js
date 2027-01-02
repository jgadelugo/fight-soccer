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
  // One after the other: each needs what the ones before it have made, so none runs after one that
  // did not come. What is there stays; trying again goes on from the first that is missing.
  const there = new Set();
  let loading = null;
  let running = null; // our script element of this moment
  let broke = ''; // what it threw as it ran
  // A file of ours that breaks as it starts must not reach the game's own guard (js/main.js), which
  // rightly stops the game for any mistake of its own. Only for the very script that is running, and
  // only for ours: everything else goes there as ever.
  window.addEventListener(
    'error',
    (e) => {
      if (!running || document.currentScript !== running) return;
      broke = e.message || 'it broke';
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    true
  );
  // js/comic/art/heads.js makes FS.Comic.Heads, and so on; the last one makes the figure itself.
  function made(src) {
    const n = /([a-z]+)[.]js/.exec(src)[1];
    return !!FS.Comic && !!FS.Comic[n === 'comic' ? 'figure' : n[0].toUpperCase() + n.slice(1)];
  }
  const one = (src) =>
    new Promise((go, no) => {
      const s = document.createElement('script');
      const over = (why) => {
        running = null;
        if (!why) return go();
        s.remove(); // the worker is given what is on the page: only what works
        no(new Error(src + ': ' + why));
      };
      s.onload = () => over(broke || (made(src) ? '' : 'nothing in it'));
      s.onerror = () => over('it did not come');
      broke = '';
      running = s;
      s.src = src;
      document.body.appendChild(s);
    });
  // true when everything is there, false when nobody wants it any more.
  async function fetchAll() {
    for (const l of document.querySelectorAll('link[rel="later"]')) {
      const src = l.getAttribute('href');
      if (there.has(src)) continue;
      if (!G.on) return false;
      await one(src);
      there.add(src);
    }
    if (!FS.Comic || !FS.Comic.figure) throw new Error('js/comic is not there');
    FS.Comic.set.generic = true; // everybody, not only the stars
    return true;
  }
  function load() {
    if (!loading) {
      const over = () => (loading = null); // the next press tries again, or finds everything there
      loading = fetchAll();
      loading.then(over, over);
    }
    return loading;
  }

  // ---------------------------------------------------------------- drawing
  // A drawing that breaks off leaves its saves behind, clips and all, and a canvas does not say how
  // many (ctx.reset() is not in every Safari, and would take the game's own saves too). So each figure
  // is drawn with a mark that every save inside it copies: the offset of dashes, which none of them
  // uses. Going back until the mark is gone ends exactly where the figure began.
  const MARK = 90210.5;
  function artist(ctx, f) {
    ctx.save();
    ctx.lineDashOffset = MARK;
    try {
      const yes = FS.Comic.figure(ctx, f);
      ctx.restore();
      return yes;
    } catch (e) {
      for (let i = 0; i < 999 && ctx.lineDashOffset === MARK; i++) ctx.restore();
      ctx.beginPath();
      failed(e);
      return false; // the original figure instead, now, and the rest of the picture as always
    }
  }
  function failed(e) {
    stop('failed');
    console.warn('The new player graphics stopped: ' + (e && e.message));
  }
  function stop(state) {
    FS.Render.artist = null;
    warmed = held = null;
    seen = '';
    cancelAnimationFrame(loop);
    loop = 0;
    try {
      if (FS.Comic && FS.Comic.Frames) FS.Comic.Frames.quit();
      if (FS.Comic && FS.Comic.forget) FS.Comic.forget();
    } catch (e) {
      console.warn('The new player graphics did not let go: ' + (e && e.message));
    }
    tell(state);
  }
  function start() {
    FS.Render.artist = artist;
    fresh = true;
    cancelAnimationFrame(loop); // never two
    loop = requestAnimationFrame(tick);
    tell('on');
  }

  // The frames a match will want are made as it begins, at the size it is drawn in.
  let warmed = null;
  let size = 0;
  let loop = 0; // the one call that is waiting for the next picture, or 0
  let fresh = false; // just turned on
  // The screens that show App.match: the one being played, just played, or going on behind the title.
  // Every other screen shows no match, whatever App.match still holds.
  const SHOWS = { match: true, result: true, title: true };
  let held = null; // the match on the screen a picture ago
  let seen = ''; // and the screen then, when it showed none
  // Everybody of a match as he is drawn, and in what.
  function cast(m) {
    const C = FS.Comic;
    const list = [];
    for (const p of m.players) {
      const who = C.Cast.of(p.look);
      if (!who) continue;
      const gk = p.role === 'gk';
      list.push({ who, pal: C.paletteOf(who, p.look, FS.Render.kitOf(p, m.teams[p.team].def), gk, !!(m.prac && m.prac.heads)), gk });
    }
    return list;
  }
  // Only these play on: what was kept for anybody else is let go.
  function keep(list) {
    FS.Comic.Frames.keep(list.map((q) => q.pal.key));
  }
  // The screen has changed: whoever is no longer on it is let go, and with him the match he was in.
  // A rematch keeps whoever plays on, as warm() does not let him go.
  function moved(m, plays) {
    if (held) FS.Comic.forget(); // where everybody was a picture ago
    if (plays) return;
    warmed = null;
    keep(m ? cast(m) : []);
  }
  function warm(m) {
    const list = cast(m);
    for (const q of list) q.k = size * 1.08;
    keep(list); // the shirts nobody wears any more
    FS.Comic.Frames.warm(list);
  }
  function tick() {
    loop = 0;
    if (G.state !== 'on') return;
    loop = requestAnimationFrame(tick);
    try {
      // Where there is a worker, frames are made beside the game. Started here and not with the
      // switch, so that a nervous finger does not start and stop a hundred.
      if (fresh) FS.Comic.Frames.offThread();
      fresh = false;
      const App = FS.App;
      const m = App && App.match;
      const plays = !!m && App.state === 'match';
      const shown = m && SHOWS[App.state] ? m : null;
      const screen = shown || !App ? '' : App.state;
      if (shown !== held || screen !== seen) {
        moved(shown, plays);
        held = shown;
        seen = screen;
      }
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
      failed(e);
    }
  }

  // ---------------------------------------------------------------- the switch
  let wait = 0; // the newest wait is the one that counts
  function apply() {
    if (!G.on) {
      if (G.state !== 'off') stop('off');
      return Promise.resolve();
    }
    if (G.state === 'on') return Promise.resolve();
    if (G.state === 'loading') return waiting;
    tell('loading');
    return (waiting = come());
  }
  // Waits for the files, for as long as somebody wants them. Off and on again on the way is the same wait.
  let waiting = Promise.resolve();
  async function come() {
    const mine = ++wait;
    try {
      while (!(await load())) if (!G.on || mine !== wait) return;
      if (G.on && G.state === 'loading' && mine === wait) start();
    } catch (e) {
      if (!G.on || G.state !== 'loading' || mine !== wait) return;
      tell('failed');
      console.warn('The new player graphics did not come: ' + (e && e.message));
    }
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
