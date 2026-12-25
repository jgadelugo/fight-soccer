'use strict';
// Fight Soccer — Road to Legend, Paris: the one place that knows team chemistry
// (docs/legends/chemistry.md). With a duo, Paris reacts to it. Without one, to who
// made goals for whom, then to who gets on best, then to nobody: nothing in the
// chapter needs a bond. Nothing here changes one or saves one.
(function () {
  const FS = window.FS;
  const Chem = (FS.ParisChem = {});
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const list = (a) => (Array.isArray(a) ? a : []);
  const isId = (v) => typeof v === 'string' && /^[a-z][a-z0-9_-]{0,23}$/.test(v);
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const KEEP = 12; // pairs remembered
  const TOP = 999;
  const key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

  // The duos two people play with the ball, and what the crowd calls it. The others
  // are for winning it back.
  const CALLS = { engines: 'a one-two', magic: 'two tricks running' };
  Chem.CALLS = CALLS;
  // A duo that does something on the pitch. CHILDHOOD FRIENDS is a picture of a goal,
  // and the goal has counted already.
  const kind = (id) => {
    const all = (FS.Chemistry && FS.Chemistry.DUOS) || {};
    return own(all, id) && all[id].play ? all[id] : null;
  };
  const tierName = (n) => {
    const t = FS.Chemistry && FS.Chemistry.TIERS && FS.Chemistry.TIERS[n];
    return n > 0 && t ? t.name : '';
  };

  // ---------------------------------------------------------------- the reports
  // The pairs of a state, checked. null when they are not to be trusted.
  Chem.read = function (o) {
    if (!obj(o)) return null;
    const keys = Object.keys(o);
    const good = (k) => {
      const p = k.split('|');
      return p.length === 2 && isId(p[0]) && isId(p[1]) && p[0] < p[1] && Number.isInteger(o[k]) && o[k] >= 1 && o[k] <= TOP;
    };
    if (keys.length > KEEP || !keys.every(good)) return null;
    return Object.assign({}, o);
  };

  // A new `pairs` with the goals one of yours made for another in this match.
  // Too many pairs: the strongest stay.
  Chem.fold = function (pairs, report) {
    const out = Object.assign({}, pairs);
    for (const g of list(obj(report) ? report.goals : null)) {
      if (!obj(g) || g.team !== 0 || g.own || !isId(g.key) || !isId(g.assist) || g.key === g.assist) continue;
      const k = key(g.key, g.assist);
      out[k] = Math.min(TOP, (out[k] || 0) + 1);
    }
    const order = Object.keys(out).sort((a, b) => out[b] - out[a] || (a < b ? -1 : 1));
    return order.slice(0, KEEP).reduce((o, k) => ((o[k] = out[k]), o), {});
  };

  // ---------------------------------------------------------------- before a match
  const yourFour = (ctx) => {
    const you = (ctx && ctx.you) || {};
    return ['captain', you.gk].concat(list(you.out));
  };
  // One side of ctx.chem, or nothing when it is not the shape it should be.
  const side = (ctx, who) => {
    const s = obj(ctx) && obj(ctx.chem) && ctx.chem[who];
    return obj(s) ? s : {};
  };
  const inside = (four, q) => obj(q) && q.a !== q.b && four.includes(q.a) && four.includes(q.b);
  // Those that play with this four. Two outfield players first, then the higher tier.
  function duosOf(ctx, who, four) {
    const back = (d) => (d.id === 'wall' ? 1 : 0);
    return list(side(ctx, who).duos)
      .filter((d) => inside(four, d) && kind(d.id))
      .map((d) => ({ id: d.id, a: d.a, b: d.b, tier: d.tier || 0, name: kind(d.id).name, counter: kind(d.id).counter }))
      .sort((p, q) => back(p) - back(q) || q.tier - p.tier);
  }
  const bondsOf = (ctx, four) =>
    list(side(ctx, 'you').pairs)
      .filter((p) => inside(four, p) && p.tier > 0)
      .sort((p, q) => q.x - p.x || (p.a + p.b < q.a + q.b ? -1 : 1));

  Chem.duos = (ctx) => duosOf(ctx, 'you', yourFour(ctx));
  // The rival's. four: who they line up with here.
  Chem.theirs = (ctx, four) => duosOf(ctx, 'rival', list(four));

  // Your pair among the four who play: a duo that is on, or else whoever has made the
  // most goals for each other here, or else whoever gets on best. null: nobody yet.
  // n: the goals. name: of the duo. bond: of the tier, '' when nothing is known.
  Chem.best = function (ctx, pairs) {
    const four = yourFour(ctx);
    const made = pairs || {};
    const bonds = bondsOf(ctx, four);
    const pick = (a, b, name, from) => {
      const p = bonds.find((q) => key(q.a, q.b) === key(a, b));
      return { a, b, n: made[key(a, b)] || 0, name, bond: p ? tierName(p.tier) : '', from };
    };
    const d = Chem.duos(ctx)[0];
    if (d) return pick(d.a, d.b, d.name, 'chem');
    const k = Object.keys(made)
      .filter((q) => inside(four, { a: q.split('|')[0], b: q.split('|')[1] }))
      .sort((a, b) => made[b] - made[a] || (a < b ? -1 : 1))[0];
    if (k) return pick(...k.split('|'), '', 'report');
    return bonds.length ? pick(bonds[0].a, bonds[0].b, '', 'bond') : null;
  };

  // The pairs whose moves together are worth a little more: every duo that is on, and
  // when none of those passes to each other, your pair without one. Two at most.
  Chem.pairs = function (ctx, pairs) {
    const duos = Chem.duos(ctx);
    const out = duos.map((d) => [d.a, d.b]);
    if (!duos.some((d) => own(CALLS, d.id) || d.id === 'force')) {
      const q = Chem.best(Object.assign({}, ctx, { chem: Object.assign({}, obj(ctx) && ctx.chem, { you: { duos: [], pairs: list(side(ctx, 'you').pairs) } }) }), pairs);
      if (q && !out.some((p) => key(...p) === key(q.a, q.b))) out.push([q.a, q.b]);
    }
    return out.slice(0, 2);
  };

  // What your duo can do with the ball instead of three passes: 'a one-two', or ''.
  Chem.call = (ctx) => {
    const d = Chem.duos(ctx).find((q) => own(CALLS, q.id));
    return d ? CALLS[d.id] : '';
  };

  // ---------------------------------------------------------------- in a match
  const live = (m) => list(m && m.chem && m.chem.duos).filter((d) => obj(d) && kind(d.id));
  // How often duos of yours have done their thing in this match.
  Chem.fired = (m) => live(m).reduce((n, d) => n + (d.team === 0 && d.fired > 0 ? d.fired : 0), 0);
  // Whether duos have their badges beside the scoreboard (js/chemfx.js).
  Chem.shown = (m) => list(m && m.chem && m.chem.duos).length > 0;
  // Those that have fired since the last time this was asked, one entry each time it
  // did. seen: an object of the caller's that remembers.
  Chem.news = function (m, seen) {
    const out = [];
    for (const d of live(m)) {
      const k = d.team + d.id + d.key;
      for (let i = seen[k] || 0; i < d.fired; i++) out.push({ team: d.team, id: d.id, pair: String(d.key).split('|') });
      seen[k] = d.fired;
    }
    return out;
  };
  // Whether you have one on the pitch.
  Chem.yours = (m) => live(m).some((d) => d.team === 0);
  // Whether that duo of yours could go off now.
  Chem.ready = (m, id) => live(m).some((d) => d.team === 0 && d.id === id && !(d.wait > 0));

  // ---------------------------------------------------------------- after a match
  // Which duo went off most, on each side, out of Result.chem: { name, n } or null.
  Chem.told = function (r) {
    const all = list(obj(r) && obj(r.chem) ? r.chem.duos : null).filter((d) => obj(d) && kind(d.id) && Number.isInteger(d.fired) && d.fired > 0);
    const top = (t) => {
      const d = all.filter((q) => q.team === t).sort((a, b) => b.fired - a.fired)[0];
      return d ? { name: kind(d.id).name, n: d.fired } : null;
    };
    return { you: top(0), them: top(1) };
  };
})();
