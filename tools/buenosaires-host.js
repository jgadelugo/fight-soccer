'use strict';
// Chapter 2's dev host: a small stand-in for the shared career engine, in the
// preview page only (tools/buenosaires-preview.js). It takes over FS.Road's
// functions there, keeps a sample career under its own key and does what
// docs/legends/buenos-aires.md asks of an engine. The game never loads it, and
// nothing here is meant to be copied into it: levels, the rival's transfers and
// the save are the engine's to do properly.
//
// In the address:
//   ?new              start over.  ?home=brazil  ?custom (your own captain)  ?big (a large collection)
//   ?at=5             skip to that many events done (won, with sample results)
//   ?auto             the CPU plays your side too.  ?fast=8 runs matches eight times as fast
//   ?show=<screen>:<sample>[:<home>[:<event>]][&lost]   a screen filled from tools/buenosaires-fixture.js
//     screens: map event bracket paper offer champion.  samples: see vm() in the fixture
// In a match: ] wins it now, [ loses it now.
(function () {
  const FS = window.FS;
  const App = FS.App;
  const Road = FS.Road;
  const KEY = 'fightsoccer.dev.bue';
  const arg = (k) => {
    const m = new RegExp('[?&]' + k + '(?:=([^&]*))?(?:&|$)').exec(location.search);
    return m ? decodeURIComponent(m[1] || '') : null;
  };
  const fx = window.BueFixture(FS);
  const V = FS.BueView;
  const C = FS.CareerChapters && FS.CareerChapters.bue;
  const copy = (o) => JSON.parse(JSON.stringify(o));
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

  // ---------------------------------------------------------------- the career
  let s = null; // { v, seq, home, custom, you, rival, meetings, chapter, xp, keys, got }
  let open = null; // the attempt being played: its plan
  let out = null; // what the last match did
  let saved = true;

  function start(home, o) {
    const c = fx.ctx(home, o);
    const xp = {};
    for (const k of ['captain'].concat(c.you.owned)) xp[k] = k === 'chipi' ? 60 : 90;
    s = {
      v: 1, seq: s ? s.seq : 0, home, captain: c.you.captain, name: c.you.name, gk: c.you.gk, out: c.you.out, bench: c.you.bench,
      rival: { id: c.rival.id, gk: c.rival.gk, out: c.rival.out, signings: c.rival.signings }, meetings: c.meetings, signing: c.signing,
      chapter: C.fresh(), xp, keys: [], trophies: [], powers: [], captains: [],
    };
    save();
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
      saved = true;
    } catch (e) {
      saved = false;
    }
  }
  function load() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY));
      const chapter = o && o.v === 1 && C.read(o.chapter);
      if (!chapter) return false;
      s = Object.assign(o, { chapter });
      return true;
    } catch (e) {
      return false;
    }
  }
  const plus = (k) => (FS.Career.levelOf(s.xp[k] || 0).level - 1) * 2;
  // The rival grows with you: a stand-in for the engine's own simulation.
  const grown = () => Math.min(4, Math.floor(s.chapter.at / 3) * 2);
  function ctx() {
    const c = fx.ctx(s.home);
    const boost = { captain: plus('captain') };
    for (const k of [s.gk].concat(s.out)) boost[k] = plus(k);
    const theirs = { captain: grown() };
    for (const k of [s.rival.gk].concat(s.rival.out)) theirs[k] = grown();
    return {
      origin: c.origin, rivalOrigin: c.rivalOrigin,
      you: { captain: copy(s.captain), name: s.name, gk: s.gk, out: s.out.slice(), bench: s.bench.slice(), boost, owned: [s.gk].concat(s.out, s.bench) },
      rival: Object.assign(copy(s.rival), { captain: c.rival.captain, boost: theirs }),
      meetings: copy(s.meetings), signing: copy(s.signing), saved, random: Math.random,
    };
  }
  const view = () => C.view(s.chapter, ctx());

  // Every grant once, whatever the chapter says.
  function apply(grants) {
    for (const g of grants) {
      if (s.keys.includes(g.key)) continue;
      s.keys.push(g.key);
      if (g.kind === 'recruit' && !ctx().you.owned.includes(g.star)) {
        s.bench.push(g.star);
        s.xp[g.star] = 0;
      } else if (g.kind === 'captain') s.captains.push({ id: g.id, legend: g.legend });
      else if (g.kind === 'power') s.powers.push(g.power);
      else if (g.kind === 'trophy') s.trophies.push({ id: g.id, name: g.name, icon: g.icon, text: g.text });
      else if (g.kind === 'xp') s.xp.captain += g.amount;
    }
  }
  // Somebody you passed up signs for the rival, in place of their weaker one.
  function transfer(ids) {
    const star = (id) => FS.STARS.find((q) => q.id === id);
    const free = ids.filter((id) => !s.rival.out.includes(id) && !ctx().you.owned.includes(id));
    if (!free.length) return;
    const best = free.reduce((a, b) => (star(b).ovr > star(a).ovr ? b : a));
    s.rival.out[star(s.rival.out[1]).ovr < star(s.rival.out[0]).ovr ? 1 : 0] = best;
    s.rival.signings.push(best);
  }

  // ---------------------------------------------------------------- screens
  let own = true; // the chapter's screens, or a shared one
  function show(screen, extra) {
    App.state = 'career';
    App.t = 0;
    App.paused = false;
    own = true;
    V.open(screen, view(), extra || {});
  }
  const map = () => show('map');
  function card(id, legend) {
    const f = legend ? fx.lface('custom', legend) : fx.face(id);
    const xp = s.xp[legend ? 'captain' : id] || 0;
    const g = FS.Career.levelOf(xp);
    const up = (g.level - 1) * 2;
    return Object.assign(f, { key: legend ? 'captain' : id, level: g.level, xp, from: [0, 40, 80][g.level - 1], next: g.next, boost: { stat: f.pos === 'gk' ? 'THROWING' : 'PASSING', plus: up } });
  }
  function crew() {
    own = false;
    const c = ctx();
    const rank = s.out.concat(s.bench).sort((a, b) => fx.face(b).ovr - fx.face(a).ovr);
    const vm = { saved, origin: c.origin, rival: { origin: c.rivalOrigin }, team: { captain: card('', s.captain), gk: card(s.gk), out: s.out.map((id) => card(id)), bench: s.bench.map((id) => card(id)), suggested: rank.slice(0, 2) } };
    App.state = 'career';
    FS.CareerView.on = (q) => {
      if (q.a === 'back') return map();
      const all = s.out.concat(s.bench);
      s.out = q.out.slice();
      s.bench = all.filter((id) => !s.out.includes(id));
      save();
      crew();
    };
    FS.CareerView.open('lineup', vm);
  }
  function homes() {
    own = false;
    App.state = 'career';
    FS.CareerView.on = (q) => {
      if (q.a === 'back') return s ? map() : App.toTitle();
      start(q.origin, {});
      map();
    };
    FS.CareerView.open('origin', null, { origins: FS.Career.origins(), replace: !!s });
  }

  // ---------------------------------------------------------------- a match
  function kick(e, leg) {
    App.noLegends();
    const at = view().events.find((q) => q.state === 'next');
    const replay = !at || at.e !== e;
    s.seq++;
    const plan = C.plan(s.chapter, ctx(), 'b' + s.seq, replay ? { e, leg } : undefined);
    save();
    const m = plan && FS.CareerMatch.start(plan, { fight: App.cfg.fight, replay: !!App.cfg.replay });
    if (!m) {
      console.error('no match for ' + e + ' ' + (leg || ''), plan);
      return map();
    }
    C.dress(m, plan);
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
    App.enter(m);
  }
  Road.finished = function (m) {
    const r = FS.CareerMatch.result(m);
    const plan = open;
    if (r && plan && plan.attempt === r.attempt) {
      const got = C.finish(s.chapter, ctx(), plan, r, C.report(m));
      if (got) {
        open = null;
        out = got.outcome;
        s.chapter = got.state;
        if (!plan.replay) for (const k of ['captain', s.gk].concat(s.out)) s.xp[k] += r.winner === 0 ? 30 : 20;
        apply(got.grants);
        save();
      }
    }
    FS.CareerMatch.end();
  };
  Road.quit = function (m) {
    if (m.phase === 'fulltime') {
      m.done = true;
      Road.finished(m);
      return true;
    }
    open = null;
    FS.CareerMatch.end();
    quiet();
    map();
    return false;
  };
  Road.after = function (m) {
    if (!m || !m.career) return null;
    const menu = { label: 'MAP', go: home };
    if (!out || out.attempt !== m.career) return { buttons: [menu, menu], draw() {} };
    const o = out;
    const on = { label: 'CONTINUE', go: paper };
    const again = !o.won && !o.moved && !o.replay;
    return {
      buttons: again ? [{ label: 'TRY AGAIN', go: () => kick(o.e, o.leg) }, on] : [on, menu],
      draw: (ctx2, t) => V.drawResult(ctx2, t, o),
    };
  };
  function home() {
    quiet();
    map();
  }
  function paper() {
    FS.Audio.sfx('ok');
    quiet();
    show('paper', { outcome: out });
  }

  const DO = {
    open: (q) => show('event', { e: q.e }),
    play: (q) => kick(q.e, q.leg),
    map, crew,
    bracket: () => show('bracket'),
    offer: () => show('offer'),
    champion: () => show('champion'),
    next: () => show(out ? out.next : 'map'),
    back: homes,
    sign: act, walk: act,
  };
  function act(q) {
    const got = C.act(s.chapter, ctx(), q);
    if (got) {
      s.chapter = got.state;
      apply(got.grants);
      transfer(got.passed || []);
      save();
    }
    map();
  }
  V.on = (q) => DO[q.a] && DO[q.a](q);
  Road.step = (M, dt) => (own ? V : FS.CareerView).step(M, dt);
  Road.tap = (x, y) => (own ? V : FS.CareerView).tap(x, y);
  Road.draw = (c) => (own ? V : FS.CareerView).draw(c);
  Road.news = () => 'CHAPTER 2 PREVIEW';
  Road.open = function () {
    App.noLegends();
    if (!s && !load()) return homes();
    quiet();
    map();
  };

  // ---------------------------------------------------------------- shortcuts
  // Wins the next event off the pitch, with everything it needs settled.
  function skip() {
    if (view().stage === 'offer') return act({ a: 'sign', id: view().offer.cards[0].id });
    const plan = C.plan(s.chapter, ctx(), 'b' + ++s.seq);
    if (!plan) return;
    const r = { attempt: plan.attempt, score: [2, 1], pens: null, winner: 0 };
    const got = C.finish(s.chapter, ctx(), plan, r, fx.facts(Object.assign({ goals: [fx.goal(), fx.goal({ special: true }), fx.goal({ team: 1 })] }, r)));
    s.chapter = got.state;
    apply(got.grants);
    save();
  }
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
  window.BueHost = { ctx, view, kick, start, skip, get state() { return s; }, get open() { return open; }, get out() { return out; }, get screen() { return App.state !== 'career' ? App.state : own ? V.screen : 'shared/' + FS.CareerView.screen; } };

  const fresh = arg('new') !== null || ['home', 'custom', 'big', 'at'].some((k) => arg(k) !== null);
  if (fresh || !load()) start(arg('home') && fx.PAIRS[arg('home')] ? arg('home') : 'barcelona', { custom: arg('custom') !== null, big: arg('big') !== null });
  for (let i = 0; i < 40 && s.chapter.at < Number(arg('at') || 0); i++) skip();
  Road.open();
})();
