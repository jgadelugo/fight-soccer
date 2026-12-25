'use strict';
// Fight Soccer — Road to Legend: everybody as they are in a Rookie career.
// The stars and the ready captains, small enough to start with, and never the shared
// ones: FS.STARS and a saved Legend are only read. docs/legends/rookie-interface.md
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const Rules = FS.CareerRules;
  const K = (FS.CareerRookie = {});
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  // ---------------------------------------------------------------- the rookies
  // Who they are going to be, 65 to 80. Written by hand: squeezing everybody's stars
  // into one sum makes them all the same player. Perks and specials stay their own.
  // The two starting crews (loco, tarzan, becks and dibu, bala, rainha) are an even
  // match, measured by tools/rookierostercheck.js: change one of them and run it.
  const GK = {
    //       ref div thr
    arana: [80, 77, 70], // the reflexes, and not much of a throw
    loco: [76, 75, 80], // the best throw on the street
    dibu: [78, 74, 73], // hard to surprise more than hard to beat
  };
  const OUT = {
    //          spd sho pas skl str
    capitano: [73, 68, 79, 71, 80], // wins it, then finds you
    bala: [75, 79, 69, 66, 78], // the hardest shot
    tarzan: [76, 70, 73, 69, 80], // the muscle
    oscar: [80, 70, 77, 72, 77], // up and down all day
    juancho: [77, 76, 72, 70, 79], // hard everywhere
    caroloca: [80, 71, 74, 78, 68], // quick with her feet, both ways
    rei: [77, 80, 75, 79, 69], // the finisher
    diez: [74, 77, 76, 80, 72], // on the ball, and not easy to shift
    pulga: [76, 75, 79, 80, 65], // small, and it stays with him
    bicho: [79, 79, 66, 72, 77], // runs, jumps, shoots
    dinho: [72, 72, 78, 80, 68], // tricks and the pass nobody saw
    zizou: [70, 74, 80, 78, 75], // never in a hurry
    kyky: [80, 76, 67, 75, 66], // gone
    rainha: [75, 74, 72, 78, 66], // feet and chips
    becks: [70, 76, 80, 70, 69], // the pass and the free kick
    josedelu: [69, 80, 68, 68, 79], // stands in the box and hits it
    magic: [71, 74, 79, 80, 67], // sleight of foot
    chipi: [78, 69, 73, 79, 65], // small, quick and everywhere
    migue: [76, 79, 70, 77, 72], // the lucky left foot
  };
  const made = {};
  const freeze = (o) => Object.freeze(o);

  // A star's rookie self, rated, in the shape of an entry of FS.STARS. null: nobody.
  // One each, frozen: growing one gives a copy.
  K.star = function (id) {
    if (has(made, id)) return made[id];
    const s = FS.STARS.find((q) => q.id === id);
    if (!s) return null;
    const gk = s.pos === 'gk';
    // Somebody new in FS.STARS with no line here yet still has a rookie self.
    const row = gk ? (has(GK, id) ? GK[id] : [76, 76, 76]) : has(OUT, id) ? OUT[id] : null;
    const stats = !row ? Rules.fit(s.stats) : (gk ? ['ref', 'div', 'thr'] : Rules.OUT).reduce((o, k, i) => ((o[k] = row[i]), o), {});
    // His own perk, without what rating the grown star added to it.
    const n = Object.assign({}, s, { stats, perk: ownPerk(s), sig: Object.assign({}, s.sig) });
    Rules.rate(n);
    freeze(n.stats);
    freeze(n.perk);
    freeze(n.sig);
    return (made[id] = freeze(n));
  };
  // What FS.STARS gave him before rate() worked his ratings into it: rate() a blank
  // with the same ratings says what that added, and it comes off again.
  function ownPerk(s) {
    const r = { pos: s.pos, stats: s.stats, perk: {} };
    FS.rateStar(r);
    const own = {};
    for (const k of Object.keys(s.perk)) {
      const added = r.perk[k];
      let v = s.perk[k];
      if (added !== undefined) v = k === 'tough' || k === 'brawn' || k === 'aim' ? v - added : v / added;
      v = Math.round(v * 1e6) / 1e6;
      // Nothing of his own left: the rating alone did it.
      const nothing = added !== undefined && v === (k === 'tough' || k === 'brawn' || k === 'aim' ? 0 : 1);
      if (!nothing) own[k] = v;
    }
    return own;
  }

  // ---------------------------------------------------------------- captains
  // A Legend as a captain here: a rookie's ratings and a small power. Always a copy.
  K.captain = (legend) => {
    const l = L.toRookie(legend);
    return l && Object.assign(l, { power: L.basic(l.power) });
  };
  // A boss: a rookie's ratings, and the power he is known for.
  K.boss = (legend) => L.toRookie(legend);

  // ---------------------------------------------------------------- levels
  const level = (v) => (Number.isFinite(v) ? Math.min(10, Math.max(1, Math.round(v))) : 1);
  // The level somebody new comes in at. levels: those of the starters.
  K.recruitLevel = (levels) => Math.max(1, Math.round(levels.reduce((a, b) => a + b, 0) / Math.max(1, levels.length)) - 1);
  // Where you are meant to be, from the first match of a city to its last.
  const CITIES = [[1, 3], [3, 6], [6, 8]];
  // The level of a crew met on the road that is not your rival's: where you are or a
  // touch under, a boss a touch over. order: the chapter's. n of of: which match.
  K.foeLevel = (at) => {
    const q = obj(at) ? at : {};
    const order = Number.isInteger(q.order) && q.order > 0 ? q.order : 1;
    const [lo, hi] = CITIES[order - 1] || [8, 10];
    const t = q.of > 1 && Number.isFinite(q.n) ? Math.min(1, Math.max(0, (q.n - 1) / (q.of - 1))) : 0.5;
    const here = lo + (hi - lo) * t;
    return level(q.kind === 'boss' ? Math.round(here) + 1 : Math.floor(here));
  };

  // ---------------------------------------------------------------- their training
  // The rating each thing leans on: somebody left to himself takes what suits him.
  const LEANS = {
    speed: 'spd', power: 'sho', sweet: 'sho', quick: 'skl', lungs: 'spd', tough: 'str', brawn: 'str', volley: 'sho', slide: 'str', pass: 'pas', chip: 'skl', lucky: 'sho',
    star: 'skl', sniper: 'sho', bully: 'str',
    read: 'ref', react: 'ref', dive: 'div', sweeper: 'div', ice: 'ref', sling: 'thr', brick: 'ref', libero: 'thr', diva: 'div',
  };
  function take(star, choice) {
    let open = choice.options.filter((o) => !o.off && o.id !== 'rest' && o.id !== 'nap');
    if (!open.length) open = choice.options.filter((o) => !o.off);
    if (!open.length) return null;
    // A special can go either way: the name settles it, so that not all take the first.
    if (choice.kind === 'evo') return open[Array.from(String(star.n)).reduce((a, c) => a + c.charCodeAt(0), 0) % open.length];
    const worth = (o) => star.stats[choice.kind === 'stat' ? o.id : LEANS[o.id]] || 0;
    return open.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  }
  // What somebody with nobody to choose for them has picked by this level. star: his
  // rookie self, or a captain's Legend as a star.
  K.picks = function (star, to) {
    const G = FS.CareerGrowth.under('rookie');
    if (!obj(star)) return [];
    let p = G.fresh({ k: 'start' });
    p.xp = G.XP[level(to) - 1];
    for (let i = 0; i < G.MAX; i++) {
      const c = G.choice(p, star);
      const o = c && take(star, c);
      const next = o && G.pick(p, star, o.id);
      if (!next) break;
      p = next;
    }
    return p.picks;
  };

  // ---------------------------------------------------------------- the plan
  // A copy of plain data, keeping whatever is in it.
  const copy = (v) => (Array.isArray(v) ? v.map(copy) : obj(v) ? Object.keys(v).reduce((o, k) => ((o[k] = copy(v[k])), o), {}) : v);
  // A plan (v2) from any chapter, put into Rookie shape. A new plan, or null.
  // It says so in `ruleset`: a chapter keeps its own match rules in `rules`.
  K.dress = function (plan, who) {
    if (!obj(plan) || plan.v !== 2 || !Array.isArray(plan.sides) || plan.sides.length !== 2 || !plan.sides.every(obj) || !obj(who) || !obj(who.you)) return null;
    const out = copy(plan);
    out.ruleset = 'rookie';
    if (out.rules === undefined || out.rules === null) out.rules = 'rookie';
    for (let t = 0; t < 2; t++) {
      const side = out.sides[t];
      // Yours keeps the power the plan gave him; theirs is small unless he is a boss.
      const captain = (t === 0 || who.boss ? L.toRookie : K.captain)(side.captain);
      if (!captain || !Array.isArray(side.out)) return null;
      side.captain = captain;
      side.lv = {};
      side.up = {};
      side.mv = {};
      const known = t === 0 ? who.you : obj(who.rival) ? who.rival : null;
      for (const key of ['captain', side.gk].concat(side.out)) {
        const base = key === 'captain' ? L.star(captain) : K.star(key);
        if (!base) return null;
        const p = known && has(known, key) && obj(known[key]) ? known[key] : null;
        const lv = level(p ? p.level : t === 0 ? 1 : who.level);
        const picks = p ? (Array.isArray(p.picks) ? copy(p.picks) : []) : t === 0 ? [] : K.picks(base, lv);
        side.lv[key] = lv;
        if (picks.length) side.up[key] = picks;
        // The move he has switched to. One that is not his, or too early for him: his first.
        const move = p ? p.mv : obj(who.mv) && t === 1 ? who.mv[key] : null;
        if (FS.MoveList.fits(key, move, lv)) side.mv[key] = move;
      }
    }
    return out;
  };
})();
