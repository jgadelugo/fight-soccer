'use strict';
// Fight Soccer — Rookie careers: how you played, as your rival would describe it.
// docs/legends/wave-3a-interface.md. It only listens, on top of js/tally.js.
(function () {
  const FS = window.FS;
  const T = (FS.RivalTrack = {});
  T.watch = function () {};
  T.report = () => null;
  T.sound = (h) => !!h && typeof h === 'object' && !Array.isArray(h);
})();
