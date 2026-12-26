'use strict';
// Fight Soccer — Bring Your Crew: the four somebody really plays with, read out of a career
// save. docs/legends/crew-interface.md
// It only reads: no match is begun, nothing random is drawn and nothing is ever written, not
// even the album. Who plays with what is asked of the same js/careerpowers.js and
// js/careerchem.js the career uses, so what a cousin gets is what walks out in a story match.
(function () {
  const FS = window.FS;
  const CC = (FS.CrewCareer = {});
  const L = FS.Legends;
  const Rules = FS.CareerRules;
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const KIT = ['c1', 'c2', 'shorts', 'socks', 'gk'];

  // Who a career is, on a shirt.
  function me(s) {
    const C = FS.Career;
    if (typeof s.origin === 'string') return C.ORIGINS[s.origin];
    const short = Array.from(s.origin.name.replace(/ /g, '')).slice(0, 3).join('').toUpperCase() || 'YOU';
    return { name: s.origin.name, short, crew: s.origin.crew, kit: C.KITS[s.origin.kit] };
  }
  // The stars of the album: a captain only plays with a copy of a move whose owner is in it.
  function album(storage) {
    try {
      const book = FS.Collection.open(storage);
      book.load();
      return FS.STARS.map((q) => q.id).filter((id) => book.has(id));
    } catch (e) {
      return [];
    }
  }

  // A Crew out of a career as js/careersave.js reads it. stars: who is in the album.
  CC.from = function (s, stars) {
    if (!obj(s)) return null;
    const rules = Rules.of(s);
    if (!rules) return null;
    const rookie = rules === Rules.ROOKIE;
    const G = FS.CareerGrowth.under(rules);
    const star = rookie ? FS.CareerRookie.star : (id) => FS.STARS.find((q) => q.id === id) || null;
    // Only the design, as in a match: who a captain is on this device stays on it.
    const captainLegend = (o) => (o.captain.kind === 'custom' ? L.bare(L.clean(o.captain.legend)) : FS.Career.ready(o.captain.id));
    const members = (o) => ['captain', o.team.gk].concat(o.team.out, o.team.bench);
    const playing = (o) => [o.team.gk, 'captain'].concat(o.team.out);
    const squadOf = (o) => members(o).slice(1);
    const n = copy(s);
    const captain = captainLegend(n);
    if (!captain) return null;
    const kit = {};
    for (const k of KIT) kit[k] = me(n).kit[k];
    const side = { captain: rookie ? L.toRookie(captain) : captain, gk: n.team.gk, out: n.team.out.slice() };
    const four = playing(n);
    const lv = {};
    const up = {};
    for (const k of four) {
      const base = k === 'captain' ? L.star(rookie ? FS.CareerRookie.captain(captain) : captain) : star(k);
      if (!base || !has(n.people, k)) return null;
      // A choice nobody could have made waits to be made again, as in the career.
      const p = (n.people[k] = rookie ? G.reconcile(n.people[k], base) : n.people[k]);
      lv[k] = G.levelOf(p.xp || 0).level;
      if (p.picks && p.picks.length) up[k] = p.picks.map((q) => ({ l: q.l, id: q.id }));
    }
    const mv = {};
    if (rookie) {
      const H = { has, obj, copy, G, star, members, playing, captainLegend, cardOf: () => null, current: () => null };
      const powers = FS.CareerPowers(H);
      n.powers = FS.CareerMoves.read(n.powers);
      const got = powers.yours(n, side, { stars: stars || [] });
      // A captain always says which move he plays with, everybody else only a switched one.
      for (const k of four) if (FS.MoveList.fits(k, got[k], lv[k])) mv[k] = got[k];
    }
    const duos = FS.CareerChem({ copy, star, playing, squadOf }).yours(n);
    const who = me(n);
    return {
      v: 1, rules, name: who.name, short: who.short, full: who.crew, kit, emblem: typeof n.emblem === 'string' ? n.emblem : null,
      captain: side.captain, gk: side.gk, out: side.out, lv, up, mv, duos,
    };
  };

  // Both careers of this device: [{ slot, state: 'ok' | 'none' | 'broken', crew }]. The one
  // played last is first. storage: only for the checks.
  CC.list = function (storage) {
    const own = storage === undefined;
    let box = storage;
    let last = null;
    try {
      if (own) box = window.localStorage;
      last = box.getItem(FS.CareerSave.SLOT);
    } catch (e) {
      box = box || null;
    }
    const stars = album(own ? undefined : box);
    return [Rules.ROOKIE, Rules.CLASSIC]
      .map((slot) => {
        let state = 'none';
        let crew = null;
        try {
          const text = own ? FS.Career.newest(slot) : FS.CareerSave.stored(box, slot);
          const s = text === null || text === undefined ? null : FS.CareerSave.parse(text, slot);
          if (text !== null && text !== undefined) state = 'broken';
          crew = s && CC.from(s, stars);
          if (crew) state = 'ok';
        } catch (e) {
          console.error(e);
        }
        return { slot, state, crew };
      })
      .sort((a, b) => (b.slot === last) - (a.slot === last));
  };
  // The crew of one career, or of the one played last. null: there is none here.
  CC.crew = function (slot, storage) {
    const q = CC.list(storage).find((o) => o.crew && (!slot || o.slot === slot));
    return q ? q.crew : null;
  };
})();
