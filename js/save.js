'use strict';
// Fight Soccer — a copy of everything you have earned, to keep somewhere else or to
// move to another phone, and the SAVES panel on the title screen.
// Legends, the career and practice are kept by the browser on this device only. A
// browser can throw that away, and the home screen app does not share it with Safari.
// The copy is one line of text, FS1.<length>.<data>, alone or inside a text file.
// The top half has no browser calls, so tools/savecheck.js can run it headless.
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const S = (FS.Save = { isOpen: false });

  const LEGENDS = 'fightsoccer.legends';
  const PRACTICE = 'fightsoccer.practice';
  const BEFORE = 'fightsoccer.before-restore'; // what a restore replaced, for UNDO
  const CAREER = FS.CareerSave.KEY;
  const ROOKIE = FS.CareerSave.ROOKIE; // the Rookie career has a place of its own
  const ASIDE = FS.CareerSave.ASIDE; // the Rookie career the last new one replaced
  const OLD = FS.CareerSave.OLD; // version 1's own key: only read, or put back by UNDO
  const Col = FS.Collection;
  const Pow = FS.PowerAlbum;
  const Nick = FS.TitleBook;
  // The albums and the nicknames are put in with what is here, never in its place, so UNDO leaves them.
  const KEYS = { legends: LEGENDS, career: CAREER, rookie: ROOKIE, practice: PRACTICE, album: Col.KEY, powers: Pow.KEY, titles: Nick.KEY };
  const TITLES = { legends: 'Legends', career: 'Classic career', rookie: 'Rookie career', practice: 'Practice', album: 'Album', powers: 'Power Album', titles: 'Nicknames' };
  const BOOKS = { album: Col, powers: Pow, titles: Nick };
  const PARTS = Object.keys(KEYS);
  const SLOTS = { career: 'classic', rookie: 'rookie' }; // the parts that are careers
  const MOST = 900000; // characters: far more than a full shelf, two careers, both albums and the nicknames

  const isObject = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const parse = (text) => {
    try {
      const o = JSON.parse(text);
      return isObject(o) ? o : null;
    } catch (e) {
      return null;
    }
  };
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

  // When the browser would not store the Legends, memory is ahead of it until it does.
  let unsaved = false;
  const save = L.save;
  L.save = () => {
    const stored = save();
    unsaved = !stored;
    return stored;
  };

  // ---------------------------------------------------------------- the code
  const enc = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  S.toCode = function (data) {
    const body = enc(JSON.stringify(data));
    return 'FS1.' + body.length + '.' + body;
  };
  // The code can sit in a longer text, and a chat app may have broken it over lines.
  // Returns { data } or { why }: 'none' no code here, 'short' the end is missing, 'bad'.
  S.fromText = function (text) {
    const s = String(text || '');
    if (s.length > MOST) return { why: 'bad' };
    const m = /FS1\.(\d{1,6})\.([\s\S]*)/.exec(s.replace(/\s+/g, ''));
    if (!m) return { why: 'none' };
    const body = m[2].slice(0, +m[1]);
    if (body.length < +m[1]) return { why: 'short' };
    try {
      const data = JSON.parse(dec(body));
      return isObject(data) ? { data } : { why: 'bad' };
    } catch (e) {
      return { why: 'bad' };
    }
  };

  // ---------------------------------------------------------------- what is in it
  // The career checks itself: js/career.js opens a pretend store that holds only this one.
  // One that is in the wrong place cannot be read.
  function careerOf(o, name) {
    const slot = SLOTS[name];
    if (!isObject(o) || !FS.CareerSave.read(o)) return null;
    try {
      const c = FS.Career.create({ slot, storage: { getItem: (k) => (k === KEYS[name] ? JSON.stringify(o) : null), setItem: () => {} } });
      if (c.load() !== 'ok') return null;
      const v = c.view();
      const done = v.fixtures.filter((f) => f.state === 'done').length;
      return v.origin.name + (slot === 'rookie' ? ' Rookie' : '') + ' career, ' + (v.fixtures.length ? done + ' of ' + v.fixtures.length + ' matches' : 'in ' + v.chapter.name);
    } catch (e) {
      return null;
    }
  }
  const hasLegends = (s) => !!(s.list.length || s.powers.length || s.accs.length || s.beaten.length || s.streak || s.best || s.forge);

  // What a part holds, in words. '' when there is nothing worth keeping, null when
  // it cannot be read.
  const SAY = {
    legends(o) {
      if (!isObject(o)) return null;
      const s = L.cleanStore(o);
      if (!hasLegends(s)) return '';
      const bits = [plural(s.list.length, 'Legend')];
      if (s.powers.length) bits.push(plural(s.powers.length, 'power'));
      if (s.beaten.length) bits.push(plural(s.beaten.length, 'boss', 'bosses') + ' beaten');
      return bits.join(', ');
    },
    career: (o) => careerOf(o, 'career'),
    rookie: (o) => careerOf(o, 'rookie'),
    practice: (o) => (isObject(o) && o.best > 0 ? 'best target streak ' + Math.floor(o.best) : ''),
    album(o) {
      if (!isObject(o)) return null;
      const n = Col.count(Col.read(o));
      return n ? plural(n, 'star') + ' in the album' : '';
    },
    powers(o) {
      if (!isObject(o)) return null;
      const n = Pow.count(Pow.read(o));
      return n ? plural(n, 'move') + ' in the Power Album' : '';
    },
    titles(o) {
      if (!isObject(o)) return null;
      const n = Nick.count(Nick.read(o));
      return n ? plural(n, 'nickname') + ' earned' : '';
    },
  };
  // Two of the same album in one. name: which of the two.
  // An album from a newer game is not ours to rewrite: it stays as it is.
  const later = (name, o) => !!o && o.v > BOOKS[name].VERSION;
  const joined = (name, a, b) => {
    const [x, y] = [parse(a), parse(b)];
    if (later(name, x)) return a;
    if (later(name, y)) return x ? a : b;
    return JSON.stringify(BOOKS[name].merge(x, y));
  };
  const sayPart = (data, name) => (data[name] === undefined ? '' : SAY[name](data[name]));
  const BAD = { legends: 'Legends', rookie: 'Rookie career' };

  // One line per thing worth keeping. Broken things are left out; bad: their names.
  S.describe = function (data) {
    const say = [];
    const bad = [];
    for (const name of PARTS) {
      const t = sayPart(data, name);
      // With two careers, each says which it is.
      if (t) say.push(name === 'career' && data.rookie ? t.replace(/ career, /, ' Classic career, ') : t);
      else if (t === null) bad.push(BAD[name] || name);
    }
    return { say, bad };
  };

  const stored = (store, key) => {
    try {
      return store.getItem(key);
    } catch (e) {
      return null; // no storage here
    }
  };
  // The parts where this page knows more than the storage does, as text.
  function ahead(store) {
    const out = {};
    if (L.store && (unsaved || (hasLegends(L.store) && stored(store, LEGENDS) === null))) out.legends = JSON.stringify(L.store);
    const books = {};
    for (const name in BOOKS) books[name] = stored(store, KEYS[name]);
    const was0 = Object.assign({}, books);
    for (const name in SLOTS) {
      const live = FS.Career.lives[SLOTS[name]];
      const career = live && live.unsaved();
      if (career) out[name] = career;
      const held = live ? { album: live.albumData(), powers: live.powerData(), titles: live.titleData() } : {};
      for (const book in held) if (held[book]) books[book] = joined(book, held[book], books[book]);
    }
    for (const name in BOOKS) if (joined(name, books[name]) !== joined(name, was0[name])) out[name] = books[name];
    const prac = FS.App && FS.App.prac;
    const was = parse(stored(store, PRACTICE));
    if (prac && prac.best > ((was && was.best) || 0)) out.practice = JSON.stringify(Object.assign({}, was, prac));
    return out;
  }
  const textOf = (store, name) => stored(store, KEYS[name]) || (name === 'career' ? stored(store, OLD) : null);

  // Everything on this device, the newest of each. Never throws; an empty device
  // gives no parts.
  S.collect = function (store, now) {
    const data = { v: 1, at: new Date(now === undefined ? Date.now() : now).toISOString().slice(0, 10) };
    const newer = ahead(store);
    for (const name of PARTS) {
      const o = parse(newer[name] || textOf(store, name));
      if (o) data[name] = o;
    }
    return data;
  };

  // ---------------------------------------------------------------- putting it back
  // Part by part, what a restore would do. here, copy: what each side holds, in words.
  // use: the copy's takes the place of what is here (what is in an album joins it). An
  // empty one never does.
  S.plan = function (store, data) {
    const have = S.collect(store);
    return PARTS.map((name) => {
      const copy = sayPart(data, name);
      const here = sayPart(have, name);
      return { name, title: TITLES[name], here: here === null ? 'one that cannot be read' : here, copy: copy || '', use: !!copy };
    });
  };

  // Writes every key or none. want: { key: text, or null to remove it }
  function writeAll(store, want) {
    const was = {};
    const put = (key, text) => (text === null ? store.removeItem(key) : store.setItem(key, text));
    try {
      for (const key in want) was[key] = store.getItem(key);
      for (const key in want) put(key, want[key]);
      // Some browsers say yes and keep nothing.
      for (const key in want) if (store.getItem(key) !== want[key]) throw new Error('not kept');
    } catch (e) {
      for (const key in was) {
        try {
          put(key, was[key]);
        } catch (err) {
          // it was there a moment ago, so it fits
        }
      }
      return false;
    }
    // What was held in memory is stored now, or was replaced on purpose.
    unsaved = false;
    for (const slot in FS.Career.lives) FS.Career.lives[slot].reread();
    return true;
  }
  // Only the parts the copy has something in are replaced. The others stay, written
  // out if this page holds newer. What was there is kept for UNDO. Returns true, or
  // false when nothing could be written.
  S.restore = function (store, data) {
    const use = S.plan(store, data).filter((p) => p.use).map((p) => p.name);
    if (!use.length) return false;
    const want = {};
    const was = {};
    const newer = ahead(store);
    try {
      for (const name of PARTS) {
        const key = KEYS[name];
        if (!use.includes(name) && !newer[name]) continue;
        was[key] = newer[name] || store.getItem(key);
        let next = newer[name];
        if (use.includes(name)) {
          const o = data[name];
          // An old career is moved over first, so it is the one that gets read.
          if (SLOTS[name]) next = JSON.stringify(o.v === 2 ? o : FS.CareerSave.read(o));
          else if (BOOKS[name]) next = joined(name, next || store.getItem(key), JSON.stringify(o));
          else next = JSON.stringify(name === 'legends' ? L.cleanStore(o) : o);
        }
        want[key] = next;
        if (BOOKS[name]) delete was[key];
      }
    } catch (e) {
      return false;
    }
    want[BEFORE] = Object.keys(was).length ? JSON.stringify(was) : null;
    return writeAll(store, want);
  };
  S.canUndo = function (store) {
    try {
      return !!parse(store.getItem(BEFORE));
    } catch (e) {
      return false;
    }
  };
  S.undo = function (store) {
    if (!S.canUndo(store)) return false;
    const was = parse(store.getItem(BEFORE));
    const want = {};
    const newer = ahead(store);
    for (const name of PARTS) if (newer[name]) want[KEYS[name]] = newer[name];
    for (const key of [LEGENDS, CAREER, OLD, ROOKIE, PRACTICE]) if (was[key] === null || typeof was[key] === 'string') want[key] = was[key];
    // A restore made by version 1 of the career put it under the old key.
    if (want[OLD] !== undefined && was[CAREER] === undefined) {
      const moved = FS.CareerSave.read(parse(want[OLD]));
      want[CAREER] = moved ? JSON.stringify(moved) : null;
    }
    want[BEFORE] = null;
    return writeAll(store, want);
  };

  // The Rookie career that the last new one replaced, in words, or ''.
  S.aside = (store) => {
    const o = parse(stored(store, ASIDE));
    return (o && careerOf(o, 'rookie')) || '';
  };
  // Puts it back, and the one there now takes its place. true when it was done.
  S.swap = function (store) {
    if (!S.aside(store)) return false;
    const now = ahead(store).rookie || stored(store, ROOKIE);
    return writeAll(store, { [ROOKIE]: stored(store, ASIDE), [ASIDE]: now });
  };

  if (typeof document === 'undefined' || !document.body) return; // the check stops here
  // ================================================================ the browser
  const box = () => {
    try {
      return window.localStorage;
    } catch (e) {
      return null;
    }
  };
  // Asks the browser not to clear the game's things when it needs room. It may say no.
  function keep() {
    if (!navigator.storage || !navigator.storage.persist || !S.describe(S.collect(box())).say.length) return;
    navigator.storage.persisted().then((yes) => yes || navigator.storage.persist()).catch(() => {});
  }
  keep();
  document.addEventListener('visibilitychange', () => document.hidden && keep());

  // ---------------------------------------------------------------- the panel
  const WHY = {
    none: 'That is not a Fight Soccer save. It starts with FS1.',
    short: 'The end of that code is missing. Copy all of it and try again.',
    bad: 'That save is damaged and cannot be read.',
    empty: 'There is nothing in that save.',
    full: 'This browser would not store it. Nothing was changed.',
  };
  const CSS = `
  #saves { position: fixed; inset: 0; z-index: 8; display: flex; align-items: flex-start; justify-content: center; overflow: auto; touch-action: pan-y;
    padding: calc(env(safe-area-inset-top) + 8px) calc(env(safe-area-inset-right) + 8px) calc(env(safe-area-inset-bottom) + 8px) calc(env(safe-area-inset-left) + 8px);
    box-sizing: border-box; background: rgba(7, 6, 13, 0.8); color: #fff; font: 15px/1.35 Arial, sans-serif; }
  #saves .sp { margin: auto; width: min(680px, 100%); box-sizing: border-box; padding: 12px 16px; border-radius: 12px; background: #15121f; border: 3px solid #ffe600; touch-action: pan-y; }
  #saves h2 { margin: 0; font: italic 24px/1.2 Impact, 'Arial Black', sans-serif; color: #ffe600; }
  #saves .top, #saves .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  #saves .top { justify-content: space-between; }
  #saves p { margin: 6px 0; }
  #saves .have { color: #6dfc9a; }
  #saves .dim { color: #c9c9d6; font-size: 13px; }
  #saves .msg { min-height: 20px; margin: 6px 0 0; color: #ffe600; }
  #saves .msg.bad { color: #ff9a8a; }
  #saves button { min-height: 46px; padding: 0 16px; border: 3px solid #111; border-radius: 8px; font: 18px Impact, 'Arial Black', sans-serif; background: #2a2a3a; color: #fff; cursor: pointer; touch-action: manipulation; }
  #saves button.go { background: #ffe600; color: #111; }
  #saves button:disabled { opacity: 0.4; cursor: default; }
  #saves button:focus-visible, #saves textarea:focus { outline: 3px solid #5cc8ff; }
  #saves textarea { flex: 1 1 220px; height: 46px; box-sizing: border-box; padding: 6px 10px; border: 2px solid #5a5a78; border-radius: 8px; resize: none; background: #fff; color: #111;
    font: 16px/1.3 Consolas, monospace; -webkit-user-select: text; user-select: text; touch-action: manipulation; }`;
  let el = null;
  let shownAt = 0;
  const $ = (q) => el.querySelector(q);
  const safe = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const lines = (d) => d.say.map((s) => safe(s)).join(' · ');
  function msg(text, bad) {
    $('.msg').textContent = text;
    $('.msg').classList.toggle('bad', !!bad);
  }
  function on(q, fn) {
    const b = $(q);
    if (b) b.addEventListener('click', () => performance.now() - shownAt > 400 && fn()); // not the tap that opened it
  }
  function frame(html) {
    el.innerHTML = '<div class="sp" role="dialog" aria-modal="true" aria-labelledby="svT">' + html + '<p class="msg" role="status"></p></div>';
    shownAt = performance.now();
  }

  function home() {
    const data = S.collect(box());
    const d = S.describe(data);
    const some = d.say.length > 0;
    const aside = S.aside(box());
    const standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
    frame(
      '<div class="top"><h2 id="svT">SAVES</h2><button class="x">CLOSE</button></div>' +
        '<p>On this device: <span class="have">' + (some ? lines(d) : 'nothing yet') + '</span></p>' +
        '<p class="dim">Your saves live only in this browser' + (standalone ? '' : ', and on an iPhone the home screen app keeps its own') + '. Keep a copy, or use one to move to another phone.</p>' +
        '<div class="row"><button class="go file"' + (some ? '' : ' disabled') + '>SAVE A COPY</button><button class="code"' + (some ? '' : ' disabled') + '>COPY AS CODE</button>' +
        (S.canUndo(box()) ? '<button class="undo">UNDO LAST RESTORE</button>' : '') + '</div>' +
        (aside ? '<p>Replaced by a new start: <span class="have">' + safe(aside) + '</span></p><div class="row"><button class="swap">BRING IT BACK</button><span class="dim">The Rookie career you have now is kept in its place.</span></div>' : '') +
        '<p>Have a copy already?</p>' +
        '<div class="row"><textarea aria-label="Paste a code" placeholder="Paste a code here" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>' +
        '<button class="use">USE CODE</button><button class="pick">OPEN A FILE</button><input type="file" accept=".txt,text/plain" hidden></div>'
    );
    const text = 'Fight Soccer save, ' + data.at + '. In the game, open SAVES and use this file or code.\n' + S.toCode(data) + '\n';
    on('.x', close);
    on('.file', () => {
      const name = 'fight-soccer-save-' + data.at + '.txt';
      const file = typeof File === 'function' ? new File([text], name, { type: 'text/plain' }) : null;
      // A phone has no simple place for downloads: its share sheet can save or send it.
      if (FS.Touch && FS.Touch.on && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).then(() => msg('Copy made.'), (e) => e && e.name !== 'AbortError' && download(name, text));
      } else download(name, text);
    });
    on('.code', () => {
      const code = S.toCode(data);
      const byHand = () => {
        const t = $('textarea');
        t.value = code;
        t.focus();
        t.select();
        msg('Copy the selected code by hand.');
      };
      if (!navigator.clipboard) return byHand();
      navigator.clipboard.writeText(code).then(() => msg('Code copied. Paste it in a note or a message to yourself.'), byHand);
    });
    on('.undo', () => {
      if (S.undo(box())) again('undone');
      else msg(WHY.full, true);
    });
    on('.swap', () => {
      if (S.swap(box())) again('swapped');
      else msg(WHY.full, true);
    });
    on('.use', () => read($('textarea').value));
    on('.pick', () => $('input').click());
    $('input').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > MOST) return msg(WHY.none, true);
      f.text().then(read, () => msg(WHY.bad, true));
    });
    if (d.bad.length) msg('The ' + d.bad.join(' and ') + ' saved here cannot be read.', true);
  }
  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    msg('Copy saved as ' + name);
  }
  function read(text) {
    const r = S.fromText(text);
    if (!r.data) return msg(WHY[r.why], true);
    const d = S.describe(r.data);
    const plan = S.plan(box(), r.data);
    if (!plan.some((p) => p.use)) return msg(d.bad.length ? WHY.bad : WHY.empty, true);
    const day = /^\d{4}-\d\d-\d\d$/.test(r.data.at) ? ' from ' + r.data.at : '';
    const span = (text) => '<span class="have">' + safe(text) + '</span>';
    const line = (p) => {
      if (BOOKS[p.name] && p.use) return '<p>' + p.title + ': the copy has ' + span(p.copy) + '. They join yours, nothing is lost.</p>';
      if (!p.use) return p.here ? '<p>' + p.title + ' stays as it is: ' + span(p.here) + '</p>' : '';
      return '<p>' + p.title + ': ' + span(p.copy) + (p.here ? ' takes the place of ' + span(p.here) : ', new on this device') + '</p>';
    };
    frame(
      '<h2 id="svT">USE THIS COPY?</h2><p>The copy' + day + ':</p>' + plan.map(line).join('') +
        '<p class="dim">' + (d.bad.length ? 'The ' + d.bad.join(' and ') + ' in the copy cannot be read and will be left out. ' : '') +
        'You can undo it afterwards.</p>' +
        '<div class="row"><button class="go yes">USE IT</button><button class="no">CANCEL</button></div>'
    );
    on('.yes', () => {
      if (S.restore(box(), r.data)) again('done');
      else msg(WHY.full, true);
    });
    on('.no', home);
    $('.no').focus();
  }
  // Every file reads its saves when the page starts, so start it again.
  function again(what) {
    try {
      sessionStorage.setItem('fightsoccer.saves', what);
    } catch (e) {
      // only the message is lost
    }
    location.reload();
  }

  // The game listens for keys on the window and swallows some: none get past the panel.
  function keys(e) {
    e.stopPropagation();
    if (e.type === 'keydown' && e.key === 'Escape') close();
  }
  S.open = function () {
    if (S.isOpen) return;
    if (!el) {
      const style = document.createElement('style');
      style.textContent = CSS;
      document.head.appendChild(style);
      el = document.createElement('div');
      el.id = 'saves';
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    S.isOpen = true;
    document.body.appendChild(el);
    for (const k of ['keydown', 'keyup']) window.addEventListener(k, keys, true);
    home();
    $('.x').focus();
  };
  function close() {
    S.isOpen = false;
    el.remove();
    for (const k of ['keydown', 'keyup']) window.removeEventListener(k, keys, true);
  }

  // After a restore: say so. The rest of the game has loaded by then.
  window.addEventListener('load', () => {
    let what = null;
    try {
      what = sessionStorage.getItem('fightsoccer.saves');
      sessionStorage.removeItem('fightsoccer.saves');
    } catch (e) {
      return;
    }
    if (!what) return;
    S.open();
    msg(what === 'undone' ? 'Undone. Your saves are as they were.' : what === 'swapped' ? 'Done. That Rookie career is back.' : 'Done. The copy is on this device now.');
  });
})();
