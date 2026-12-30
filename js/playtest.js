'use strict';
// Fight Soccer — records matches on this device for the balance lab, sends them to the game's
// maker where js/shareconfig.js says so, and the SETTINGS panel that turns off either.
// tools/wave5/capture.md and share.md. Recording is on until somebody says no.
//   index.html?playtest     also shows a tab with the same panel, and a mark while it records
//   index.html?family       opened once: this device belongs to the family beta
// It looks at the game once a frame and changes nothing in it. js/playlog.js listens to the
// match, js/playstore.js keeps what it heard, apart from every save, js/playshare.js sends it
// when nobody plays. Whatever goes wrong here, the game plays on.
(function () {
  const FS = window.FS;
  const P = (FS.Playtest = { on: false, sharing: false, last: '', isOpen: false });
  const asked = /[?&]playtest(?:[=&]|$)/.test(location.search);
  const CONFIG = FS.ShareConfig || { url: '', family: false, public: false };
  const DEFAULTS = { family: CONFIG.family === true, public: CONFIG.public === true };
  const ROOM = document.body.dataset.room === '1';
  const FAMILY = ROOM || /[?&]family(?:[=&]|$)/.test(location.search);
  const KEPT_DAYS = 90; // how long the server keeps a match: RETAIN_DAYS of playdata-server
  const CALM = 10000; // ms between two notes of the match so far, taken while the ball rests

  let store = null;
  let cur = null; // the match being recorded: { m, rec, id, goals, brk, at, net, by, stalled }
  let known = null; // what the store said last
  let declined = false; // he said no: that holds here even if it could not be written down
  let sharer = null; // js/playshare.js, or null where nothing can be sent
  let shared = null; // what the store said last about sharing
  let kept = false; // he does not want to share: that holds here too, written down or not
  let playing = false;
  let used = new Set(); // what this device's player has used in the match on the screen
  let usedIn = null; // that match
  let asking = true; // until the store has said what he chose: nobody is told anything before
  let toldTo = null; // the line that has our word about sharing, and the word
  let told = '';
  const seen = new WeakSet(); // matches already looked at

  const now = () => performance.now();
  // Which version of the game this is: the number index.html puts behind its scripts.
  function build() {
    const s = document.querySelector('script[src*="js/game.js"]');
    const v = s && /[?&]v=([A-Za-z0-9._-]{1,30})/.exec(s.getAttribute('src'));
    return P.build || (v ? 'v' + v[1] : 'dev');
  }
  const modeOf = (m) => (m.live ? 'friendly' : m.net ? 'online' : m.career ? 'career' : m.crew ? 'friendly' : m.teams[0].human !== null && m.teams[1].human !== null ? 'two' : 'cpu');

  // ---------------------------------------------------------------- what he plays with
  // Only the kind of thing, never which key or where the finger was.
  const use = (kind) => FS.App && FS.App.state === 'match' && used.add(kind);
  window.addEventListener('keydown', () => use('keyboard'), { capture: true, passive: true });
  window.addEventListener('touchstart', () => use('touch'), { capture: true, passive: true });
  function pads() {
    if (used.has('pad') || !navigator.getGamepads) return;
    for (const g of navigator.getGamepads()) if (g && g.buttons && [...g.buttons].some((b) => b.pressed)) use('pad');
  }
  const mine = () => (!used.size ? 'unknown' : used.size === 1 ? [...used][0] : 'mixed');
  // One person: what was used. Two on one device: only sure when there is just one kind.
  // The friend on another device: what his game has said.
  function control(side) {
    if (cur.m.teams[side].human === null) return 'cpu';
    if (cur.net && side !== cur.m.net.side) return cur.by;
    const kind = mine();
    return kind === 'mixed' && modeOf(cur.m) === 'two' ? 'unknown' : kind;
  }
  function recordOf(status) {
    const r = cur.rec.record(status);
    r.setup.sides.forEach((s, i) => (s.control = control(i)));
    return r;
  }

  // ---------------------------------------------------------------- matches between devices
  // tools/wave5/online.md. One device runs such a match and only that one can record it, so
  // each says to it whether it shares. It is recorded when everybody who plays does: a copy
  // on a friend's device is no longer on this one. A game that says nothing does not share.
  function tell() {
    if (asking) return;
    const N = FS.Net;
    const R = FS.Room;
    const room = !!R && R.on;
    const line = room ? (R.status === 'in' ? R.hears : null) : N && N.role && N.status === 'connected' ? N.conn : null;
    if (!line) return void (toldTo = null);
    const msg = { t: 'rec', on: P.sharing, by: mine() };
    const word = msg.on + msg.by;
    if (line === toldTo && word === told) return;
    toldTo = line;
    told = word;
    (room ? R : N).send(msg);
  }
  const friendShares = () => !!FS.Net.theirs && FS.Net.theirs.on;
  // The line is gone, or somebody has left: which was it?
  function parted() {
    const N = FS.Net;
    if (N.status !== 'lost') return cur.stalled ? 'disconnect' : 'quit';
    return N.why === 'lost' ? 'disconnect' : N.why === 'error' ? 'unknown' : 'quit';
  }
  // From the family server, after a match in its room: kept and sent like one of our own. Every
  // device that played gets it and sends it; the server for them keeps the first.
  function fromRoom(record) {
    if (!store || !P.sharing || !record || typeof record !== 'object' || record.authority !== 'server') return;
    store.begin(record.matchId, { session: sharer.session() })
      .then((r) => (r.ok ? store.finish(record) : r))
      .then((r) => {
        note(r);
        refresh();
        sharer.kick();
      });
  }

  // ---------------------------------------------------------------- one match
  function start(m) {
    seen.add(m);
    const net = !!m.net;
    // A guest only draws the match, and so does everybody in the family room.
    if (net && (m.room || FS.Net.role !== 'host' || !P.sharing || !friendShares())) return;
    const id = FS.PlayLog.newId();
    if (!id || !FS.PlayStore) return;
    const mode = modeOf(m);
    const rec = FS.PlayLog.watch(m, {
      matchId: id, build: build(), source: 'human-playtest', authority: net ? 'host' : 'local', pairing: null, mode,
      controls: [0, 1].map((t) => (m.teams[t].human === null ? 'cpu' : 'unknown')),
    });
    if (!rec) return; // practice, or already under way
    if (net) FS.Net.theirs.by = 'unknown'; // what he used in the match before
    const it = (cur = { m, rec, id, goals: 0, brk: '', at: now(), net, by: 'unknown', stalled: false });
    // Only a match that begins while sharing is on carries the mark that lets it be sent.
    store.begin(id, { session: sharer && P.sharing ? sharer.session() : null }).then((r) => {
      if (r.ok) return;
      // No room, or no storage at all: this one is not kept, and the game knows nothing of it.
      rec.stop();
      if (cur === it) cur = null;
      note(r);
    });
  }
  function end(status) {
    const id = cur.id;
    let record = null;
    try {
      record = recordOf(status);
    } catch (e) {
      P.last = 'failed';
    }
    cur.rec.stop();
    cur = null;
    (record ? store.finish(record) : store.discard(id)).then((r) => {
      note(r);
      refresh();
      if (sharer) sharer.kick();
    });
  }
  // One who plays does not want it any more: it never was.
  function forget() {
    const { id, rec } = cur;
    cur = null;
    rec.stop();
    store.discard(id).then(refresh);
  }
  // The match so far, in case the page is closed before the end.
  function keep() {
    cur.at = now();
    store.checkpoint(recordOf('interrupted')).then(note);
  }
  const note = (r) => (P.last = r.ok ? '' : r.reason);

  P.frame = function () {
    const App = FS.App;
    if (!App || !store) return;
    const m = App.match;
    const there = App.state === 'match' || App.state === 'result';
    // Nothing is sent during a match. After it there is time.
    if (playing && App.state !== 'match' && sharer) sharer.kick();
    playing = App.state === 'match';
    if (cur && cur.rec.over) end('completed');
    if (cur && (cur.m !== m || !there)) end(cur.net ? parted() : 'quit');
    if (playing && m !== usedIn) {
      usedIn = m;
      used = new Set();
    }
    if (playing) pads();
    tell();
    if (cur && cur.net && FS.Net.theirs) {
      cur.by = FS.Net.theirs.by;
      cur.stalled = FS.Net.stalled;
      if (!friendShares() || !P.sharing) forget();
    }
    if (cur) {
      const goals = m.score[0] + m.score[1];
      const rests = m.phase !== 'play' || m.fight || App.paused || cur.stalled;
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
      P.on = P.sharing = false;
      if (sharer) sharer.stop();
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
  // Sending, by itself. No means now: what is on its way is broken off, what waits is let go.
  P.share = async function (yes) {
    if (!wake() || !sharer) return { ok: false, reason: 'unavailable' };
    if (!yes) {
      kept = true;
      P.sharing = false;
      sharer.stop();
    }
    const r = await store.setShare(!!yes);
    if (r.ok) kept = !yes;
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
    if (sharer) {
      const q = await store.shareStatus(DEFAULTS);
      if (q.ok) shared = q;
      const yes = P.on && q.ok && q.on && !kept;
      if (yes !== P.sharing) yes ? sharer.start() : sharer.stop();
      P.sharing = yes;
    }
    draw();
  }
  function wake() {
    if (!store && FS.PlayStore && FS.PlayLog) {
      store = FS.PlayStore.open();
      if (CONFIG.url && FS.PlayShare) {
        sharer = FS.PlayShare.open({ store, url: CONFIG.url, defaults: DEFAULTS, playing: () => FS.App.state === 'match', onChange: refresh });
        if (sharer) sharer.stop(); // until refresh has asked whether it may
      }
      loop();
    }
    return store;
  }
  // Is the server there for this game at all? If not, nothing is being shared, whatever the switch says.
  const taken = () => !/^(refused|closed)$/.test(sharer.state().problem);
  // The title's line: nobody is recorded, or has anything sent, without a word about it.
  P.notice = function () {
    if (!P.on) return '';
    if (P.sharing && taken()) return "● Match statistics, no names, go to the game's maker. SETTINGS turns that off";
    return '● Matches are recorded, on this device only';
  };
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
  let more = false; // what exactly is sent, unfolded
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
      if (FS.Graphics) p.append(...graphics());
    }
    p.append(
      make(settings ? 'h3' : 'h2', 'Match recording: ' + (P.on ? 'on' : 'off')),
      make('p', P.on
        ? 'Each match against the computer, in a career or with two on this device is kept here, to help balance the game: goals, shots, fights, cards and when they happened.'
        : 'Nothing is recorded.'),
      make('p', sharer ? 'Matches between devices, online or in the family room, are recorded only when everybody who plays shares.' : 'Matches between devices, online or in the family room, are not recorded.'),
      make('p', 'No names, no buttons you pressed and nothing from your saves.' + (P.sharing ? '' : ' The matches stay on this device until you save them to a file.')),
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
    if (sharer) p.append(...sharing());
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

  // Which figures are drawn: js/graphics.js.
  function graphics() {
    const G = FS.Graphics;
    G.onChange = () => P.isOpen && draw();
    const state = { off: 'original', on: 'new', loading: 'getting the new ones…', failed: 'original' }[G.state];
    const parts = [
      make('h3', 'Player graphics: ' + state),
      make('p', G.state === 'on' ? 'Comic-style players, with faces and moves of their own. Only the looks change: matches play the same.' : 'There is a new, comic-style look for every player. Only the looks change: matches play the same.'),
    ];
    if (G.state === 'failed') parts.push(make('p', 'The new graphics could not be loaded, so the original ones are used. Check the internet and try again.', 'bad'));
    if (!G.kept) parts.push(make('p', 'This browser could not write that down, so it is only for now.', 'bad'));
    const row = make('div', '', 'row');
    const on = G.state === 'on' || G.state === 'loading';
    row.append(press(on ? 'Use the original graphics' : G.state === 'failed' ? 'Try again' : 'Use the new graphics', 'graphics', () => G.turn(!on), on ? '' : 'go'));
    if (G.state === 'failed') row.append(press('Keep the original', 'original', () => G.turn(false)));
    parts.push(row);
    return parts;
  }

  function sharing() {
    const s = shared || { waiting: 0, sent: 0 };
    const count = (k) => k + (k === 1 ? ' match' : ' matches');
    const parts = [make('h3', 'Sharing: ' + (P.sharing ? 'on' : 'off'))];
    if (P.sharing) {
      parts.push(make('p', "After each match, what is recorded about it goes to the game's maker over the internet, to help balance the game. No names."));
      const { problem } = sharer.state();
      const wait = !taken() ? 'The server is not taking matches at the moment, so nothing is sent.'
        : s.waiting ? count(s.waiting) + ' waiting to be sent' + (problem === 'offline' ? ': there is no internet.' : '.') : 'Nothing is waiting.';
      parts.push(make('p', count(s.sent) + ' sent from this device so far. ' + wait));
    } else {
      parts.push(make('p', 'Nothing is sent.' + (P.on ? '' : ' Without recording there is nothing to share.') + (s.sent ? ' ' + count(s.sent) + ' sent before: the server deletes each after ' + KEPT_DAYS + ' days.' : '')));
    }
    const row = make('div', '', 'row');
    row.append(
      press(P.sharing ? 'Stop sharing' : 'Share matches', 'share', () => P.share(!P.sharing), '', !P.on),
      press(more ? 'Less' : 'What is sent?', 'more', () => {
        more = !more;
        draw();
      })
    );
    parts.push(row);
    if (more) {
      parts.push(
        make('p', 'Of each match that begins while sharing is on: the version of the game, the street, the rules, how hard the computer was and how long the match lasted; the goals, shots, fights, cards and penalties with their time and place on the pitch; how many played on each side, and whether with keys, touch or a pad; and two random numbers, one for the match and one for this visit.'),
        make('p', 'The server writes down the day it came, not the hour and not your internet address. Cloudflare, the company it runs on, sees that address while it passes the match on, as every website does.'),
        make('p', 'A match between devices is recorded by the one that runs it. After a match in the family room each player’s device gets the record and sends it. So a match you have played with others can still be sent by them after you stop.'),
        make('p', 'Each match is deleted after ' + KEPT_DAYS + ' days; a safety copy can last some weeks longer. Nobody can tell which ones are yours, so “Delete all” deletes them on this device only.')
      );
    }
    return parts;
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
    sure = more = false;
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
    if (sharer && FAMILY) await store.setFamily();
    if (sharer && FS.Room) FS.Room.onRecord = fromRoom;
    await store.recover(); // what a closed page left behind
    await refresh();
    asking = false;
    if (sharer) sharer.kick();
  }
  if (typeof indexedDB !== 'undefined' || asked) begin().catch(() => (P.last = 'failed'));
})();
