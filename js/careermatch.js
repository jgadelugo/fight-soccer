'use strict';
// Fight Soccer — Road to Legend: a career plan into a match, and back. docs/legends/career-interface.md
// Nothing shared is written to: names, kits and training live on copies that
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

  // 'rookie', 'classic', or null for rules this game does not know. ruleset says it;
  // rules may too, unless a chapter keeps its match rules there.
  function kind(plan) {
    const said = [plan.ruleset, obj(plan.rules) ? undefined : plan.rules].filter((v) => v !== undefined && v !== null);
    if (!said.every((v) => (v === 'classic' || v === 'rookie') && v === said[0])) return null;
    return said[0] || 'classic';
  }

  // The four squad numbers of side t: keeper, then the captain at the back if he
  // is a defender, else up front, and defenders furthest back around him.
  function squad(side, t, rookie) {
    if (!obj(side) || !word(side.name) || !word(side.short) || !word(side.full)) return null;
    if (!obj(side.kit) || !KIT.every((k) => word(side.kit[k]))) return null;
    // A captain the creator would have to change is not a legal one.
    const captain = FS.Legends.clean(side.captain);
    if (!captain || !same(captain, side.captain)) return null;
    if (!Array.isArray(side.out) || side.out.length !== 2) return null;
    const gk = index(side.gk, true);
    const out = side.out.map((id) => index(id, false));
    if (gk < 0 || out.includes(-1)) return null;
    // Under the Rookie rules the captain is a rookie design and all four have a level.
    if (rookie && !(FS.Legends.isRookie(captain) && obj(side.lv) && ['captain', side.gk].concat(side.out).every((k) => has(side.lv, k) && int(side.lv[k], 1, 10)))) return null;
    // The move each has switched to, where it is not his first: one of his own, at his level.
    if (side.mv !== undefined && !(rookie && obj(side.mv) && Object.keys(side.mv).every((k) => has(side.lv, k) && FS.MoveList.fits(k, side.mv[k], side.lv[k])))) return null;
    out.sort((a, b) => (FS.STARS[a].pos === 'def' ? 0 : 1) - (FS.STARS[b].pos === 'def' ? 0 : 1));
    out.splice(captain.pos === 'def' ? 0 : 1, 0, FS.LEGEND + t);
    return [gk].concat(out);
  }

  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const list = (v, ok) => v === undefined || (Array.isArray(v) && v.every(ok));
  // How a fixture begins when it does not begin level. Sides are [you, them].
  function startOk(q) {
    if (q === null || q === undefined) return true;
    if (!obj(q)) return false;
    const two = (v, ok) => v === undefined || (Array.isArray(v) && v.length === 2 && v.every(ok));
    // Places 1 to 3: a keeper is never off the pitch, and the bench holds two.
    const place = (e) => Array.isArray(e) && (e[0] === 0 || e[0] === 1) && int(e[1], 1, 3);
    if (!two(q.score, (n) => int(n, 0, 99)) || !two(q.meter, (n) => Number.isFinite(n) && n >= 0 && n <= 1)) return false;
    if (!list(q.bin, (e) => place(e) && Number.isFinite(e[2]) && e[2] > 0) || !list(q.yellow, place)) return false;
    return [0, 1].every((t) => new Set((q.bin || []).filter((e) => e[0] === t).map((e) => e[1])).size <= 2);
  }

  // Everything the plan says, checked and turned into what a match takes; or null.
  function read(plan) {
    if (!obj(plan) || plan.v !== 2 || !word(plan.attempt)) return null;
    if (!has(FS.VENUES, plan.venue) || !has(FS.DIFF, plan.difficulty) || !ENDINGS.includes(plan.ending)) return null;
    if (!(Number.isFinite(plan.duration) && plan.duration > 0)) return null;
    if (plan.fight !== undefined && plan.fight !== null && plan.fight !== 'timing' && plan.fight !== 'moves') return null;
    if (!startOk(plan.start)) return null;
    const items = plan.items === null ? FS.ITEM_KEYS.filter((k, i) => FS.ITEMS_ON & (1 << i)) : plan.items;
    if (!Array.isArray(items) || !items.every((k) => has(FS.ITEMS, k))) return null;
    if (!Array.isArray(plan.sides) || plan.sides.length !== 2) return null;
    const rules = kind(plan);
    if (!rules) return null;
    const squads = plan.sides.map((side, t) => squad(side, t, rules === 'rookie'));
    return squads.includes(null) ? null : { squads, items: items.slice(), rookie: rules === 'rookie' };
  }

  // The fixture's own fight style, with zones as wide as the player likes them.
  function fightStyle(plan, o) {
    const mine = FS.UI.FIGHTS[o.fight] || FS.UI.FIGHTS[0];
    return FS.UI.FIGHTS.find((f) => f.style === plan.fight && f.wide === mine.wide) || mine;
  }

  // Training, on copies that belong to this match. up: { key: picks }.
  function train(m, side, t, squadOf) {
    const up = obj(side.up) ? side.up : {};
    const def = m.teams[t].def;
    m.players
      .filter((p) => p.team === t)
      .forEach((p, s) => {
        const n = squadOf[s];
        const key = n >= FS.LEGEND ? 'captain' : FS.STARS[n].id;
        if (!has(up, key) || !Array.isArray(up[key]) || !up[key].length) return;
        const grown = FS.CareerGrowth.grow(p.look, up[key]);
        def.players[s] = p.look = grown;
        p.perk = grown.perk;
        p.sig = grown.sig;
      });
  }

  // A Rookie match: all eight, picks or none, are their rookie selves at their level.
  // Stars from js/careerrookie.js, the captain from his design; nothing of FS.STARS plays.
  function raise(m, side, t, squadOf) {
    const G = FS.CareerGrowth.under('rookie');
    const up = obj(side.up) ? side.up : {};
    const def = m.teams[t].def;
    m.players
      .filter((p) => p.team === t)
      .forEach((p, s) => {
        const n = squadOf[s];
        const key = n >= FS.LEGEND ? 'captain' : FS.STARS[n].id;
        const base = n >= FS.LEGEND ? p.look : FS.CareerRookie.star(key);
        // Without a move of his own choosing he plays with what the plan gave him.
        const move = side.mv && has(side.mv, key) ? side.mv[key] : null;
        const grown = G.grow((move && FS.Moves.arm(base, move)) || base, has(up, key) && Array.isArray(up[key]) ? up[key] : [], side.lv[key]);
        p.mv = { id: move || FS.MoveList.first(key), evo: grown.evo.length ? grown.evo[0].id : null };
        if (FS.CareerEmblem.known(side.emblem)) grown.emblem = side.emblem;
        // Looks only, for js/persona.js: nothing in a match reads it.
        grown.show = Object.assign({}, obj(side.show) && has(side.show, key) ? side.show[key] : null, { level: side.lv[key] });
        def.players[s] = p.look = grown;
        p.perk = grown.perk;
        p.sig = grown.sig;
      });
  }

  // The score, meters, sin bin and cards a fixture begins with.
  function begin(m, q) {
    if (!q) return;
    const at = (t, place) => m.players[t * 4 + place];
    if (q.score) m.score = q.score.slice();
    if (q.meter) m.meter = q.meter.slice();
    for (const [t, place] of q.yellow || []) at(t, place).yellow = 1;
    if (q.bin && q.bin.length) {
      for (const [t, place, secs] of q.bin) m.bin(at(t, place), secs);
      // Kick off again, so that somebody who is on the pitch takes it.
      m.ball.owner = null;
      m.kicks = 0;
      m.kickoff(m.kick0, true);
    }
  }

  // prefs: { fight: index of UI.FIGHTS, replay: bool }
  // practice: the switches of a practice match, which has no clock and no result.
  C.start = function (plan, prefs, practice) {
    try {
      const r = read(plan);
      if (!r) return fail();
      FS.Legends.enter(plan.sides[0].captain, plan.sides[1].captain);
      if (!FS.Draft.squadsFit(r.squads, true)) return fail(); // also: nobody twice
      const o = prefs || {};
      const style = fightStyle(plan, o);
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
        practice,
      });
      m.teams.forEach((team, t) => {
        const side = plan.sides[t];
        const def = (team.def = Object.assign({}, team.def, {
          name: side.name.slice(0, NAME_MAX).toUpperCase(),
          short: side.short,
          full: side.full,
          stripes: false,
        }));
        const kit = t ? FS.CareerChapters.kit(side.kit, plan.sides[0].kit) : side.kit; // an away kit when they are too alike
        for (const k of KIT) def[k] = kit[k];
        (r.rookie ? raise : train)(m, side, t, r.squads[t]);
      });
      if (practice) return m;
      begin(m, plan.start);
      m.career = plan.attempt; // the rest of the game leaves such a match alone
      m.boss = '';
      FS.Tally.watch(m);
      if (r.rookie) {
        FS.MoveTrack.watch(m);
        FS.RivalTrack.watch(m);
        if (FS.PersonaFX) FS.PersonaFX.start(m, plan);
        if (obj(plan.tactic)) FS.RivalPlan.apply(m, plan.tactic); // what your rival has prepared
      }
      FS.ChemMatch.apply(m, plan); // after the tally: it listens to the same calls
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
    const habits = FS.RivalTrack.report(m);
    // extra: what a chapter counted on its own match, plain JSON (js/chapters/trip-rules.js).
    const report = FS.Tally.report(m);
    if (report && m.extra) report.extra = JSON.parse(JSON.stringify(m.extra));
    return Object.assign({ attempt: m.career, score: m.score.slice(), pens: m.pens ? m.pens.n.slice() : null, winner: m.winner, report, chem: FS.ChemMatch.report(m), moves: FS.MoveTrack.report(m) }, habits ? { habits } : null);
  };

  C.end = function () {
    FS.Legends.enter(null, null);
  };
})();
