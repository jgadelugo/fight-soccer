'use strict';
// Fight Soccer — Road to Legend: joins the career, its screens and its matches. docs/legends/career-interface.md
// Nothing is decided here: js/career.js says what is true, js/careerview.js shows it.
(function () {
  const FS = window.FS;
  const Road = (FS.Road = {});
  const own = () => FS.RoadChapter;
  const V = () => FS.CareerView;
  let c = null; // the career
  let how = 'none'; // what loading it said
  let out = null; // what the match on the full-time screen did for the career
  let mine = false; // that match belongs to a chapter that runs itself
  let later = []; // whose training was put off, until the next match
  let then = null; // where to go once nobody has training left to choose
  let away = null; // where BACK goes from a screen that was opened on the way somewhere else

  // Read again each time the road is opened, unless this device cannot save:
  // then the career in memory is the only one there is.
  function wake() {
    if (c && !c.saved) return;
    c = c || FS.Career.create();
    how = c.load();
  }
  function show(screen, extra) {
    const App = FS.App;
    own().leave();
    App.state = 'career';
    App.t = 0;
    App.paused = false;
    V().open(screen, c.view(), extra);
  }
  // Something the player should know, said once.
  const notice = () => ({ notice: c.notice() });
  const isOwn = () => FS.CareerChapters.runsItself(FS.CareerChapters.get(c.view().chapter.id));
  function hub() {
    away = then = null;
    if (!c.exists()) return origins();
    show('hub', notice());
  }
  // The chapter's front page: the shared hub, or its own map.
  function front() {
    if (c.exists() && isOwn()) own().open(c, c.view().chapter.id, HELP);
    else hub();
  }
  const origins = () => show('origin', { origins: FS.Career.origins(), friends: c.friends(), replace: c.exists(), broken: how === 'broken' });
  function home() {
    FS.Audio.sfx('ok');
    calm();
    front();
  }
  function calm() {
    const v = c.view();
    FS.Audio.music(v ? v.chapter.venue : 'rio');
    FS.Audio.crowd(0.6);
  }

  Road.open = function () {
    wake();
    FS.App.noLegends(); // nobody left over from a draft or the ladder
    calm();
    hub();
  };
  // For the button on the Legends screen: is there a career, and what is next in it.
  Road.news = function () {
    wake();
    const v = c.view();
    if (!v) return '';
    if (v.stage === 'pack') return 'A PACK IS WAITING';
    if (v.stage === 'captain') return 'PICK YOUR CAPTAIN';
    const next = v.chapters.find((q) => q.state === 'open');
    if (v.stage === 'cleared') return next ? 'NEXT STOP: ' + next.place.toUpperCase() : v.chapter.place.toUpperCase() + ' IS YOURS';
    if (isOwn()) return v.chapter.place.toUpperCase();
    return 'MATCH ' + v.fixture.n + ' OF ' + v.fixtures.length + '  ·  ' + v.fixture.title;
  };
  // Another tab saved. Take it, unless a match is on: full time sorts that out.
  window.addEventListener('storage', (e) => {
    if (!c || (e && e.key && e.key !== FS.Career.KEY)) return;
    if (FS.App.match && FS.App.match.career && FS.App.state !== 'career') return;
    if (c.sync() && FS.App.state === 'career') hub();
  });

  // ---------------------------------------------------------------- a match
  function kick(what) {
    const plan = c.begin(what);
    if (!plan) return hub();
    if (start(plan)) mine = false;
  }
  // dress: the last word on the match, for a chapter with rules of its own.
  function start(plan, dress) {
    const App = FS.App;
    App.noLegends();
    const m = FS.CareerMatch.start(plan, { fight: App.cfg.fight, replay: !!App.cfg.replay });
    if (!m) {
      c.quit(plan.attempt);
      hub();
      return false;
    }
    if (dress) dress(m);
    out = null;
    later = [];
    own().leave();
    App.enter(m);
    return true;
  }
  // Full time. The save is written before the player sees a thing.
  Road.finished = function (m) {
    const r = FS.CareerMatch.result(m);
    if (r && mine) {
      const o = own().finished(m, r);
      if (o) out = { attempt: r.attempt, chem: o.chem };
    }
    else if (r) {
      const o = c.finish(r);
      if (o) {
        out = o;
        powers(o.rewards);
      }
    }
    FS.CareerMatch.end();
  };
  // A power somebody won goes in the forge box, like a ladder boss's.
  function powers(list) {
    const won = (list || []).filter((r) => r.power);
    for (const r of won) FS.Legends.keepPower(r.power);
    if (won.length) FS.Legends.save();
  }
  // Leaving by choice: no result, no XP. true when it was over already, so it counts.
  Road.quit = function (m) {
    if (m.phase === 'fulltime') {
      m.done = true;
      Road.finished(m);
      return true;
    }
    c.quit(m.career);
    FS.CareerMatch.end();
    calm();
    if (mine) front();
    else hub();
    return false;
  };
  // The full-time screen of a career match, in the shape of FS.Ladder.after.
  Road.after = function (m) {
    if (!m || !m.career) return null;
    if (!out || out.attempt !== m.career) return { buttons: [{ label: 'CONTINUE', go: home }, { label: 'MENU', go: () => FS.App.toTitle() }], draw() {} };
    const quiet = (go) => () => {
      FS.Audio.sfx('ok');
      calm();
      go();
    };
    if (mine) return { buttons: [{ label: 'CONTINUE', go: quiet(own().paper) }, { label: 'MAP', go: home }], draw: (ctx, t) => (own().drawResult(ctx, t), FS.ChemView.drawResult(ctx, t, out.chem)) };
    const o = out;
    const on = { label: 'CONTINUE', go: quiet(() => grew(next)) };
    const side = !!o.scouting;
    const retry = side ? !o.scouting.met : !o.won && o.next === 'match' && c.view().fixture.id === o.fixture;
    const again = { label: 'TRY AGAIN', go: () => { FS.Audio.sfx('ok'); kick(side ? { scout: true } : o.replay ? { fx: o.fixture } : undefined); } };
    return { buttons: retry ? [again, on] : [on, { label: 'CAREER', go: home }], draw: (ctx, t) => (V().drawResult(ctx, t, o), FS.ChemView.drawResult(ctx, t, o.chem)) };
  };
  // Where the story goes once the match has been talked about.
  function next() {
    const v = c.view();
    if (v.stage === 'pack') show('pack');
    else if (v.stage === 'captain') captain();
    else if (v.stage === 'cleared' && out && out.cleared) show('summary');
    else hub();
  }

  // ---------------------------------------------------------------- training
  // One choice after another, then on to `go`. Whoever said LATER is not asked again
  // until the next match.
  function grew(go) {
    then = go;
    const bonds = c.chem.news(); // told once, before anybody trains
    if (bonds.length) return show('chemnews', { news: bonds });
    const key = c.view().training.find((k) => !later.includes(k));
    if (key) return train(key);
    then = null;
    go();
  }
  function train(key) {
    const choice = c.choice(key);
    const p = choice && c.profile(key);
    if (!p) return then ? grew(then) : hub();
    show('train', { key, card: p.card, choice });
  }
  function profile(key, from) {
    const p = c.profile(key);
    if (p) show('profile', { profile: p, from });
    else hub();
  }

  // ---------------------------------------------------------------- your captain
  // Legends won along the way stand in front of the player's own shelf.
  const won = () => c.view().captain.offers || [];
  const captain = () => show('captain', { shelf: won().concat(FS.Career.cards(FS.Legends.store.list)) });
  function lead(legend) {
    c.captain(legend);
    front();
  }

  // ---------------------------------------------------------------- the album, scouting, the rival
  // Every screen that needs more than the career itself.
  function album(id) {
    c.albumSeen();
    const a = c.album();
    show('album', { album: a, look: a.stars.find((q) => q.id === id) && Object.assign({}, a.stars.find((q) => q.id === id)) });
  }
  const board = () => show('scouting', { missions: c.missions() });
  const rivalry = () => (c.rivalry ? show('rivalry', { rivalry: c.rivalry() }) : hub());
  const GO = { origin: origins, captain, album, scouting: board, rivalry, train: (key) => train(key || c.view().training[0]) };

  // What js/roadchapter.js needs of us.
  const HELP = {
    play(plan, dress) {
      mine = start(plan, dress);
    },
    crew() {
      show('lineup');
      away = () => own().open(c, c.view().chapter.id, HELP);
    },
    home: hub,
    // Something happened that the chapter's own screens cannot tell. true when it was told.
    told() {
      const x = notice();
      if (x.notice) show('hub', x);
      return !!x.notice;
    },
    grew,
    powers,
  };

  // BACK from the next screen comes to `from` again. at: whose profile that was.
  function aside(from, at) {
    const was = away;
    away = () => {
      if (at) profile(at, from);
      else show(from);
      away = was;
    };
  }

  // ---------------------------------------------------------------- what the screens ask for
  const DO = {
    start: (q) => {
      if (c.start(q.origin, q.friend)) how = 'ok';
      hub();
    },
    play: () => (isOwn() ? front() : kick()),
    replay: (q) => kick({ fx: q.fx }),
    travel: (q) => {
      c.travel(q.id);
      calm();
      front();
    },
    go: (q) => (GO[q.to] ? GO[q.to](q.key) : show(q.to)),
    card: (q) => album(q.id),
    profile: (q) => {
      const from = V().screen;
      if (from !== 'profile') aside(from);
      profile(q.key, from);
    },
    // The bonds of the crew, opened on one pair (q.key) or one player (q.who).
    bonds: (q) => {
      const from = V().screen;
      const at = from === 'profile' && q.who;
      if (from !== 'bonds') aside(from, at);
      show('bonds', { key: q.key || null, who: q.who || null });
    },
    duo: (q) => {
      c.chem.lead(q.key, q.id);
      V().refresh(c.view());
    },
    bonded: () => (then ? grew(then) : hub()),
    lineup: (q) => {
      c.lineup({ gk: q.gk, out: q.out });
      V().refresh(c.view());
    },
    choose: (q) => {
      if (V().screen !== 'pack') return; // a second press: that pack is open already
      const signing = c.choose(q.id, q.pack, q.leaves);
      if (signing && signing.training) grew(hub);
      else if (signing) show('news', { signing });
      else hub();
    },
    theme: (q) => {
      c.theme(q.pack, q.id);
      if (c.view().pack) V().refresh(c.view());
      else hub();
    },
    open: (q) => {
      if (c.open(q.pack)) show('pack');
      else hub();
    },
    drop: (q) => {
      c.drop(q.id);
      V().refresh(c.view());
    },
    target: (q) => {
      c.target(q.id);
      board();
    },
    scout: () => kick({ scout: true }),
    challenge: () => kick({ challenge: true }),
    stake: (q) => {
      c.stake(q.id);
      V().refresh(c.view(), { rivalry: c.rivalry() });
    },
    train: (q) => {
      c.train(q.key, q.id);
      if (then) grew(then);
      else if (c.choice(q.key)) train(q.key);
      else hub();
    },
    later: () => {
      later = later.concat(c.view().training);
      if (then) grew(then);
      else hub();
    },
    next: () => (V().screen === 'news' ? show('lineup', { fresh: (c.view().signing || { you: {} }).you.key }) : hub()),
    captain: (q) => {
      if (q.how === 'create') FS.Workshop.makeFor((l) => (l ? lead(l) : captain()));
      else if (q.how !== 'shelf') lead(null);
      else lead(q.i < won().length ? won()[q.i].id : FS.Legends.store.list[q.i - won().length]);
    },
    back: () => {
      if (away) {
        const go = away;
        away = null;
        go();
      } else if (c.exists() && V().screen !== 'hub') hub();
      else FS.Workshop.open();
    },
  };
  FS.CareerView.on = (q) => DO[q.a] && DO[q.a](q);

  Road.step = (M, dt) => (own().on ? own() : V()).step(M, dt);
  Road.tap = (x, y) => (own().on ? own() : V()).tap(x, y);
  Road.draw = (ctx) => (own().on ? own() : V()).draw(ctx);
})();
