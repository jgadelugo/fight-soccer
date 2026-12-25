'use strict';
// Chapter 2's preview helper, on the preview page only (tools/buenosaires-preview.js).
// It makes a real career that has cleared Rio, by the career's own rules, and
// hands it to the real engine. The game never loads this file. The preview has an
// address of its own, so it cannot touch the save of the game itself.
//
// In the address:
//   ?new              start over.  ?home=brazil  ?home=mine (a home made up by the player)  ?custom (your own captain)
//   ?at=5             skip to that many events done (won, with sample results)
//   ?auto             the CPU plays your side too.  ?fast=8 runs matches eight times as fast
//   ?show=<screen>:<sample>[:<home>[:<event>]][&lost]   a screen filled from tools/buenosaires-fixture.js
//     screens: map event bracket paper offer champion.  samples: see vm() in the fixture
// In a match: ] wins it now, [ loses it now.
(function () {
  const FS = window.FS;
  const App = FS.App;
  const Road = FS.Road;
  const arg = (k) => {
    const m = new RegExp('[?&]' + k + '(?:=([^&]*))?(?:&|$)').exec(location.search);
    return m ? decodeURIComponent(m[1] || '') : null;
  };
  const fx = window.BueFixture(FS);
  const V = FS.BueView;
  const C = FS.CareerChapters && FS.CareerChapters.bue;
  const quiet = () => {
    FS.Audio.music('bue');
    FS.Audio.crowd(0.6);
  };

  // ---------------------------------------------------------------- one screen
  if (arg('show')) {
    const [screen, name, home, e] = arg('show').split(':');
    const vm = fx.vm(name || 'mid', home || 'barcelona');
    const next = vm.events.find((x) => x.state === 'next') || vm.events[7];
    V.on = (a) => console.log('ACTION ' + JSON.stringify(a));
    Road.step = (M, dt) => V.step(M, dt);
    Road.tap = (x, y) => V.tap(x, y);
    Road.draw = (ctx) => V.draw(ctx);
    App.state = 'career';
    App.t = 0;
    quiet();
    V.open(screen, vm, screen === 'event' ? { e: e || next.e } : screen === 'paper' ? { outcome: fx.outcome(e || 'dirt', arg('lost') === null) } : {});
    return;
  }
  if (!C || !V) return;

  // ---------------------------------------------------------------- a career
  const HOMES = Object.keys(FS.Career.ORIGINS).concat('mine');
  // A home the player makes up, with the longest names there can be.
  const MINE = { custom: { name: 'WWWWWWWWWWWW', crew: 'WWWWWWWWWWWWWWWWWW', kit: 3, rival: 'MMMMMMMMMMMM', rivalCrew: 'MMMMMMMMMMMMMMMMMM', rivalKit: 4 } };
  const won = (attempt) => ({ attempt, score: [2, 1], pens: null, winner: 0, report: null });

  // Every training choice that waits: the first thing on offer.
  function train(c) {
    for (let i = 0; i < 60 && c.view().training.length; i++) {
      const key = c.view().training[0];
      c.train(key, c.choice(key).options.find((o) => !o.off).id);
    }
  }
  // Every pack that waits: the first card. Some come sealed, with a theme to pick.
  function unpack(c) {
    for (let i = 0; i < 20 && c.view().stage === 'pack'; i++) {
      let p = c.view().pack;
      if (!p.offer && p.themes && c.theme) {
        c.theme(p.id, p.themes[0].id || p.themes[0]);
        p = c.view().pack;
      }
      const bench = c.view().team.bench;
      if (p && p.offer) c.choose(p.offer[0].id, p.id, bench.length ? bench[bench.length - 1].id : undefined);
    }
  }
  // Through Rio, with the opening match lost, then on to Buenos Aires.
  function rio(c, home, custom) {
    c.load();
    c.start(home === 'mine' ? MINE : home);
    for (let i = 0; i < 60 && c.view().stage !== 'cleared'; i++) {
      const v = c.view();
      if (v.stage === 'pack') unpack(c);
      else if (v.stage === 'captain') c.captain(custom ? fx.ctx('barcelona', { custom: true }).you.captain : null);
      else {
        const p = c.begin();
        c.finish(i ? won(p.attempt) : { attempt: p.attempt, score: [1, 2], pens: null, winner: 1, report: null });
        train(c);
      }
    }
    if (!c.travel('bue')) console.error('no way to Buenos Aires: ' + c.view().stage);
  }
  // Wins the next event off the pitch, with everything it needs settled.
  function skip(c) {
    unpack(c);
    const v = c.own.view('bue');
    if (v.stage === 'offer') return c.own.act('bue', { a: 'sign', id: v.offer.cards[0].id });
    const p = c.own.begin('bue');
    if (!p) return console.error('nothing to play at ' + v.at);
    const r = won(p.attempt);
    c.own.finish(r, fx.facts(Object.assign({ goals: [fx.goal(), fx.goal({ special: true }), fx.goal({ team: 1 })] }, r)));
    train(c);
  }

  // ---------------------------------------------------------------- looking on
  let open = null; // the plan of the last match started
  let out = null; // what the last match did
  const begin = FS.CareerMatch.start;
  FS.CareerMatch.start = function (plan, prefs) {
    const m = begin.call(this, plan, prefs);
    if (!m) return m;
    open = plan;
    out = null;
    if (arg('auto') !== null) {
      for (const q of m.seats) q.ctrl = null;
      m.seats.length = 0;
    }
    const fast = Number(arg('fast')) || 1;
    if (fast > 1) {
      const real = m.update;
      m.update = function (dt) {
        for (let i = 0; i < fast && !this.done; i++) real.call(this, dt);
      };
    }
    return m;
  };
  const finished = FS.RoadChapter.finished;
  FS.RoadChapter.finished = function (m, r) {
    const got = finished.call(this, m, r);
    if (got) out = got;
    return got;
  };
  window.addEventListener('keydown', (e) => {
    const m = App.match;
    if (App.state !== 'match' || !m || !m.career || (e.key !== ']' && e.key !== '[')) return;
    const w = e.key === ']' ? 0 : 1;
    m.score[w] = m.score[1 - w] + 1;
    m.fight = m.magic = null;
    m.pens = null;
    m.endMatch();
    m.phaseT = 0.2;
  });

  // For the console and the checks.
  const c = FS.Career.create();
  const save = () => JSON.parse(FS.Career.newest());
  window.BueHost = {
    save,
    view: () => c.own.view('bue'),
    kick: (e, leg) => V.on({ a: 'play', e, leg }),
    get state() { return (save().chapters.bue || {}).state || C.fresh(); },
    get open() { return open; },
    get out() { return out; },
    get screen() { return App.state !== 'career' ? App.state : FS.RoadChapter.on ? V.screen : 'shared/' + FS.CareerView.screen; },
  };

  // The road plays on with this very one: a browser that cannot save has no other.
  const create = FS.Career.create;
  FS.Career.create = (o) => (o && (o.storage || o.slot === 'rookie') ? create(o) : c);
  const fresh = ['new', 'home', 'custom', 'at'].some((k) => arg(k) !== null);
  if (fresh || c.load() !== 'ok' || c.view().chapter.id !== 'bue') rio(c, HOMES.includes(arg('home')) ? arg('home') : 'barcelona', arg('custom') !== null);
  for (let i = 0; i < 40 && fresh && c.own.view('bue').at < Number(arg('at') || 0); i++) skip(c);
  unpack(c);
  Road.open('classic'); // the career's hub: PLAY goes to the street
  FS.CareerView.on({ a: 'play' });
})();
