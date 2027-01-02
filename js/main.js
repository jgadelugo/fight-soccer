'use strict';
// Fight Soccer — app shell: screens, the fixed-step loop, canvas sizing.
(function () {
  const FS = window.FS;
  const UI = FS.UI;
  const N = FS.Net;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const STEP = 1 / 120;
  // Served by the family server (server/server.js), which marks the page.
  const ROOM = document.body.dataset.room === '1';
  const inRoom = () => !!(FS.Room && FS.Room.on);
  const trouble = () => inRoom() && N.stalled;
  // The seat this device plays in a family match, or undefined when watching.
  const mySeat = (m) => (m.room && m.net.seat >= 0 ? m.seats[m.net.seat] : undefined);

  const App = (FS.App = {
    // title | setup | online | room | draft | match | result | legends (js/workshop.js) | ladder | fuse (js/ladder.js) |
    // career (js/road.js) | crew (js/crew.js) | live (js/live.js)
    state: 'title',
    news: null, // what the last match against the CPU did for the run of wins
    t: 0,
    k: 1,
    match: null,
    paused: false,
    menu: false, // family match: this screen's own menu is open
    drafter: 0, // family draft: the id of the person picking, 0 for the computer
    skip: false, // family match: a tap that asks to skip the replay or break card
    row: 0,
    // side: which goal this screen's player shoots at: 0 right, 1 left, 2 right and swap at half time.
    // It is this screen's own choice, so it is not part of cfg, which the other player is sent.
    side: 0,
    // mode: 0 against the CPU, 1 two players on one keyboard, 2 online
    // fight: index into UI.FIGHTS. stars: 1 for a star draft before kick-off, 2 for a cash draft,
    // 3 for a Legends draft
    // items: one bit a power-up in FS.ITEM_KEYS order, set when it may drop.
    // replay: 1 for an instant replay after every goal
    // end: what a tied match goes to, an index into UI.ENDS
    cfg: { mode: 0, venue: 0, t1: 0, t2: 1, diff: 1, len: 1, fight: 0, stars: 0, items: FS.ITEMS_ON, replay: 1, end: 0 },
    draft: null, // the star draft being played, see js/draft.js
    foe: null, // Legends draft: the rival picked for this run of rematches
    versus: null, // Legends draft against a chosen rival: { rival, boss, back }
    theirs: '', // host: the share code of the guest's Legend
    heard: [], // guest: both Legends, as the host last sent them
    codes: null, // host: the two share codes locked in for this draft
    sub: 'menu', // online screen: menu | host | join | msg
    entry: '', // code being typed on the join screen
    msg: '',
    copied: -9,
    asked: false, // the guest has asked for a rematch
    eatBack: false,
    prow: 0, // practice menu: the row the keyboard is on
    help: false, // practice menu: showing the controls instead
    gave: null, // practice menu: the power-up just handed out
  });

  // Practice switches and the best target streak, remembered between visits.
  const PKEY = 'fightsoccer.practice';
  function loadPrac() {
    let o = {};
    try {
      o = JSON.parse(localStorage.getItem(PKEY)) || {};
    } catch (e) {
      o = {};
    }
    const p = { best: Math.max(0, Math.floor(+o.best) || 0) };
    for (const r of UI.PRAC) p[r.k] = Number.isInteger(o[r.k]) && o[r.k] >= 0 && o[r.k] < r.v.length ? o[r.k] : r.d;
    return p;
  }
  function savePrac() {
    App.prac.best = Math.max(App.prac.best, loadPrac().best); // another tab may have done better
    try {
      localStorage.setItem(PKEY, JSON.stringify(App.prac));
    } catch (e) {
      // private browsing: the switches just reset next time
    }
  }
  App.prac = loadPrac();

  // Which power-ups drop and whether goals get a replay, remembered between visits.
  const SKEY = 'fightsoccer.setup';
  const ALL_ITEMS = (1 << FS.ITEM_KEYS.length) - 1;
  try {
    const o = JSON.parse(localStorage.getItem(SKEY)) || {};
    if (Number.isInteger(o.items) && o.items >= 0 && o.items <= ALL_ITEMS) {
      // Saved before the set changed. v 2: before Kenta, who comes on. Older: the new
      // ones come on, and what is off by itself goes off.
      const since = (n) => FS.ITEMS_ON & ~((1 << n) - 1);
      if (o.v === 3 || !o.items) App.cfg.items = o.items;
      else App.cfg.items = o.v === 2 ? o.items | since(10) : (o.items & FS.ITEMS_ON) | since(7);
    }
    if (o.replay === 0 || o.replay === 1) App.cfg.replay = o.replay;
    if (UI.ENDS[o.end]) App.cfg.end = o.end;
    if (UI.SIDES[o.side]) App.side = o.side;
  } catch (e) {
    // nothing saved, or private browsing
  }

  function fit() {
    const dpr = window.devicePixelRatio || 1;
    const sc = Math.min(window.innerWidth / FS.W, window.innerHeight / FS.H);
    canvas.style.width = Math.floor(FS.W * sc) + 'px';
    canvas.style.height = Math.floor(FS.H * sc) + 'px';
    const k = FS.clamp(sc * dpr, 1, 2);
    canvas.width = Math.round(FS.W * k);
    canvas.height = Math.round(FS.H * k);
    App.k = canvas.width / FS.W;
  }
  window.addEventListener('resize', fit);
  fit();

  function newAttract() {
    const a = Math.floor(Math.random() * FS.TEAMS.length);
    let b = Math.floor(Math.random() * FS.TEAMS.length);
    if (b === a) b = (a + 1) % FS.TEAMS.length;
    App.match = new FS.Match({ venue: FS.pick(FS.VENUE_ORDER), teams: [a, b], attract: true, duration: 120 });
  }

  // Back to the title screen. Also hangs up an online match.
  App.toTitle = function () {
    if (inRoom()) FS.Room.leave();
    if (N.role) N.leave();
    if (App.cfg.mode === 2) App.cfg.mode = 0;
    noLegends();
    App.menu = false;
    App.paused = false;
    if (FS.Road.tried(App.match)) return newAttract(); // a move tried in practice goes back to its card
    App.state = 'title';
    App.t = 0;
    App.paused = false;
    newAttract();
    FS.Audio.music('rio');
    FS.Audio.crowd(0.5);
    FS.Live.left();
    FS.Workshop.left(); // a Legend try-out goes back to his screen instead
  };

  // Leaving a match by choice. Against the CPU, leaving while behind is a loss.
  App.quitMatch = function () {
    const m = App.match;
    if (m.live) return void FS.Live.quit(m);
    if (m.crew) return void FS.Crew.quit(m); // a friendly leaves nothing behind
    if (m.career) {
      if (FS.Road.quit(m)) toResult(); // it was over: the result counts
      return;
    }
    if (m.phase === 'fulltime') m.done = true; // it was over: a boss still pays up
    FS.Workshop.count(m, m.boss, true);
    FS.Ladder.ended(m);
    App.toTitle();
  };

  // seeds: only on the guest, the host's player seeds so both draw the same idle poses.
  // squads: the two drafted teams, or nothing for the crews.
  App.startMatch = function (seeds, squads) {
    const c = App.cfg;
    const online = c.mode === 2;
    if (online && N.status !== 'connected') return;
    // Legends play in a Legends draft and nowhere else.
    const lg = c.stars === 3;
    if (!lg) L.enter(null, null);
    if (lg ? !D.squadsFit(squads, true) : squads && !D.squadsFit(squads, false)) return;
    FS.Workshop.note = null; // the last match's news
    FS.Input.solo = c.mode !== 1;
    const m = (App.match = new FS.Match({
      venue: FS.VENUE_ORDER[c.venue],
      teams: [c.t1, c.t2],
      humans: [0, c.mode === 0 ? null : 1],
      difficulty: UI.DIFFS[c.diff],
      fightStyle: UI.FIGHTS[c.fight].style,
      wideZones: UI.FIGHTS[c.fight].wide,
      duration: UI.LENS[c.len],
      squads,
      items: FS.ITEM_KEYS.filter((k, i) => c.items & (1 << i)),
      replay: !!c.replay,
      ending: UI.ENDS[c.end].key,
    }));
    m.boss = App.versus && c.mode === 0 ? App.versus.boss : ''; // for the result screen
    if (online) {
      m.net = { side: N.side, seat: N.side };
      if (N.role === 'host') {
        N.watch(m);
        N.send({ t: 'start', c, seeds: m.players.map((p) => p.seed), squads, l: lg ? App.codes : undefined });
      } else if (Array.isArray(seeds)) {
        m.players.forEach((p, i) => (p.seed = +seeds[i] || 0));
      }
    }
    App.asked = false;
    onPitch(m);
  };
  function onPitch(m) {
    App.state = 'match';
    App.paused = false;
    App.t = 0;
    FS.Audio.music(m.venueKey);
    FS.Audio.crowd(1);
  }
  // A match somebody else has made: the career's, from js/road.js.
  App.enter = function (m) {
    FS.Workshop.note = null; // the last match's news
    App.match = m;
    App.menu = App.asked = false;
    onPitch(m);
  };

  // ------------------------------------------------------------------ star draft
  const D = FS.Draft;
  const L = FS.Legends;

  // ------------------------------------------------------------------ Legends draft
  // L.full: outside a career everybody, a rookie too, plays on the same budget.
  const mine = () => L.full(L.current() || L.fresh());
  // A code from the other device: rubbish gets the fresh rookie.
  const fromFriend = (code) => L.full(L.fromCode(code) || L.fresh());
  // Who brings what, one for each side. Player 2 on the same keyboard takes the
  // next saved Legend; the CPU, or a lone Legend's friend, gets a rival.
  function lineup() {
    const c = App.cfg;
    const list = L.store.list;
    if (c.mode === 2) return [mine(), fromFriend(App.theirs)];
    if (c.mode === 1 && list.length > 1) return [mine(), L.full(list[(L.store.cur + 1) % list.length])];
    if (!App.foe) App.foe = (App.versus && L.clean(App.versus.rival)) || FS.pick(FS.Rivals);
    return [mine(), App.foe];
  }
  // For the setup screen. null: not a Legends draft. In the list, null is a
  // surprise and a gap is not heard yet.
  App.preview = function () {
    const c = App.cfg;
    if (c.stars !== 3) return null;
    if (c.mode === 2) return isGuest() ? App.heard : lineup();
    return c.mode === 1 && L.store.list.length > 1 ? lineup() : [mine(), null];
  };
  // Guest: both Legends, from the two codes the host sent. They are only kept to
  // be looked at until a draft or a match calls them in.
  function hear(codes) {
    App.heard = [0, 1].map((i) => fromFriend(Array.isArray(codes) ? codes[i] : ''));
  }
  function callIn(codes) {
    if (App.cfg.stars !== 3) return L.enter(null, null);
    hear(codes);
    L.enter(App.heard[0], App.heard[1]);
  }
  // Send them home, so they never leak into another match.
  function noLegends() {
    L.enter(null, null);
    App.foe = App.versus = App.codes = null;
    App.theirs = '';
    App.heard = [];
    FS.Ladder.restore(); // a boss's rules never outlive his match
  }
  App.noLegends = noLegends;
  function tellCfg() {
    N.send({ t: 'cfg', c: App.cfg, l: App.cfg.stars === 3 ? lineup().map(L.toCode) : undefined });
  }
  // Online: each device says which Legend it has, and again when that changes.
  let sentCode = '';
  function legendSync() {
    if (App.cfg.mode !== 2 || N.status !== 'connected' || (App.state !== 'setup' && App.state !== 'result')) return;
    const code = L.toCode(mine());
    if (code === sentCode) return;
    sentCode = code;
    if (isGuest()) N.send({ t: 'legend', c: code });
    else tellCfg();
  }
  // A Legends draft against this rival (the boss ladder). o: { boss: id, back:
  // what BACK on the draft does instead of going to the setup screen }
  App.legendDraft = function (rival, o) {
    if (N.role) N.leave();
    noLegends();
    App.cfg.mode = 0;
    App.cfg.stars = 3;
    App.kick(false, { rival, boss: (o && o.boss) || '', back: o && o.back });
  };

  let told = ''; // the last draft state sent to the guest
  // Kick-off from the setup screen or a rematch: with a draft first if it is on.
  // again: a rematch, so the same rival comes back. versus: a chosen rival; any
  // other kick-off forgets the last one, so a boss is only met on his ladder.
  App.kick = function (again, versus) {
    if (!again) App.versus = versus || null;
    if (!App.cfg.stars) {
      App.startMatch();
      return;
    }
    if (App.cfg.mode === 2 && N.status !== 'connected') return;
    FS.Input.solo = App.cfg.mode !== 1;
    told = '';
    const lg = App.cfg.stars === 3;
    if (lg) {
      if (!again) App.foe = null;
      const two = lineup();
      L.enter(two[0], two[1]);
      App.codes = two.map(L.toCode);
    } else L.enter(null, null);
    openDraft(D.fresh(App.cfg.stars === 2, lg));
    tellDraft();
  };
  function openDraft(d) {
    App.draft = d;
    App.state = 'draft';
    App.t = 0;
    App.asked = false;
    App.paused = false;
    FS.Audio.music('rio');
    FS.Audio.crowd(0.6);
  }
  // Who this device picks for, and what to call each side.
  App.draftView = function () {
    if (inRoom()) return roomDraftView();
    const c = App.cfg;
    const net = c.mode === 2;
    return {
      defs: [FS.TEAMS[c.t1], FS.TEAMS[c.t2]],
      mine: net ? [N.side] : c.mode === 1 ? [0, 1] : [0],
      names: net ? (N.side === 0 ? ['YOU', 'FRIEND'] : ['FRIEND', 'YOU']) : c.mode === 1 ? ['P1', 'P2'] : ['YOU', 'CPU'],
      venue: FS.VENUE_ORDER[c.venue],
      touch: document.body.classList.contains('touch'),
      canSkip: !net,
    };
  };
  function tellDraft() {
    if (App.cfg.mode !== 2 || N.role !== 'host') return;
    const d = D.pack(App.draft);
    const key = d.turn + ':' + d.left + ':' + (d.hold > 0);
    if (key === told) return;
    told = key;
    N.send({ t: 'draft', d, l: App.draft.legends ? App.codes : undefined });
  }
  function draftPick(i) {
    const d = App.draft;
    if (!App.draftView().mine.includes(D.side(d))) return;
    const s = D.star(d, i);
    if (!D.can(d, s)) {
      FS.Audio.sfx('back');
      return;
    }
    if (isGuest()) {
      N.send({ t: 'dpick', i: s, n: d.turn }); // n: a late one must not count for the next pick
      return;
    }
    D.pick(d, s);
    FS.Audio.sfx('draft');
  }
  // The captain takes everyone back; anyone else, or a lost line, just leaves.
  const draftLeaves = () => N.stalled || !FS.Room.isCap();
  function draftBack() {
    if (inRoom()) {
      FS.Audio.sfx('back');
      if (draftLeaves()) App.toTitle();
      else FS.Room.send({ t: 'lobby' });
      return;
    }
    FS.Audio.sfx('back');
    if (isGuest()) {
      App.toTitle();
      return;
    }
    const back = App.versus && App.versus.back;
    L.enter(null, null);
    App.foe = App.versus = App.codes = null;
    App.state = 'setup';
    App.t = 0;
    if (App.cfg.mode === 2) tellCfg(); // brings the guest back too
    else if (back) back();
  }
  // Against the CPU or on one keyboard the Legends face-off can be skipped.
  function skipIntro() {
    if (App.cfg.mode === 2 || App.t < 0.4) return;
    App.draft.hold = 0;
    FS.Audio.sfx('ok');
  }
  function draftStep(M, dt) {
    const d = App.draft;
    const dx = (M.right ? 1 : 0) - (M.left ? 1 : 0);
    const dy = (M.down ? 1 : 0) - (M.up ? 1 : 0);
    if (dx || dy) {
      D.move(d, dx, dy);
      FS.Audio.sfx('menu');
    }
    if (M.back) {
      draftBack();
      return;
    }
    if (M.ok && App.t > 0.3) {
      if (D.intro(d)) skipIntro();
      else draftPick(d.sel);
    }
    if ((App.cfg.mode === 2 || inRoom()) && N.stalled) return; // the clock waits for the connection
    if (isGuest()) {
      d.t += dt;
      d.hold = Math.max(0, d.hold - dt);
      return;
    }
    if (D.step(d, dt, App.cfg.mode === 0 ? 1 : -1)) FS.Audio.sfx('draft');
    tellDraft();
    if (D.ready(d)) App.startMatch(null, d.squads);
  }

  // The practice switches as they stand now. power: his star meter is always full.
  App.practiceWith = function (best) {
    const practice = { best };
    for (const r of UI.PRAC) if (r.k !== 'fight') practice[r.k] = App.prac[r.k];
    return best === undefined ? Object.assign(practice, { best: App.prac.best, power: 1, opp: Math.min(practice.opp, 2), keeper: 0, targets: 0 }) : practice;
  };
  // A career player trying a move out: straight to playing. A keeper gets shots to face.
  App.tryOut = function (m, p) {
    App.match = m;
    App.cfg.mode = 0;
    FS.Input.solo = true;
    m.setCtrl(m.teams[0], p.role === 'gk' ? m.players[1] : p);
    m.pracBall();
    if (p.role === 'gk') m.give(m.players[7]);
    App.state = 'match';
    App.paused = App.help = false;
    App.prow = 0;
    App.gave = null;
    App.t = 0;
    FS.Audio.sfx('ok');
    FS.Audio.music(m.venueKey);
    FS.Audio.crowd(0.6);
  };

  // Practice: one player against the CPU with no clock. It opens on the practice menu.
  // o: only to try a Legend out: { squads, slot } with him in team 0, controlled and on the ball.
  App.startPractice = function (o) {
    const c = App.cfg;
    const p = App.prac;
    c.mode = 0;
    FS.Input.solo = true;
    const practice = App.practiceWith(p.best);
    const m = (App.match = new FS.Match({
      venue: FS.VENUE_ORDER[c.venue],
      teams: [c.t1, c.t2],
      humans: [0, null],
      fightStyle: UI.FIGHTS[p.fight].style,
      wideZones: UI.FIGHTS[p.fight].wide,
      practice: o ? Object.assign(practice, { power: 1 }) : practice,
      squads: o && o.squads,
    }));
    if (o) {
      m.setCtrl(m.teams[0], m.players[o.slot]);
      m.pracBall();
    }
    App.state = 'match';
    App.paused = !o; // trying a Legend goes straight to playing
    App.help = false;
    App.prow = 0;
    App.gave = null;
    App.t = 0;
    FS.Audio.sfx('ok');
    FS.Audio.music(m.venueKey);
    FS.Audio.crowd(0.6);
  };
  const inPractice = () => App.state === 'match' && !!App.match.prac;
  // Turns one practice switch a step forward or back.
  function pracSet(i, dir) {
    const r = UI.PRAC[i];
    const m = App.match;
    const v = cycle(App.prac[r.k], r.v.length, dir);
    App.prac[r.k] = v;
    if (r.k === 'fight') {
      m.fightStyle = UI.FIGHTS[v].style;
      m.wideZones = UI.FIGHTS[v].wide;
    } else {
      m.prac[r.k] = v;
      m.pracApply();
    }
    savePrac();
    FS.Audio.sfx('menu');
  }
  // The quick practice actions: keys while playing, the menu, the phone buttons.
  App.practiceAct = function (what) {
    if (!inPractice()) return;
    const m = App.match;
    if (what === 'ball') {
      if (m.pracBall()) FS.Audio.sfx('pass');
    } else if (what === 'fight') {
      if (m.pracFight() && App.paused) App.togglePause();
    } else if (what === 'slow') {
      pracSet(UI.PRAC.findIndex((r) => r.k === 'slow'), 1);
    } else if (m.pracItem(what)) {
      App.gave = { k: what, t: App.t };
    }
  };
  function pracTap(x, y) {
    if (App.help) {
      if (UI.hit('resume', x, y)) App.help = false;
      else if (UI.hit('quit', x, y)) App.toTitle();
      else if (UI.hit('mute', x, y)) FS.Audio.toggleMute();
      return;
    }
    const hit = UI.pracAt(x, y);
    if (hit && hit.item) App.practiceAct(hit.item);
    else if (hit) {
      App.prow = hit.row;
      pracSet(hit.row, hit.dir);
    } else if (UI.hit('pBall', x, y)) {
      App.practiceAct('ball');
      App.togglePause();
    } else if (UI.hit('pFight', x, y)) App.practiceAct('fight');
    else if (UI.hit('pPlay', x, y)) App.togglePause();
    else if (UI.hit('pHelp', x, y)) {
      App.help = true;
      FS.Audio.sfx('menu');
    } else if (UI.hit('pMute', x, y)) FS.Audio.toggleMute();
    else if (UI.hit('pQuit', x, y)) App.toTitle();
  }

  function cycle(v, n, d) {
    return (v + d + n) % n;
  }

  // ------------------------------------------------------------------ setup screen
  // True when another machine runs the match: a two-player joiner, or the family room.
  const isGuest = () => inRoom() || (App.cfg.mode === 2 && N.role === 'guest');
  function rowOk(i) {
    const c = App.cfg;
    if (c.mode === 2) return N.role === 'guest' ? i === 3 || UI.ROWS[i] === 'side' : i !== 0 && i !== 4;
    return !(i === 4 && c.mode === 1);
  }
  function moveRow(d) {
    let i = App.row;
    for (let n = 0; n < UI.ROWS.length; n++) {
      i = cycle(i, UI.ROWS.length, d);
      if (rowOk(i)) break;
    }
    if (rowOk(i)) App.row = i;
    FS.Audio.sfx('menu');
  }
  function setupInput(M) {
    if (M.up) moveRow(-1);
    if (M.down) moveRow(1);
    change(M.right ? 1 : M.left ? -1 : 0);
  }

  function stepRow(row, d) {
    const c = App.cfg;
    const nT = FS.TEAMS.length;
    switch (row) {
      case 'mode': c.mode = cycle(c.mode, 2, d); break;
      case 'venue': c.venue = cycle(c.venue, FS.VENUE_ORDER.length, d); break;
      case 't1':
        c.t1 = cycle(c.t1, nT, d);
        if (c.t1 === c.t2) c.t1 = cycle(c.t1, nT, d);
        break;
      case 't2':
        c.t2 = cycle(c.t2, nT, d);
        if (c.t2 === c.t1) c.t2 = cycle(c.t2, nT, d);
        break;
      case 'diff': c.diff = cycle(c.diff, UI.DIFFS.length, d); break;
      case 'len': c.len = cycle(c.len, UI.LENS.length, d); break;
      case 'end':
        c.end = cycle(c.end, UI.ENDS.length, d);
        saveSetup();
        break;
      case 'fight': c.fight = cycle(c.fight, UI.FIGHTS.length, d); break;
      case 'stars':
        c.stars = cycle(c.stars, UI.DRAFTS.length, d);
        App.foe = App.versus = null;
        break;
    }
  }

  // Step the selected setup row left (-1) or right (1).
  function change(d) {
    if (!d || !rowOk(App.row)) return;
    FS.Audio.sfx('menu');
    if (UI.ROWS[App.row] === 'side') {
      App.side = cycle(App.side, UI.SIDES.length, d); // nobody else needs to know
      saveSetup();
      return;
    }
    if (isGuest()) {
      N.send({ t: 'pick', d }); // the host owns the setup; ask it to change our crew
      return;
    }
    stepRow(UI.ROWS[App.row], d);
    if (App.cfg.mode === 2) tellCfg();
  }
  function saveSetup() {
    const c = App.cfg;
    try {
      localStorage.setItem(SKEY, JSON.stringify({ v: 3, items: c.items, replay: c.replay, end: c.end, side: App.side }));
    } catch (e) {
      // private browsing: it just resets next time
    }
  }
  // The switches under the street picture: the power-ups, then the replay.
  function extra(i) {
    if (isGuest()) return; // the host owns the setup
    const c = App.cfg;
    if (i === FS.ITEM_KEYS.length) c.replay = 1 - c.replay;
    else c.items ^= 1 << i;
    FS.Audio.sfx('menu');
    saveSetup();
    if (c.mode === 2) tellCfg();
  }

  // The title's short cut: a cash draft against the CPU, ready to go.
  function openCash() {
    App.cfg.mode = 0;
    App.cfg.stars = 2;
    App.row = 0;
    App.state = 'setup';
    App.t = 0;
    FS.Audio.sfx('ok');
  }

  App.cycleSide = function () {
    App.side = cycle(App.side, UI.SIDES.length, 1);
    saveSetup();
  };

  // ------------------------------------------------------------------ family room
  // The server runs the match and owns the lobby; this follows what it says.
  function openRoom() {
    const r = FS.Room;
    if (!r) return; // its two files are still on the way
    noLegends(); // they stay home, and so do a boss's rules
    FS.Workshop.trying = false;
    App.state = 'room';
    App.t = 0;
    App.paused = App.menu = false;
    FS.Lobby.page = 'lobby';
    FS.Lobby.renaming = false;
    FS.Lobby.refresh();
    FS.Audio.sfx('ok');
    if (!r.on && r.in) r.join(); // was in a game a moment ago
    else if (!r.on && r.name && FS.Lobby.ask === 'join') r.join(); // a link, and we know who it is
  }
  function toLobby() {
    if (App.state === 'room') return;
    App.state = 'room';
    App.t = 0;
    App.paused = App.menu = false;
    FS.Lobby.page = 'lobby';
    FS.Audio.music('rio');
    FS.Audio.crowd(0.5);
    if (FS.Touch && FS.Touch.reset) FS.Touch.reset();
    if (!App.match.attract) newAttract();
  }
  function toResult() {
    App.state = 'result';
    App.t = 0;
    App.paused = App.menu = false;
    FS.Audio.music(null);
  }
  function roomMatch(msg) {
    const c = msg.c;
    const you = msg.seats[msg.you] ? msg.you : -1;
    const side = you >= 0 ? msg.seats[you].team : 0;
    FS.Input.solo = true;
    const m = (App.match = new FS.Match({
      venue: FS.VENUE_ORDER[c.venue],
      teams: [c.t1, c.t2],
      seats: msg.seats.map((q) => ({ team: q.team, name: q.name, col: q.col, own: q.own, remote: true })),
      difficulty: UI.DIFFS[c.diff],
      fightStyle: UI.FIGHTS[c.fight].style,
      wideZones: UI.FIGHTS[c.fight].wide,
      duration: UI.LENS[c.len],
      squads: D.squadsFit(msg.squads, false) ? msg.squads : undefined,
      items: FS.ITEM_KEYS.filter((k, i) => c.items & (1 << i)),
      replay: !!c.replay,
      ending: UI.ENDS[c.end].key,
    }));
    m.room = true; // draw it by seats
    m.net = { side, seat: you };
    if (Array.isArray(msg.seeds)) m.players.forEach((p, i) => (p.seed = +msg.seeds[i] || 0));
    N.side = side;
    FS.Room.seen = 0;
    const again = App.state === 'match';
    App.state = 'match';
    App.paused = !!(FS.Room.data && FS.Room.data.paused);
    App.menu = false;
    App.t = 0;
    if (!again) FS.Audio.sfx('ok');
    FS.Audio.music(m.venueKey);
    FS.Audio.crowd(1);
  }
  const ours = () => !!(App.match && App.match.room);
  function roomDraftView() {
    const r = FS.Room;
    const c = r.data.c;
    const me = r.me();
    const who = App.drafter;
    const side = D.side(App.draft);
    const picker = r.person(who);
    const defs = [FS.TEAMS[c.t1], FS.TEAMS[c.t2]];
    return {
      defs,
      mine: who === r.id && side >= 0 ? [side] : [],
      names: [0, 1].map((t) => (me && me.team === t ? 'YOU' : defs[t].short)),
      title: who === r.id ? 'YOUR PICK' : (picker ? picker.name : 'CPU') + ' PICKS',
      noClock: !who,
      hint: side >= 0 && !App.draft.own[side].includes(r.id) ? 'Your first outfield player is the one YOU play as' : '',
      tag: (id) => (id === r.id ? 'YOU' : (r.person(id) || { name: '' }).name),
      back: draftLeaves() ? '◀ LEAVE' : '◀ LOBBY',
      venue: FS.VENUE_ORDER[c.venue],
      touch: document.body.classList.contains('touch'),
    };
  }
  function onRoom(msg) {
    switch (msg.t) {
      case 'room': {
        if (msg.st === 'lobby') {
          if (App.state !== 'room') toLobby();
          break;
        }
        FS.Lobby.renaming = false; // too late for that now
        if (msg.st === 'result' && App.state === 'match' && ours()) toResult();
        if (msg.st !== 'draft' && App.state === 'draft') toLobby();
        break;
      }
      case 'start':
        if (msg.c && Array.isArray(msg.seats)) roomMatch(msg);
        break;
      case 's':
        if ((App.state === 'match' || App.state === 'result') && ours()) {
          N.apply(App.match, msg);
          FS.Room.seen = msg.n;
          App.paused = App.state === 'match' && !!(msg.fl & 8);
        }
        break;
      case 'draft': {
        if (!FS.Room.data) break;
        const was = App.state === 'draft' ? App.draft : null;
        const turn = was ? was.turn : 0;
        const d = D.unpack(was, msg.d);
        if (!d) break;
        App.drafter = msg.who;
        if (!was) openDraft(d);
        if (d.turn > turn) FS.Audio.sfx('draft');
        break;
      }
      case 'no':
        toLobby(); // the form, with the reason
        break;
    }
  }
  // A shared link ends in #KTR4WP. The code is kept, and taken out of the address: it is
  // for one evening, and must not end up in a bookmark or a Home Screen icon.
  function takeCode() {
    if (location.hash.length < 2 || /^#(legend|crew)=/.test(location.hash)) return false; // a shared Legend is for js/workshop.js, a shared crew for js/crew.js
    const code = FS.Room.clean(location.hash);
    history.replaceState(null, '', location.pathname + location.search);
    if (FS.Room.on && FS.Room.status !== 'refused') return false;
    if (FS.Room.on) FS.Room.leave(); // the old code was no good: start again with this one
    if (!FS.Room.isCode(code)) return true; // an old link: to the START and JOIN buttons
    if (code !== FS.Room.code) FS.Room.in = false;
    FS.Room.code = code;
    FS.Room.link = true;
    FS.Lobby.ask = 'join';
    return true;
  }
  // The room's two files are asked for only on a page the family server sent.
  function loadRoom() {
    const load = (src, next) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = next;
      document.head.appendChild(el);
    };
    load('js/room.js', () => load('js/lobby.js', () => {
      const r = FS.Room;
      r.onMessage = onRoom;
      // A link with a code, or a reload of somebody who was in the room.
      if (takeCode() || r.in) openRoom();
      window.addEventListener('hashchange', () => takeCode() && openRoom());
    }));
  }

  // ------------------------------------------------------------------ online screens
  function openOnline() {
    App.state = 'online';
    App.sub = 'menu';
    App.t = 0;
    N.error = '';
    FS.Audio.sfx('ok');
  }
  function onlineBack() {
    FS.Audio.sfx('back');
    if (App.sub === 'menu' || App.sub === 'msg') return App.toTitle();
    if (N.role) N.leave();
    N.error = '';
    if (FS.Live.unmeet()) return; // came from PLAY LIVE
    App.sub = 'menu';
    App.t = 0;
  }
  function hostNow() {
    App.sub = 'host';
    App.t = 0;
    App.copied = -9;
    FS.Audio.sfx('ok');
    noLegends();
    N.host();
  }
  function joinNow() {
    App.sub = 'join';
    App.entry = '';
    App.t = 0;
    N.error = '';
    FS.Audio.sfx('ok');
  }
  // HOST or JOIN for PLAY LIVE (js/live.js): the same two screens.
  App.meet = function (how) {
    App.state = 'online';
    if (how === 'host') hostNow();
    else joinNow();
  };
  function digit(ch) {
    if (N.status === 'connecting' || N.status === 'connected' || App.entry.length >= 4) return;
    App.entry += ch;
    N.error = '';
    FS.Audio.sfx('menu');
    if (App.entry.length === 4) N.join(App.entry);
  }
  function erase() {
    if (N.status === 'connecting') return;
    App.entry = App.entry.slice(0, -1);
    N.error = '';
    FS.Audio.sfx('menu');
  }
  function rematch() {
    if (inRoom()) {
      if (FS.Room.isCap()) FS.Room.send({ t: 'go' });
      return;
    }
    if (isGuest()) {
      if (!App.asked) {
        App.asked = true;
        N.send({ t: 'rematch' });
        FS.Audio.sfx('ok');
      }
      return;
    }
    App.kick(true);
  }

  const int = (v, n, fallback) => (Number.isInteger(v) && v >= 0 && v < n ? v : fallback);
  function takeCfg(o) {
    const c = App.cfg;
    c.mode = 2;
    c.venue = int(o.venue, FS.VENUE_ORDER.length, c.venue);
    c.t1 = int(o.t1, FS.TEAMS.length, c.t1);
    c.t2 = int(o.t2, FS.TEAMS.length, c.t2);
    c.len = int(o.len, UI.LENS.length, c.len);
    c.fight = int(o.fight, UI.FIGHTS.length, c.fight);
    c.stars = int(o.stars, UI.DRAFTS.length, c.stars);
    c.items = int(o.items, ALL_ITEMS + 1, c.items);
    c.replay = int(o.replay, 2, c.replay);
    c.end = int(o.end, UI.ENDS.length, c.end);
  }

  // Guest: is what the host starts really what this screen would show? A choice this game
  // does not have is left as it was, and squads that do not fit would become the crews.
  const CHOICES = ['venue', 't1', 't2', 'len', 'fight', 'stars', 'items', 'replay', 'end'];
  function sameMatch(msg) {
    const c = App.cfg;
    if (CHOICES.some((k) => msg.c[k] !== c[k])) return false;
    return c.stars ? D.squadsFit(msg.squads, c.stars === 3) : !msg.squads;
  }

  // Connected: both go to the setup screen.
  App.usual = function () {
    App.cfg.mode = 2;
    App.state = 'setup';
    App.t = 0;
    App.paused = false;
    App.row = N.role === 'guest' ? 3 : 1;
    sentCode = '';
    legendSync(); // the host's goes out with its setup
    FS.Audio.sfx('ok');
  };
  // Messages and events from the other player.
  const USUAL = ['cfg', 'draft', 'dpick', 'pick', 'legend', 'start', 'rematch'];
  N.onEvent = function (type, msg) {
    const c = App.cfg;
    if (FS.Live.on && USUAL.includes(type)) return; // Play Live has its own words for these
    switch (type) {
      case 'open':
        if (!FS.Live.opened()) App.usual();
        break;
      case 'hello': // what their game can do, and whether they came with a crew
        FS.Live.met(msg);
        break;
      case 'crew':
      case 'crewbad':
      case 'crewcfg':
      case 'crewready':
      case 'crewgo':
      case 'crewstart':
      case 'crewend':
      case 'crewoff':
        FS.Live.hear(msg);
        break;
      case 'cfg':
        if (N.role === 'guest' && msg.c) {
          takeCfg(msg.c);
          if (c.stars === 3) hear(msg.l);
          if (App.state === 'draft') {
            App.state = 'setup'; // the host called the draft off
            L.enter(null, null);
          }
        }
        break;
      case 'draft':
        if (N.role === 'guest') {
          const was = App.state === 'draft' ? App.draft : null;
          const turn = was ? was.turn : 0;
          callIn(msg.l);
          const d = D.unpack(was, msg.d, c.stars === 3);
          if (!d) break;
          if (!was) openDraft(d);
          if (d.turn > turn) FS.Audio.sfx('draft');
        }
        break;
      case 'dpick':
        if (N.role === 'host' && App.state === 'draft' && D.side(App.draft) === 1 && msg.n === App.draft.turn && D.pick(App.draft, msg.i)) {
          FS.Audio.sfx('draft');
          tellDraft();
        }
        break;
      case 'pick':
        if (N.role === 'host' && App.state === 'setup') {
          stepRow('t2', msg.d > 0 ? 1 : -1);
          tellCfg();
        }
        break;
      case 'legend': // the guest's Legend, to be checked like anything from outside
        if (N.role !== 'host') break;
        App.theirs = L.fromCode(msg.c) ? msg.c : '';
        if (App.state === 'setup') tellCfg();
        break;
      case 'start':
        if (N.role === 'guest' && msg.c) {
          takeCfg(msg.c);
          callIn(msg.l);
          if (!sameMatch(msg)) return N.refuse();
          App.startMatch(msg.seeds, msg.squads);
        }
        break;
      case 's':
        if (N.role === 'guest' && App.state === 'match' && App.match.net) {
          N.apply(App.match, msg);
          App.paused = !!(msg.fl & 8);
        }
        break;
      case 'h': // the other player's tap in a fight
        if (N.role === 'host' && App.state === 'match' && App.match.net) App.match.netTap(1, msg.x, msg.at, msg.mv);
        break;
      case 'pause':
        if (N.role === 'host') App.togglePause();
        break;
      case 'rematch':
        if (N.role === 'host' && App.state === 'result') App.kick(true);
        break;
      case 'lost':
        if (FS.Live.lost() && App.state !== 'online') {
          if (FS.Touch && FS.Touch.reset) FS.Touch.reset();
          break;
        }
        if (App.state === 'online' && App.sub === 'join') {
          App.entry = ''; // the join screen shows the reason and lets them retry
          break;
        }
        if (c.mode === 2) c.mode = 0;
        noLegends();
        App.msg = N.error;
        App.state = 'online';
        App.sub = 'msg';
        App.t = 0;
        App.paused = false;
        if (FS.Touch && FS.Touch.reset) FS.Touch.reset();
        break;
    }
  };

  App.togglePause = function () {
    if (App.state !== 'match' || App.match.done) return;
    FS.Audio.sfx('menu');
    // In the family room only the captain pauses the match; others get a menu.
    if (inRoom()) {
      if (N.stalled) return;
      if (FS.Room.isCap()) FS.Room.send({ t: 'pause' });
      else if (!App.paused) App.menu = !App.menu;
      if (FS.Touch && FS.Touch.reset) FS.Touch.reset();
      return;
    }
    if (isGuest()) {
      if (!N.stalled) N.send({ t: 'pause' }); // the host pauses for both
      return;
    }
    App.paused = !App.paused;
    App.help = false;
    if (FS.Touch && FS.Touch.reset) FS.Touch.reset();
  };

  // Out of a match that waits for the connection.
  const hangUp = () => (App.match.live ? FS.Live.quit(App.match) : App.toTitle());
  // A tap or click at (x, y) in the game's 1280x720 space.
  App.tap = function (x, y) {
    switch (App.state) {
      case 'ladder':
      case 'fuse':
        FS.Ladder.tap(x, y);
        break;
      case 'career':
        FS.Road.tap(x, y);
        break;
      case 'title':
        if (UI.hit('saves', x, y)) {
          FS.Save.open();
          break;
        }
        if (UI.hit('settings', x, y)) {
          FS.Playtest.open();
          break;
        }
        if (UI.hit('legends', x, y)) {
          FS.Workshop.open();
          break;
        }
        if (UI.hit('online', x, y)) {
          if (ROOM) openRoom();
          else openOnline();
          break;
        }
        if (UI.hit('draft', x, y)) {
          openCash();
          break;
        }
        if (UI.hit('practice', x, y)) {
          App.startPractice();
          break;
        }
        App.state = 'setup';
        App.t = 0;
        FS.Audio.sfx('ok');
        break;
      case 'setup': {
        if (!isGuest() && UI.hit('kick', x, y)) {
          FS.Audio.sfx('ok');
          App.kick();
          break;
        }
        if (UI.hit('back', x, y)) {
          FS.Audio.sfx('back');
          App.toTitle();
          break;
        }
        const ex = UI.extraAt(x, y);
        if (ex >= 0) {
          extra(ex);
          break;
        }
        const r = UI.ROW;
        const i = Math.floor((y - r.y) / r.gap);
        if (x < r.x || x > r.x + r.w || i < 0 || i >= UI.ROWS.length || y - r.y - i * r.gap > r.h) break;
        if (!rowOk(i)) break;
        App.row = i;
        change(x < r.x + r.w * 0.35 ? -1 : 1);
        break;
      }
      case 'draft': {
        const h = D.hit(App.draft, x, y);
        if (h && h.back) draftBack();
        else if (D.intro(App.draft)) skipIntro();
        else if (!h) break;
        else if (h.pick !== undefined) draftPick(h.pick);
        else {
          App.draft.sel = h.sel;
          FS.Audio.sfx('menu');
        }
        break;
      }
      case 'room':
        FS.Lobby.tap(x, y);
        break;
      case 'online':
        if (UI.hit('back', x, y)) onlineBack();
        else if (App.sub === 'menu') {
          if (UI.hit('host', x, y)) hostNow();
          else if (UI.hit('join', x, y)) joinNow();
          else if (UI.hit('live', x, y)) FS.Live.open(null, 'title');
        } else if (App.sub === 'join') {
          const k = UI.keyAt(x, y);
          if (k === 'del') erase();
          else if (k !== null) digit(k);
        } else if (App.sub === 'msg' && UI.hit('okay', x, y)) {
          FS.Audio.sfx('ok');
          App.toTitle();
        }
        break;
      case 'match':
        if (inRoom()) {
          if (App.paused || App.menu || N.stalled) FS.Lobby.tap(x, y);
          else App.skip = App.match.phase === 'replay' || App.match.phase === 'break';
          break;
        }
        if (!App.paused) {
          // Waiting for the connection: the only button is the way out.
          if (App.match.net && N.stalled && N.hold === 1 && UI.hit('leave', x, y)) hangUp();
          else if (!isGuest() && !(App.match.net && N.stalled)) App.match.skipReplay(); // a tap anywhere skips a replay
          break;
        }
        if (App.match.prac) pracTap(x, y);
        else if (UI.hit('resume', x, y)) App.togglePause();
        else if (UI.hit('quit', x, y)) App.quitMatch();
        else if (UI.hit('mute', x, y)) FS.Audio.toggleMute();
        break;
      case 'crew':
        FS.Crew.tap(x, y);
        break;
      case 'live':
        FS.Live.tap(x, y);
        break;
      case 'legends':
        FS.Workshop.tap(x, y);
        break;
      case 'result': {
        if (inRoom()) {
          if (App.t >= 0.6) FS.Lobby.tap(x, y);
          break;
        }
        if (App.t < 0.6 || FS.Workshop.tapResult(x, y)) break;
        const a = UI.after(App.match); // a boss or career match has its own two buttons
        if (UI.hit('rematch', x, y)) a ? a.buttons[0].go() : rematch();
        else if (UI.hit('menu', x, y)) a ? a.buttons[1].go() : App.toTitle();
        else if (a) FS.CareerView.skipShow(); // anywhere else: the celebration is over
        break;
      }
    }
  };
  const spot = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * FS.W, ((e.clientY - r.top) / r.height) * FS.H];
  };
  canvas.addEventListener('pointerdown', (e) => {
    const p = spot(e);
    App.tap(p[0], p[1]);
  });
  // Sharing needs a real click (a touch only counts once the finger lifts).
  canvas.addEventListener('click', (e) => {
    if (App.state === 'legends') FS.Workshop.click(...spot(e));
    if (App.state === 'crew') FS.Crew.click(...spot(e));
    if (App.state === 'live') FS.Live.click(...spot(e));
    if (App.state === 'room') {
      const q = spot(e);
      FS.Lobby.click(q[0], q[1]);
      return;
    }
    if (App.state !== 'online' || App.sub !== 'host' || !N.code) return;
    const p = spot(e);
    if (!UI.hit('share', p[0], p[1]) || !UI.canShare()) return;
    const url = N.link();
    if (navigator.share) navigator.share({ title: 'Fight Soccer', text: 'Play me at Fight Soccer! Code ' + N.code, url }).catch(() => {});
    else navigator.clipboard.writeText(url).then(() => (App.copied = App.t), () => {});
  });
  // The power-up a key stands for: 1 to 9, 0, then the minus and equals keys next to it. -1 for none.
  function itemOf(code) {
    const d = /^(?:Digit|Numpad)(\d)$/.exec(code);
    return d ? (+d[1] + 9) % 10 : code === 'Minus' || code === 'NumpadSubtract' ? 10 : code === 'Equal' || code === 'NumpadAdd' ? 11 : -1;
  }
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (App.state === 'title' && e.code === 'KeyO') ROOM ? openRoom() : openOnline();
    else if (App.state === 'title' && e.code === 'KeyC') openCash();
    else if (App.state === 'title' && e.code === 'KeyL') FS.Workshop.open();
    else if (App.state === 'title' && e.code === 'KeyT') App.startPractice();
    else if (App.state === 'title' && e.code === 'KeyB') FS.Save.open();
    else if (App.state === 'title' && e.code === 'KeyS') FS.Playtest.open();
    else if (inPractice()) {
      const i = itemOf(e.code);
      if (i >= 0) App.practiceAct(FS.ITEM_KEYS[i]);
      else if (e.code === 'KeyR') App.practiceAct('ball');
      else if (e.code === 'KeyF') App.practiceAct('fight');
      else if (e.code === 'KeyT') App.practiceAct('slow');
    } else if (App.state === 'setup') {
      const i = itemOf(e.code);
      if (i >= 0) extra(i);
      else if (e.code === 'KeyV') extra(FS.ITEM_KEYS.length);
    } else if (App.state === 'online') {
      const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
      if (App.sub === 'menu') {
        if (d && d[1] === '1') hostNow();
        else if (d && d[1] === '2') joinNow();
        else if (d && d[1] === '3') FS.Live.open(null, 'title');
      } else if (App.sub === 'join') {
        if (d) digit(d[1]);
        else if (e.code === 'Backspace' && App.entry) {
          erase();
          App.eatBack = true; // this Backspace deleted a digit, so it is not "back"
        }
      }
    }
  });

  function update(dt) {
    const M = FS.Input.menu;
    App.t += dt;
    if (M.mute) FS.Audio.toggleMute();
    FS.Workshop.poll(); // a Legend sent in a link waits for a good moment
    FS.Crew.poll(); // and so does a crew
    switch (App.state) {
      case 'ladder':
      case 'fuse':
        FS.Ladder.update(M);
        break;
      case 'career':
        FS.Road.step(M, dt);
        break;
      case 'title':
        App.match.update(dt);
        if (App.match.done) newAttract();
        if (M.ok && !FS.Save.isOpen && !(FS.Playtest && FS.Playtest.isOpen)) {
          App.state = 'setup';
          App.t = 0;
          FS.Audio.sfx('ok');
        }
        break;
      case 'setup':
        setupInput(M);
        if (M.back) {
          FS.Audio.sfx('back');
          App.toTitle();
        } else if (M.ok && !isGuest()) {
          FS.Audio.sfx('ok');
          App.kick();
        }
        break;
      case 'draft':
        draftStep(M, dt);
        break;
      case 'crew':
        FS.Crew.step(M, dt);
        break;
      case 'live':
        FS.Live.step(M, dt);
        break;
      case 'legends':
        FS.Workshop.step(M, dt);
        break;
      case 'room':
        FS.Lobby.keys(M);
        break;
      case 'online':
        if (M.back) {
          if (App.eatBack) App.eatBack = false;
          else onlineBack();
        } else if (M.ok && App.sub === 'msg') {
          App.toTitle();
        }
        break;
      case 'match': {
        const m = App.match;
        if (M.pause) App.togglePause();
        if (m.prac && m.prac.best > App.prac.best) {
          App.prac.best = m.prac.best;
          savePrac();
        }
        if (App.paused) {
          if (!isGuest()) m.duelRestart();
          if (m.prac && App.help) {
            if (M.ok) App.help = false;
          } else if (m.prac) {
            const n = UI.PRAC.length;
            if (M.up || M.down) {
              App.prow = cycle(App.prow, n, M.up ? -1 : 1);
              FS.Audio.sfx('menu');
            }
            if (M.left || M.right) pracSet(App.prow, M.left ? -1 : 1);
            if (M.ok) App.togglePause();
          }
          if (M.quit) App.quitMatch();
          break;
        }
        if (App.menu) {
          if (M.quit) {
            App.toTitle();
            break;
          }
          const s = FS.Input.p[0];
          s.shootP = s.passP = s.punchP = s.jumpP = false; // not a tap in a fight
        }
        if (m.net && N.stalled && M.quit) {
          hangUp();
          break;
        }
        if (m.net && N.role === 'guest') {
          N.mirror(m, dt); // the host runs the match; this device only draws it
        } else if (m.net && N.stalled) {
          m.duelRestart();
          break; // the connection is in trouble: the match waits on both devices
        } else {
          N.rec = !!m.net;
          m.update(dt);
          N.rec = false;
        }
        if (m.done) {
          if (m.net && N.role === 'host') N.hostFrame(0, m, false, true); // make sure the guest sees the end
          toResult();
          if (m.live) {
            FS.Live.finished(m);
            break;
          }
          if (m.crew) {
            FS.Crew.finished(m);
            break;
          }
          if (m.career) {
            FS.Road.finished(m);
            break;
          }
          App.news = FS.Workshop.count(m, m.boss, false);
          FS.Ladder.ended(m); // boss prizes, and your own setup back
        }
        break;
      }
      case 'result': {
        if (inRoom()) {
          // Back means the lobby, and only the captain can call it.
          if (App.t < 0.6) break;
          if (M.back && FS.Room.isCap()) FS.Room.send({ t: 'lobby' });
          else if (!M.back && M.ok) rematch();
          break;
        }
        if (FS.Workshop.stepResult(M) || App.t < 0.6) break;
        const a = UI.after(App.match);
        if (M.back) a ? a.buttons[1].go() : App.toTitle();
        else if (M.ok) a ? a.buttons[0].go() : rematch();
        break;
      }
    }
  }

  let cls = '';
  let defCls = false;
  let keepCls = false;
  let callCls = false;
  let fightCls = '';
  // A computer team-mate that SWITCH could go to. With none, the button calls.
  const freeMate = (m, team) => m.players.some((p) => p.team === team && p.role !== 'gk' && p.state !== 'bin' && !m.seatOf(p));
  function render() {
    // Tells the page's CSS when to show the touch buttons.
    const held = App.state === 'match' && !!App.match.net && N.stalled;
    const watching = App.state === 'match' && !!App.match.room && App.match.net.seat < 0;
    const want = App.state === 'match' ? (App.paused || App.menu || App.match.done || held || watching ? 'match' : 'match play') : '';
    if (want !== cls) {
      if (held && FS.Touch && FS.Touch.reset) FS.Touch.reset();
      const bl = document.body.classList;
      bl.toggle('match', want !== '');
      bl.toggle('play', want === 'match play');
      bl.toggle('practice', want !== '' && !!App.match.prac);
      cls = want;
    }
    let fk = want && App.match.fight ? App.match.fight.kind : want && App.match.magic ? 'timing' : '';
    // The move buttons are only for the two who fight.
    const f = App.match && App.match.room && want ? App.match.fight : null;
    const fighting = !f || !!(f.seats && f.seats.includes(App.match.net.seat) && App.match.net.seat >= 0);
    if (fk === 'moves' && (!fighting || App.menu)) fk = 'timing';
    if (fk !== fightCls) {
      document.body.classList.toggle('fight', fk !== '');
      document.body.classList.toggle('moves', fk === 'moves');
      fightCls = fk;
    }
    let own = null; // the player this screen controls
    if (want) {
      // Touch button labels: SHOOT/PASS with the ball, TACKLE/SWITCH without.
      const m = App.match;
      const side = m.net ? m.net.side : 0;
      const seat = mySeat(m);
      own = m.room ? (seat && seat.ctrl) || null : m.teams[side].ctrl;
      const def = !own || m.ball.owner !== own;
      // Your keeper has it: PASS is his throw.
      const o = m.ball.owner;
      const keep = !!o && o.role === 'gk' && o.team === side;
      const call = !!m.room && !freeMate(m, side);
      if (keep !== keepCls) document.body.classList.toggle('keep', (keepCls = keep));
      if (def !== defCls) document.body.classList.toggle('def', (defCls = def));
      if (call !== callCls) document.body.classList.toggle('call', (callCls = call));
    }
    FS.StarFX.button(want === 'match play' ? App.match : null, own);
    ctx.setTransform(App.k, 0, 0, App.k, 0, 0);
    // Every picture starts clean. The stadium used to be all that covered the one before. One more than
    // the size: the canvas ends on a whole pixel, the picture may not.
    ctx.fillStyle = '#07060d';
    ctx.fillRect(0, 0, FS.W + 1, FS.H + 1);
    if (FS.Lobby) FS.Lobby.begin();
    switch (App.state) {
      case 'ladder':
      case 'fuse':
        FS.Ladder.draw(ctx);
        break;
      case 'career':
        FS.Road.draw(ctx);
        break;
      case 'title':
        FS.Render.match(ctx, App.match, { attract: true });
        UI.title(ctx, App);
        break;
      case 'setup':
        UI.setup(ctx, App);
        if (N.status === 'connected' && N.stalled) UI.netNote(ctx, 'NO SIGNAL FROM YOUR FRIEND');
        break;
      case 'draft':
        D.draw(ctx, App.draft, App.draftView());
        if (N.status === 'connected' && N.stalled) UI.netNote(ctx, 'NO SIGNAL FROM YOUR FRIEND');
        if (trouble()) UI.netNote(ctx, 'CONNECTION TROUBLE');
        break;
      case 'online':
        UI.online(ctx, App);
        break;
      case 'crew':
        FS.Crew.draw(ctx);
        break;
      case 'live':
        FS.Live.draw(ctx);
        break;
      case 'legends':
        FS.Workshop.draw(ctx);
        break;
      case 'room':
        FS.Lobby.draw(ctx);
        break;
      case 'match':
        if (!FS.Replay.draw(ctx, App.match)) {
          FS.Render.match(ctx, App.match, {});
          if (App.match.career || App.match.crew) FS.ChemFx.draw(ctx, App.match);
        }
        if (inRoom()) {
          if (held) FS.Lobby.trouble(ctx);
          else if (App.paused || App.menu) FS.Lobby.pause(ctx, App);
          break;
        }
        if (App.paused) UI.pause(ctx, App);
        else if (held) UI.waiting(ctx, App);
        else if (App.match.net && N.slow) UI.netNote(ctx, 'SLOW CONNECTION');
        if (App.paused && held) UI.netNote(ctx, 'NO SIGNAL FROM YOUR FRIEND');
        break;
      case 'result':
        FS.Render.match(ctx, App.match, { attract: true });
        UI.result(ctx, App);
        FS.Workshop.drawResult(ctx);
        if (N.status === 'connected' && N.stalled) UI.netNote(ctx, 'NO SIGNAL FROM YOUR FRIEND');
        if (trouble()) UI.netNote(ctx, 'CONNECTION TROUBLE');
        break;
    }
    FS.Workshop.sync(); // the typing boxes follow the canvas
    if (FS.Lobby) FS.Lobby.sync();
  }

  // One drawn frame: read the controls, step the game, talk to the other player, draw.
  let acc = 0;
  // Does this screen show the pitch mirrored? Team one plays towards the right
  // goal, so its player sees the pitch as it is and the other player sees it
  // mirrored, unless they chose to shoot left. Two on one keyboard: player 1 chooses.
  function viewFlip() {
    const m = App.match;
    FS.VIEW.swap = false;
    if (!m || (App.state !== 'match' && App.state !== 'result')) return false;
    const mine = m.net ? m.net.side : m.teams[0].human === null && m.teams[1].human !== null ? 1 : 0;
    FS.VIEW.swap = App.side === 2 && m.halfTime;
    const swapped = FS.VIEW.swap && (m.period === 0 ? m.half === 2 : m.period === 2);
    return (mine === 1) !== (App.side === 1 || swapped);
  }
  App.viewFlip = viewFlip;
  function tick(dt, now) {
    FS.VIEW.flip = viewFlip();
    // The clock time the match has been played up to.
    FS.Input.poll((now === undefined ? performance.now() : now) - (dt + acc) * 1000);
    N.tick(dt, App.state === 'match' && !!App.match.net && !App.match.done);
    legendSync();
    if (inRoom()) FS.Room.tick();
    if (App.skip) {
      FS.Input.p[0].jumpP = true;
      App.skip = false;
    }
    acc += dt;
    let first = true;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
      if (first) {
        if (N.role === 'guest' && App.state === 'match') {
          const m = App.match;
          // A watcher has nothing to say; behind a menu the controls are let go.
          if (!m.room) N.sendInput(FS.Input.p[0], dt);
          else if (m.net.seat >= 0) N.sendInput(App.menu || App.paused ? FS.Input.blank() : FS.Input.p[0], dt);
        }
        FS.Input.clearEdges();
        first = false;
      }
    }
    if (N.role === 'host' && N.status === 'connected' && App.state === 'match') N.hostFrame(dt, App.match, App.paused);
    if (App.state === 'match' && !App.paused && !(App.match.net && N.stalled)) FS.Replay.tick(App.match, dt);
    FS.Audio.tick();
    render();
  }

  let last = performance.now();
  let broken = false;
  function frame(now) {
    if (broken) return;
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    try {
      tick(dt, now);
    } catch (e) {
      // The place it happened: the first line of the stack that names one of our files.
      const at = /[\w-]+\.js[^\s)]*:\d+/.exec((e && e.stack) || '');
      fail((e && e.message) || String(e), at ? at[0] : '');
    }
  }
  function fail(what, where) {
    broken = true;
    const el = document.getElementById('err');
    el.style.display = 'block';
    el.textContent = 'Fight Soccer hit an error: ' + what + (where ? ' (' + where + ')' : '') + '. Tap here to start again.';
    el.onclick = () => location.reload(); // in the family room that leads back to the same seat
  }

  window.addEventListener('error', (e) => {
    // Browser extensions run in the page too. Their mistakes come without one of
    // our file names ("Script error.") and must not stop the game. Opened as a
    // file, the browser hides our own names as well, so there every error counts.
    const ours = location.protocol === 'file:' || (e.filename || '').startsWith(location.origin + '/');
    if (ours) fail(e.message, (e.filename || '').split('/').pop() + ':' + e.lineno);
  });

  // Handy from the browser console and for scripted checks.
  App.render = render;
  App.fit = fit;
  App.tick = tick;

  FS.Workshop.init(App);
  FS.Crew.init(App);
  FS.Live.init(App);
  App.toTitle();
  if (ROOM) loadRoom();
  // A shared link (…?join=1234) goes straight to joining that match.
  const invite = /[?&]join=(\d{4})(?:&|$)/.exec(location.search);
  if (invite) {
    if (location.protocol !== 'file:') history.replaceState(null, '', location.pathname);
    App.state = 'online';
    App.sub = 'join';
    App.entry = invite[1];
    N.join(invite[1]);
  }
  requestAnimationFrame(frame);
})();
