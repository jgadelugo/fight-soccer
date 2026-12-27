'use strict';
// Fight Soccer — Bring Your Crew: which screen when. It joins the career's four, the code,
// the match and the screens. docs/legends/crew-interface.md
// A friendly is a game among cousins: nothing in here writes to a career, the album, the
// shelf or anything else that is kept. The one thing it holds on to is the code of the
// challenge on the screen, for this tab only, so that a reload does not lose it.
(function () {
  const FS = window.FS;
  const Crew = (FS.Crew = {});
  const V = () => FS.CrewView;
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const NOTE = 'fightsoccer.crew.open'; // in sessionStorage

  let App = null;
  let pending = null; // { text } from a link, waiting for a good moment
  let st = null; // what is going on, see fresh()
  let held = null; // a challenge put down while somebody changes their line-up
  let kick = null; // the two crews as they walked out, for a rematch and the return
  let last = null; // the result of that match
  let matches = 0;
  let asked = 0; // the sharing that is being waited for

  // mode: 'send' | 'got'. from: where BACK goes, 'title' | 'lineup' | 'career'.
  const fresh = (mode, from) => ({ mode, from, slot: null, you: null, them: null, format: 'trained', venue: 'rio', claim: null, code: '', share: '' });

  // ---------------------------------------------------------------- this tab's memory
  function note(code) {
    try {
      if (code) window.sessionStorage.setItem(NOTE, code);
      else window.sessionStorage.removeItem(NOTE);
    } catch (e) {
      // it is only for a reload
    }
  }
  function noted() {
    try {
      return window.sessionStorage.getItem(NOTE) || '';
    } catch (e) {
      return '';
    }
  }

  // ---------------------------------------------------------------- the careers here
  // Each as a friend would get it: the same check for what goes out as for what comes in.
  const careers = () => FS.CrewCareer.list().map((q) => {
    const crew = q.crew && FS.CrewCode.check(q.crew).crew;
    return Object.assign(q, q.crew && !crew ? { state: 'broken', crew: null } : { crew });
  });
  Crew.careers = careers; // and for js/live.js
  // slot: which one, or the one played last. rules: rather one that plays by these.
  function pick(slot, rules) {
    const all = careers();
    const ok = all.filter((q) => q.state === 'ok');
    const q = ok.find((o) => o.slot === slot) || (!slot && ok.find((o) => o.crew.rules === rules)) || ok[0] || null;
    st.slot = q ? q.slot : null;
    st.you = q ? q.crew : null;
    st.broken = !q && all.some((o) => o.state === 'broken');
    st.slots = ok.length > 1 ? ok.map((o) => ({ id: o.slot, name: o.crew.name, captain: o.crew.captain.n, on: o === q })) : [];
  }

  // ---------------------------------------------------------------- showing
  function show(screen, vm) {
    asked++;
    App.state = 'crew';
    App.t = 0;
    App.paused = App.menu = false;
    if (FS.RoadChapter) FS.RoadChapter.leave();
    V().open(screen, vm);
  }
  const venues = () => FS.VENUE_ORDER.map((id) => ({ id, name: FS.VENUES[id].name }));
  const team = (crew, format) => (crew ? FS.CrewMatch.team(crew, format) : null);
  const challenge = () => ({ v: 1, crew: st.you, format: st.format, venue: st.venue, claim: st.claim });
  const base = () => (window.location.protocol === 'file:' ? '' : window.location.origin + window.location.pathname);
  const score = (a, b) => a + '–' + b;
  // What the sender says about the match before, in their own words. mine: the crew they send.
  function boast(claim, mine) {
    const [a, b] = claim.pens || [claim.you, claim.them];
    const how = score(claim.you, claim.them) + (claim.pens ? ', ' + score(claim.pens[0], claim.pens[1]) + ' on penalties' : '');
    if (a > b) return 'I beat your ' + claim.name + ' ' + how + '. Can you beat my ' + mine + '?';
    return 'Your ' + claim.name + ' beat me ' + score(claim.them, claim.you) + (claim.pens ? ', ' + score(claim.pens[1], claim.pens[0]) + ' on penalties' : '') + '. Now try my ' + mine + '!';
  }
  const message = () => (st.claim ? boast(st.claim, st.you.name) : 'Can you beat my ' + st.you.name + '? Bring your crew!');
  const shareVm = () => ({ can: !!st.code, state: st.share, code: st.code });

  function posterVm() {
    st.code = FS.CrewCode.encode(challenge()) || '';
    return {
      you: team(st.you, st.format), format: st.format, formats: FS.CrewMatch.formats(st.you, st.you), venue: st.venue, venues: venues(),
      slots: st.claim ? [] : st.slots, reply: st.claim ? { to: st.claim.name, message: message() } : null, share: shareVm(),
    };
  }
  function receivedVm() {
    const formats = FS.CrewMatch.formats(st.you, st.them);
    const now = formats.find((q) => q.id === st.format);
    if (now && now.off) st.format = 'level';
    return {
      you: team(st.you, st.format), them: team(st.them, st.format), format: st.format, formats, suggest: FS.CrewMatch.suggest(st.you, st.them),
      changes: { you: st.you ? FS.CrewMatch.changes(st.you) : [], them: FS.CrewMatch.changes(st.them) },
      venue: venues().find((q) => q.id === st.venue), said: st.claim ? boast(st.claim, st.them.name) : '',
      slots: st.slots, share: shareVm(),
    };
  }
  const vmOf = { poster: posterVm, received: receivedVm };
  const poster = () => show('poster', posterVm());
  const received = () => show('received', receivedVm());
  const again = () => V().refresh(vmOf[V().screen]());
  function trouble(kind, acts) {
    show('trouble', { kind, them: st && st.them ? team(st.them, st.format) : null, acts, share: st && st.code ? shareVm() : undefined });
  }
  function calm(venue) {
    FS.Audio.music(venue || 'rio');
    FS.Audio.crowd(0.6);
  }

  // ---------------------------------------------------------------- the ways in
  // From My Crew, or anywhere with a career. slot: whose four.
  Crew.open = function (slot) {
    // A challenge that was put down is still there, with the four as they are now.
    if (held && held.mode === 'got') {
      st = held;
      held = null;
      st.from = 'lineup';
      pick(slot || st.slot);
      return received();
    }
    const was = held;
    held = null;
    st = fresh('send', 'lineup');
    if (was) Object.assign(st, { format: was.format, venue: was.venue });
    pick(slot);
    if (!st.you) return trouble(st.broken ? 'save' : 'none', ['road', 'paste', 'back']);
    poster();
  };
  Crew.waiting = () => !!held && held.mode === 'got';
  // A code, a link or a whole message. from: where BACK goes.
  Crew.receive = function (text, from) {
    const got = FS.CrewCode.decode(text);
    st = fresh('got', from || 'title');
    if (!got.ok) {
      note('');
      trouble(got.why, ['paste', 'back']);
      return false;
    }
    held = null;
    st.them = got.challenge.crew;
    st.format = got.challenge.format;
    st.venue = FS.VENUE_ORDER.includes(got.challenge.venue) ? got.challenge.venue : 'rio'; // an everyday street, whatever it says
    st.claim = got.challenge.claim;
    st.code = FS.CrewCode.find(text);
    note(st.code);
    pick(null, st.them.rules);
    FS.App.noLegends();
    calm(st.venue);
    received();
    return true;
  };

  // ---------------------------------------------------------------- links
  function readHash() {
    const hash = window.location.hash || '';
    if (!/^#crew=/i.test(hash)) return;
    pending = { text: hash };
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (e) {
      // opened as a file: it stays in the address
    }
    if (!free()) tell('A CHALLENGE IS WAITING. IT OPENS WHEN YOU ARE DONE HERE.');
  }
  // Screens where a choice is half made: the career's, by name.
  const BUSY = ['origin', 'captain', 'pack', 'train', 'news', 'chemnews'];
  // Never into a match, a draft, a room or a connection.
  function free() {
    if (!App || (FS.Room && FS.Room.on) || (FS.Net && FS.Net.role) || (FS.Save && FS.Save.isOpen)) return false;
    if (App.state === 'title' || App.state === 'setup' || App.state === 'crew') return true;
    return App.state === 'career' && ((FS.RoadChapter && FS.RoadChapter.on) || !BUSY.includes(FS.CareerView.screen));
  }
  Crew.poll = function () {
    if (V().screen && App.state !== 'crew') V().close(); // no typing box is left behind
    if (!pending || !free()) return;
    const { text } = pending;
    pending = null;
    tell('');
    Crew.receive(text, App.state === 'career' ? 'career' : App.state === 'crew' && st ? st.from : 'title');
  };
  // A line over whatever is on: it takes no tap and goes away by itself.
  let line = null;
  let timer = 0;
  function tell(words) {
    if (!words && !line) return;
    if (!line) {
      line = document.createElement('div');
      line.setAttribute('role', 'status');
      line.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);max-width:90vw;padding:10px 18px;border-radius:12px;background:#ffe600;color:#111;font:bold 18px system-ui,sans-serif;text-align:center;pointer-events:none;z-index:50';
      document.body.appendChild(line);
    }
    line.textContent = words;
    line.style.display = words ? 'block' : 'none';
    clearTimeout(timer);
    if (words) timer = setTimeout(() => tell(''), 5000);
  }

  // ---------------------------------------------------------------- the ways out
  function back() {
    const from = st ? st.from : 'title';
    note('');
    st = kick = last = null;
    V().close();
    FS.App.noLegends();
    if (from === 'lineup') return lineup();
    if (from === 'career') return FS.Road.open();
    App.toTitle();
  }
  // My Crew, of the career these four are from.
  function lineup(slot) {
    if (slot || !FS.Career.live || !FS.Career.live.exists()) FS.Road.open(slot);
    else calm(FS.Career.live.view().chapter.venue); // full time has turned the music off
    if (FS.Career.live && FS.Career.live.exists()) FS.CareerView.on({ a: 'go', to: 'lineup' });
  }

  Crew.lineup = lineup;

  // ---------------------------------------------------------------- the match
  function play() {
    if (!st.you || !st.them) return;
    kick = copy({ you: st.you, them: st.them, format: st.format, venue: st.venue });
    start();
  }
  function start() {
    FS.App.noLegends();
    V().close();
    last = null;
    const m = FS.CrewMatch.start(Object.assign(copy(kick), { attempt: 'f' + ++matches }), { fight: App.cfg.fight, replay: !!App.cfg.replay });
    if (!m) return trouble('match', ['back']);
    App.enter(m);
  }
  // Full time: js/main.js has seen that it is over.
  Crew.finished = function (m) {
    last = FS.CrewMatch.result(m);
    FS.CrewMatch.end();
    if (!last || !kick || !st) return back();
    result();
  };
  function result() {
    const { you, them, format, venue } = kick;
    const D = FS.Chemistry.DUOS;
    const duos = ((last.chem && last.chem.duos) || []).filter((d) => d.fired > 0 && D[d.id]).map((d) => ({ team: d.team, name: D[d.id].name, icon: D[d.id].icon, color: D[d.id].color, n: d.fired }));
    show('result', { you: team(you, format), them: team(them, format), format, venue: venues().find((q) => q.id === venue), score: last.score, pens: last.pens, winner: last.winner, highlights: last.highlights, duos });
  }
  // Leaving by choice: it never happened. Over already: it counts for the score on the screen.
  Crew.quit = function (m) {
    if (m.phase === 'fulltime') {
      m.done = true;
      Crew.finished(m);
      return;
    }
    FS.CrewMatch.end();
    if (!st) return back();
    calm(st.venue);
    received();
  };
  // Your four from the kickoff go back, with the score. Theirs stay here.
  function sendBack() {
    const was = st;
    st = Object.assign(fresh('send', st.from), { slot: was.slot, slots: [], you: copy(kick.you), format: kick.format, venue: kick.venue, before: was });
    st.claim = { you: last.score[0], them: last.score[1], pens: last.pens ? last.pens.slice() : null, name: kick.them.name };
    poster();
  }

  // ---------------------------------------------------------------- sharing
  // Only out of a real press: a browser allows it nowhere else.
  function said(state) {
    st.share = state;
    if (vmOf[V().screen]) again();
    else V().refresh({ share: shareVm() });
  }
  function write(text) {
    const box = window.navigator && window.navigator.clipboard;
    if (box && box.writeText) return box.writeText(text);
    return Promise.reject(new Error('no clipboard'));
  }
  function send(how) {
    if (!st || !st.code || st.share === 'busy') return;
    const me = ++asked;
    const url = base() && FS.CrewCode.link(st.code, base());
    const still = () => me === asked && App.state === 'crew';
    const done = (state) => () => still() && said(state);
    const nav = window.navigator || {};
    said('busy');
    asked = me;
    if (how === 'share' && nav.share && url) {
      nav.share({ title: 'Fight Soccer', text: message(), url }).then(done('shared'), (e) => still() && (e && e.name === 'AbortError' ? said('') : copyIt()));
    } else copyIt();
    // COPY CODE is the code alone. SHARE without a share sheet copies the message and the link.
    function copyIt() {
      write(how === 'share' && url ? message() + ' ' + url : st.code).then(done('copied'), done('failed'));
    }
  }

  // ---------------------------------------------------------------- what the screens ask for
  const DO = {
    share: () => send('share'),
    copy: () => send('copy'),
    format(q) {
      const all = FS.CrewMatch.formats(st.you, st.mode === 'got' ? st.them : st.you);
      if (all.some((o) => o.id === q.id && !o.off)) st.format = q.id;
      st.share = '';
      again();
    },
    venue(q) {
      if (st.mode === 'send' && !st.claim && FS.VENUE_ORDER.includes(q.id)) st.venue = q.id;
      st.share = '';
      again();
    },
    slot(q) {
      pick(q.id);
      st.share = '';
      again();
    },
    lineup() {
      held = st;
      const { slot } = st;
      V().close();
      lineup(slot);
    },
    road() {
      if (st && st.them) held = st;
      V().close();
      FS.Road.open();
    },
    paste() {
      st = st || fresh('send', 'title');
      st.pasting = V().screen;
      show('paste', { error: '' });
    },
    code(q) {
      const got = FS.CrewCode.decode(q.text);
      if (!got.ok) return V().refresh({ error: got.why });
      Crew.receive(q.text, st ? st.from : 'title');
    },
    play,
    rematch: start,
    return: sendBack,
    done: back,
    back() {
      const { screen } = V();
      if (screen === 'paste' && st.pasting === 'poster' && st.you) return poster();
      if (screen === 'poster' && st.before) {
        st = st.before;
        return result();
      }
      if (screen === 'trouble' && st.them && st.you && kick) return received();
      back();
    },
  };

  Crew.step = (M, dt) => V().step(M, dt);
  Crew.tap = (x, y) => V().tap(x, y);
  Crew.click = (x, y) => V().click(x, y);
  Crew.draw = (ctx) => V().draw(ctx);

  // PLAY LIVE, js/live.js, between the two buttons at the bottom.
  const liveButton = (K, C) => K.item('live', 372, 628, 556, 80, 'PLAY LIVE', () => {
    FS.Audio.sfx('ok');
    FS.Live.open(K.S.vm.rules, 'lineup');
  }, {
    draw(ctx, b, hot) {
      C.box(ctx, b.x, b.y, b.w, b.h, '#ff7ad9', hot ? '#ffe600' : '#111111', 4);
      FS.Render.emoji(ctx, '🎮', b.x + 48, b.y + 40, 44);
      C.say(ctx, 'PLAY LIVE', b.x + 88, b.y + 42, 46, '#111111', 220, { align: 'left', italic: true });
      C.say(ctx, 'you and a friend,', b.x + 320, b.y + 29, 21, '#111111', 226, { align: 'left' });
      C.say(ctx, 'both crews, right now', b.x + 320, b.y + 53, 21, '#111111', 226, { align: 'left' });
    },
  });

  // ---------------------------------------------------------------- the button in My Crew
  // Put in from outside, as js/chemview.js does it, so that screen stays as it is.
  function button() {
    const K = FS.CareerView.kit;
    const C = FS.CareerCards;
    const sc = K.SCREENS.lineup;
    const items = sc.items;
    const bg = sc.bg;
    // Not while somebody is being swapped: every tap is about that.
    const calmNow = (list) => list.some((b) => b.id === 'done');
    sc.items = () => {
      const list = items();
      if (!calmNow(list)) return list;
      // Something else may have the corner: then there is room for a short word only.
      const right = list.reduce((x, b) => (b.y < 74 && b.x > 836 ? Math.min(x, b.x - 10) : x), 1264);
      const w = right - 836;
      const wait = Crew.waiting();
      const label = w > 300 ? (wait ? 'BACK TO THE CHALLENGE' : 'CHALLENGE A FRIEND') : wait ? 'GO BACK' : 'CHALLENGE';
      const act = () => {
        FS.Audio.sfx('ok');
        Crew.open(K.S.vm.rules);
      };
      const crew = K.item('crew', 836, 10, w, 64, label, act, {
        draw(ctx, b, hot) {
          C.box(ctx, b.x, b.y, b.w, b.h, wait ? '#ffe600' : '#d4202a', hot ? '#ffe600' : '#111111', 4);
          if (w > 300) FS.Render.emoji(ctx, '📣', b.x + 40, b.y + 32, 36);
          C.say(ctx, label, b.x + b.w / 2 + (w > 300 ? 26 : 0), b.y + 33, w > 300 ? 30 : 24, wait ? '#111111' : '#ffffff', b.w - (w > 300 ? 90 : 16), { italic: true });
        },
      });
      return list.concat(crew, FS.Live.offered() ? liveButton(K, C) : []);
    };
    sc.bg = (ctx) => {
      bg(ctx);
      if (calmNow(items())) C.say(ctx, K.S.vm.team.bench.length ? 'Tap somebody here to swap.' : 'Sign players to fill it.', 112, 442, 22, C.SOFT, 400, { align: 'left', font: C.SANS });
    };
  }

  // ---------------------------------------------------------------- the start
  Crew.init = function (app) {
    App = app;
    V().on = (q) => DO[q.a] && DO[q.a](q);
    button();
    readHash();
    if (!pending && noted()) pending = { text: noted() };
    window.addEventListener('hashchange', readHash);
  };
  // For the checks.
  Crew.peek = () => ({ state: st, kick, last, held, pending });
})();
