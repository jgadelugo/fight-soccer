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
  const careerKey = () => (FS.Career && FS.Career.KEY) || 'fightsoccer.career.v1';
  const PARTS = () => [['legends', LEGENDS], ['career', careerKey()], ['practice', PRACTICE]];
  const MOST = 400000; // characters: far more than a full shelf and a career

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
  function careerOf(o) {
    if (!isObject(o)) return null;
    if (!FS.Career || !FS.Career.create) return { say: 'a career' };
    try {
      const c = FS.Career.create({ storage: { getItem: () => JSON.stringify(o), setItem: () => {} } });
      if (c.load() !== 'ok') return null;
      const v = c.view();
      const done = v.fixtures.filter((f) => f.state === 'done').length;
      return { say: v.origin.name + ' career, ' + done + ' of ' + v.fixtures.length + ' matches' };
    } catch (e) {
      return null;
    }
  }
  const hasLegends = (s) => !!(s.list.length || s.powers.length || s.accs.length || s.beaten.length || s.streak || s.best || s.forge);

  // One line per thing worth keeping. Broken things are left out; bad: their names.
  S.describe = function (data) {
    const say = [];
    const bad = [];
    if (data.legends !== undefined) {
      if (isObject(data.legends)) {
        const s = L.cleanStore(data.legends);
        if (hasLegends(s)) {
          const bits = [plural(s.list.length, 'Legend')];
          if (s.powers.length) bits.push(plural(s.powers.length, 'power'));
          if (s.beaten.length) bits.push(plural(s.beaten.length, 'boss', 'bosses') + ' beaten');
          say.push(bits.join(', '));
        }
      } else bad.push('Legends');
    }
    if (data.career !== undefined) {
      const c = careerOf(data.career);
      if (c) say.push(c.say);
      else bad.push('career');
    }
    if (isObject(data.practice) && data.practice.best > 0) say.push('best target streak ' + Math.floor(data.practice.best));
    return { say, bad };
  };

  // Everything on this device. Never throws; an empty device gives no parts.
  S.collect = function (store, now) {
    const data = { v: 1, at: new Date(now === undefined ? Date.now() : now).toISOString().slice(0, 10) };
    for (const [name, key] of PARTS()) {
      let o = null;
      try {
        o = parse(store.getItem(key));
      } catch (e) {
        // no storage here
      }
      if (o) data[name] = o;
    }
    // Memory is newer when the browser refuses to store anything.
    if (L.store && hasLegends(L.store)) data.legends = JSON.parse(JSON.stringify(L.store));
    return data;
  };

  // ---------------------------------------------------------------- putting it back
  // Writes every key or none. want: { key: text, or null to remove it }
  function writeAll(store, want) {
    const was = {};
    const put = (key, text) => (text === null ? store.removeItem(key) : store.setItem(key, text));
    try {
      for (const key in want) was[key] = store.getItem(key);
      for (const key in want) put(key, want[key]);
      return true;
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
  }
  // Only the parts the copy has, and that can be read, are replaced. What was there is
  // kept for UNDO. Returns true, or false when nothing could be written.
  S.restore = function (store, data) {
    const want = {};
    if (isObject(data.legends)) want[LEGENDS] = JSON.stringify(L.cleanStore(data.legends));
    if (careerOf(data.career)) want[careerKey()] = JSON.stringify(data.career);
    if (isObject(data.practice)) want[PRACTICE] = JSON.stringify(data.practice);
    if (!Object.keys(want).length) return false;
    try {
      const was = {};
      for (const key in want) was[key] = store.getItem(key);
      want[BEFORE] = JSON.stringify(was);
    } catch (e) {
      return false;
    }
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
    for (const [, key] of PARTS()) if (was[key] === null || typeof was[key] === 'string') want[key] = was[key];
    want[BEFORE] = null;
    return writeAll(store, want);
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
    const standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
    frame(
      '<div class="top"><h2 id="svT">SAVES</h2><button class="x">CLOSE</button></div>' +
        '<p>On this device: <span class="have">' + (some ? lines(d) : 'nothing yet') + '</span></p>' +
        '<p class="dim">Your saves live only in this browser' + (standalone ? '' : ', and on an iPhone the home screen app keeps its own') + '. Keep a copy, or use one to move to another phone.</p>' +
        '<div class="row"><button class="go file"' + (some ? '' : ' disabled') + '>SAVE A COPY</button><button class="code"' + (some ? '' : ' disabled') + '>COPY AS CODE</button>' +
        (S.canUndo(box()) ? '<button class="undo">UNDO LAST RESTORE</button>' : '') + '</div>' +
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
    if (!d.say.length) return msg(d.bad.length ? WHY.bad : WHY.empty, true);
    const have = S.describe(S.collect(box()));
    const day = /^\d{4}-\d\d-\d\d$/.test(r.data.at) ? ' from ' + r.data.at : '';
    frame(
      '<h2 id="svT">USE THIS COPY?</h2><p>The copy' + day + ': <span class="have">' + lines(d) + '</span></p>' +
        '<p>On this device: ' + (have.say.length ? lines(have) : 'nothing yet') + '</p>' +
        '<p class="dim">' + (d.bad.length ? 'The ' + d.bad.join(' and ') + ' in the copy cannot be read and will be left out. ' : '') +
        'What the copy has takes the place of what is here. You can undo it afterwards.</p>' +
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
  S.close = () => S.isOpen && close();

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
    msg(what === 'undone' ? 'Undone. Your saves are as they were.' : 'Done. The copy is on this device now.');
  });
})();
