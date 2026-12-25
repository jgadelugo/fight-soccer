'use strict';
// Fight Soccer — Road to Legend: joins the career, its screens and its matches. docs/legends/career-interface.md
// Nothing is decided here: js/career.js says what is true, js/careerview.js shows it.
(function () {
  const FS = window.FS;
  const Road = (FS.Road = {});
  let c = null; // the career
  let how = 'none'; // what loading it said
  let out = null; // what the match on the full-time screen did for the career

  // Read again each time the road is opened, unless this device cannot save:
  // then the career in memory is the only one there is.
  function wake() {
    if (c && !c.saved) return;
    c = c || FS.Career.create();
    how = c.load();
  }
  function show(screen, extra) {
    const App = FS.App;
    App.state = 'career';
    App.t = 0;
    App.paused = false;
    FS.CareerView.open(screen, c.view(), extra);
  }
  const hub = () => (c.exists() ? show('hub') : origins());
  const origins = () => show('origin', { origins: FS.Career.origins(), replace: c.exists(), broken: how === 'broken' });

  Road.open = function () {
    wake();
    FS.App.noLegends(); // nobody left over from a draft or the ladder
    FS.Audio.music('rio');
    FS.Audio.crowd(0.6);
    hub();
  };
  // For the button on the Legends screen: is there a career, and what is next in it.
  Road.news = function () {
    wake();
    const v = c.view();
    if (!v) return '';
    if (v.stage === 'cleared') return 'RIO IS YOURS';
    if (v.stage === 'signing') return 'A PACK IS WAITING';
    if (v.stage === 'captain') return 'PICK YOUR CAPTAIN';
    return 'MATCH ' + v.fixture.n + ' OF 5  ·  ' + v.fixture.title;
  };

  // ---------------------------------------------------------------- a match
  function kick() {
    const App = FS.App;
    const plan = c.begin();
    if (!plan) return hub();
    App.noLegends();
    const m = FS.CareerMatch.start(plan, { fight: App.cfg.fight, replay: !!App.cfg.replay });
    if (!m) {
      c.quit(plan.attempt);
      return hub();
    }
    out = null;
    App.enter(m);
  }
  // Full time. The save is written before the player sees a thing.
  Road.finished = function (m) {
    const r = FS.CareerMatch.result(m);
    const o = r && c.finish(r);
    if (o) out = o;
    FS.CareerMatch.end();
  };
  // Leaving by choice: no result, no XP. true when it was over already, so it counts.
  Road.quit = function (m) {
    if (m.phase === 'fulltime') {
      m.done = true;
      Road.finished(m);
      return true;
    }
    c.quit(m.career);
    FS.CareerMatch.end();
    FS.Audio.music('rio');
    FS.Audio.crowd(0.6);
    hub();
    return false;
  };
  // The full-time screen of a career match, in the shape of FS.Ladder.after.
  Road.after = function (m) {
    if (!m || !m.career) return null;
    if (!out || out.attempt !== m.career) return { buttons: [{ label: 'CONTINUE', go: home }, { label: 'MENU', go: () => FS.App.toTitle() }], draw() {} };
    const o = out;
    const on = { label: 'CONTINUE', go: o.replay ? home : growth };
    const retry = o.kind === 'boss' && !o.won;
    return {
      buttons: retry ? [{ label: 'TRY AGAIN', go: again }, on] : [on, { label: 'CAREER', go: home }],
      draw: (ctx, t) => FS.CareerView.drawResult(ctx, t, o),
    };
  };
  function home() {
    FS.Audio.sfx('ok');
    FS.Audio.music('rio');
    FS.Audio.crowd(0.6);
    hub();
  }
  function again() {
    FS.Audio.sfx('ok');
    kick();
  }
  function growth() {
    FS.Audio.sfx('ok');
    FS.Audio.music('rio');
    FS.Audio.crowd(0.6);
    show('growth', { outcome: out });
  }
  // Where the story goes once the match has been talked about.
  function after() {
    const stage = c.view().stage;
    if (stage === 'signing') show('pack');
    else if (stage === 'captain') captain();
    else if (stage === 'cleared') show('summary');
    else hub();
  }

  // ---------------------------------------------------------------- your captain
  const captain = () => show('captain', { shelf: FS.Career.cards(FS.Legends.store.list) });
  function lead(legend) {
    c.captain(legend);
    hub();
  }

  // ---------------------------------------------------------------- what the screens ask for
  const DO = {
    start: (q) => {
      how = 'ok';
      c.start(q.origin);
      hub();
    },
    play: kick,
    replay: kick,
    go: (q) => {
      if (q.to === 'origin') origins();
      else if (q.to === 'captain') captain();
      else show(q.to);
    },
    lineup: (q) => {
      c.lineup(q.out);
      FS.CareerView.refresh(c.view());
    },
    choose: (q) => {
      const signing = c.choose(q.id);
      if (signing) show('news', { signing });
      else hub();
    },
    next: () => (FS.CareerView.screen === 'growth' ? after() : hub()),
    captain: (q) => {
      if (q.how === 'create') FS.Workshop.makeFor((l) => (l ? lead(l) : captain()));
      else lead(q.how === 'shelf' ? FS.Legends.store.list[q.i] : null);
    },
    back: () => {
      if (c.exists() && FS.CareerView.screen !== 'hub') hub();
      else FS.Workshop.open();
    },
  };
  FS.CareerView.on = (q) => DO[q.a] && DO[q.a](q);

  Road.step = (M, dt) => FS.CareerView.step(M, dt);
  Road.tap = (x, y) => FS.CareerView.tap(x, y);
  Road.draw = (ctx) => FS.CareerView.draw(ctx);
})();
