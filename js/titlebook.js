'use strict';
// Fight Soccer — Rookie careers: every nickname ever earned on this device, over all
// careers. It only ever grows, like js/poweralbum.js. docs/legends/wave-3b-interface.md
//   { v: 1, people: { who: { titleId: { d, c } } } }   d: the first day, c: the career
// who is a star's id, 'r:captain' or 'l:lid'. A title id this game does not know is kept
// and never shown. A book from a newer game is read and never written over.
//
// Staying small: there are only 22 stars and a few ready captains, but designs of your
// own have no end. The DESIGNS with the most nicknames are kept, of those the ones who
// earned their first one earliest, then by id. Past that, the last of them go.
(function () {
  const FS = window.FS;
  const B = (FS.TitleBook = { KEY: 'fightsoccer.titles.v1', VERSION: 1, DESIGNS: 200, OTHERS: 100, EACH: 24 });

  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const own = (o, k) => (obj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const WHO = /^(l:[a-z0-9-]{4,24}|r:[\w-]{1,24}|[a-z][a-z0-9]{1,23})$/;
  const isWho = (k) => WHO.test(k) && k !== 'constructor' && k !== 'prototype';
  const isTitle = (k) => /^[a-z][a-z0-9-]{0,23}$/.test(k) && k !== 'constructor' && k !== 'prototype';
  const day = (v) => (Number.isInteger(v) && v > 0 && v <= 1e6 ? v : 0);
  const career = (v) => (typeof v === 'string' && /^[\w-]{1,24}$/.test(v) && v !== '__proto__' ? v : '');
  const version = (raw) => {
    const v = own(raw, 'v');
    return v === undefined || !Number.isFinite(Number(v)) ? 1 : Math.max(1, Math.floor(Number(v)));
  };

  // The one kept of two: a day before none, the earlier day, then the lower career id.
  // A total order, so merging in any order keeps the same.
  const rank = (e) => [e.d ? 0 : 1, e.d || 0, e.c || '~'];
  function earlier(a, b) {
    const x = rank(a);
    const y = rank(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? a : b;
    return a;
  }
  function entry(v) {
    const out = {};
    if (day(own(v, 'd'))) out.d = v.d;
    if (career(own(v, 'c'))) out.c = v.c;
    return out;
  }
  function person(x, y) {
    const out = {};
    const ids = [...new Set(Object.keys(obj(x) ? x : {}).concat(Object.keys(obj(y) ? y : {})))].filter(isTitle).sort();
    for (const id of ids) {
      const a = obj(own(x, id)) ? entry(x[id]) : null;
      const b = obj(own(y, id)) ? entry(y[id]) : null;
      if (a || b) out[id] = a && b ? earlier(a, b) : a || b;
      if (Object.keys(out).length >= B.EACH) break;
    }
    return out;
  }
  // Who stays when there are too many: see the top of the file.
  const first = (p) => Math.min(...Object.keys(p).map((id) => p[id].d || 1e7));
  function cut(people) {
    const keys = Object.keys(people);
    const stay = new Set();
    for (const [design, most] of [[true, B.DESIGNS], [false, B.OTHERS]]) {
      keys.filter((k) => k.startsWith('l:') === design)
        .sort((a, b) => Object.keys(people[b]).length - Object.keys(people[a]).length || first(people[a]) - first(people[b]) || (a < b ? -1 : 1))
        .slice(0, most)
        .forEach((k) => stay.add(k));
    }
    return keys.filter((k) => stay.has(k)).sort().reduce((o, k) => ((o[k] = people[k]), o), {});
  }

  B.merge = function (a, b) {
    const x = own(a, 'people');
    const y = own(b, 'people');
    const people = {};
    for (const who of Object.keys(obj(x) ? x : {}).concat(Object.keys(obj(y) ? y : {}))) {
      if (!isWho(who) || Object.prototype.hasOwnProperty.call(people, who)) continue;
      const p = person(own(x, who), own(y, who));
      if (Object.keys(p).length) people[who] = p;
    }
    return { v: Math.max(version(a), version(b)), people: cut(people) };
  };
  B.read = (raw) => B.merge(raw, null);
  B.count = (data) => {
    const p = own(data, 'people');
    return obj(p) ? Object.keys(p).reduce((n, k) => n + (obj(p[k]) ? Object.keys(p[k]).length : 0), 0) : 0;
  };

  // What one career has to add: what s.titles says was got in it.
  B.from = function (careerId, titles) {
    const people = {};
    const got = own(titles, 'got');
    if (obj(got)) {
      for (const who of Object.keys(got)) {
        if (!isWho(who) || !obj(got[who])) continue;
        people[who] = {};
        for (const id of Object.keys(got[who])) if (isTitle(id) && obj(got[who][id])) people[who][id] = { d: got[who][id].d, c: careerId };
      }
    }
    return B.read({ people });
  };

  B.open = function (storage) {
    let held = B.read(null); // what this page knows, stored or not
    const stored = () => {
      try {
        return storage.getItem(B.KEY);
      } catch (e) {
        return null;
      }
    };
    // The text as data, or null when it cannot be read.
    const parse = (text) => {
      try {
        const o = JSON.parse(text);
        return obj(o) ? o : null;
      } catch (e) {
        return null;
      }
    };
    const book = { saved: true };
    // Takes in whatever is stored now: another tab may have added to it.
    book.load = () => {
      const o = parse(stored());
      if (o) held = B.merge(held, o);
      return held;
    };
    // Reads first, then adds, then writes: two tabs only ever add.
    function write(add) {
      const before = stored();
      book.load();
      held = B.merge(held, add);
      const o = before ? parse(before) : null;
      if (o && version(o) > B.VERSION) return (book.saved = false);
      const text = JSON.stringify(Object.assign({}, held, { v: B.VERSION }));
      // Nothing to say is nothing to write.
      if (text === before || (!before && !B.count(held))) return (book.saved = true);
      try {
        // Text nobody can read is put aside, not lost.
        if (before && !o) storage.setItem(B.KEY + '.bad', before);
        storage.setItem(B.KEY, text);
        book.saved = true;
      } catch (e) {
        book.saved = false;
      }
      return book.saved;
    }
    book.add = (careerId, titles) => write(B.from(careerId, titles));
    // A backup's book (its text or data), added to this one.
    book.take = (raw) => write(typeof raw === 'string' ? parse(raw) : raw);
    // The title ids somebody has ever earned here, newer games' among them.
    book.of = (who) => Object.keys(own(held.people, who) || {});
    // The newest text there is, for a backup. A newer game's text as it stands.
    book.data = () => {
      const text = stored();
      const o = text ? parse(text) : null;
      if (o && version(o) > B.VERSION) return text;
      return JSON.stringify(book.load());
    };
    return book;
  };
})();
