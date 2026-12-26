'use strict';
// Fight Soccer — Rookie careers: the nicknames a player can earn and wear. What each
// takes, who has earned what in this career, and who wears which. Looks only.
// docs/legends/wave-3b-interface.md. Started by js/career.js with its helpers.
//
// s.titles = {
//   v: 1,
//   on: { who: titleId },                 what each wears
//   got: { who: { titleId: { n, d } } },  earned in this career. n, d: match and day, when known
//   bici: { who: n }, rw: { who: n },     bicycle kick goals, wins against the rival
//   met: n,                               rivalry meetings there were at the last save
//   late: 1, partial: 1,                  bicycle kicks, rivalry wins: counted only from some day on
//   cap: {                                the captain's numbers belong to the person, not the place
//     who,                                who wears the armband
//     base: { goals, assists, fights, cups: [], use: { moveId: n } },   the place when he took it
//     held: { who: { goals, assists, fights, cups: [], moves: [] } },   what each did before
//     since: { who: 1 },                  counting began late for him
//     order: [who],                       oldest first
//   },
// }
// who: a star's id, 'r:captain' or 'l:lid'. Nobody is matched by name. A newer game's
// s.titles (v above 1) is left exactly as it is.
(function () {
  const FS = window.FS;
  const CITIES = ['rio', 'bue', 'par', 'tour'];
  // Each is earned by one person within one career.
  const LIST = [
    { id: 'goals', name: 'The Goal Machine', icon: '⚽', need: 50, text: 'Score 50 goals.' },
    { id: 'street', name: 'The Street King', icon: '🥊', need: 25, text: 'Win 25 fights.' },
    { id: 'clean', name: 'The Untouchable', icon: '🧤', need: 20, text: 'Keep 20 clean sheets in goal.' },
    { id: 'acrobat', name: 'The Acrobat', icon: '🚲', need: 15, text: 'Score 15 bicycle kicks.' },
    { id: 'rival', name: 'The Rival Slayer', icon: '⚔️', need: 5, text: 'Play in 5 wins over your rival.' },
    { id: 'maestro', name: 'The Maestro', icon: '🎼', need: 100, text: 'Set up 100 goals.' },
    { id: 'myth', name: 'The Myth', icon: '🐉', need: 4, text: 'Make a move from all 4 levels work.' },
    { id: 'immortal', name: 'The Immortal', icon: '💎', need: 4, text: 'Win Rio, Buenos Aires, Paris and the Tour.' },
  ];
  const by = new Map(LIST.map((q) => [q.id, q]));
  const LATE = 'Counting since nicknames arrived.';

  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const own = (o, k) => (obj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const list = (v) => (Array.isArray(v) ? v : []);
  const num = (v) => (Number.isFinite(v) && v > 0 ? Math.min(1e6, Math.floor(v)) : 0);
  const word = (v) => typeof v === 'string' && v !== '' && v.length <= 28 && v !== '__proto__' && v !== 'constructor' && v !== 'prototype';
  const words = (v, most) => [...new Set(list(v).filter(word))].slice(0, most);
  const CAPTAINS = 24; // the most captains a career keeps numbers for
  const PEOPLE = 80;

  FS.CareerTitles = function (H) {
    const whoOf = H.whoOf;
    const newer = (t) => obj(t) && Number.isInteger(t.v) && t.v > 1;
    const blankCap = (who) => ({ who, base: { goals: 0, assists: 0, fights: 0, cups: [], use: {} }, held: {}, since: {}, order: [who] });
    const fresh = () => ({ v: 1, on: {}, got: {}, bici: {}, rw: {}, met: 0, cap: null });
    const keeper = (key) => key !== 'captain' && !!H.star(key) && H.star(key).pos === 'gk';
    const person = (s, key) => own(s.people, key) || {};
    const stat = (s, key, k) => num((person(s, key).st || {})[k]);
    const cupsOf = (s, key) => words(person(s, key).cups, 24);
    const meetings = (s) => num((s.totals || {}).w) + num((s.totals || {}).l);
    const today = () => (FS.CareerHistory ? FS.CareerHistory.today() : 0);
    const uses = (s) => (FS.CareerMoves ? FS.CareerMoves.read(s.powers).use : {});

    // How often each of the captain's moves has come off, whoever was captain.
    function successes(s) {
      const use = uses(s);
      const out = {};
      for (const q of FS.MoveList.of('captain')) {
        const u = use[q.id];
        const n = u ? u.good + u.goals + u.assists + u.saves + u.wins : 0;
        if (n) out[q.id] = n;
      }
      return out;
    }
    // The captain's place as it stands: what a new captain starts from.
    const place = (s) => ({ goals: stat(s, 'captain', 'goals'), assists: stat(s, 'captain', 'assists'), fights: stat(s, 'captain', 'fights'), cups: cupsOf(s, 'captain'), use: successes(s) });

    // What one captain has done: what was put by, and since he last took the armband.
    function tenure(s, t, who) {
      const held = own(t.cap.held, who) || {};
      const out = { goals: num(held.goals), assists: num(held.assists), fights: num(held.fights), cups: list(held.cups), moves: list(held.moves) };
      if (t.cap.who !== who) return out;
      const now = place(s);
      const base = t.cap.base;
      for (const k of ['goals', 'assists', 'fights']) out[k] += Math.max(0, now[k] - num(base[k]));
      out.cups = [...new Set(out.cups.concat(now.cups.filter((c) => !list(base.cups).includes(c))))];
      out.moves = [...new Set(out.moves.concat(Object.keys(now.use).filter((m) => now.use[m] > num(own(base.use, m)))))];
      return out;
    }

    // Four powers, one of each level: a star's own four, and as many of a captain's,
    // whose copies of one level do for each other.
    function mastered(s, t, key, who) {
      const moves = key === 'captain' ? tenure(s, t, who).moves : null;
      const use = moves ? null : uses(s);
      const done = (q) => (moves ? moves.includes(q.id) : !!(use[q.id] && use[q.id].foil));
      return FS.MoveList.SLOTS.filter((slot) => FS.MoveList.of(key).some((q) => q.slot === slot && done(q))).length;
    }
    const cupsFor = (s, t, key, who) => (key === 'captain' ? tenure(s, t, who).cups : cupsOf(s, key));
    function value(s, t, key, who, id) {
      const st = (k) => (key === 'captain' ? tenure(s, t, who)[k] : stat(s, key, k));
      if (id === 'goals') return st('goals');
      if (id === 'street') return st('fights');
      if (id === 'maestro') return st('assists');
      if (id === 'clean') return keeper(key) ? stat(s, key, 'clean') : 0;
      if (id === 'acrobat') return num(own(t.bici, who));
      if (id === 'rival') return num(own(t.rw, who));
      if (id === 'myth') return mastered(s, t, key, who);
      return CITIES.filter((c) => cupsFor(s, t, key, who).includes(c)).length;
    }
    // Could this person still get there in this career? A keeper stays in goal: no shot,
    // no bicycle kick and nobody to fight, but only a keeper keeps a clean sheet. A city
    // won without somebody stays won.
    function can(s, t, key, who, id) {
      if (id === 'clean') return keeper(key);
      if (id === 'goals' || id === 'acrobat' || id === 'street') return !keeper(key);
      if (id !== 'immortal') return true;
      const mine = cupsFor(s, t, key, who);
      return CITIES.every((c) => mine.includes(c) || !(own(s.chapters, c) || {}).cleared);
    }
    // Why the number may be less than what somebody did.
    function since(t, key, who, id) {
      if (id === 'acrobat') return t.late ? LATE : '';
      if (key === 'captain' && own(t.cap.since, who)) return LATE;
      return id === 'rival' && t.partial ? 'Counting since the Passport came.' : '';
    }

    // ---------------------------------------------------------------- reading a save
    // A damaged piece is dropped and the rest kept. A title id from a newer game stays.
    function counts(raw) {
      const out = {};
      if (obj(raw)) for (const k of Object.keys(raw).slice(0, PEOPLE)) if (word(k) && num(raw[k])) out[k] = num(raw[k]);
      return out;
    }
    const tallies = (q) => ({ goals: num(own(q, 'goals')), assists: num(own(q, 'assists')), fights: num(own(q, 'fights')), cups: words(own(q, 'cups'), 24) });
    function repairCap(raw, who) {
      if (!obj(raw) || !word(raw.who)) return null;
      const out = blankCap(raw.who);
      out.base = obj(raw.base) ? Object.assign(tallies(raw.base), { use: counts(raw.base.use) }) : null;
      const held = own(raw, 'held');
      if (obj(held)) for (const k of Object.keys(held).slice(0, CAPTAINS)) if (word(k)) out.held[k] = Object.assign(tallies(held[k]), { moves: words(own(held[k], 'moves'), 24) });
      const late = own(raw, 'since');
      if (obj(late)) for (const k of Object.keys(late).slice(0, CAPTAINS)) if (word(k) && late[k]) out.since[k] = 1;
      out.order = words(raw.order, CAPTAINS).filter((k) => k !== out.who).concat(out.who);
      // Changed by a game that knows nothing of this: whose the new numbers are, nobody can say.
      if (out.who !== who && out.who !== 'l:') {
        out.who = who;
        out.order = out.order.filter((k) => k !== who).concat(who);
        out.base = null;
        out.since[who] = 1;
      }
      return out;
    }
    function repair(raw, who) {
      const t = fresh();
      // What a newer game added beside this is carried along.
      for (const k of Object.keys(raw).slice(0, 24)) if (!(k in t) && word(k) && k !== 'late' && k !== 'partial' && JSON.stringify(raw[k]).length <= 2000) t[k] = raw[k];
      if (obj(raw.on)) for (const k of Object.keys(raw.on).slice(0, PEOPLE)) if (word(k) && word(raw.on[k])) t.on[k] = raw.on[k];
      if (obj(raw.got)) {
        for (const k of Object.keys(raw.got).slice(0, PEOPLE)) {
          if (!word(k) || !obj(raw.got[k])) continue;
          const mine = (t.got[k] = {});
          for (const id of Object.keys(raw.got[k]).slice(0, 24)) {
            const q = raw.got[k][id];
            if (word(id) && obj(q)) mine[id] = Object.assign({}, num(q.n) && { n: num(q.n) }, num(q.d) && { d: num(q.d) });
          }
        }
      }
      t.bici = counts(raw.bici);
      t.rw = counts(raw.rw);
      if (raw.late) t.late = 1;
      if (raw.partial) t.partial = 1;
      t.cap = repairCap(raw.cap, who);
      return t;
    }
    // Did one person wear the armband for every match there has been? A ready captain has
    // never been replaced: there is no way back to one.
    function alone(s) {
      if (s.captain.kind === 'ready' || !stat(s, 'captain', 'games')) return true;
      const p = s.past;
      if (!obj(p) || p.v !== 1 || !obj(p.from) || p.from.old !== '') return false;
      const all = list(p.captains);
      return all.length > 0 && all.every((c) => c.n === all[0].n);
    }
    // A career from before there were nicknames. Only what it says is counted.
    function old(s, who) {
      const t = fresh();
      const one = alone(s);
      t.cap = blankCap(who);
      if (!one) {
        t.cap.base = place(s);
        t.cap.since[who] = 1;
      }
      const past = obj(s.past) && s.past.v === 1 ? s.past : null;
      for (const key of Object.keys((past && past.people) || {})) {
        if (!(key === 'captain' ? one : H.star(key))) continue;
        const n = num(past.people[key].rw);
        if (n) t.rw[key === 'captain' ? who : key] = n;
      }
      if (stat(s, 'captain', 'games')) t.late = 1;
      if (!past || (past.from || {}).old) t.partial = 1;
      return t;
    }
    // A design nobody numbered gets its number as js/career.js would give it, so that what
    // it has earned is under the same name from the start.
    function number(s) {
      const l = s.captain.kind === 'custom' && s.captain.legend;
      if (!l || (typeof l.lid === 'string' && l.lid)) return;
      let h = 2166136261;
      for (const c of s.id + ':' + s.seq + ':' + JSON.stringify(l)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
      l.lid = 'k' + h.toString(36).padStart(7, '0');
    }

    // Puts down everything somebody has earned by now. stamp: when, or nothing when that
    // is not known.
    function earn(s, t, key, stamp) {
      const who = whoOf(s, key);
      for (const q of LIST) {
        if (own(own(t.got, who), q.id) || !can(s, t, key, who, q.id) || value(s, t, key, who, q.id) < q.need) continue;
        const mine = own(t.got, who) || (t.got[who] = {});
        mine[q.id] = Object.assign({}, stamp);
      }
    }
    const playable = (s, key) => own(s.people, key) !== undefined && (key === 'captain' || !!H.star(key));

    function read(s) {
      if (newer(s.titles)) return;
      number(s);
      const who = whoOf(s, 'captain');
      const raw = obj(s.titles) && s.titles.v === 1 ? s.titles : null;
      const t = raw ? repair(raw, who) : old(s, who);
      if (!t.cap) {
        t.cap = Object.assign(blankCap(who), { base: place(s) });
        if (stat(s, 'captain', 'games')) t.cap.since[who] = 1;
      }
      if (!t.cap.base) t.cap.base = place(s);
      t.met = raw && Number.isInteger(raw.met) ? num(raw.met) : meetings(s);
      // What is already done is there without a word about it.
      for (const key of Object.keys(s.people)) if (playable(s, key)) earn(s, t, key, null);
      s.titles = t;
    }

    // A new captain: the last one's numbers are put by, and the next one's start here.
    function armband(s, t) {
      const who = whoOf(s, 'captain');
      if (!t.cap) t.cap = blankCap(who);
      const c = t.cap;
      if (c.who === who) return;
      if (c.who !== 'l:') {
        c.held[c.who] = tenure(s, t, c.who);
        c.base = place(s);
      }
      // 'l:' was a design that had no number yet: the same person.
      c.order = c.order.filter((k) => k !== 'l:' && k !== who).concat(who);
      c.who = who;
      // Too many: the oldest with nothing earned go first.
      while (c.order.length > CAPTAINS) {
        const at = c.order.findIndex((k) => k !== who && !Object.keys(own(t.got, k) || {}).length);
        const [gone] = c.order.splice(Math.max(0, at), 1);
        delete c.held[gone];
        delete c.since[gone];
      }
    }
    function ensure(s) {
      if (!obj(s.titles)) read(s);
      return newer(s.titles) ? null : s.titles;
    }

    function sync(next) {
      const t = ensure(next);
      if (!t) return;
      armband(next, t);
      t.met = meetings(next);
      const stamp = Object.assign({}, num(next.seq) && { n: num(next.seq) }, today() && { d: today() });
      for (const key of H.members(next)) if (playable(next, key)) earn(next, t, key, stamp);
    }

    // One finished match, before it is saved: what nothing else counts. A shootout is in
    // no report's goals. Replays count as the career's own numbers do, but a replay never
    // wins anything from the rival.
    function count(next, keys, r, match) {
      const t = ensure(next);
      if (!t) return;
      armband(next, t);
      const add = (to, key) => {
        const who = whoOf(next, key);
        to[who] = Math.min(1e6, num(own(to, who)) + 1);
      };
      for (const g of list(r.report && r.report.goals)) if (g && g.team === 0 && !g.own && g.bici && keys.includes(g.key)) add(t.bici, g.key);
      if (meetings(next) > t.met && r.winner === 0 && !(match && match.replay)) for (const key of keys) add(t.rw, key);
      t.met = meetings(next);
    }

    // ---------------------------------------------------------------- wearing one
    function worn(s, key) {
      const t = s.titles;
      if (!obj(t) || newer(t)) return null;
      const q = by.get(own(t.on, whoOf(s, key)));
      return q ? { id: q.id, name: q.name, icon: q.icon } : null;
    }
    // Earned here, or in any career on this device.
    const mayWear = (t, who, id, book) => !!own(own(t.got, who), id) || (!!book && book.of(who).includes(id));
    function nameOf(s, key) {
      if (key !== 'captain') return H.star(key).n;
      const c = s.captain;
      const q = c.kind === 'custom' ? c.legend : FS.Career.ready(c.id);
      return String((q && q.n) || 'Your captain');
    }

    // What the screen is given. got: earned in this career. can: he could do it in this one.
    function view(s, key, book) {
      const t = s.titles;
      if (!obj(t) || newer(t) || !t.cap || !playable(s, key)) return null;
      const who = whoOf(s, key);
      const on = worn(s, key);
      const out = [];
      for (const q of LIST) {
        const got = !!own(own(t.got, who), q.id);
        const wear = mayWear(t, who, q.id, book);
        const able = can(s, t, key, who, q.id);
        if (!able && !wear) continue; // nothing he could ever do
        const n = value(s, t, key, who, q.id);
        out.push({
          id: q.id, name: q.name, icon: q.icon, text: q.text, n: got ? Math.max(n, q.need) : n, need: q.need,
          state: on && on.id === q.id ? 'on' : wear ? 'open' : 'locked', got, can: able, since: got || !able ? '' : since(t, key, who, q.id),
        });
      }
      return { key, who, name: nameOf(s, key), worn: on ? on.id : null, list: out };
    }

    function equip(next, key, id, book) {
      const t = ensure(next);
      if (!t || !playable(next, key)) return false;
      const who = whoOf(next, key);
      if (id === null) {
        delete t.on[who];
        return true;
      }
      if (!by.has(id) || !mayWear(t, who, id, book)) return false;
      t.on[who] = id;
      return true;
    }

    return { fresh, count, sync, worn, view, equip, read };
  };

  const T = FS.CareerTitles;
  T.LIST = LIST;
  T.get = (id) => by.get(id) || null;
  // Repairs s.titles of a save that is being read. An old save gets one here, in silence.
  // js/careersave.js calls this, so it has its own helpers, the same as js/career.js's.
  const star = (id) => FS.STARS.find((q) => q.id === id) || null;
  const whoOf = (s, key) => (key !== 'captain' ? key : s.captain.kind === 'custom' ? 'l:' + ((s.captain.legend || {}).lid || '') : 'r:' + s.captain.id);
  const members = (s) => ['captain', s.team.gk].concat(s.team.out, s.team.bench);
  T.read = (s) => {
    try {
      T({ star, members, whoOf }).read(s);
    } catch (e) {
      console.error(e);
    }
  };
})();
