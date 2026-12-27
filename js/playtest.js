'use strict';
// Fight Soccer — records matches on this device for the balance lab, and the SETTINGS panel
// that turns it off. tools/wave5/capture.md. On until somebody says no, and nothing is ever
// sent anywhere.
//   index.html?playtest     also shows a tab with the same panel, and a mark while it records
// It looks at the game once a frame and changes nothing in it. js/playlog.js listens to the
// match, js/playstore.js keeps what it heard, apart from every save. Whatever goes wrong
// here, the game plays on.
(function () {
  const FS = window.FS;
  const P = (FS.Playtest = { on: false, last: '', isOpen: false });
  const asked = /[?&]playtest(?:[=&]|$)/.test(location.search);
  const CALM = 10000; // ms between two notes of the match so far, taken while the ball rests

  let store = null;
  let cur = null; // the match being recorded: { m, rec, id, goals, brk, at, used }
  let known = null; // what the store said last
  let declined = false; // he said no: that holds here even if it could not be written down
  const seen = new WeakSet(); // matches already looked at

  const now = () => performance.now();
  // Which version of the game this is: the number index.html puts behind its scripts.
  function build() {
    const s = document.querySelector('script[src*="js/game.js"]');
    const v = s && /[?&]v=([A-Za-z0-9._-]{1,30})/.exec(s.getAttribute('src'));
    return P.build || (v ? 'v' + v[1] : 'dev');
  }
  const modeOf = (m) => (m.career ? 'career' : m.crew ? 'friendly' : m.teams[0].human !== null && m.teams[1].human !== null ? 'two' : 'cpu');

  // ---------------------------------------------------------------- what he plays with
  // Only the kind of thing, never which key or where the finger was.
  const use = (kind) => cur && cur.used.add(kind);
  window.addEventListener('keydown', () => use('keyboard'), { capture: true, passive: true });
  window.addEventListener('touchstart', () => use('touch'), { capture: true, passive: true });
  function pads() {
    if (!cur || cur.used.has('pad') || !navigator.getGamepads) return;
    for (const g of navigator.getGamepads()) if (g && g.buttons && [...g.buttons].some((b) => b.pressed)) use('pad');
  }
  // One person: what was used. Two on one device: only sure when there is just one kind.
  function control(side) {
    if (cur.m.teams[side].human === null) return 'cpu';
    const kinds = [...cur.used];
    if (!kinds.length) return 'unknown';
    if (kinds.length === 1) return kinds[0];
    return modeOf(cur.m) === 'two' ? 'unknown' : 'mixed';
  }
  function told(status) {
    const r = cur.rec.record(status);
    r.setup.sides.forEach((s, i) => (s.control = control(i)));
    return r;
  }

  // ---------------------------------------------------------------- one match
  function start(m) {
    seen.add(m);
    const id = FS.PlayLog.newId();
    if (!id || !FS.PlayStore) return;
    const mode = modeOf(m);
    const rec = FS.PlayLog.watch(m, {
      matchId: id, build: build(), source: 'human-playtest', authority: 'local', pairing: null, mode,
      controls: [0, 1].map((t) => (m.teams[t].human === null ? 'cpu' : 'unknown')),
    });
    if (!rec) return; // practice, online, the family room, or already under way
    const mine = (cur = { m, rec, id, goals: 0, brk: '', at: now(), used: new Set() });
    store.begin(id).then((r) => {
      if (r.ok) return;
      // No room, or no storage at all: this one is not kept, and the game knows nothing of it.
      rec.stop();
      if (cur === mine) cur = null;
      note(r);
    });
  }
  function end(status) {
    const id = cur.id;
    let record = null;
    try {
      record = told(status);
    } catch (e) {
      P.last = 'failed';
    }
    cur.rec.stop();
    cur = null;
    (record ? store.finish(record) : store.discard(id)).then((r) => {
      note(r);
      refresh();
    });
  }
  // The match so far, in case the page is closed before the end.
  function keep() {
    cur.at = now();
    store.checkpoint(told('interrupted')).then(note);
  }
  const note = (r) => (P.last = r.ok ? '' : r.reason);

  P.frame = function () {
    const App = FS.App;
    if (!App || !store) return;
    const m = App.match;
    const there = App.state === 'match' || App.state === 'result';
    if (cur && cur.rec.over) end('completed');
    if (cur && (cur.m !== m || !there)) end('quit');
    if (cur) {
      pads();
      const goals = m.score[0] + m.score[1];
      const rests = m.phase !== 'play' || m.fight || App.paused;
      if (goals !== cur.goals || (m.phase === 'break' && m.brk !== cur.brk) || (rests && now() - cur.at > CALM)) {
        cur.goals = goals;
        cur.brk = m.phase === 'break' ? m.brk : '';
        keep();
      }
    } else if (P.on && App.state === 'match' && m && !seen.has(m)) start(m);
    show();
  };

  // ---------------------------------------------------------------- the switch, the file, the bin
  P.turn = async function (yes) {
    if (!wake()) return { ok: false, reason: 'unavailable' };
    let id = null;
    if (!yes) {
      // Off means now: the match being played is forgotten too.
      declined = true;
      P.on = false;
      if (cur) {
        id = cur.id;
        cur.rec.stop();
        cur = null;
      }
    }
    const r = await store.setOn(!!yes);
    if (r.ok) P.on = !(declined = !yes);
    if (id) await store.discard(id);
    await refresh();
    if (!r.ok) {
      P.last = yes ? r.reason : 'only-now';
      draw();
    }
    return r;
  };
  P.save = async function () {
    if (!wake()) return { ok: false, reason: 'unavailable' };
    const r = await store.exportFile();
    note(r);
    if (r.ok) {
      const url = URL.createObjectURL(new Blob([r.text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = r.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    draw();
    return r;
  };
  P.erase = async function () {
    if (!wake()) return { ok: false, reason: 'unavailable' };
    // The match being played goes with the rest.
    if (cur) {
      cur.rec.stop();
      cur = null;
    }
    const r = await store.erase();
    note(r);
    await refresh();
    return r;
  };
  P.status = () => known;
  P.playing = () => !!cur;

  async function refresh() {
    const s = await store.status();
    if (s.ok) {
      known = s;
      P.on = !!s.on && !declined;
    } else note(s);
    draw();
  }
  function wake() {
    if (!store && FS.PlayStore && FS.PlayLog) {
      store = FS.PlayStore.open();
      loop();
    }
    return store;
  }
  // The page goes away, or behind another: maybe for good.
  const leaving = () => {
    try {
      if (cur) keep();
    } catch (e) {
      P.last = 'failed';
    }
  };
  window.addEventListener('pagehide', leaving);
  document.addEventListener('visibilitychange', () => document.hidden && leaving());

  let stopped = false;
  function loop() {
    if (stopped) return;
    requestAnimationFrame(loop);
    try {
      P.frame();
    } catch (e) {
      // A mistake of ours must never reach the game: it would stop for it.
      stopped = true;
      cur = null;
      P.last = 'failed';
      console.warn('Playtest recording stopped: ' + (e && e.message));
    }
  }

  // ---------------------------------------------------------------- the panel
  const WORDS = {
    off: '', 'only-now': 'Off for now. The game could not write that down, so it may be on again next time.', unavailable: 'This browser does not let the game keep recordings.', blocked: 'Another tab is holding the recordings. Close it and try again.',
    quota: 'There is no room left on this device.', 'too-large': 'That match was too long to keep.', 'not-started': '', 'bad-record': 'The last match could not be kept.', failed: 'The last match could not be kept.',
  };
  const REPORT = 'tools/wave5/report/index.html?device';
  let box = null; // the tab of ?playtest
  let sheet = null; // SETTINGS
  let open = false;
  let sure = false; // the delete button has been pressed once
  const CSS = `
    #playtest { position: fixed; z-index: 7; left: 50%; top: calc(env(safe-area-inset-top) + 4px); transform: translateX(-50%); font: 15px/1.35 Arial, sans-serif; color: #fff; text-align: left; touch-action: manipulation; }
    #playtest .tab { display: block; margin: 0 auto; min-height: 30px; padding: 4px 12px; border-radius: 15px; border: 1px solid #ffffff66; background: #15121fdd; color: #fff; font: 13px Arial, sans-serif; cursor: pointer; }
    #playtest.quiet .tab { min-height: 0; padding: 1px 8px; border-color: transparent; opacity: 0.55; font-size: 11px; }
    #playtest.quiet { pointer-events: none; top: auto; bottom: calc(env(safe-area-inset-bottom) + 2px); }
    #playtest.quiet.off { display: none; }
    #playtest .tab b { color: #ff6b5e; }
    #settings { position: fixed; inset: 0; z-index: 8; display: flex; align-items: center; justify-content: center; background: #000a; font: 15px/1.35 Arial, sans-serif; color: #fff; text-align: left; touch-action: manipulation; }
    #playtest .in, #settings .in { width: min(420px, calc(100vw - 24px)); max-height: calc(100vh - 60px); overflow: auto; box-sizing: border-box; margin-top: 6px; padding: 12px 14px; border-radius: 12px; border: 2px solid #ffe600; background: #15121f; box-shadow: 0 6px 30px #000b; }
    #settings .in { max-height: calc(100vh - 16px); margin: 0; }
    #settings h3 { margin: 8px 0 4px; font: bold 17px Arial, sans-serif; }
    #playtest h2, #settings h2 { margin: 0 0 6px; font: italic 20px Impact, 'Arial Black', sans-serif; color: #ffe600; }
    #playtest p, #settings p { margin: 6px 0; }
    #playtest .bad, #settings .bad { color: #ffb0a5; }
    #playtest .row, #settings .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    #settings .top { justify-content: space-between; align-items: center; margin: 0; }
    #playtest .row button, #settings .row button { min-height: 44px; padding: 0 14px; border-radius: 8px; border: 2px solid #5a5a78; background: #2a2a3a; color: #fff; font: 15px Arial, sans-serif; cursor: pointer; }
    #playtest .row button.go, #settings .row button.go { background: #ffe600; color: #111; border-color: #111; }
    #playtest .row button:disabled, #settings .row button:disabled { opacity: 0.45; cursor: default; }
    #playtest a, #settings a { color: #7fe9ff; }
    #playtest button:focus-visible, #playtest a:focus-visible, #settings button:focus-visible, #settings a:focus-visible { outline: 3px solid #5cc8ff; outline-offset: 2px; }`;
  const make = (tag, text, cls, fn) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    if (fn) el.addEventListener('click', fn);
    return el;
  };
  let styled = false;
  function style() {
    if (styled) return;
    styled = true;
    const css = document.createElement('style');
    css.textContent = CSS;
    document.head.appendChild(css);
  }
  function frameUp() {
    if (box || !document.body) return;
    style();
    box = make('div');
    box.id = 'playtest';
    // What is pressed here is not a press in the game.
    for (const k of ['pointerdown', 'touchstart', 'keydown', 'keyup', 'click']) box.addEventListener(k, (e) => e.stopPropagation());
    document.body.appendChild(box);
  }
  const size = (n) => (n < 1000000 ? Math.ceil(n / 1000) + ' KB' : (n / 1000000).toFixed(1) + ' MB');
  const press = (text, k, fn, cls, off) => {
    const b = make('button', text, cls, fn);
    b.type = 'button';
    b.dataset.k = k;
    b.disabled = !!off;
    return b;
  };
  // New contents, with the button that was chosen still chosen for whoever has only keys.
  function fill(host, parts) {
    const at = document.activeElement && host.contains(document.activeElement) ? document.activeElement.dataset.k : '';
    host.replaceChildren(...parts);
    const again = at && [...host.querySelectorAll('button')].find((b) => b.dataset.k === at && !b.disabled);
    if (again) again.focus({ preventScroll: true });
  }
  function draw() {
    if (P.isOpen) fill(sheet, [panel(true)]);
    if (!asked) return;
    frameUp();
    if (!box) return;
    box.classList.toggle('off', !P.on);
    const tab = press('', 'tab', () => {
      open = !open;
      sure = false;
      open ? refresh() : draw();
    }, 'tab');
    tab.setAttribute('aria-expanded', String(open));
    if (P.on) tab.append(make('b', '● '), 'recording matches');
    else tab.append('playtest recording: off');
    fill(box, open ? [tab, panel(false)] : [tab]);
  }
  // What there is to say and to press, in the tab and in SETTINGS alike.
  function panel(settings) {
    const n = known ? known.matches : 0;
    const word = P.last ? WORDS[P.last] : '';
    const p = make('div', '', 'in');
    if (settings) {
      const top = make('div', '', 'row top');
      const h = make('h2', 'SETTINGS');
      h.id = 'setT';
      top.append(h, press('Close', 'close', close));
      p.append(top);
    }
    p.append(
      make(settings ? 'h3' : 'h2', 'Match recording: ' + (P.on ? 'on' : 'off')),
      make('p', P.on
        ? 'Each match against the computer, in a career or with two on this device is kept here, to help balance the game: goals, shots, fights, cards and when they happened.'
        : 'Nothing is recorded.'),
      make('p', 'No names, no buttons you pressed and nothing from your saves. Online and family room matches are never recorded. It stays on this device until you save it to a file.'),
      make('p', known ? n + (n === 1 ? ' match kept, ' : ' matches kept, ') + size(known.bytes) + '. At most ' + known.limits.matches + ': after that the oldest goes.' : P.last ? '' : 'Looking…')
    );
    if (word) p.append(make('p', word, 'bad'));
    const row = make('div', '', 'row');
    row.append(
      press(P.on ? 'Turn off' : 'Turn on', 'turn', () => P.turn(!P.on), P.on ? '' : 'go'),
      press('Save to a file', 'save', () => P.save(), '', !n),
      press(sure ? 'Really delete ' + (n === 1 ? 'it' : 'all ' + n) + '?' : 'Delete all', 'erase', () => {
        if (sure) P.erase();
        sure = !sure;
        draw();
      }, '', !n)
    );
    p.append(row);
    // A family server has the game only, not the tools.
    if (document.body.dataset.room !== '1') {
      const link = make('a', 'Open the report');
      link.href = REPORT;
      link.target = '_blank';
      link.rel = 'noopener';
      const l = make('p');
      l.append(link);
      p.append(l);
    }
    return p;
  }

  // SETTINGS, over the title screen. Keys and taps stay in it, as in SAVES.
  let shownAt = 0;
  function keys(e) {
    e.stopPropagation();
    if (e.type === 'keydown' && e.key === 'Escape') close();
  }
  P.open = function () {
    if (P.isOpen) return;
    style();
    if (!sheet) {
      sheet = make('div');
      sheet.id = 'settings';
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-modal', 'true');
      sheet.setAttribute('aria-labelledby', 'setT');
      sheet.addEventListener('pointerdown', (e) => e.stopPropagation());
      // Not the tap that opened it.
      sheet.addEventListener('click', (e) => performance.now() - shownAt < 400 && e.stopPropagation(), true);
    }
    P.isOpen = true;
    sure = false;
    shownAt = performance.now();
    if (wake()) refresh();
    else P.last = 'unavailable';
    document.body.appendChild(sheet);
    for (const k of ['keydown', 'keyup']) window.addEventListener(k, keys, true);
    draw();
    sheet.querySelector('button').focus();
  };
  function close() {
    P.isOpen = sure = false;
    sheet.remove();
    for (const k of ['keydown', 'keyup']) window.removeEventListener(k, keys, true);
  }
  // Out of the way during a match: under the pitch, small, and a finger goes through it.
  // Nothing at all when nothing is recorded.
  let was = null;
  function show() {
    const App = FS.App;
    const busy = App.state === 'match' && !App.paused && !App.menu;
    if (busy && open) {
      open = sure = false;
      draw();
    }
    if (box && busy !== was) box.classList.toggle('quiet', busy);
    if (box) was = busy;
  }

  // ---------------------------------------------------------------- the start
  async function begin() {
    if (!wake()) return;
    await store.recover(); // what a closed page left behind
    await refresh();
  }
  if (typeof indexedDB !== 'undefined' || asked) begin().catch(() => (P.last = 'failed'));
})();
