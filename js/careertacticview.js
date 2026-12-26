'use strict';
// Fight Soccer — Road to Legend: "they have a plan". What your rival has prepared for this
// derby and the way through it, before you pick a crew. Rookie careers only.
// docs/legends/wave-3a-interface.md. The plan comes from FS.CareerTactic.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const K = V.kit;
  const { SANS, YELLOW, GREEN, RED, SOFT, box, panel, say, lines, shout, person } = C;
  const { S, SCREENS, item, main, backItem, send, rays, backdrop } = K;
  const R = () => FS.Render;
  const told = () => S.extra.tactic || {};
  const leave = () => send({ a: 'leave' });

  function row(ctx, y, h, color, head, text, size) {
    box(ctx, 420, y, 828, h, 'rgba(14,12,28,0.93)', color, 4, 16);
    say(ctx, head, 446, y + 28, 24, color, 780, { align: 'left', italic: true });
    const l = lines(ctx, text, size, 780, 2);
    const mid = y + 40 + (h - 48) / 2;
    l.out.forEach((s, i) => say(ctx, s, 446, mid + (i - (l.out.length - 1) / 2) * l.size * 1.24, l.size, '#ffffff', 780, { align: 'left', font: SANS }));
  }
  function bg(ctx) {
    const q = told();
    const rival = S.vm.rival;
    backdrop(ctx, '#d4202a');
    shout(ctx, 'THEY HAVE A PLAN', 730, 48, 58, 1000);
    panel(ctx, 32, 104, 364, 500, RED);
    rays(ctx, 214, 330, 190, 'rgba(255,90,60,0.16)', S.t);
    person(ctx, rival.captain, 214, 470, 2.9, rival.origin.kit, 'guard', S.t);
    say(ctx, rival.captain.n.toUpperCase(), 214, 516, 38, '#ffffff', 340, { italic: true });
    say(ctx, rival.origin.crew || rival.origin.name, 214, 558, 24, SOFT, 340);
    // A thought, with what it is about in it.
    box(ctx, 266, 118, 104, 88, '#ffffff', null, 0, 40);
    for (const [x, y, r] of [[276, 216, 9], [260, 234, 6]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, FS.TAU);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    R().emoji(ctx, q.icon || '🧠', 318, 164, 52);
    say(ctx, q.title || '', 834, 124, 42, YELLOW, 820, { italic: true });
    row(ctx, 156, 126, SOFT, 'WHAT THEY SAW', q.why || '', 26);
    row(ctx, 296, 140, RED, 'WHAT THEY WILL DO', q.warn || '', 34);
    row(ctx, 450, 154, GREEN, 'YOUR WAY THROUGH', q.weak || '', 38);
  }
  SCREENS.tactic = {
    items: () => [
      backItem(),
      item('crew', 420, 626, 380, 80, 'CHANGE MY CREW', () => send({ a: 'go', to: 'lineup' }), { size: 34 }),
      main('go', 820, 626, 428, 80, '⚔ KICK OFF ▶', () => send({ a: 'next' }), { size: 40, fill: '#d4202a', fg: '#ffffff' }),
    ],
    bg,
    back: leave,
    sounds: (beat) => beat('plan', 0.1, 'whistle'),
  };
})();
