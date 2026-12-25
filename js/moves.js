'use strict';
// Fight Soccer — Rookie careers: the switchable moves in a match. The engine half of
// js/movelist.js. docs/legends/powers-interface.md
(function () {
  const FS = window.FS;
  const Mv = (FS.Moves = { DEFS: {} });
  // The star as he plays with this move: a copy with another sig, before his training.
  // The original: the star himself. null: no such move for him.
  Mv.arm = function (star, id) {
    const q = FS.MoveList.get(id);
    if (!q) return null;
    if (q.slot === 1) return star;
    return null;
  };
})();
