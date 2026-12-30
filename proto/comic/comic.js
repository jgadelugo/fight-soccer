'use strict';
// Comic players, prototype: the one decision between the old drawing and the new one.
// The preview server makes js/render.js ask Comic.figure first; false means: draw the old figure.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});

  // on: the new drawings. mode: 'cached' sprites or the 'live' skeleton. generic: also whoever has no
  // drawing of his own. sticks: show the joints on top.
  const set = (Comic.set = Object.assign({ on: true, mode: 'cached', generic: false, sticks: false, fx: true }, Comic.set));
  // What was drawn how, since the last Comic.count.clear(): for the panel and the measurements.
  const count = (Comic.count = {
    live: 0, cached: 0, old: 0, missing: {},
    clear() {
      count.live = count.cached = count.old = 0;
      count.missing = {};
    },
  });

  const pals = new Map();
  function palette(who, look, kit, gk) {
    const id = who.id + look.skin + look.hair + look.hc + (look.beard || '') + (look.stache || '') + (look.id || look.n || '') + kit.c1 + kit.c2 + kit.shorts + kit.socks + !!kit.stripes + !!gk;
    let p = pals.get(id);
    if (!p) {
      if (pals.size > 200) pals.clear(); // somebody is trying out colours
      pals.set(id, (p = Comic.Cast.palette(who, look, kit, gk)));
    }
    return p;
  }
  Comic.paletteOf = palette;

  // Device pixels for one figure unit, whatever the scaling around it.
  Comic.px = function (ctx) {
    const t = ctx.getTransform();
    return Math.sqrt(Math.abs(t.a * t.d - t.b * t.c));
  };
  Comic.lod = (px) => (px < 2.2 ? 0 : 1);

  // One figure at a moment of a clip, on the skeleton.
  Comic.live = function (ctx, who, pal, clip, u, o) {
    const J = Comic.Rig.solve(Comic.Clips.pose(clip, u, who), who.build);
    if (o && o.face) J.pose = Object.assign({}, J.pose, { face: o.face });
    Comic.Body.draw(ctx, J, who, pal, o || {});
    if (set.sticks) Comic.Rig.sticks(ctx, J, { w: 1 });
    return J;
  };

  // A confirmed punch: short ink slashes off the fist, for as long as the fist is out. Never on a miss.
  function impact(ctx, who, st) {
    const J = Comic.Rig.solve(Comic.Clips.pose(st.clip, st.u, who), who.build);
    const h = J.wristN;
    const k = who.size || 1; // Body and Frames scale themselves
    ctx.save();
    ctx.scale(k, k);
    ctx.translate(h[0] + 9, h[1]);
    for (const [w, c] of [[4.6, '#14100e'], [2, '#fff4c2']]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const a of [-1.15, -0.55, 0, 0.55, 1.15]) {
        const far = Math.abs(a) > 1 ? 8 : a ? 12 : 10;
        ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
        ctx.lineTo(Math.cos(a) * far, Math.sin(a) * far);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  const calm = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  Object.defineProperty(set, 'calm', { enumerable: true, get: () => calm.matches }); // the clips keep still loops still

  Comic.figure = function (ctx, f) {
    if (!set.on || !Comic.Cast || !Comic.Director) return count.old++, false;
    let who = Comic.Cast.of(f.look);
    if (who && who.generic && !set.generic) who = null;
    const st = who && Comic.Director.read(f);
    if (!st) {
      count.old++;
      if (who) count.missing[f.pose] = (count.missing[f.pose] || 0) + 1;
      return false;
    }
    const pal = palette(who, f.look, f.kit, f.gk);
    ctx.save();
    const o = { lod: Comic.lod(Comic.px(ctx)), gk: !!f.gk, face: st.face, live: !!st.live, mane: f.mane || 0, big: !!f.big };
    if (!o.live && set.mode === 'cached' && !set.sticks && Comic.Frames && Comic.Frames.draw(ctx, who, pal, st.clip, st.u, o)) count.cached++;
    else {
      Comic.live(ctx, who, pal, st.clip, st.u, o);
      count.live++;
    }
    if (st.hit && set.fx && !calm.matches) impact(ctx, who, st);
    ctx.restore();
    return true;
  };
})();
