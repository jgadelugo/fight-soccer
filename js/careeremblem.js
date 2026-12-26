'use strict';
// Fight Soccer — Road to Legend: emblems a Rookie crew can sew on its shirts. Each comes
// with a trophy, and who has that in the album may wear it in any Rookie career. They
// change nothing but the looks. docs/legends/legend-tour.md
//   s.emblem   undefined: never had one. null: taken off. Else an id of LIST
(function () {
  const FS = window.FS;
  const E = (FS.CareerEmblem = {});
  // cup: the trophy it comes with.
  E.LIST = [{ id: 'tour', cup: 'tour-cup', name: 'LEGEND TOUR', text: 'For winning the Legend Tour' }];
  E.known = (id) => E.LIST.some((q) => q.id === id);
  E.read = (s) => {
    if (s.emblem !== undefined && s.emblem !== null && !E.known(s.emblem)) delete s.emblem;
  };
  // The first time it is won it goes straight on.
  E.first = (s) => {
    if (s.emblem !== undefined) return;
    const won = E.LIST.find((q) => (s.badges || []).some((b) => b.id === q.cup));
    if (won) s.emblem = won.id;
  };

  function star(ctx, x, y, r, inner) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r * inner : r;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
  }
  const DRAW = {
    // A gold shield with a star and five studs, one for each stop.
    tour(ctx, x, y, r) {
      if (r < 12) {
        // On a shirt: a gold badge with a dark star, and nothing else would be seen.
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd23a';
        ctx.fill();
        ctx.strokeStyle = '#2a1650';
        ctx.lineWidth = r * 0.24;
        ctx.stroke();
        star(ctx, x, y, r * 0.66, 0.46);
        ctx.fillStyle = '#2a1650';
        ctx.fill();
        return;
      }
      ctx.beginPath();
      ctx.moveTo(x - r * 0.86, y - r * 0.8);
      ctx.quadraticCurveTo(x, y - r * 1.16, x + r * 0.86, y - r * 0.8);
      ctx.lineTo(x + r * 0.86, y + r * 0.1);
      ctx.quadraticCurveTo(x + r * 0.7, y + r * 0.76, x, y + r * 1.1);
      ctx.quadraticCurveTo(x - r * 0.7, y + r * 0.76, x - r * 0.86, y + r * 0.1);
      ctx.closePath();
      ctx.fillStyle = '#2a1650';
      ctx.fill();
      ctx.strokeStyle = '#ffd23a';
      ctx.lineWidth = r * 0.2;
      ctx.stroke();
      star(ctx, x, y - r * 0.04, r * 0.58, 0.46);
      ctx.fillStyle = '#ffd23a';
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (0.14 + i * 0.18);
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.62, y + r * 0.02 + Math.sin(a) * r * 0.72, r * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
    },
  };
  // r: half its height, more or less.
  E.draw = (ctx, id, x, y, r) => {
    if (!E.known(id)) return;
    ctx.save();
    DRAW[id](ctx, x, y, r);
    ctx.restore();
  };
})();
