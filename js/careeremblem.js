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
    tour(ctx, x, y, r, dim) {
      if (r < 12) {
        // On a shirt: a gold badge with a dark star, and nothing else would be seen.
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd23a';
        ctx.fill();
        ctx.strokeStyle = '#4a1fd0';
        ctx.lineWidth = r * 0.24;
        ctx.stroke();
        star(ctx, x, y, r * 0.66, 0.46);
        ctx.fillStyle = '#4a1fd0';
        ctx.fill();
        return;
      }
      // A road through five stops, up to the star.
      ctx.translate(x, y);
      ctx.scale(r / 50, r / 50);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-40, -46);
      ctx.lineTo(40, -46);
      ctx.lineTo(40, 4);
      ctx.quadraticCurveTo(36, 34, 0, 48);
      ctx.quadraticCurveTo(-36, 34, -40, 4);
      ctx.closePath();
      ctx.fillStyle = dim ? '#4b4466' : '#6a3cff';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = dim ? '#8a80a8' : '#ffd23a';
      ctx.stroke();
      const stops = [[-22, 22], [-6, 12], [-18, -6], [4, -10], [-2, -29]];
      ctx.beginPath();
      stops.forEach((d, i) => ctx[i ? 'lineTo' : 'moveTo'](d[0], d[1]));
      ctx.lineWidth = 4;
      ctx.strokeStyle = dim ? '#8a80a8' : '#fff8e7';
      ctx.stroke();
      ctx.fillStyle = dim ? '#8a80a8' : '#ffe600';
      for (const d of stops) {
        ctx.beginPath();
        ctx.arc(d[0], d[1], 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      star(ctx, 21, -26, 13, 0.46);
      ctx.fill();
    },
  };
  // r: half its height, more or less. dim: not won yet.
  E.draw = (ctx, id, x, y, r, dim) => {
    if (!E.known(id)) return;
    ctx.save();
    DRAW[id](ctx, x, y, r, dim);
    ctx.restore();
  };
})();
