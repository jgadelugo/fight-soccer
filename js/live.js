'use strict';
// Fight Soccer — Play Live: which screen when, and the way in and out. docs/legends/play-live.md
// It joins the career's four, the connection of PLAY A FRIEND ONLINE (js/net.js), what two
// devices agree on (js/liveagree.js), the match (js/livematch.js) and the screens
// (js/liveview.js). A live friendly is only a game: nothing in here writes anything, and all
// that ever leaves this device is the code of the four its owner said yes to.
(function () {
  const FS = window.FS;
  const Live = (FS.Live = { on: false, want: false }); // on: in the lobby or a match. want: came for this
  const V = () => FS.LiveView;
  const M = () => FS.LiveMatch;
  const N = FS.Net;

  let App = null;
  let S = null; // what the two devices agree on, while they talk
  let st = null; // see fresh()
  // stage: which screen, or 'meet' (HOST and JOIN, js/main.js) or 'match'
  const fresh = (from) => ({ from, stage: 'start', slot: null, slots: [], you: null, broken: false, match: null, last: null, played: null, gone: false, signal: 'ok' });

  // A family server's page may not talk to the matchmaker, so there it is not offered.
  Live.offered = () => document.body.dataset.room !== '1';
  // For js/net.js, said once when a line opens: that this game can, and whether we came for it.
  Live.hello = () => (Live.offered() ? FS.LiveAgree.hello(Live.want) : null);

  // ---------------------------------------------------------------- the careers here
  function pick(slot) {
    const all = FS.Crew.careers();
    const ok = all.filter((q) => q.state === 'ok');
    const q = ok.find((o) => o.slot === slot) || ok[0] || null;
    st.slot = q ? q.slot : null;
    st.you = q ? q.crew : null;
    st.broken = !q && all.some((o) => o.state === 'broken');
    st.slots = ok.length > 1 ? ok.map((o) => ({ id: o.slot, name: o.crew.name, captain: o.crew.captain.n, on: o === q })) : [];
  }

  // ---------------------------------------------------------------- showing
  const team = (crew, format) => (crew ? FS.CrewMatch.team(crew, format || 'trained') : null);
  const venueOf = (id) => ({ id, name: FS.VENUES[id].name });
  const signal = () => (!S || N.status !== 'connected' || !N.stalled ? 'ok' : N.away ? 'away' : 'quiet');
  function show(screen, vm) {
    const same = App.state === 'live' && V().screen === screen;
    App.state = 'live';
    st.stage = screen;
    if (same) return V().refresh(vm);
    App.t = 0;
    App.paused = App.menu = false;
    if (FS.RoadChapter) FS.RoadChapter.leave();
    V().open(screen, vm);
  }
  const start = () => show('start', { you: team(st.you), slots: st.slots });
  function trouble(kind, acts, text) {
    show('trouble', { kind, acts, text: text || '' });
  }
  function calm() {
    FS.Audio.music('rio');
    FS.Audio.crowd(0.6);
  }

  // Ends the talk about a match. S goes first: closing it says that something changed, and by
  // then there is nothing of it to show.
  function unagree() {
    const was = S;
    S = null;
    if (was) was.close();
  }

  const VM = {
    pick(q) {
      return { you: team(q.you || st.you), slots: q.you ? [] : st.slots, sent: !!q.you, them: team(q.them), bad: q.bad, signal: st.signal };
    },
    lobby(q) {
      return {
        host: q.role === 'host', you: team(q.you, q.format), them: team(q.them, q.format), format: q.format, formats: q.formats,
        suggest: FS.CrewMatch.suggest(q.you, q.them), changes: { you: FS.CrewMatch.changes(q.you), them: FS.CrewMatch.changes(q.them) },
        venue: venueOf(q.venue), venues: q.venues.map(venueOf), ready: q.ready, may: q.may, going: q.phase === 'going', cleared: q.cleared, trouble: q.trouble,
        matches: q.matches, signal: st.signal,
      };
    },
    // The two crews are those that played, whatever is being talked about by now.
    result(q) {
      const { crews, format, venue } = st.played;
      const D = FS.Chemistry.DUOS;
      const duos = st.last.duos.filter((d) => D[d.id]).map((d) => ({ team: d.team, name: D[d.id].name, icon: D[d.id].icon, color: D[d.id].color, n: d.n }));
      const { score, pens, winner, highlights } = st.last;
      return {
        you: team(crews[0], format), them: team(crews[1], format), format, venue: venueOf(venue), score, pens, winner, highlights, duos,
        ready: st.gone ? { you: false, them: false } : q.ready, may: { ready: !st.gone && q.may.ready }, gone: st.gone, signal: st.signal,
      };
    },
  };
  // The screen that goes with what is agreed so far. The result stays up until something other
  // than the next match is being talked about.
  function render() {
    if (!S || !st || st.stage === 'match') return;
    const q = S.state();
    const agreed = q.phase === 'agree' || q.phase === 'going';
    if (st.last && agreed && !q.trouble && (q.cleared === '' || q.cleared === 'match') && st.stage === 'result') return show('result', VM.result(q));
    st.last = null;
    const screen = agreed ? 'lobby' : 'pick';
    show(screen, VM[screen](q));
  }

  // ---------------------------------------------------------------- the ways in
  // From My Crew, or from PLAY A FRIEND ONLINE. slot: whose four. from: 'lineup' | 'title'.
  Live.open = function (slot, from) {
    stop();
    st = fresh(from || 'title');
    App.noLegends();
    calm();
    pick(slot);
    if (!st.you) return trouble(st.broken ? 'save' : 'none', ['road', 'back']);
    start();
  };
  function meet(how) {
    Live.want = true;
    st.stage = 'meet';
    V().close();
    App.meet(how);
  }
  // BACK on the code screens (js/main.js has hung up).
  Live.unmeet = function () {
    if (!Live.want) return false;
    Live.want = false;
    start();
    return true;
  };

  // The line is open. True: stay where we are until their hello says whether they can.
  Live.opened = () => Live.want;
  Live.met = function (msg) {
    if (Live.on || !Live.offered()) return;
    const how = FS.LiveAgree.meets(FS.LiveAgree.hello(Live.want), msg);
    if (how === 'usual') return;
    if (how !== 'live') {
      Live.want = false;
      return trouble(how, ['usual', 'back']);
    }
    // Somebody who joined the usual way has not said yet which career.
    if (!st || !st.you) {
      st = fresh('title');
      pick();
    }
    App.noLegends();
    App.cfg.mode = 2;
    Live.on = true;
    Live.want = false;
    st.last = st.match = null;
    st.gone = false;
    st.stage = 'pick';
    S = FS.LiveAgree.create({ role: N.role, send: N.send, refuse: N.refuse, changed: render, begin, over });
    calm();
    FS.Audio.sfx('ok');
    render();
  };

  // ---------------------------------------------------------------- the match
  function begin(setup, seeds) {
    const side = N.side;
    App.noLegends();
    const m = M().start(setup, side, seeds);
    if (!m) return side ? false : null;
    const two = [setup.host, setup.guest];
    st.played = { crews: side ? two.reverse() : two, format: setup.format, venue: setup.venue };
    st.match = m;
    st.last = null;
    st.stage = 'match';
    V().close();
    if (!side) N.watch(m);
    App.enter(m);
    return side ? true : M().seeds(m);
  }
  // Full time, as js/main.js sees it. The host has the result. The guest shows what the last
  // snapshot said until the rest of it is here, a moment later.
  Live.finished = function (m) {
    if (!S || m !== st.match) return App.toTitle();
    if (N.role === 'host') {
      const body = M().pack(m);
      M().end();
      if (!body) return N.refuse();
      result(M().mine(body, 0));
      S.end(body);
      return;
    }
    M().end();
    if (!st.last) result(M().mine({ score: m.score.slice(), pens: m.pens ? m.pens.n.slice() : null, winner: m.winner, highlights: [], duos: [] }, 1));
  };
  function over(body) {
    const r = st.match && M().read(body, st.match);
    M().end();
    if (!r) return N.refuse();
    result(M().mine(r, 1));
  }
  function result(r) {
    st.last = r;
    FS.Audio.music(null);
    show('result', VM.result(S.state()));
  }

  // ---------------------------------------------------------------- what arrives
  Live.hear = function (msg) {
    if (!S) return;
    if (msg.t === 'crewoff') {
      // It can cross with the start: that match never happened, or we would play it alone.
      if (st.match) M().end();
      return usual();
    }
    S.hear(msg);
  };
  const KINDS = { left: 'left', lost: 'lost', rules: 'version', full: 'full' };
  // The line is gone, js/net.js has said why. False: it had nothing to do with this.
  Live.lost = function () {
    if (!Live.on && !Live.want) return false;
    // Typing a code: that screen says what was wrong and lets them try again.
    if (Live.want && App.state === 'online' && App.sub === 'join') return true;
    unagree();
    Live.on = Live.want = false;
    App.noLegends();
    App.cfg.mode = 0;
    // The match is over and won: a friend who goes home does not take that away.
    if (st.stage === 'result' && st.last) {
      st.gone = true;
      show('result', VM.result());
      return true;
    }
    st.match = st.last = null;
    calm();
    const kind = KINDS[N.why] || 'other';
    trouble(kind, st.you ? ['again', 'back'] : ['back'], N.error);
    return true;
  };

  // ---------------------------------------------------------------- the ways out
  // Hangs up and forgets who was there. Our own four are still chosen.
  function stop() {
    unagree();
    Live.on = Live.want = false;
    if (N.role) N.leave();
    if (st && st.match) M().end();
    if (st) st.match = st.last = null;
    if (App.cfg.mode === 2) App.cfg.mode = 0;
    App.noLegends();
  }
  // Leaving a match by choice: it never happened.
  Live.quit = function () {
    stop();
    calm();
    if (st && st.you) return start();
    App.toTitle();
  };
  // js/main.js is on its way to the title, and has hung up.
  Live.left = function () {
    unagree();
    st = null;
    Live.on = Live.want = false;
    if (V().screen) V().close();
  };
  // Both go on to the ordinary setup screen, still connected.
  function usual() {
    unagree();
    st = null;
    Live.on = Live.want = false;
    V().close();
    App.usual();
  }
  function back() {
    const { from, slot } = st;
    stop();
    V().close();
    st = null;
    if (from === 'lineup') return FS.Crew.lineup(slot);
    App.toTitle();
  }
  function road(slot) {
    stop();
    V().close();
    st = null;
    FS.Road.open(slot);
  }

  // ---------------------------------------------------------------- what the screens ask for
  // Each is answered: S says that something changed, and otherwise render() does it.
  const ask = (fn) => fn() || render();
  const DO = {
    host: () => meet('host'),
    join: () => meet('join'),
    slot(q) {
      if (S && S.state().you) return render(); // it is out already: CHANGE MY CREW first
      pick(q.id);
      if (S) render();
      else start();
    },
    lineup() {
      const { slot } = st;
      stop();
      V().close();
      st = null;
      FS.Crew.lineup(slot);
    },
    road: () => road(),
    back,
    again() {
      stop();
      pick(st.slot);
      if (!st.you) return trouble(st.broken ? 'save' : 'none', ['road', 'back']);
      start();
    },
    bring: () => ask(() => st.you && S.bring(st.you)),
    repick: () => ask(() => S.take()),
    format: (q) => ask(() => S.set({ format: q.id })),
    venue: (q) => ask(() => S.set({ venue: q.id })),
    ready: (q) => ask(() => S.ready(q.on)),
    rematch: (q) => ask(() => S.ready(q.on)),
    change() {
      st.last = null;
      render();
    },
    usual() {
      if (S) N.send({ t: 'crewoff' });
      usual();
    },
    leave() {
      stop();
      if (st.you) start();
      else back();
    },
    done: back,
  };

  Live.step = function (menu, dt) {
    const now = signal();
    if (st && now !== st.signal) {
      st.signal = now;
      render();
    }
    V().step(menu, dt);
  };
  Live.tap = (x, y) => V().tap(x, y);
  Live.click = (x, y) => V().click(x, y);
  Live.draw = (ctx) => V().draw(ctx);
  Live.init = function (app) {
    App = app;
    V().on = (q) => st && Object.prototype.hasOwnProperty.call(DO, q.a) && DO[q.a](q);
  };
  // For the checks.
  Live.peek = () => ({ stage: st && st.stage, st, state: S && S.state() });
})();
