'use strict';
// Fight Soccer — Road to Legend, Paris: the one place that knows team chemistry
// (docs/legends/chemistry.md) may be in the game. With it, Paris reacts to the duos
// a crew really has. Without it, to who made goals for whom, out of the ordinary
// match reports. Nothing here changes a bond or saves one.
(function () {
  const FS = window.FS;
  const Chem = (FS.ParisChem = {});
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const list = (a) => (Array.isArray(a) ? a : []);
  const isId = (v) => typeof v === 'string' && /^[a-z][a-z0-9_-]{0,23}$/.test(v);
  const KEEP = 12; // pairs remembered
  const TOP = 999;
  const key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  const NAMES = { engines: 'TWIN ENGINES', magic: 'THE MAGICIANS', wall: 'BRICK WALL', force: 'THE ENFORCERS' };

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

  // Your pair among the four who play: a duo the career says is on, the strongest
  // tier first, or else whoever has made the most goals for each other here.
  Chem.best = function (ctx, pairs) {
    const you = (ctx && ctx.you) || {};
    const four = ['captain', you.gk].concat(list(you.out));
    const both = (a, b) => a !== b && four.includes(a) && four.includes(b);
    try {
      const duos = list(((ctx.chem || {}).you || {}).duos).filter((d) => obj(d) && has(d.id) && both(d.a, d.b));
      const d = duos.sort((a, b) => (b.tier || 0) - (a.tier || 0))[0];
      if (d) return { a: d.a, b: d.b, n: (pairs || {})[key(d.a, d.b)] || 0, name: NAMES[d.id], from: 'chem' };
    } catch (e) {
      // Not the shape it was: go by the reports.
    }
    const mine = Object.keys(pairs || {}).filter((k) => both(...k.split('|')));
    const k = mine.sort((a, b) => pairs[b] - pairs[a] || (a < b ? -1 : 1))[0];
    if (!k) return null;
    const [a, b] = k.split('|');
    return { a, b, n: pairs[k], name: '', from: 'report' };
  };
  const has = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(NAMES, id);

  // How often duos of yours have done their thing in this match. CHILDHOOD FRIENDS
  // is a picture of a goal, and the goal has counted already.
  const yours = (m) => list(m && m.chem && m.chem.log).filter((e) => obj(e) && e.team === 0 && has(e.id));
  Chem.fired = (m) => yours(m).length;
  // Whether duos have their badges beside the scoreboard (js/chemfx.js).
  Chem.shown = (m) => list(m && m.chem && m.chem.duos).length > 0;
  // The two who did it last: [id, id], or [] when nobody has.
  Chem.last = (m) => {
    const e = yours(m).pop();
    return e && typeof e.key === 'string' && e.key.split('|').length === 2 ? e.key.split('|') : [];
  };
})();
