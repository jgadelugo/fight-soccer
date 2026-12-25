'use strict';
// Fight Soccer — Road to Legend: what a chapter's match did for the career: XP, levels,
// achievements, the rivalry and what is waiting. Loads after careerrivalry.js.
(function () {
  const FS = window.FS;
  const V = FS.CareerView;
  const { SCREENS, main, send, backdrop, title } = V.kit;
  const next = () => send({ a: 'next' });
  SCREENS.report = { items: () => [main('next', 944, 628, 320, 80, 'CONTINUE ▶', next)], bg: (ctx) => (backdrop(ctx), title(ctx, 'AFTER THE MATCH')), back: next };
})();
