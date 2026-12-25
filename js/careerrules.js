'use strict';
// Fight Soccer — Road to Legend: the two sets of rules a career can have.
// Classic: every career from before Rookie to Legend, kept exactly as it was.
// Rookie: everybody starts small, earns points at every level, and has a ceiling.
// Only numbers and small sums in here. docs/legends/rookie-interface.md
(function () {
  const FS = window.FS;
  const R = (FS.CareerRules = { CLASSIC: 'classic', ROOKIE: 'rookie' });
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  // Which rules a saved career has. A career that does not say is a Classic one: it was
  // saved before there was anything to say. null: rules this game does not know, which
  // must never be taken for either.
  R.of = (state) => (!obj(state) ? null : state.rules === undefined || state.rules === R.CLASSIC ? R.CLASSIC : state.rules === R.ROOKIE ? R.ROOKIE : null);

  // ---------------------------------------------------------------- making a rookie
  R.POINTS = 375; // five ratings, so 75 on average
  R.LOW = 65;
  R.HIGH = 80;
  R.TOPS = 1; // how many may be at HIGH
  R.OUT = ['spd', 'sho', 'pas', 'skl', 'str'];
  const five = (...v) => R.OUT.reduce((o, k, i) => ((o[k] = v[i]), o), {});
  R.PRESETS = {
    speedster: { name: 'SPEEDSTER', stats: five(80, 75, 73, 79, 68) },
    striker: { name: 'STRIKER', stats: five(78, 80, 72, 77, 68) },
    playmaker: { name: 'PLAYMAKER', stats: five(74, 73, 80, 79, 69) },
    enforcer: { name: 'ENFORCER', stats: five(72, 76, 72, 75, 80) },
    magician: { name: 'MAGICIAN', stats: five(76, 74, 77, 80, 68) },
  };
  const sum = (s) => R.OUT.reduce((a, k) => a + s[k], 0);
  // Ratings a rookie may have: whole, in range, the points spent, and one at the top.
  R.legal = (s) =>
    obj(s) && R.OUT.every((k) => Number.isInteger(s[k]) && s[k] >= R.LOW && s[k] <= R.HIGH) && sum(s) === R.POINTS && R.OUT.filter((k) => s[k] === R.HIGH).length <= R.TOPS;
  // Any five ratings in, the rookie most like them out. The best stays the best. The
  // same every time, and legal ratings come back as they are.
  R.fit = function (stats) {
    const s = five(...R.OUT.map((k) => (obj(stats) && Number.isFinite(stats[k]) ? stats[k] : 75)));
    if (R.legal(s)) return s;
    const mean = sum(s) / 5;
    const off = R.OUT.map((k) => s[k] - mean);
    const k = Math.min(1, 5 / Math.max(1e-9, Math.max(...off)), 10 / Math.max(1e-9, -Math.min(...off)));
    const want = off.map((v) => 75 + v * k);
    const order = R.OUT.map((q, i) => i).sort((a, b) => want[b] - want[a] || a - b); // best first
    const out = want.map((v) => Math.min(R.HIGH, Math.max(R.LOW, Math.round(v))));
    order.forEach((i, n) => n >= R.TOPS && (out[i] = Math.min(R.HIGH - 1, out[i])));
    for (let left = R.POINTS - out.reduce((a, b) => a + b, 0); left; ) {
      // The one furthest from what it should have been moves next.
      let best = -1;
      const step = Math.sign(left);
      for (const i of order) {
        const v = out[i] + step;
        if (v < R.LOW || v > (i === order[0] ? R.HIGH : R.HIGH - 1)) continue;
        if (best < 0 || (want[i] - out[i]) * step > (want[best] - out[best]) * step) best = i;
      }
      out[best] += step;
      left -= step;
    }
    return five(...out);
  };

  // ---------------------------------------------------------------- levels
  R.CAPS = [80, 83, 85, 88, 90, 92, 94, 96, 98, 99]; // the most a rating can be, by level
  R.cap = (level) => R.CAPS[Math.min(R.CAPS.length, Math.max(1, Math.floor(level) || 1)) - 1];
  R.EACH = 1; // to every rating at each level after the first
  R.FOCUS = 2; // and to the one trained, at these levels
  R.FOCUS_AT = [2, 4, 6, 8, 9];
  const RANKS = [[1, 'ROOKIE'], [3, 'PROSPECT'], [5, 'RISING STAR'], [7, 'SUPERSTAR'], [9, 'ELITE'], [10, 'LEGEND']];
  R.rank = (level) => RANKS.filter((q) => level >= q[0]).pop()[1];
  // What the next level brings, in a few words. '' at the top.
  const NEXT = { 2: 'Training', 3: 'First trait', 4: 'Training', 5: 'Special move evolves', 6: 'Training', 7: 'Second trait', 8: 'Training', 9: 'Training', 10: 'Mastery' };
  R.next = (level) => NEXT[Math.floor(level) + 1] || '';

  // ---------------------------------------------------------------- ratings into numbers
  // Outfield 80 is neutral, so the shared formula fits a rookie as it is. A keeper's
  // neutral is 88: an 80 there would let everything in. So a Rookie keeper's reflexes
  // and diving count as `to + (shown - from) * step`. Measured with
  // tools/rookiekeepercheck.js: saves stay within a few points of today's at every level.
  R.KEEPER = { from: 80, to: 89, step: 0.45 };
  R.rate = function (star) {
    if (star.pos !== 'gk') return FS.rateStar(star);
    const shown = star.stats;
    const as = (v) => R.KEEPER.to + (v - R.KEEPER.from) * R.KEEPER.step;
    star.stats = { ref: as(shown.ref), div: as(shown.div), thr: shown.thr };
    FS.rateStar(star);
    star.stats = shown;
    star.ovr = Math.round(shown.ref * 0.6 + shown.div * 0.3 + shown.thr * 0.1);
  };
})();
