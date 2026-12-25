'use strict';
// Fight Soccer — Road to Legend: goes between the career and a chapter that runs itself
// (Buenos Aires). docs/legends/chapter-interface.md says what such a chapter brings.
// js/road.js is the only caller. Nothing about any one chapter is in here.
(function () {
  const FS = window.FS;
  const R = (FS.RoadChapter = {});
  // The screens a chapter's own buttons may ask for by name.
  const SCREENS = ['map', 'bracket', 'offer', 'champion'];
  // Those, and the ones a chapter names itself: SCREENS and ACTS next to its other fields.
  const screen = (k) => SCREENS.includes(k) || (ch.SCREENS || []).includes(k);
  let c = null; // the career
  let ch = null; // the chapter
  let road = null; // what js/road.js does for us: { play(plan, dress), crew(), home(), told(), grew(then), powers(rewards) }
  let last = null; // what the last match did: the chapter's own outcome

  R.on = false; // its screens are the ones on show

  function show(screen, extra) {
    const vm = c.own.view(ch.id);
    if (!vm) return road.home();
    const App = FS.App;
    App.state = 'career';
    App.t = 0;
    App.paused = false;
    R.on = true;
    const ui = ch.ui();
    ui.on = act;
    ui.open(screen, vm, extra);
  }

  R.open = function (career, id, helpers) {
    c = career;
    ch = FS.CareerChapters.get(id);
    road = helpers;
    last = null;
    show('map');
  };
  R.back = () => show('map');
  R.leave = () => (R.on = false);

  function play(q) {
    const plan = c.own.begin(ch.id, { e: q.e, leg: q.leg });
    if (!plan) return road.told() || show('map');
    last = null;
    road.play(plan, (m) => ch.dress && ch.dress(m, plan));
  }
  const DO = {
    play,
    open: (q) => show('event', { e: q.e }),
    crew: () => road.crew(),
    back: () => road.home(),
    next: () => {
      // Training first, then wherever the story goes.
      const to = last && screen(last.next) ? last.next : 'map';
      last = null;
      road.grew(() => show(to));
    },
    sign: decide,
    walk: decide,
    seen: decide,
  };
  function decide(q) {
    if (c.own.act(ch.id, q)) road.powers(c.own.rewards());
    if (q.a !== 'seen') show(screen(q.to) ? q.to : 'map');
    else ch.ui().refresh(c.own.view(ch.id));
  }
  function act(q) {
    if (screen(q.a)) return show(q.a);
    if (DO[q.a]) DO[q.a](q);
    else if ((ch.ACTS || []).includes(q.a)) decide(q);
  }

  // Full time. What the chapter says happened, or null when it did not count.
  R.finished = function (m, result) {
    const r = c.own.finish(result, ch.report(m));
    if (!r) return null; // told twice, or another tab got there first
    last = Object.assign({}, r.outcome, { gains: r.gains, rewards: r.outcome.rewards || r.rewards, rivalry: r.rivalry || null });
    road.powers(r.rewards);
    return last;
  };
  // Left halfway, or the full-time screen was closed.
  R.paper = () => (last ? show('paper', { outcome: last }) : show('map'));
  R.drawResult = (ctx, t) => last && ch.ui().drawResult(ctx, t, last);
  R.again = () => last && !last.won && play(last);

  R.step = (M, dt) => ch.ui().step(M, dt);
  R.tap = (x, y) => ch.ui().tap(x, y);
  R.draw = (ctx) => ch.ui().draw(ctx);
  R.refresh = () => ch.ui().refresh(c.own.view(ch.id));
})();
