'use strict';
// Fight Soccer — stills: is a picture that was painted once and kept still there?
// A phone may throw away what is on a canvas while the game is behind another app, or when memory is
// short. The canvas stays, empty, and Safari says nothing about it: the game drew an empty stadium from
// then on, and nothing wiped the picture before (v45 and older). So whoever keeps a canvas asks here
// each time before drawing it, and paints it again when the answer is no.
//   Stills.mark(c, x, y)  c has just been painted. x, y: a pixel of it that is surely opaque. Without
//                         them one is made: the pixel in the corner gets a tenth of black.
//   Stills.ok(c)          false: it is empty, and its memory is let go. Paint a new one.
//   Stills.doubt()        something happened that pictures may not have survived: look at each again
//   Stills.age            goes up with every doubt, for who can make his pictures anew for next to nothing
//   Stills.lost           how many were found empty so far
// To look is to read one pixel back: about half a millisecond on a computer. Right after the page comes
// back every picture is looked at before it is drawn. Later only now and then, and never two at once.
(function () {
  const FS = window.FS;
  const OFTEN = 250; // ms between two looks at a picture while in doubt
  const SELDOM = 3000; // and otherwise
  const DOUBT = 6000; // how long doubt lasts: the news that a picture is gone can come late
  const APART = 50; // between any two looks that are not urgent
  const FULL = 12; // of 255. A private window of Safari may be a little off in what it reads back

  const known = new WeakMap(); // canvas -> { x, y, at, age, fresh, born }
  let eye = null; // the one pixel that is read
  let until = 0; // the end of the doubt
  let last = -APART; // the last look
  let doubts = 0;
  let failed = 0; // pictures in a row, painted since the last doubt, that were empty at the very first look
  const S = (FS.Stills = { mark, ok, doubt, age: 1, lost: 0 });

  function opaque(paint) {
    eye.globalCompositeOperation = 'copy';
    paint(eye);
    return eye.getImageData(0, 0, 1, 1).data[3] > FULL;
  }
  const white = (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 1, 1);
  };
  // false only when it is certain: an eye that does not see says nothing about a picture.
  function there(c, k) {
    try {
      for (let again = 0; again < 2; again++) {
        if (!eye) {
          const e = document.createElement('canvas');
          e.width = e.height = 1;
          eye = e.getContext('2d', { willReadFrequently: true });
        }
        if (opaque((g) => g.drawImage(c, k.x, k.y, 1, 1, 0, 0, 1, 1))) return true;
        if (opaque(white)) return false;
        eye = null; // it was lost itself
      }
    } catch (e) {
      eye = null;
    }
    return true;
  }

  function mark(c, x, y) {
    if (x === undefined) {
      x = y = 0;
      const g = c.getContext('2d');
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(0,0,0,0.1)';
      g.fillRect(0, 0, 1, 1);
      g.restore();
    }
    known.set(c, { x, y, at: FS.now(), age: S.age, fresh: true, born: doubts });
    return c;
  }

  function ok(c) {
    const k = known.get(c);
    if (!k) return true;
    const now = FS.now();
    const fresh = k.fresh && k.born === doubts;
    if (fresh && failed) {
      // Nothing can be painted now, it seems. Ever more rarely: painting a stadium takes a while.
      if (now - k.at < Math.min(30000, OFTEN * 2 ** failed)) return true;
    } else if (k.age === S.age && (now - k.at < (now < until ? OFTEN : SELDOM) || now - last < APART)) return true;
    last = k.at = now;
    k.age = S.age;
    if (there(c, k)) {
      k.fresh = false;
      failed = 0;
      return true;
    }
    if (fresh) failed++;
    known.delete(c);
    c.width = c.height = 0; // Safari keeps the memory otherwise
    S.lost++;
    S.age++; // where one is gone the others may be too
    return false;
  }

  function doubt() {
    S.age++;
    doubts++;
    failed = 0;
    until = FS.now() + DOUBT;
  }

  document.addEventListener('visibilitychange', () => document.hidden || doubt());
  window.addEventListener('pageshow', (e) => e.persisted && doubt());
  // Where the browser does say it: Chrome, Edge, Firefox. The game's own canvas stands for all of them.
  const game = document.getElementById('game');
  if (game) for (const e of ['contextlost', 'contextrestored']) game.addEventListener(e, doubt);
})();
