'use strict';
// Chapter 3's preview helper, on the preview page only (tools/paris-preview.js).
// It makes a real career that has cleared Rio and Buenos Aires, by the career's own
// rules, and hands it to the real engine. The game never loads this file. The
// preview has an address of its own, so it cannot touch the save of the game itself.
//
// In the address:
//   ?new              start over.  ?home=brazil  ?home=mine (a home made up by the player)  ?custom (your own captain)
//   ?at=5             skip to that many events done (won, with sample results)
//   ?losing           those events, and Buenos Aires' rival matches, lost instead where they can be
//   ?lost=2           then lose the next match that many times, to see the help
//   ?duos             both crews have made signature duos on the way.  ?duos=magic, ?duos=force: that one
//                     instead of TWIN ENGINES (docs/legends/chemistry.md)
//   ?look=heart       the look chosen.  ?sewn: the fusion made and worn
//   ?auto             the CPU plays your side too.  ?fast=8 runs matches eight times as fast
//   ?show=<screen>:<sample>[:<home>[:<event>]][&lost]   a screen filled from tools/paris-fixture.js
//     screens: map event night paper look atelier champion.  samples: see vm() in the fixture
// In a match: ] wins it now, [ loses it now, = gives your crew 30 flair.
(function () {
  const FS = window.FS;
  const App = FS.App;
  const Road = FS.Road;
  const arg = (k) => {
    const m = new RegExp('[?&]' + k + '(?:=([^&]*))?(?:&|$)').exec(location.search);
    return m ? decodeURIComponent(m[1] || '') : null;
  };
  const fx = window.ParisFixture(FS);
  const bueFx = window.BueFixture(FS);
  const V = FS.ParisView;
  const C = FS.CareerChapters && FS.CareerChapters.par;
  const quiet = () => {
    FS.Audio.music('par');
    FS.Audio.crowd(0.6);
  };

  // ---------------------------------------------------------------- one screen
  if (arg('show')) {
    const [screen, name, home, e] = arg('show').split(':');
    const vm = fx.vm(name || 'mid', home || 'barcelona', { chem: arg('duos') !== null, custom: arg('custom') !== null, top: arg('losing') !== null });
    const next = vm.events.find((x) => x.state === 'next') || vm.events[7];
    V.on = (a) => console.log('ACTION ' + JSON.stringify(a));
    Road.step = (M, dt) => V.step(M, dt);
    Road.tap = (x, y) => V.tap(x, y);
    Road.draw = (ctx) => V.draw(ctx);
    App.state = 'career';
    App.t = 0;
    quiet();
    V.open(screen, vm, screen === 'event' ? { e: e || next.e } : screen === 'paper' ? { outcome: fx.outcome(e || 'train', arg('lost') === null, home) } : {});
    return;
  }
  if (!C || !V) return;

  // ---------------------------------------------------------------- a career
  const HOMES = Object.keys(FS.Career.ORIGINS).concat('mine');
  // A home the player makes up, with the longest names there can be.
  const MINE = { custom: { name: 'WWWWWWWWWWWW', crew: 'WWWWWWWWWWWWWWWWWW', kit: 3, rival: 'MMMMMMMMMMMM', rivalCrew: 'MMMMMMMMMMMMMMMMMM', rivalKit: 4 } };
  const HOW = arg('duos') === null ? '' : ['magic', 'force'].includes(arg('duos')) ? arg('duos') : 'engines';
  const ended = (p, score) => ({ attempt: p.attempt, score, pens: null, winner: score[0] > score[1] ? 0 : 1, report: HOW ? fx.tale(p, score, HOW) : null });
  const won = (p) => ended(p, [2, 1]);
  const lost = (p) => ended(p, [1, 3]);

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
  // Through Rio, with the opening match lost, and Buenos Aires, on to Paris.
  function rio(c, home, custom) {
    c.load();
    c.start(home === 'mine' ? MINE : home);
    for (let i = 0; i < 60 && c.view().stage !== 'cleared'; i++) {
      const v = c.view();
      if (v.stage === 'pack') unpack(c);
      else if (v.stage === 'captain') c.captain(custom ? fx.ctx('barcelona', { custom: true }).you.captain : null);
      else {
        const p = c.begin();
        c.finish(i ? won(p) : ended(p, [1, 2]));
        train(c);
      }
    }
    if (!c.travel('bue')) console.error('no way to Buenos Aires: ' + c.view().stage);
  }
  // Powers won off the pitch go in the forge box too, as the road does it.
  function box(rewards) {
    for (const r of rewards || []) if (r.power) FS.Legends.keepPower(r.power, true);
    FS.Legends.save();
  }
  function bue(c) {
    for (let i = 0; i < 40 && c.view().stage !== 'cleared'; i++) {
      unpack(c);
      const v = c.own.view('bue');
      if (v.stage === 'cleared') break;
      if (v.stage === 'offer') {
        c.own.act('bue', { a: 'sign', id: v.offer.cards[0].id });
        continue;
      }
      const p = c.own.begin('bue');
      const r = p.e === 'uninvited' || (p.e === 'revenge' && arg('losing') !== null) ? lost(p) : won(p);
      box((c.own.finish(r, bueFx.facts(Object.assign({ goals: [bueFx.goal(), bueFx.goal({ special: true }), bueFx.goal({ team: 1 })] }, r))) || {}).rewards);
      train(c);
    }
    unpack(c);
    if (!c.travel('par')) console.error('no way to Paris: ' + c.view().stage);
  }
  // Settles the next match off the pitch, with everything it needs.
  function skip(c, lose) {
    unpack(c);
    const v = c.own.view('par');
    if (v.at === 1 && !v.look.id) c.own.act('par', { a: 'dress', id: arg('look') || 'feet' });
    const p = c.own.begin('par');
    if (!p) return console.error('nothing to play at ' + v.at);
    const r = (lose ? lost : won)(p);
    if (!HOW) r.report = { players: [], potm: null, goals: [{ team: 0, key: p.sides[0].out[1], assist: 'captain', own: false }] };
    box((c.own.finish(r, fx.facts(Object.assign({ goals: [fx.goal({ assist: p.sides[0].out[1] }), fx.goal({ trick: true, mark: 7 }), fx.goal({ team: 1, mark: 0 })], style: [92, 40], rank: 2, ovations: 1, wants: 1 }, r))) || {}).rewards);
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
    if (App.state !== 'match' || !m || !m.career || !'[]='.includes(e.key)) return;
    if (e.key === '=') {
      const f = m.par && m.par.flair && m.par.flair[0];
      if (f) f.v = Math.min(100, f.v + 30);
      return;
    }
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
  window.ParisHost = {
    career: c, save, skip,
    view: () => c.own.view('par'),
    kick: (e, leg) => V.on({ a: 'play', e, leg }),
    get state() { return (save().chapters.par || {}).state || C.fresh(); },
    get open() { return open; },
    get out() { return out; },
    get screen() { return App.state !== 'career' ? App.state : FS.RoadChapter.on ? V.screen : 'shared/' + FS.CareerView.screen; },
  };

  // The road plays on with this very one: a browser that cannot save has no other.
  const create = FS.Career.create;
  FS.Career.create = (o) => (o && (o.storage || o.slot === 'rookie') ? create(o) : c);
  const fresh = ['new', 'home', 'custom', 'at', 'losing', 'lost', 'look', 'sewn', 'duos'].some((k) => arg(k) !== null);
  if (fresh || c.load() !== 'ok' || c.view().chapter.id !== 'par') {
    rio(c, HOMES.includes(arg('home')) ? arg('home') : 'barcelona', arg('custom') !== null);
    bue(c);
  }
  for (let i = 0; i < 40 && fresh && c.own.view('par').at < Number(arg('at') || 0); i++) skip(c, arg('losing') !== null && c.own.view('par').at < 7);
  for (let i = 0; i < Number(arg('lost') || 0) && fresh; i++) skip(c, true);
  if (fresh && arg('look')) c.own.act('par', { a: 'dress', id: arg('look') });
  if (fresh && arg('sewn') !== null) {
    c.own.act('par', { a: 'sew', cloth: 'bell', cut: 0, wear: true });
    box(c.own.rewards());
  }
  unpack(c);
  Road.open('classic'); // the career's hub: PLAY goes to the platform
  FS.CareerView.on({ a: 'play' });
})();
