'use strict';
// Fight Soccer — Rookie careers: the Power Album, over all careers. It only ever
// grows, like js/collection.js. docs/legends/powers-interface.md
//
// Staying small: each entry keeps, for each number, only the MOST careers with the
// biggest one, and shows their sum. A career is kept by its own id, so reading it
// again changes nothing, and dropping all but the biggest can be done in any order
// and still gives the same. With more careers than MOST the sum is short, never over.
(function () {
  const FS = window.FS;
  const M = FS.MoveList;
  const C = FS.CareerMoves;
  const A = (FS.PowerAlbum = { KEY: 'fightsoccer.powers.v1', VERSION: 1, MOST: 12 });

  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const own = (o, k) => (obj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const careerId = (s) => typeof s === 'string' && s !== '__proto__' && /^[\w-]{1,24}$/.test(s);
  const list = (v) => (Array.isArray(v) ? v : []);
  const STATS = C.STATS;
  const STARS = M.STARS;
  const entryIds = new Set(M.ENTRIES);
  const version = (raw) => {
    const v = own(raw, 'v');
    return v === undefined || !Number.isFinite(Number(v)) ? 1 : Math.max(1, Math.floor(Number(v)));
  };

  // ---------------------------------------------------------------- the records
  // The one kept of two: a known city before none, the earlier city, then the one
  // that knows the opponent. A total order, so merging in any order keeps the same.
  const CITIES = ['rio', 'bue', 'par'];
  const rank = (r) => {
    if (!r.ch) return [1];
    const i = CITIES.indexOf(r.ch);
    return [0, i < 0 ? CITIES.length : i, r.ch, r.foe ? 0 : 1, r.foe];
  };
  function earlier(a, b) {
    const x = rank(a);
    const y = rank(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      if (x[i] === y[i]) continue;
      return x[i] < y[i] ? a : b;
    }
    return a;
  }
  const rec = (v) => C.at(v) || {};
  const RECS = ['got', 'first', 'foil'];

  // { careerId: [uses, good, goals, assists, saves, wins] }, cut to the biggest.
  function trim(by) {
    const ids = Object.keys(by).sort();
    const out = {};
    STATS.forEach((s, i) => {
      ids
        .filter((id) => by[id][i] > 0)
        .sort((a, b) => by[b][i] - by[a][i] || (a < b ? -1 : 1))
        .slice(0, A.MOST)
        .forEach((id) => {
          const row = out[id] || (out[id] = STATS.map(() => 0));
          row[i] = by[id][i];
        });
    });
    return Object.keys(out).sort().reduce((o, id) => ((o[id] = out[id]), o), {});
  }
  const num = (v) => (Number.isFinite(v) && v > 0 ? Math.min(1e9, Math.floor(v)) : 0);

  function entry(x, y) {
    // seen comes first whether it was said or follows from the rest.
    const out = { seen: 1 };
    let any = !!(own(x, 'seen') || own(y, 'seen'));
    for (const k of RECS) {
      const a = obj(own(x, k)) ? rec(x[k]) : null;
      const b = obj(own(y, k)) ? rec(y[k]) : null;
      if (a || b) {
        out[k] = a && b ? earlier(a, b) : a || b;
        any = true;
      }
    }
    const by = {};
    for (const src of [own(x, 'by'), own(y, 'by')]) {
      if (!obj(src)) continue;
      for (const id of Object.keys(src)) {
        if (!careerId(id) || !Array.isArray(src[id])) continue;
        const row = by[id] || (by[id] = STATS.map(() => 0));
        STATS.forEach((s, i) => (row[i] = Math.max(row[i], num(src[id][i]))));
      }
    }
    const kept = trim(by);
    if (Object.keys(kept).length) {
      out.by = kept;
      any = true;
    }
    // A card with anything on it has been seen.
    return any ? out : {};
  }

  // ---------------------------------------------------------------- the data
  // { v: 1, entries: { entryId: { seen, got, first, foil, by } }, looked: [entryId] }
  // Keys come in the order of the catalogue, so the same album is the same text.
  A.merge = function (a, b) {
    const looked = new Set(list(own(a, 'looked')).concat(list(own(b, 'looked'))));
    const out = { v: Math.max(version(a), version(b)), entries: {}, looked: M.ENTRIES.filter((id) => looked.has(id)) };
    for (const id of M.ENTRIES) {
      const e = entry(own(own(a, 'entries'), id), own(own(b, 'entries'), id));
      if (e.seen) out.entries[id] = e;
    }
    return out;
  };
  A.read = (raw) => A.merge(raw, null);
  A.count = (data) => M.ENTRIES.filter((id) => own(own(data, 'entries'), id) && data.entries[id].got).length;

  const facts = (e) =>
    STATS.reduce((o, s, i) => {
      const values = Object.keys((e && e.by) || {}).map((id) => e.by[id][i]).sort((a, b) => b - a);
      o[s] = values.slice(0, A.MOST).reduce((a, v) => a + v, 0);
      return o;
    }, {});
  // What a career's screen may show of one card. data: as read gives it.
  A.card = (data, id) => {
    const e = entryIds.has(id) ? own(data.entries, id) : null;
    return e ? { seen: true, got: !!e.got, foil: !!e.foil, uses: facts(e).uses } : null;
  };

  // What one career has to add, from its own data.
  A.from = function (career, P) {
    const data = C.read(P);
    const who = careerId(career) ? career : 'any';
    const out = { v: 1, entries: {}, looked: [] };
    for (const id of M.ENTRIES) {
      const got = data.got[id];
      const use = data.use[id];
      if (!got && !use && !data.seen.includes(id)) continue;
      const e = (out.entries[id] = { seen: 1 });
      if (got) e.got = got;
      if (use) {
        for (const k of ['first', 'foil']) if (use[k]) e[k] = use[k];
        e.by = { [who]: STATS.map((s) => use[s]) };
      }
    }
    return A.read(out);
  };

  // ---------------------------------------------------------------- the views
  const WORDS = ['tip', 'act', 'warn', 'weak', 'beat'];
  const starOf = (id) => FS.STARS.find((s) => s.id === id);
  // The fixed things about one card. The upgrade has no move of its own.
  function about(id) {
    const q = M.get(id);
    if (q) return { kind: q.slot === 10 ? 'legend' : 'core', slot: q.slot, name: q.name, icon: q.icon, clue: q.clue || '', words: q };
    const star = id.split('.')[0];
    const first = M.get(M.first(star));
    const she = ['caroloca', 'rainha', 'chipi'].includes(star);
    return {
      kind: 'evo',
      slot: M.EVO_LEVEL,
      name: first.name + ' UPGRADE',
      icon: '⬆️',
      clue: (M.EVO_CLUES && M.EVO_CLUES[star]) || '',
      words: {
        tip: (she ? 'Her' : 'His') + ' first move, made better at level 5.',
        act: first.act || '',
        warn: first.warn || '',
        weak: 'It sleeps on most other moves',
        beat: first.beat || '',
      },
    };
  }
  function show(data, id) {
    const e = own(data.entries, id);
    const q = about(id);
    const state = !e ? 'hidden' : e.foil ? 'foil' : e.got ? 'got' : 'seen';
    const hid = state === 'hidden';
    const story = {};
    for (const k of RECS) story[k] = e && e[k] && e[k].ch ? { ch: e[k].ch, foe: e[k].foe } : null;
    const out = {
      id,
      kind: q.kind,
      slot: q.slot,
      state,
      fresh: (state === 'got' || state === 'foil') && !data.looked.includes(id),
      name: hid ? null : q.name,
      icon: hid ? '❔' : q.icon,
      clue: q.clue,
      facts: facts(e),
      story,
    };
    for (const k of WORDS) out[k] = hid ? '' : q.words[k] || '';
    return out;
  }
  function view(data) {
    const stars = STARS.map((star) => {
      const entries = M.ENTRIES.filter((id) => id.split('.')[0] === star).map((id) => show(data, id));
      const s = starOf(star);
      return { id: star, n: s.n, pos: s.pos, got: entries.filter((q) => q.state === 'got' || q.state === 'foil').length, mastered: entries.some((q) => q.kind === 'legend' && q.state === 'foil'), entries };
    });
    const all = stars.reduce((a, s) => a.concat(s.entries), []);
    return {
      got: stars.reduce((a, s) => a + s.got, 0),
      of: M.ENTRIES.length,
      foils: all.filter((q) => q.state === 'foil').length,
      mastered: stars.filter((s) => s.mastered).length,
      masters: STARS.length,
      fresh: all.filter((q) => q.fresh).map((q) => q.id),
      stars,
    };
  }

  // ---------------------------------------------------------------- the album
  A.open = function (storage) {
    let held = A.read(null); // what this page knows, stored or not
    const stored = (key) => {
      try {
        return storage.getItem(key || A.KEY);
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
    const al = { saved: true };
    // Takes in whatever is stored now: another tab may have added to it.
    al.load = () => {
      const o = parse(stored());
      if (o) held = A.merge(held, o);
      return held;
    };
    // Reads first, then adds, then writes: two tabs only ever add.
    function write(add) {
      const before = stored();
      al.load();
      held = A.merge(held, add);
      const o = before ? parse(before) : null;
      // A newer game's album is read and never written over.
      if (o && version(o) > A.VERSION) return (al.saved = false);
      const text = JSON.stringify(Object.assign({}, held, { v: A.VERSION }));
      if (text === before) return (al.saved = true);
      try {
        // Text nobody can read is put aside, not lost.
        if (before && !o) storage.setItem(A.KEY + '.bad', before);
        storage.setItem(A.KEY, text);
        al.saved = true;
      } catch (e) {
        al.saved = false;
      }
      return al.saved;
    }
    al.add = (career, P) => write(A.from(career, P));
    // A backup's album (its text or data), added to this one.
    al.take = (raw) => write(typeof raw === 'string' ? parse(raw) : raw);
    al.view = () => view(al.load());
    al.summary = () => {
      const v = view(al.load());
      return { got: v.got, of: v.of, mastered: v.mastered, masters: v.masters, fresh: v.fresh };
    };
    al.see = () => {
      al.load();
      write({ looked: M.ENTRIES.filter((id) => held.entries[id] && held.entries[id].got) });
    };
    // The newest text there is, for a backup. A newer game's text as it stands.
    al.data = () => {
      const text = stored();
      const o = text ? parse(text) : null;
      if (o && version(o) > A.VERSION) return text;
      return JSON.stringify(al.load());
    };
    return al;
  };
})();
