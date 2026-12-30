'use strict';
// Comic players, prototype: the heads of everybody who has no drawing of his own. The shared skull
// and face, with hair cut by hand to the player's look. Same origin and units as heads.js.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const { HEADS, DRAWN, paint, colour, shape } = Comic.Heads;

  // [slot, curve, outline]: a third value draws the curve's own ink around it.
  const CAP = 'M-5.4 -4.6C-7 -10 -3.4 -14 2.6 -14.6C8.4 -15 12.6 -12.4 12.8 -7.4L10.6 -9.6L8.8 -7.2L7.2 -9.8L5.2 -6.8L4 -9C1 -10 -2.6 -8.4 -5.4 -4.6z';
  const CAPS = [['hair', CAP, 0.95], ['hairShade', 'M-5.4 -4.6C-5 -8 -2.6 -11 1.4 -11.6C5 -12 8.4 -11 10.6 -9.6L8.8 -7.2L7.2 -9.8L5.2 -6.8L4 -9C1 -10 -2.6 -8.4 -5.4 -4.6z'], ['hairLight', 'M-2.4 -12C0 -13.6 4.6 -14 7.4 -12.8C4 -13 .6 -12.7 -2.4 -12z']];
  const FLUFF = 'M-8 1C-12.5 1 -14 -3 -12 -5.6C-15.6 -8 -14.4 -13.4 -10.6 -14C-11 -18.6 -5.6 -21 -2.4 -18.8C-.4 -22.8 6 -22.6 7.4 -19C11.6 -20.4 15.6 -16.6 14 -13C17 -11 16.4 -6 13 -5.4C10.6 -8.6 5 -10.4 0 -8.4C-3 -7 -3.4 -2 -8 1z';
  const HAIR = {
    short: { over: CAPS },
    ring: { over: [] },
    bald: { over: [], swap: { shave: 'skin', shaveShade: 'skin' } },
    afro: { under: [['hair', FLUFF, 0.95], ['hairShade', 'M-8 1C-12.5 1 -14 -3 -12 -5.6C-9 -4 -8 -9 -4 -11C1 -13.4 9 -12 13 -5.4C10.6 -8.6 5 -10.4 0 -8.4C-3 -7 -3.4 -2 -8 1z'], ['hairLight', 'M-8.6 -14.4C-6 -17.6 -3.4 -17.4 -2 -16.6C-4.6 -16.4 -6.6 -15.6 -8.6 -14.4zM.6 -18.4C2.6 -20.4 5 -20 6 -18.6C4 -19 2.4 -19 .6 -18.4z']], over: [['hair', 'M-6 -7C-3 -13.6 8 -14.4 13.2 -6C11.6 -7.4 10.4 -7.4 9.4 -6.4C8 -8 6.4 -8 5.4 -6.4C2 -9.6 -3 -9.4 -6 -7z']] },
    band: { over: CAPS.concat([['trim', 'M-6.2 -7.4C0 -11 8 -11.4 13 -9.4L13.2 -6.4C8 -8.4 0 -8 -5.6 -4.4z', 0.8]]) },
    long: { under: [['hair', 'M-4 -13C-12 -11 -12 -1 -11.4 5C-11.2 8.6 -13 10.4 -14.4 11.4C-9 12.4 -4.6 10.4 -3 6.4C-1 2 -1 -2 0 -5z', 0.95], ['hairShade', 'M-6 -4C-7.6 2 -7.6 7 -10.6 11.2C-7 11.2 -4.2 9.4 -3 6.4C-1 2 -1 -2 0 -5z']], over: CAPS },
    dreads: { under: [-12, -9, -6, -3].map((x, i) => ['hair', 'M' + (x + 6) + ' -9C' + (x + 1) + ' -5 ' + (x - 1) + ' 2 ' + (x - 0.6) + ' ' + (8 - (i % 2) * 2.4) + 'C' + (x + 0.6) + ' ' + (10 - (i % 2) * 2.4) + ' ' + (x + 2.4) + ' ' + (9 - (i % 2) * 2.4) + ' ' + (x + 2.6) + ' 6C' + (x + 3) + ' 1 ' + (x + 5) + ' -4 ' + (x + 9) + ' -7z', 0.85]), over: CAPS },
    tail: { under: [['hair', 'M-5 -10C-13 -13 -17 -5 -14.6 3C-14 6 -15 8 -16.4 9C-10.6 9 -8.4 3 -8.6 -2C-8.6 -5 -6 -6 -4 -6z', 0.95], ['hairShade', 'M-6 -7C-10 -7 -11.4 -3 -11.4 1C-11.4 5 -13 7.6 -16.4 9C-10.6 9 -8.4 3 -8.6 -2C-8.6 -5 -6 -6 -4 -6z']], over: CAPS },
    bun: { under: [['hair', 'M-11.6 -13.4a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z', 0.95], ['hairLight', 'M-10 -14.6C-9.4 -16.6 -7.6 -17.4 -5.8 -17C-7.6 -16.6 -9 -15.8 -10 -14.6z']], over: CAPS },
    buns: { under: [['hair', 'M-11.6 -13a5.2 5.2 0 1 0 10.4 0a5.2 5.2 0 1 0 -10.4 0zM4.4 -15.4a4.7 4.7 0 1 0 9.4 0a4.7 4.7 0 1 0 -9.4 0z', 0.95]], over: CAPS },
    quiff: { over: CAPS.concat([['hair', 'M1 -13.4C2 -19.6 9 -20.6 16.6 -17.4C18 -12.6 15.6 -8.6 12.4 -7.6C12.4 -11 8 -13 1 -13.4z', 0.95], ['hairShade', 'M4 -13.2C9 -13.6 13.4 -12.4 16.8 -14.4C16.6 -11 14.8 -8.4 12.4 -7.6C12.4 -11 9 -12.6 4 -13.2z']]) },
    mohawk: { crest: true, over: [] },
  };
  const SAME = { mane: 'afro', curls: 'afro', pony: 'tail', cap: 'short', tophat: 'short' };
  const GROWN = { shave: 'hair', shaveShade: 'hairShade' };
  // The laughing face leans back, so its hair does too: turn, dx, dy, size.
  const TILT = { react: [-0.2, 0.5, -0.6, 1.12] };
  const NAPE = 'M-30 -30H40V40H-30V-5.4L-5.3 -6L-4.5 -8.4L-2.4 -11.4L-30 -11.4z';
  const BEARD = {
    set: ['M.9 1.6L4 7.6C5.4 8.8 7.4 8.6 8.2 7.4L10.2 4.6L8.6 5.2L6.4 4.6C4 5.4 2.6 3.4 .9 1.6z', 'M6 4.3C7.4 2.6 9 3 10.6 3.9L10 4.8C8.6 4.2 7.6 4 6 4.3z'],
    react: ['M3.6 2.6L10.6 6.2C12 6.6 13.2 6.2 13.6 5L12 4.2C9 5 6 4 3.6 2.6z', 'M7.6 -3.4C10 -4.4 13.6 -4 15.6 -2.4L15.4 -1.4C13 -3 10 -3.4 7.6 -3.4z'],
  };
  function generic(ctx, pal, o) {
    const look = o.look || {};
    const face = o.face === 'react' ? 'react' : 'set';
    const style = HAIR[look.hair] || HAIR[SAME[look.hair]] || HAIR.short;
    const ink = HEADS.pipoca.ink[face][o.lod ? 1 : 0];
    const place = (list, sway) => {
      if (!list || !list.length) return;
      const t = TILT[face];
      ctx.save();
      if (t) {
        ctx.translate(t[1], t[2]);
        ctx.rotate(t[0]);
        ctx.scale(t[3], t[3]);
      }
      if (sway && o.hair) ctx.rotate(-o.hair * 0.4);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = colour(pal, 'ink');
      for (const q of list) {
        if (!q[2]) continue;
        ctx.lineWidth = (q[2] + (o.lod ? 0 : 0.45)) * 2;
        ctx.stroke(shape(q[1]));
      }
      paint(ctx, list, pal, 0);
      ctx.restore();
    };
    if (style.crest && o.layer !== 'back') paint(ctx, DRAWN.pipoca[face].crest, pal, ink);
    if (o.layer !== 'front') place(style.under, true); // behind the trunk, as Oscar's mane
    if (o.layer === 'back') return true;
    ctx.save();
    if (!style.crest && face === 'set') ctx.clip(shape(NAPE)); // the crest's last lock is not theirs
    paint(ctx, DRAWN.pipoca[face].head, pal, ink, style.swap || (style.crest ? null : GROWN));
    ctx.restore();
    if (look.beard || look.stache) {
      ctx.fillStyle = look.beard || colour(pal, 'hair');
      ctx.fill(shape(BEARD[face][1]));
      if (look.beard) ctx.fill(shape(BEARD[face][0]));
    }
    place(style.over);
    return true;
  }

  Comic.Heads.LIST.generic = { faces: ['set', 'react'], top: 32, box: { x: -20, y: -32, w: 42, h: 46 }, hair: Object.keys(HAIR) };
  Comic.Plain = { HAIR, draw: generic };
})();
