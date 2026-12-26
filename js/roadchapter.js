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
  let road = null; // what js/road.js does for us: HELP in there
  let last = null; // what the last match did: the chapter's own outcome
  let at = ['map']; // the screen the shared ones come back to

  R.on = false; // its screens are the ones on show

  // The chapter's view model, with what waits in the career beside it as vm.career.
  function model() {
    const vm = c.own.view(ch.id);
    return vm && Object.assign({}, vm, { career: road.career() });
  }
  function show(screen, extra) {
    const vm = model();
    if (!vm) return road.unreadable();
    const App = FS.App;
    App.state = 'career';
    App.t = 0;
    App.paused = false;
    R.on = true;
    at = screen === 'paper' ? ['map'] : [screen, extra];
    road.here();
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
  R.resume = () => show(at[0], at[1]);
  R.leave = () => (R.on = false);

  // A derby they have prepared for is told first, with a way to change the crew.
  // q.told: it has been.
  R.play = function (q) {
    const tactic = !q.told && c.own.tactic(ch.id, q.e);
    if (tactic) return road.tactic(tactic, () => R.play(Object.assign({}, q, { told: true })));
    const plan = c.own.begin(ch.id, { e: q.e, leg: q.leg });
    if (!plan) return road.told() || show('map');
    last = null;
    road.play(plan, (m) => ch.dress && ch.dress(m, plan));
  };
  const DO = {
    play: R.play,
    open: (q) => show('event', { e: q.e }),
    crew: () => road.crew(),
    packs: () => road.packs(),
    train: () => road.train(),
    rivalry: () => road.rivalry(),
    travel: (q) => road.travel(q.id),
    back: () => road.home(),
    next: () => {
      // What it did for the career and the training first, then wherever the story goes.
      const o = last;
      const go = () => show(o && screen(o.next) ? o.next : 'map');
      last = null;
      if (o) road.report(o, go);
      else go();
    },
    sign: decide,
    walk: decide,
    seen: decide,
  };
  function decide(q) {
    const done = c.own.act(ch.id, q);
    if (done) road.powers(c.own.rewards());
    if (q.a === 'seen') return ch.ui().refresh(model());
    const on = () => show(screen(q.to) ? q.to : 'map');
    if (done && c.own.signing()) road.news(c.own.signing(), on);
    else on();
  }
  function act(q) {
    if (screen(q.a)) return show(q.a);
    if (DO[q.a]) DO[q.a](q);
    else if ((ch.ACTS || []).includes(q.a)) decide(q);
  }

  // Full time. What the chapter says happened, or null when it did not count.
  // rewards: everything the match earned, once each. The career's list, because only it
  // knows what was really given; the chapter's own words for them are already in it.
  R.finished = function (m, result) {
    const r = c.own.finish(result, ch.report(m));
    if (!r) return null; // told twice, or another tab got there first
    last = Object.assign({}, r.outcome, { replay: r.replay, gains: r.gains, rewards: r.rewards, rivalry: r.rivalry, record: r.record, challenge: r.challenge, cleared: r.cleared, chem: r.chem || null, milestones: r.milestones || [], powers: r.powers || null, show: r.show || null, tactic: r.tactic || null });
    road.powers(r.rewards);
    return last;
  };
  // Left halfway, or the full-time screen was closed.
  R.paper = () => (last ? show('paper', { outcome: last }) : show('map'));
  R.drawResult = (ctx, t) => last && ch.ui().drawResult(ctx, t, last);

  R.step = (M, dt) => ch.ui().step(M, dt);
  R.tap = (x, y) => ch.ui().tap(x, y);
  R.draw = (ctx) => ch.ui().draw(ctx);
})();
