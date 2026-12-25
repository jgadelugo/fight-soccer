'use strict';
// Fight Soccer — Road to Legend: a career plan into a match, and back. docs/legends/career-interface.md
// Nothing shared is written to: names, kits and boosts live on copies that
// belong to the one match. Saving and awarding are js/career.js's business.
(function () {
  const FS = window.FS;
  const C = (FS.CareerMatch = {});
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const word = (s) => typeof s === 'string' && s.trim() !== '';
  const KIT = ['c1', 'c2', 'shorts', 'socks', 'gk'];
  // 'draw' is left out: a fixture needs a winner.
  const ENDINGS = ['pens', 'extra', 'golden'];
  // The street teams lent out as the base of the two sides. Neither has stripes,
  // so nothing of theirs shows once the name and kit are the plan's.
  const BASE = [0, 2];
  const NAME_MAX = 12; // what the scoreboard block holds

  // Same data, in whatever order the keys come.
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const k = Object.keys(a);
    return k.length === Object.keys(b).length && k.every((i) => has(b, i) && same(a[i], b[i]));
  }

  // A star's number from his id, or -1.
  const index = (id, keeper) => FS.STARS.findIndex((s) => s.id === id && (s.pos === 'gk') === keeper);

  // The four squad numbers of side t: keeper, then the captain at the back if he
  // is a defender, else up front, and defenders furthest back around him.
  function squad(side, t) {
    if (!obj(side) || !word(side.name) || !word(side.short) || !word(side.full)) return null;
    if (!obj(side.kit) || !KIT.every((k) => word(side.kit[k]))) return null;
    // A captain the creator would have to change is not a legal one.
    const captain = FS.Legends.clean(side.captain);
    if (!captain || !same(captain, side.captain)) return null;
    if (!Array.isArray(side.out) || side.out.length !== 2) return null;
    const gk = index(side.gk, true);
    const out = side.out.map((id) => index(id, false));
    if (gk < 0 || out.includes(-1)) return null;
    out.sort((a, b) => (FS.STARS[a].pos === 'def' ? 0 : 1) - (FS.STARS[b].pos === 'def' ? 0 : 1));
    out.splice(captain.pos === 'def' ? 0 : 1, 0, FS.LEGEND + t);
    return [gk].concat(out);
  }

  // Everything the plan says, checked and turned into what a match takes; or null.
  function read(plan) {
    if (!obj(plan) || !word(plan.attempt)) return null;
    if (!has(FS.VENUES, plan.venue) || !has(FS.DIFF, plan.difficulty) || !ENDINGS.includes(plan.ending)) return null;
    if (!(Number.isFinite(plan.duration) && plan.duration > 0)) return null;
    const items = plan.items === null ? FS.ITEM_KEYS.filter((k, i) => FS.ITEMS_ON & (1 << i)) : plan.items;
    if (!Array.isArray(items) || !items.every((k) => has(FS.ITEMS, k))) return null;
    if (!Array.isArray(plan.sides) || plan.sides.length !== 2) return null;
    const squads = plan.sides.map(squad);
    return squads.includes(null) ? null : { squads, items: items.slice() };
  }

  // What +plus on passing (throwing, for a keeper) does to this player. rate() in
  // js/stars.js has already multiplied his ratings into perk, so both ratings are
  // run through it on blank copies and only the difference is applied.
  function boost(p, plus) {
    const s = p.look;
    const key = s.pos === 'gk' ? 'thr' : 'pas';
    const rated = (v) => {
      const c = { pos: s.pos, stats: Object.assign({}, s.stats, { [key]: v }), perk: {} };
      FS.rateStar(c);
      return c;
    };
    const was = rated(s.stats[key]);
    const now = rated(Math.min(99, s.stats[key] + plus));
    const look = Object.assign({}, s, {
      stats: now.stats,
      ovr: now.ovr,
      perk: Object.assign({}, s.perk, { pass: (s.perk.pass / was.perk.pass) * now.perk.pass }),
    });
    p.look = look;
    p.perk = look.perk;
    return look;
  }

  // prefs: { fight: index of UI.FIGHTS, replay: bool }
  C.start = function (plan, prefs) {
    try {
      const r = read(plan);
      if (!r) return fail();
      FS.Legends.enter(plan.sides[0].captain, plan.sides[1].captain);
      if (!FS.Draft.squadsFit(r.squads, true)) return fail(); // also: nobody twice
      const o = prefs || {};
      const style = FS.UI.FIGHTS[o.fight] || FS.UI.FIGHTS[0];
      const m = new FS.Match({
        venue: plan.venue,
        teams: BASE,
        humans: [0, null],
        difficulty: plan.difficulty,
        fightStyle: style.style,
        wideZones: style.wide,
        duration: plan.duration,
        squads: r.squads,
        items: r.items,
        replay: !!o.replay,
        ending: plan.ending,
      });
      m.teams.forEach((team, t) => {
        const side = plan.sides[t];
        const def = (team.def = Object.assign({}, team.def, {
          name: side.name.slice(0, NAME_MAX).toUpperCase(),
          short: side.short,
          full: side.full,
          stripes: false,
        }));
        for (const k of KIT) def[k] = side.kit[k];
        const up = obj(side.boost) ? side.boost : {};
        m.players
          .filter((p) => p.team === t)
          .forEach((p, s) => {
            const n = r.squads[t][s];
            const key = n >= FS.LEGEND ? 'captain' : FS.STARS[n].id;
            if (has(up, key) && Number.isFinite(up[key]) && up[key] > 0) def.players[s] = boost(p, up[key]);
          });
      });
      m.career = plan.attempt; // the rest of the game leaves such a match alone
      m.boss = '';
      FS.Input.solo = true;
      return m;
    } catch (e) {
      console.error(e);
      return fail();
    }
  };

  function fail() {
    C.end();
    return null;
  }

  // null until m.done. At the full-time banner the winner is already known but
  // m.done is not set; App.quitMatch sets it when somebody leaves right then, so
  // ask after that and the match still counts. Left any earlier, it never does.
  C.result = function (m) {
    if (!m || !m.career || !m.done || (m.winner !== 0 && m.winner !== 1)) return null;
    return { attempt: m.career, score: m.score.slice(), pens: m.pens ? m.pens.n.slice() : null, winner: m.winner };
  };

  C.end = function () {
    FS.Legends.enter(null, null);
  };
})();
