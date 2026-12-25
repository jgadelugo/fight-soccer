'use strict';
// Fight Soccer — Road to Legend: the duos on the screen during a career match.
// docs/legends/chemistry.md. It reads m.chem and draws. Nothing else.
(function () {
  const FS = window.FS;
  const X = (FS.ChemFx = {});
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // The chips sit beside the scoreboard, clear of a phone's pause button.
  const CHIP = { r: 24, y: 40, left: 312, right: 968, step: 56 };
  const PHOTO = { w: 210, h: 196, y: 262, left: 190, right: 1090 };

  const duoOf = (d) => FS.Chemistry.DUOS[d.id];
  const feet = (p) => FS.project(p.x, p.y, 0);

  // A ring on the ground round somebody a duo is working on, and a few sparks over him.
  function glow(ctx, m, p, c) {
    const g = feet(p);
    const beat = 0.5 + 0.5 * Math.sin(m.time * 11);
    ctx.strokeStyle = ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, 30 * g.s, 11 * g.s, 0, 0, TAU);
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 0.65 + 0.35 * beat;
    ctx.lineWidth = 4;
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const k = (m.time * 1.3 + i / 4) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(g.x + (i - 1.5) * 15 * g.s, g.y - (10 + k * 70) * g.s, 3.5 * g.s, 0, TAU);
      ctx.fill();
    }
  }

  // What is left behind somebody running faster.
  function trail(ctx, p, c) {
    const v = Math.hypot(p.vx, p.vy);
    if (v < 60) return;
    const g = feet(p);
    const back = FS.project(p.x - (p.vx / v) * 54, p.y - (p.vy / v) * 54, 0);
    ctx.strokeStyle = c;
    ctx.lineCap = 'round';
    for (const [up, wide] of [[10, 5], [30, 3]]) {
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = wide;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - up * g.s);
      ctx.lineTo(back.x, back.y - up * back.s);
      ctx.stroke();
    }
  }

  function line(ctx, a, b, c, alpha, wide, dash, move) {
    const p = feet(a);
    const q = feet(b);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = c;
    ctx.lineWidth = wide;
    ctx.lineCap = 'round';
    ctx.setLineDash(dash || []);
    ctx.lineDashOffset = move || 0;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function pitch(ctx, m) {
    ctx.save();
    // Whatever is drawn here goes round the ball, never over it.
    const b = FS.project(m.ball.x, m.ball.y, m.ball.z);
    ctx.beginPath();
    ctx.rect(0, 0, FS.W, FS.H);
    ctx.arc(b.x, b.y, 20 * b.s + 4, 0, TAU);
    ctx.clip('evenodd');
    for (const d of m.chem.duos) {
      const c = duoOf(d).color;
      // Half done: a faint line between the two, shorter lived as the time runs out.
      if (d.hint > 0 && d.a.state !== 'bin' && d.b.state !== 'bin') line(ctx, d.a, d.b, c, 0.18 + 0.4 * d.hint, 3, [10, 12], -m.time * 40);
      if (!(d.on > 0)) continue;
      const lit = d.lit.filter((p) => p.state !== 'bin');
      if (d.id === 'engines' && lit.length === 2) line(ctx, lit[0], lit[1], c, 0.55, 5);
      for (const p of lit) {
        glow(ctx, m, p, c);
        if (d.id === 'engines' || d.id === 'force') trail(ctx, p, c);
        if (d.id === 'wall') {
          // A shield's worth of bricks on the side the shots come from.
          const g = feet(p);
          const out = (p.team === 0 ? 1 : -1) * (FS.VIEW.flip ? -1 : 1);
          ctx.globalAlpha = 0.8;
          ctx.strokeStyle = c;
          ctx.lineWidth = 7;
          ctx.setLineDash([15, 4]);
          ctx.beginPath();
          ctx.ellipse(g.x, g.y - 40 * g.s, 40 * g.s, 52 * g.s, 0, out > 0 ? -1 : Math.PI - 1, out > 0 ? 1 : Math.PI + 1);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
    ctx.restore();
  }

  function chip(ctx, m, d, x) {
    const duo = duoOf(d);
    const on = d.on > 0;
    const ready = !(d.wait > 0);
    const y = CHIP.y;
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(10,10,18,0.88)';
    ctx.beginPath();
    ctx.arc(x, y, on ? CHIP.r + 2 + Math.sin(m.time * 12) * 2 : CHIP.r, 0, TAU);
    ctx.fill();
    if (on) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = duo.color;
      ctx.fill();
    }
    ctx.globalAlpha = ready || on ? 1 : 0.4;
    FS.Render.emoji(ctx, duo.icon, x, y + 1, 24);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(x, y, CHIP.r - 1, 0, TAU);
    ctx.stroke();
    // The ring fills up while it waits and closes in the duo's colour when it is ready.
    const k = ready || on || !d.max.wait ? 1 : clamp(1 - d.wait / d.max.wait, 0, 1);
    ctx.strokeStyle = ready || on ? duo.color : '#a9a6c4';
    ctx.beginPath();
    ctx.arc(x, y, CHIP.r - 1, -Math.PI / 2, -Math.PI / 2 + TAU * k);
    ctx.stroke();
  }

  // Both sides' duos, so that nothing is hidden. The one to play first is nearest the score.
  // The one that is only for show has nothing to wait for, so it has no chip.
  function chips(ctx, m) {
    const tl = FS.Render.leftTeam();
    for (const t of [0, 1]) {
      const list = m.chem.duos.filter((d) => d.team === t && duoOf(d).play);
      list.forEach((d, i) => chip(ctx, m, d, t === tl ? CHIP.left - i * CHIP.step : CHIP.right + i * CHIP.step));
    }
  }

  // Who brings what, named for the length of the first count-down.
  function intro(ctx, m) {
    const tl = FS.Render.leftTeam();
    for (const t of [0, 1]) {
      const list = m.chem.duos.filter((d) => d.team === t);
      if (!list.length) continue;
      const x = t === tl ? 24 : FS.W - 24 - 350;
      list.forEach((d, i) => {
        const duo = duoOf(d);
        const y = 140 + i * 62;
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(10,10,18,0.84)';
        FS.Render.rr(ctx, x, y, 350, 56, 10);
        ctx.fill();
        FS.Render.emoji(ctx, duo.icon, x + 30, y + 29, 28);
        FS.Render.txt(ctx, duo.name, x + 58, y + 18, 24, duo.color, { align: 'left', stroke: false });
        FS.Render.txt(ctx, d.a.name + ' & ' + d.b.name, x + 58, y + 42, 20, '#ffffff', { align: 'left', stroke: false, font: 'Arial, sans-serif' });
      });
    }
  }

  // The two of them for the album, for a moment of the goal they made together.
  function photo(ctx, m) {
    const f = m.chem.photo;
    const t = m.goalInfo ? m.goalInfo.len - m.phaseT : 9;
    const last = FS.ChemMatch.TUNE.friends.last;
    if (!f || m.phase !== 'goal' || t > last) return;
    const ball = FS.project(m.ball.x, m.ball.y, m.ball.z);
    const def = m.teams[f.team].def;
    const { w, h } = PHOTO;
    ctx.save();
    // On the other side of the screen from the goal it went into.
    ctx.translate(ball.x < FS.W / 2 ? PHOTO.right : PHOTO.left, PHOTO.y);
    ctx.rotate(-0.08);
    const pop = FS.easeOutBack(clamp(t / 0.25, 0, 1));
    ctx.scale(pop, pop);
    ctx.globalAlpha = clamp((last - t) / 0.3, 0, 1);
    ctx.fillStyle = '#fbf6e8';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#2a2547';
    ctx.fillRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 52);
    [f.a, f.b].forEach((p, i) => {
      ctx.save();
      ctx.translate((i ? 1 : -1) * 40, h / 2 - 50);
      ctx.scale((i ? -1 : 1) * 1.1, 1.1);
      FS.Render.figure(ctx, { look: p.look, kit: FS.Render.kitOf(p, def), pose: 'cheer', a: 0, t: m.time, seed: p.seed, gk: p.role === 'gk' });
      ctx.restore();
    });
    FS.Render.txt(ctx, f.a.name + ' & ' + f.b.name, 0, h / 2 - 22, 20, '#2a2547', { stroke: false });
    ctx.restore();
  }

  X.draw = function (ctx, m) {
    if (!m || !m.chem || !m.chem.duos.length) return;
    // A fight, a magic shot, the shootout and a break have the screen to themselves.
    if (m.fight || m.magic || m.pens || m.phase === 'break') return;
    ctx.save();
    if (m.phase === 'play' || m.phase === 'kickoff' || m.phase === 'goal') pitch(ctx, m);
    chips(ctx, m);
    if (m.phase === 'kickoff' && m.first && m.half === 1) intro(ctx, m);
    photo(ctx, m);
    ctx.restore();
  };
})();
