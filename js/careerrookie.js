'use strict';
// Fight Soccer — Road to Legend: everybody as they are in a Rookie career.
// The stars and the ready captains, small enough to start with, and never the shared
// ones: FS.STARS and a saved Legend are only read. docs/legends/rookie-interface.md
// PINNED STUB: worker C makes this real. The names and what they give stay.
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const Rules = FS.CareerRules;
  const K = (FS.CareerRookie = {});
  const made = {};

  // A star's rookie self, rated, in the shape of an entry of FS.STARS. null: nobody.
  K.star = function (id) {
    if (Object.prototype.hasOwnProperty.call(made, id)) return made[id];
    const s = FS.STARS.find((q) => q.id === id);
    if (!s) return null;
    const n = Object.assign({}, s, { stats: s.pos === 'gk' ? { ref: 80, div: 76, thr: 72 } : Rules.fit(s.stats), perk: {} });
    Rules.rate(n);
    return (made[id] = n);
  };
  // A Legend as a captain here: a rookie's ratings and a small power. Always a copy.
  K.captain = (legend) => {
    const l = L.toRookie(legend);
    return l && Object.assign(l, { power: L.basic(l.power) });
  };
  // A boss: a rookie's ratings, and the power he is known for.
  K.boss = (legend) => L.toRookie(legend);
  // The level somebody new comes in at. levels: those of the starters.
  K.recruitLevel = (levels) => Math.max(1, Math.round(levels.reduce((a, b) => a + b, 0) / Math.max(1, levels.length)) - 1);
  // The level of a crew met on the road that is not your rival's.
  K.foeLevel = () => 1;
  // What somebody with nobody to choose for them has picked by this level.
  K.picks = () => [];
  // A plan (v2) from any chapter, put into Rookie shape. A new plan, or null.
  K.dress = (plan) => plan;
})();
