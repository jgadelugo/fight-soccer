'use strict';
// Fight Soccer — Rookie careers: how a rank looks on a card. Part B of Wave 3B writes this
// file: docs/legends/wave-3b-interface.md.
(function () {
  const FS = window.FS;
  const R = (FS.CareerRank = {});
  R.of = (level) => ({ name: FS.CareerRules.rank(level), icon: '⭐', color: '#ffffff' });
})();
