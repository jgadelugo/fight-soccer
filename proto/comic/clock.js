'use strict';
// The trial's clock: slow motion and one frame at a time, without a word in js/main.js. The game asks
// the browser for the next frame and gets the time from it; here that time can run slower or stand
// still. At full speed the browser's own time goes through untouched. Loaded before js/main.js.
(function () {
  const ask = window.requestAnimationFrame.bind(window);
  const C = (window.ComicClock = { speed: 1, step: 0, after: [], gaps: [] });
  let real = 0;
  let mine = 0;
  let last = 0;
  window.requestAnimationFrame = (fn) =>
    ask((now) => {
      if (now !== last) {
        const gap = last ? now - last : 0;
        last = now;
        if (gap) {
          C.gaps.push(gap);
          if (C.gaps.length > 240) C.gaps.shift();
        }
        // Back at full speed the game's clock jumps to the browser's, so that taps are timed as always.
        mine = C.speed === 1 ? now : mine + Math.min(gap, 100) * C.speed + C.step;
        C.step = 0;
        real = now;
      }
      fn(C.speed === 1 ? real : mine);
      for (const f of C.after) f();
    });
})();
