'use strict';
// A bare canvas for looking at drawings: tools/comic/shot.js puts a script in and takes a picture.
//   Stage.size(w, h, bg)      Stage.at(x, y, px, fn)   feet at x, y; px a unit; fn(ctx)
//   Stage.ref(name, sx, sy, sw, sh, x, y, w, h)   a piece of an approved sheet (a promise)
(function () {
  const FS = window.FS;
  FS.App = FS.App || {}; // tools wait for it
  const c = document.getElementById('c');
  const ctx = c.getContext('2d');
  const kept = {};
  const Stage = (window.Stage = {
    ctx,
    size(w, h, bg) {
      const k = window.devicePixelRatio || 1;
      c.width = w * k;
      c.height = h * k;
      c.style.width = w + 'px';
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = bg || '#fff8ec';
      ctx.fillRect(0, 0, w, h);
    },
    at(x, y, px, fn, flip) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(flip ? -px : px, px);
      fn(ctx);
      ctx.restore();
    },
    ground(y, w) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, y, w || c.width, 1);
    },
    text(s, x, y, size, color) {
      ctx.fillStyle = color || '#222';
      ctx.font = (size || 14) + 'px Arial';
      ctx.fillText(s, x, y);
    },
    async ref(name, sx, sy, sw, sh, x, y, w, h) {
      if (!kept[name]) {
        const im = (kept[name] = new Image());
        im.src = 'docs/art/round-2/' + name + '.png';
        await im.decode();
      }
      ctx.drawImage(kept[name], sx, sy, sw, sh, x, y, w, h);
    },
  });
})();
