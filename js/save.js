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
  const MOST = 2000000; // characters: more than a full shelf, two careers, both albums and the nicknames at their very fullest. Games before Wave 4B read 900000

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
    const m = /FS1\.(\d{1,7})\.([\s\S]*)/.exec(s.replace(/\s+/g, ''));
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
    // A newer game's shelf stays as it stands: what this page made of it is less.
    if (L.store && !L.newer && (unsaved || (hasLegends(L.store) && stored(store, LEGENDS) === null))) out.legends = JSON.stringify(L.store);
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

  // The parts whose text is torn, by title: there is something, and nobody can read it.
  S.unread = (store) =>
    PARTS.filter((name) => {
      const text = textOf(store, name);
      return !!text && !parse(text);
    }).map((name) => TITLES[name]);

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

  // ---------------------------------------------------------------- writing several keys
  // [key, text or null] in the order given; all of them, or everything as it was. Each
  // is read back, because some browsers say yes and keep nothing. safety: keys that
  // hold what is being replaced. Going back, they are given up last, and only when all
  // the rest is back. S.stuck: the browser stopped and not all of it could be put back.
  const size = (t) => (t === null ? 0 : t.length);
  function writeAll(store, steps, safety) {
    const was = {};
    let wrote = false;
    const put = (key, text) => {
      if (text === null) store.removeItem(key);
      else store.setItem(key, text);
      if (store.getItem(key) !== text) throw new Error('not kept');
    };
    S.stuck = false;
    try {
      for (const [key] of steps) was[key] = store.getItem(key);
      for (const [key, text] of steps) {
        put(key, text);
        wrote = true;
      }
    } catch (e) {
      goBack(store, was, safety || [], put, wrote);
      return false;
    }
    return true;
  }
  // The ones that get smaller go first, so there is room for those that grow again.
  function goBack(store, was, safety, put, wrote) {
    let left = [];
    try {
      left = Object.keys(was)
        .map((key) => ({ key, grows: size(was[key]) - size(store.getItem(key)), safe: safety.includes(key) }))
        .filter((q) => store.getItem(q.key) !== was[q.key])
        .sort((a, b) => a.safe - b.safe || a.grows - b.grows);
    } catch (e) {
      S.stuck = wrote; // it will not even say what it holds
      return;
    }
    for (const q of left) {
      if (q.safe && S.stuck) break;
      try {
        put(q.key, was[q.key]);
      } catch (e) {
        S.stuck = true;
      }
    }
  }
  // { key: text } as steps: what frees room first.
  const bySize = (store, want) =>
    Object.keys(want)
      .map((key) => [key, want[key], size(want[key]) - size(stored(store, key))])
      .sort((a, b) => a[2] - b[2])
      .map(([key, text]) => [key, text]);
  // What was held in memory is stored now, or was replaced on purpose.
  function reread() {
    unsaved = false;
    for (const slot in FS.Career.lives) FS.Career.lives[slot].reread();
  }

  // Can this game read what is under a key? What it cannot is put under .bad before
  // anything takes its place.
  function understood(key, text) {
    const o = parse(text);
    if (!o || (key === LEGENDS && o.v > 1)) return false;
    const slot = key === CAREER || key === OLD ? 'classic' : key === ROOKIE ? 'rookie' : '';
    return !slot || !!FS.CareerSave.parse(text, slot);
  }
  // The steps that keep it, for the keys about to be written. Throws when there is no place.
  function keepUnread(store, want) {
    const steps = [];
    for (const key in want) {
      const now = store.getItem(key);
      if (now === null || now === want[key] || understood(key, now)) continue;
      const at = FS.CareerSave.spare(store, key + '.bad', now);
      if (!at) throw new Error('no place');
      steps.push([at, now]);
    }
    return steps;
  }

  // ---------------------------------------------------------------- what an undo holds
  // The text of each key a restore replaced (null: there was none), as the first games
  // wrote it, and beside them, which those games pass over:
  //   #after   a mark of what each key held just after, to know what has been earned since
  //   #undone  this undo would bring the copy back
  //   #back    only while an undo is half done: the other side of it
  const UNDOABLE = [LEGENDS, CAREER, OLD, ROOKIE, PRACTICE];
  const textual = (o, k) => o[k] === null || typeof o[k] === 'string';
  // A mark that changes when something of worth does: not for the Legend picked, nor
  // for how practice is set up.
  function mark(key, text) {
    if (text === null || text === undefined) return '-';
    let t = text;
    const o = key === LEGENDS || key === PRACTICE ? parse(text) : null;
    if (o) t = key === PRACTICE ? String(o.best || 0) : JSON.stringify(Object.assign(L.cleanStore(o), { cur: 0 }));
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
    return t.length + ':' + (h >>> 0);
  }
  function undoData(store) {
    const was = parse(stored(store, BEFORE));
    return was && UNDOABLE.some((k) => textual(was, k)) ? was : null;
  }

  // ---------------------------------------------------------------- restoring
  // Only the parts the copy has something in are replaced. The others stay, written
  // out if this page holds newer. What was there is kept for UNDO, and written first.
  // true, or false when nothing could be written.
  S.restore = function (store, data) {
    S.stuck = false;
    const use = S.plan(store, data).filter((p) => p.use).map((p) => p.name);
    if (!use.length) return false;
    const want = {};
    let steps;
    try {
      const newer = ahead(store);
      const was = {};
      for (const name of PARTS) {
        const key = KEYS[name];
        if (!use.includes(name) && !newer[name]) continue;
        const here = newer[name] || store.getItem(key);
        let next = newer[name];
        if (use.includes(name)) {
          const o = data[name];
          // An old career is moved over first, so it is the one that gets read.
          if (SLOTS[name]) next = JSON.stringify(o.v === 2 ? o : FS.CareerSave.read(o));
          else if (BOOKS[name]) next = joined(name, here, JSON.stringify(o));
          else next = JSON.stringify(name === 'legends' ? L.cleanStore(o) : o);
        }
        want[key] = next;
        if (!BOOKS[name]) was[key] = here;
      }
      const keeps = keepUnread(store, want);
      // A copy of albums alone replaces nothing: the undo there is stays.
      const undo = Object.keys(was).length ? JSON.stringify(keptUndo(store, was, want)) : null;
      steps = keeps.concat(undo ? [[BEFORE, undo]] : [], bySize(store, want));
    } catch (e) {
      return false;
    }
    if (!writeAll(store, steps, [BEFORE])) return false;
    reread();
    return true;
  };
  // What the undo should hold after a restore. Two in a row with nothing earned in
  // between keep the first one: what lies between is only the contents of a code.
  function keptUndo(store, was, want) {
    const old = undoData(store);
    let first = null;
    if (old && !old['#undone']) {
      const after = old['#after'] || {};
      const other = old['#back'] || {};
      const same = (k) => {
        const now = mark(k, k in was ? was[k] : store.getItem(k));
        return now === after[k] || now === mark(k, old[k]) || (textual(other, k) && now === mark(k, other[k]));
      };
      if (old['#after'] && UNDOABLE.filter((k) => textual(old, k)).every(same)) first = old;
    }
    const out = Object.assign({}, was);
    const after = {};
    for (const k of UNDOABLE) {
      if (first && textual(first, k)) out[k] = first[k];
      if (textual(out, k)) after[k] = mark(k, k in want ? want[k] : store.getItem(k));
    }
    out['#after'] = after;
    return out;
  }

  // ---------------------------------------------------------------- undoing
  // An undo swaps: what is here goes where the undo was, so it can be undone itself.
  // { want, swap }: what gets written, and what takes its place in the undo.
  function undoing(store) {
    const old = undoData(store);
    if (!old) return null;
    const want = {};
    for (const k of UNDOABLE) if (textual(old, k)) want[k] = old[k];
    // A restore made by version 1 of the career put it under the old key.
    if (want[OLD] !== undefined && old[CAREER] === undefined) {
      const moved = FS.CareerSave.read(parse(want[OLD]));
      want[CAREER] = moved ? JSON.stringify(moved) : null;
    }
    const newer = ahead(store);
    const here = (key) => {
      const name = PARTS.find((p) => KEYS[p] === key);
      return (name && newer[name]) || stored(store, key);
    };
    const back = old['#back'] || {};
    const swap = {};
    const after = {};
    let ask = false;
    for (const k in want) {
      const now = here(k);
      const m = mark(k, now);
      const half = textual(back, k) && (m === mark(k, back[k]) || m === mark(k, want[k]));
      // An undo that was cut off leaves each key on one side or the other.
      swap[k] = half ? back[k] : now;
      after[k] = mark(k, want[k]);
      const known = old['#after'] && (m === old['#after'][k] || half);
      if (!known && m !== after[k]) ask = true;
    }
    swap['#after'] = after;
    if (!old['#undone']) swap['#undone'] = true;
    const all = Object.assign({}, want);
    for (const name of PARTS) if (newer[name] && !(KEYS[name] in all)) all[KEYS[name]] = newer[name];
    return { old, want, all, swap, ask, here };
  }
  S.canUndo = (store) => !!undoData(store);
  // For the panel. { redo, ask, parts: [{ title, here, back }] }, or null. ask: something
  // has been earned since the restore, or it cannot be known.
  S.undoInfo = function (store) {
    let q = null;
    try {
      q = undoing(store);
    } catch (e) {
      return null;
    }
    if (!q) return null;
    const words = (name, text) => {
      const o = parse(text);
      const t = o ? SAY[name](o) : text === null ? '' : null;
      return t === null ? 'one that cannot be read' : t || 'nothing';
    };
    const parts = ['legends', 'career', 'rookie', 'practice']
      .filter((name) => KEYS[name] in q.want && mark(KEYS[name], q.here(KEYS[name])) !== mark(KEYS[name], q.want[KEYS[name]]))
      .map((name) => ({ title: TITLES[name], here: words(name, q.here(KEYS[name])), back: words(name, q.want[KEYS[name]]) }));
    return { redo: !!q.old['#undone'], ask: q.ask, parts };
  };
  S.undo = function (store) {
    S.stuck = false;
    let q;
    let keeps;
    try {
      q = undoing(store);
      if (!q) return false;
      keeps = keepUnread(store, q.all);
    } catch (e) {
      return false;
    }
    const first = stored(store, BEFORE);
    // Both sides go into the undo first, so that either can be had back whenever this is
    // cut off. With no room for both, the undo keeps what it has until the end.
    writeAll(store, [[BEFORE, JSON.stringify(Object.assign({}, q.old, q.want, { '#back': q.swap }))]]);
    const half = stored(store, BEFORE);
    const steps = keeps.concat(bySize(store, q.all), [[BEFORE, JSON.stringify(q.swap)]]);
    if (!writeAll(store, steps, [BEFORE])) {
      if (!S.stuck && half !== first) writeAll(store, [[BEFORE, first]]);
      return false;
    }
    reread();
    return true;
  };

  // ---------------------------------------------------------------- careers kept aside
  // Where a career that is no longer the one being played may be.
  function places() {
    const out = [];
    const add = (slot, base) => {
      for (let i = 1; i <= FS.CareerSave.PLACES; i++) out.push({ slot, key: i > 1 ? base + '.' + i : base });
    };
    out.push({ slot: 'rookie', key: ASIDE });
    add('rookie', ROOKIE + '.hold');
    add('rookie', ROOKIE + '.bad');
    add('classic', CAREER + '.hold');
    add('classic', CAREER + '.bad');
    return out;
  }
  // [{ slot, key, say }], each career once. say: '' for one this game cannot read.
  S.kept = function (store) {
    const seen = [stored(store, ROOKIE), stored(store, CAREER)];
    const out = [];
    for (const q of places()) {
      const text = stored(store, q.key);
      if (!text || seen.includes(text)) continue;
      seen.push(text);
      const o = parse(text);
      out.push({ slot: q.slot, key: q.key, say: (o && careerOf(o, q.slot === 'rookie' ? 'rookie' : 'career')) || '' });
    }
    return out;
  };
  // The Rookie career that was replaced, in words, or ''.
  const firstKept = (store) => S.kept(store).find((q) => q.slot === 'rookie' && q.say);
  S.aside = (store) => (firstKept(store) || { say: '' }).say;
  // Puts one back (key: from S.kept), and the one there now takes its place, so nothing
  // is lost. true when it was done.
  S.swap = function (store, key) {
    S.stuck = false;
    let steps;
    let hold;
    try {
      const q = key ? S.kept(store).find((k) => k.key === key) : firstKept(store);
      if (!q) return false;
      const name = q.slot === 'rookie' ? 'rookie' : 'career';
      const place = KEYS[name];
      const back = store.getItem(q.key);
      const now = ahead(store)[name] || store.getItem(place);
      // What is stored may not be what this page holds: that one is kept too.
      const keeps = keepUnread(store, { [place]: back }).filter(([, t]) => t !== now);
      // The one there now is held in a third place while the two change over.
      hold = now === null ? null : FS.CareerSave.spare(store, place + '.hold', now);
      if (now !== null && !hold) return false;
      steps = keeps.concat(hold ? [[hold, now]] : [], [[place, back], [q.key, now]], hold ? [[hold, null]] : []);
    } catch (e) {
      return false;
    }
    if (!writeAll(store, steps, hold ? [hold] : [])) return false;
    reread();
    return true;
  };
  // A played career that a new Rookie one would push out for good, in words, or ''.
  S.doomed = function (store) {
    const now = ahead(store).rookie || stored(store, ROOKIE);
    const old = stored(store, ASIDE);
    if (!now || !old || now === old) return '';
    const [a, b] = [now, old].map((t) => FS.CareerSave.parse(t, 'rookie'));
    if (!FS.CareerSave.played(a) || !FS.CareerSave.played(b)) return '';
    try {
      const c = FS.Career.create({ slot: 'rookie', storage: { getItem: (k) => (k === ROOKIE ? old : null), setItem: () => {} } });
      if (c.load() !== 'ok') return '';
      const v = c.view();
      return 'the ' + v.origin.name + ' Rookie career (captain level ' + v.team.captain.level + ')';
    } catch (e) {
      return '';
    }
  };

  // The text of a copy as a file, or null when the game could not read it back.
  S.fileOf = function (data) {
    const text = 'Fight Soccer save, ' + data.at + '. In the game, open SAVES and use this file or code.\n' + S.toCode(data) + '\n';
    return S.fromText(text).data ? text : null;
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
    big: 'Your saves are too big to fit in one copy, so no copy was made. They are all still on this device.',
    blocked: 'This browser will not let the game read your saves.',
  };
  // It stopped part way and could not put everything back: say what still can.
  const STUCK = {
    restore: 'This browser stopped saving part way. Press UNDO LAST RESTORE to get your saves back.',
    undo: 'This browser stopped saving part way. Press the same button again to finish.',
    swap: 'This browser stopped saving part way. Your careers are still kept here.',
  };
  let busy = false; // done, and the page is starting again: a second press does nothing
  const failed = (what) => {
    // A restore that never wrote its undo has replaced nothing.
    if (!S.stuck || (what === 'restore' && !S.canUndo(box()))) return msg(WHY.full, true);
    home();
    msg(STUCK[what], true);
  };
  const reads = () => {
    try {
      window.localStorage.getItem(LEGENDS);
      return true;
    } catch (e) {
      return false;
    }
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
  #saves .kept { margin-top: 10px; border-top: 1px solid #3a3650; }
  #saves .kept + p { margin-top: 10px; padding-top: 6px; border-top: 1px solid #3a3650; }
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
    if (b) b.addEventListener('click', () => !busy && performance.now() - shownAt > 400 && fn()); // not the tap that opened it
  }
  function frame(html) {
    el.innerHTML = '<div class="sp" role="dialog" aria-modal="true" aria-labelledby="svT">' + html + '<p class="msg" role="status"></p></div>';
    shownAt = performance.now();
  }

  function home() {
    const data = S.collect(box());
    const d = S.describe(data);
    const some = d.say.length > 0;
    const info = S.undoInfo(box());
    const kept = S.kept(box());
    // One line and one button for each career that is kept aside.
    const keptRow = (q, i) => {
      const kind = q.slot === 'rookie' ? 'Rookie' : 'Classic';
      const what = q.say ? 'Kept from before: <span class="have">' + safe(q.say) + '</span>' : 'A ' + kind + ' career is kept here that this game cannot read. An update may read it.';
      return '<div class="kept"><p>' + what + '</p><div class="row"><button class="swap" data-i="' + i + '">' + (q.say ? 'BRING IT BACK' : 'PUT IT BACK') + '</button><span class="dim">The ' + kind + ' career you have now is kept in its place.</span></div></div>';
    };
    const standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
    frame(
      '<div class="top"><h2 id="svT">SAVES</h2><button class="x">CLOSE</button></div>' +
        '<p>On this device: <span class="have">' + (some ? lines(d) : reads() ? 'nothing yet' : WHY.blocked) + '</span></p>' +
        '<p class="dim">Your saves live only in this browser' + (standalone ? '' : ', and on an iPhone the home screen app keeps its own') + '. Keep a copy, or use one to move to another phone.</p>' +
        '<div class="row"><button class="go file"' + (some ? '' : ' disabled') + '>SAVE A COPY</button><button class="code"' + (some ? '' : ' disabled') + '>COPY AS CODE</button>' +
        (info ? '<button class="undo">' + (info.redo ? 'PUT THE COPY BACK' : 'UNDO LAST RESTORE') + '</button>' : '') + '</div>' +
        kept.map(keptRow).join('') +
        '<p>Have a copy already?</p>' +
        '<div class="row"><textarea aria-label="Paste a code" placeholder="Paste a code here" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>' +
        '<button class="use">USE CODE</button><button class="pick">OPEN A FILE</button><input type="file" accept=".txt,text/plain" hidden></div>'
    );
    on('.x', close);
    on('.file', () => {
      // Read again: another tab may have played on since the panel opened.
      const data = S.collect(box());
      const text = S.fileOf(data);
      if (!text) return msg(WHY.big, true);
      const name = 'fight-soccer-save-' + data.at + '.txt';
      const file = typeof File === 'function' ? new File([text], name, { type: 'text/plain' }) : null;
      // A phone has no simple place for downloads: its share sheet can save or send it.
      if (FS.Touch && FS.Touch.on && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).then(() => msg('Copy made.'), (e) => e && e.name !== 'AbortError' && download(name, text));
      } else download(name, text);
    });
    on('.code', () => {
      const data = S.collect(box());
      if (!S.fileOf(data)) return msg(WHY.big, true);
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
      const now = S.undoInfo(box());
      if (!now) return home();
      if (now.ask) askUndo(now);
      else undo(now.redo);
    });
    el.querySelectorAll('.swap').forEach((b) =>
      b.addEventListener('click', () => {
        if (busy || performance.now() - shownAt <= 400) return;
        if (S.swap(box(), kept[+b.dataset.i].key)) again('swapped');
        else failed('swap');
      })
    );
    on('.use', () => read($('textarea').value));
    on('.pick', () => $('input').click());
    $('input').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > MOST) return msg(WHY.none, true);
      f.text().then(read, () => msg(WHY.bad, true));
    });
    const torn = d.bad.concat(S.unread(box()));
    if (torn.length) msg('The ' + torn.join(' and ') + ' saved here cannot be read.', true);
  }
  function undo(redo) {
    if (S.undo(box())) again(redo ? 'redone' : 'undone');
    else failed('undo');
  }
  // CANCEL: the list again, with the button that asked still chosen for whoever has only keys.
  function back(q) {
    home();
    ($(q) || $('.x')).focus();
  }
  // Something has been earned since: show what changes before it does.
  function askUndo(info) {
    const span = (text) => '<span class="have">' + safe(text) + '</span>';
    frame(
      '<h2 id="svT">' + (info.redo ? 'PUT THE COPY BACK?' : 'UNDO THE RESTORE?') + '</h2>' +
        '<p>Your saves may have changed since then. This swaps what you have now for what was there before:</p>' +
        info.parts.map((p) => '<p>' + p.title + ': ' + span(p.back) + ' takes the place of ' + span(p.here) + '</p>').join('') +
        '<p class="dim">What you have now is kept, so you can switch back.</p>' +
        '<div class="row"><button class="go yes">' + (info.redo ? 'PUT IT BACK' : 'UNDO IT') + '</button><button class="no">CANCEL</button></div>'
    );
    on('.yes', () => undo(info.redo));
    on('.no', () => back('.undo'));
    $('.no').focus();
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
      else failed('restore');
    });
    on('.no', () => back('.use'));
    $('.no').focus();
  }
  // Every file reads its saves when the page starts, so start it again.
  function again(what) {
    busy = true;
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
    const said = { undone: 'Undone. Your saves are as they were.', swapped: 'Done. That career is back.' };
    msg(said[what] || 'Done. The copy is on this device now.');
  });
})();
