'use strict';
// Comic players, prototype: hair made of separate curls. Each one is a round lump with a hooked tip,
// its own swirl and its own light, and each one hangs on a little spring: the further out, the more
// it lags behind the head and the more it bounces. Drawn by hand (numbers), nothing traced.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const { shape, colour } = Comic.Heads;

  // One curl of size 1, its tip hooking away to the right. The swirl is what the ink shows inside.
  const LUMP = 'M-.95 .05C-.98 -.6 -.5 -1.02 .1 -1C.72 -.98 1.18 -.52 1.14 .02C1.12 .36 .9 .52 .66 .46C.74 .8 .3 1 -.12 .96C-.62 .92 -.93 .55 -.95 .05z';
  // The same with its tip flying loose: for the outside, or the head looks like a bunch of grapes.
  const LOOSE = 'M-.95 .05C-.98 -.6 -.5 -1.02 .1 -1C.86 -1 1.42 -.5 1.62 .42C1.72 .72 1.6 .96 1.42 1.06C1.46 .7 1.28 .4 .98 .3C.92 .74 .44 .98 -.12 .96C-.62 .92 -.93 .55 -.95 .05z';
  const SWIRL = 'M.66 .46C.86 .2 .78 -.36 .28 -.5C-.22 -.62 -.6 -.2 -.46 .22C-.36 .52 .02 .6 .2 .36C.04 .42 -.18 .32 -.22 .08C-.26 -.2 .02 -.36 .28 -.24C.56 -.1 .64 .2 .66 .46z';
  const LIGHT = 'M-.78 -.08C-.76 -.62 -.24 -.94 .34 -.8C.2 -.74 .1 -.7 0 -.62C-.34 -.62 -.6 -.42 -.78 -.08z';

  // hair: how far the hair trails, radians. Every curl: [x, y, size, way it points in degrees, flip, loose]
  function draw(ctx, pal, list, o) {
    const lod = o.lod ? 1 : 0;
    const trail = o.hair || 0;
    const ink = colour(pal, 'ink');
    const at = list.map(([x, y, r, a, f, loose]) => {
      const dx = x - o.at[0];
      const dy = y - o.at[1];
      const far = Math.min(1.5, Math.hypot(dx, dy) / 14);
      const t = -trail * o.sway * far;
      return [o.at[0] + dx * Math.cos(t) - dy * Math.sin(t), o.at[1] + dx * Math.sin(t) + dy * Math.cos(t) + trail * o.bounce * far * far, r, (a * Math.PI) / 180 + t * 2, f ? -1 : 1, shape(loose ? LOOSE : LUMP)];
    });
    const each = (q, fn) => {
      ctx.save();
      ctx.translate(q[0], q[1]);
      ctx.rotate(q[3]);
      ctx.scale(q[2], q[2] * q[4]);
      fn(q[2], q);
      ctx.restore();
    };
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = ink;
    if (o.fill) ctx.fill(shape(o.fill)); // the dark between them
    for (const q of at) {
      each(q, (r) => {
        ctx.lineWidth = (lod ? 1.9 : 2.6) / r;
        ctx.stroke(q[5]);
      });
    }
    for (const q of at) {
      each(q, (r) => {
        ctx.strokeStyle = ink;
        ctx.lineWidth = (lod ? 1.1 : 1.3) / r;
        ctx.stroke(q[5]);
        ctx.fillStyle = colour(pal, 'hair');
        ctx.fill(q[5]);
        ctx.fillStyle = ink;
        ctx.fill(shape(SWIRL));
      });
      // The light comes from above, whichever way the curl points.
      ctx.save();
      ctx.translate(q[0], q[1]);
      ctx.scale(q[2], q[2]);
      ctx.fillStyle = colour(pal, 'hairLight');
      ctx.fill(shape(LIGHT));
      ctx.restore();
    }
  }

  // Oscar Alba: a round cloud of curls down to the shoulders, a few of them over the forehead.
  const OSCAR = {
    at: [0, -6], sway: 0.6, bounce: 11,
    fill: 'M-12 -6C-13 -16 -4 -20 4 -19C12 -18 15 -12 14 -6L5 -4L2 1.6C-1 5 -3 7 -6 7C-10 6 -12 0 -12 -6z',
    back: [
      [-6, 8.4, 3.2, 95, 0], [-11.6, 7.4, 3.3, 140, 0, 1], [-1.6, 5.4, 3, 90, 1], [-15.4, 2.6, 3.7, 150, 0, 1], [-9.6, 2, 4.1, 130, 0], [-4.6, 2, 3.4, 100, 1],
      [-17, -4, 3.6, 170, 0, 1], [-13.6, -9.6, 4.6, 195, 1], [-9.6, -4.4, 4.2, 170, 0], [-13.4, -15.4, 3.3, 205, 0, 1], [-8.4, -17.6, 4.3, 240, 1],
      [-3.2, -21.6, 3.3, 235, 0, 1], [2.2, -20.8, 4.5, 275, 0], [8.4, -21.4, 3.2, 285, 0, 1], [11.6, -16.6, 4.3, 330, 0], [16.4, -13.6, 2.9, 330, 0, 1], [15.8, -8.4, 3.3, 0, 0], [16, -3.6, 2.4, 40, 0, 1],
      [-7.4, -10.6, 4.4, 200, 0], [-2.8, -14.6, 4.5, 230, 0],
    ],
    front: [[-4.6, -6.4, 2.9, 150, 0], [12.6, -10.6, 2.6, 30, 0, 1], [8.6, -13.4, 3.5, 60, 1], [2.6, -14.6, 3.8, 100, 1], [-1.6, -9.6, 3.5, 130, 1], [5, -10.4, 2.3, 75, 0, 1]],
  };
  Comic.Curls = { draw, OSCAR };
})();
