'use strict';
// The Venezuela preview's helper, on the preview page only (tools/venezuela-preview.js).
// It makes a career that has cleared Paris by the career's own rules, adds the short trip
// to this page's list of chapters, and hands both to the real engine. The game never loads
// this file. What may go in the address: docs/legends/venezuela-interface.md, The bench.
(function () {
  const FS = window.FS;
  const App = FS.App;
  const Road = FS.Road;
  const arg = (k) => {
    const m = new RegExp('[?&]' + k + '(?:=([^&]*))?(?:&|$)').exec(location.search);
    return m ? decodeURIComponent(m[1] || '') : null;
  };
  const on = (k) => arg(k) !== null;
  if (!window.VenezuelaSandbox || !window.VenezuelaSandbox.memory) throw new Error('the preview only runs on its own page');
  const fx = window.VenezuelaFixture(FS);
  const V = FS.VenezuelaView;
  const home = fx.HOMES.concat('mine').includes(arg('home')) ? arg('home') : 'barcelona';
  // The town that is left for the rival. The other two are played.
  const left = fx.TOWNS.includes(arg('skip')) ? arg('skip') : 'viento';
  const host = (window.VenezuelaHost = { fx, FS, open: null, out: null });

  // ---------------------------------------------------------------- one screen, from the samples
  if (arg('show')) {
    const [screen, name, who, e] = arg('show').split(':');
    const vm = fx.vm(name || 'new', who || home, { skip: left, custom: on('custom'), top: on('losing') });
    const next = vm.events.find((x) => x.state === 'next') || vm.events[vm.events.length - 1];
    if (!V) return console.error('no js/chapters/venezuela-view.js yet');
    V.on = (a) => {
      host.said = a;
      console.log('ACTION ' + JSON.stringify(a));
    };
    Road.step = (M, dt) => V.step(M, dt);
    Road.tap = (x, y) => V.tap(x, y);
    Road.draw = (ctx) => V.draw(ctx);
    App.state = 'career';
    App.t = 0;
    FS.Audio.music('ven');
    V.open(screen, vm, screen === 'event' ? { e: e || next.e } : screen === 'paper' ? { outcome: fx.outcome(e || 'patio', !on('lost'), who || home, { skip: left }) } : {});
    return;
  }

  // ---------------------------------------------------------------- every match
  const begin = FS.CareerMatch.start;
  FS.CareerMatch.start = function (plan, prefs) {
    const m = begin.apply(this, arguments);
    if (!m) return m;
    host.open = plan;
    if (on('auto')) {
      for (const q of m.seats) q.ctrl = null;
      m.seats.length = 0;
    }
    return m;
  };
  // Several steps a frame, wrapped on last, once the chapter has dressed the match.
  const fast = Number(arg('fast')) || 1;
  const enter = App.enter;
  App.enter = function (m) {
    if (m && m.career && fast > 1) {
      const real = m.update;
      m.update = function (dt) {
        for (let i = 0; i < fast && !this.done; i++) real.call(this, dt);
      };
    }
    return enter.apply(this, arguments);
  };
  // Testers only: ] wins the match on the pitch, [ loses it.
  window.addEventListener('keydown', (e) => {
    const m = App.match;
    if (App.state !== 'match' || !m || !m.career || !'[]'.includes(e.key) || m.phase === 'fulltime') return;
    const w = e.key === ']' ? 0 : 1;
    m.score[w] = m.score[1 - w] + 1;
    m.fight = m.magic = m.pens = null;
    m.endMatch();
    m.phaseT = 0.2;
  });

  // ---------------------------------------------------------------- one match, from the samples
  if (arg('match')) {
    const [e, tactic] = arg('match').split(':');
    const kick = () => {
      const plan = fx.plan(e, { tactic: tactic || (e === 'derbi' ? left : ''), coach: on('coach'), ctx: fx.ctx(home, { custom: on('custom') }) });
      const m = FS.CareerMatch.start(plan, { fight: App.cfg.fight, replay: !!App.cfg.replay });
      if (!m) return console.error('this plan was refused');
      if (FS.VenezuelaTrack) FS.VenezuelaTrack.watch(m, plan);
      if (FS.VenezuelaRules) FS.VenezuelaRules.apply(m, plan);
      if (FS.VenezuelaHud) m.paint = FS.VenezuelaHud;
      m.career = plan.attempt;
      Road.finished = (q) => {
        host.facts = FS.VenezuelaTrack ? FS.VenezuelaTrack.facts(q) : null;
        console.log('FACTS ' + JSON.stringify(host.facts));
      };
      Road.after = () => ({ buttons: [{ label: 'AGAIN', go: kick }, { label: 'MENU', go: () => App.toTitle() }], draw() {} });
      App.enter(m);
    };
    kick();
    return;
  }

  // ---------------------------------------------------------------- a career
  if (!FS.VenezuelaShort || !V) return console.error('the short trip or its screens are not there yet: try ?match= or ?show=');
  const kit = window.VenezuelaCareer(FS, { par: window.ParisFixture, bue: window.BueFixture });
  const slot = on('rookie') ? 'rookie' : 'classic';
  // Paris is cleared first, without Venezuela on the map: this is an old save.
  const c = kit.cleared({ slot, home, custom: on('custom'), losing: on('losing') });
  if (!FS.CareerChapters.add(FS.VenezuelaShort.chapter())) throw new Error('the chapter was turned down');
  if (!c.travel('ven')) throw new Error('no way to Venezuela from a cleared Paris');
  const view = () => c.own.view('ven');
  // Settles the next match off the pitch, for ?at and ?lost only.
  function skip(lose) {
    kit.unpack(c);
    const p = c.own.begin('ven', view().stage === 'post' ? { e: fx.without(left).find((e) => view().posts.some((q) => q.e === e && q.state === 'open')) } : undefined);
    if (!p) return console.error('nothing to play at ' + view().at);
    const r = (lose ? kit.lost : kit.won)(p);
    const goals = lose ? [fx.goal({ team: 1 })] : [fx.goal({ assist: p.sides[0].out[1] }), fx.goal({ by: p.sides[0].out[1] }), fx.goal({ team: 1 })];
    const done = c.own.finish(r, fx.facts(Object.assign({ goals, conceded: r.score[1], kind: p.e, tactic: p.rules.ven.tactic, coach: p.rules.ven.coach }, r)));
    kit.box((done || {}).rewards);
    kit.train(c);
  }
  for (let i = 0; i < 20 && view().at < Math.min(5, Number(arg('at') || 0)); i++) skip(false);
  for (let i = 0; i < Math.min(9, Number(arg('lost') || 0)); i++) skip(true);
  kit.unpack(c);

  const finished = FS.RoadChapter.finished;
  FS.RoadChapter.finished = function (m, r) {
    const got = finished.call(this, m, r);
    if (got) host.out = got;
    return got;
  };
  Object.assign(host, {
    career: c, view: () => (FS.Career.live || c).own.view('ven'), live: () => FS.Career.live,
    go: (a) => V.on(a),
    save: () => JSON.parse(window.localStorage.getItem(FS.CareerSave.keyOf(slot))),
  });
  Object.defineProperty(host, 'screen', { get: () => (App.state !== 'career' ? App.state : FS.RoadChapter.on ? V.screen : 'shared/' + FS.CareerView.screen) });
  Road.open(slot); // the career's hub: PLAY goes to the sticker sheet
  FS.CareerView.on({ a: 'play' });
})();
