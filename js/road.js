'use strict';
// Fight Soccer — Road to Legend: joins the career, its screens and its matches. docs/legends/career-interface.md
// Nothing is decided here: js/career.js says what is true, js/careerview.js shows it.
(function () {
  const FS = window.FS;
  const Road = (FS.Road = {});
  const own = () => FS.RoadChapter;
  const V = () => FS.CareerView;
  const { CLASSIC, ROOKIE } = FS.CareerRules;
  const cs = {}; // the careers of this device, by slot
  const hows = {}; // what loading each said
  let c = null; // the one being played
  let how = 'none'; // what loading it said
  let last = null; // the slot played last, once this page knows
  let before = null; // the slot somebody came from to start a new career
  let out = null; // what the match on the full-time screen did for the career
  let mine = false; // that match belongs to a chapter that runs itself
  let later = []; // whose training was put off, until the next match
  let then = null; // where to go once nobody has training left to choose
  let away = null; // where BACK goes from a screen that was opened on the way somewhere else
  let camp = null; // where the shared screens lead back to: null is the hub, else a chapter's own screen or the report
  let onward = null; // where CONTINUE goes from the report, or from news a chapter made

  // Read again each time the road is opened, unless this device cannot save:
  // then the career in memory is the only one there is.
  // peek: only looking, so nothing is written.
  function wake(slot, peek) {
    const q = cs[slot] || (cs[slot] = FS.Career.create({ slot }));
    hows[slot] = q.load(peek);
    return q;
  }
  // From here on it is about this career.
  function use(slot) {
    c = wake(slot);
    how = hows[slot];
    FS.Career.live = c;
    if (c.exists()) remember(slot);
  }
  function remember(slot) {
    last = slot;
    try {
      window.localStorage.setItem(FS.CareerSave.SLOT, slot);
    } catch (e) {
      // this page still knows
    }
  }
  // The career CONTINUE means: the last one played, or whichever there is. A Rookie one
  // on a device without any.
  function usual() {
    let slot = last;
    if (!slot) {
      try {
        slot = window.localStorage.getItem(FS.CareerSave.SLOT);
      } catch (e) {
        // no storage here
      }
    }
    const all = [slot, CLASSIC, ROOKIE].filter((q) => cs[q]);
    return all.find((q) => hows[q] === 'ok') || all.find((q) => hows[q] === 'broken') || ROOKIE;
  }
  function show(screen, extra) {
    const App = FS.App;
    onward = null; // whoever wants CONTINUE to go somewhere says so after this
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
    away = then = camp = onward = null;
    if (!c.exists()) return origins();
    show('hub', notice());
  }
  // Done with a shared screen: back to whatever it was opened from.
  function rest() {
    away = then = onward = null;
    if (camp) camp();
    else hub();
  }
  // The chapter's front page: the shared hub, or its own map.
  function front() {
    if (c.exists() && isOwn()) HELP.told() || own().open(c, c.view().chapter.id, HELP);
    else hub();
  }
  // Every new career is a Rookie one, so a Classic one is never what it replaces.
  function origins() {
    before = c.rules === CLASSIC ? CLASSIC : null;
    const old = before ? how : hows[CLASSIC];
    if (before) use(ROOKIE);
    const v = c.view();
    // A played career that this new one would push out of the place it is kept, for good.
    let gone = '';
    try {
      gone = v && FS.Save.doomed ? FS.Save.doomed(window.localStorage) : '';
    } catch (e) {
      // no storage here
    }
    show('origin', {
      gone,
      origins: c.origins(), friends: c.friends(), broken: how === 'broken',
      replace: v ? 'your ' + v.origin.name + ' Rookie career, captain level ' + v.team.captain.level : '',
      classic: old === 'ok' || old === 'broken' ? old : '',
    });
  }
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

  // slot: which career, or the usual one.
  Road.open = function (slot) {
    for (const q of [CLASSIC, ROOKIE]) wake(q, true);
    // A Classic career that cannot be read is not what a new one would replace, so with a
    // Rookie one going on there is only the panel that can put a copy back.
    if (slot === CLASSIC && hows[CLASSIC] === 'broken' && hows[ROOKIE] === 'ok' && FS.Save.open) return FS.Save.open();
    use(slot || usual());
    FS.App.noLegends(); // nobody left over from a draft or the ladder
    calm();
    hub();
  };
  // For the Legends screen: { state: 'none' | 'broken' | 'ok', news, vm }. vm: the career's
  // view model, or null. slots: the same for both careers, each with its slot, the usual one
  // first; a Classic one only when there is something to say about it. Nothing is written.
  Road.preview = function () {
    const was = FS.Career.live;
    for (const slot of [CLASSIC, ROOKIE]) wake(slot, true);
    FS.Career.live = was || cs[usual()];
    const all = [CLASSIC, ROOKIE].map((slot) => {
      const vm = cs[slot].view();
      return { slot, state: vm ? 'ok' : hows[slot] === 'broken' ? 'broken' : 'none', news: news(vm), vm };
    });
    const slots = all.filter((q) => q.slot === ROOKIE || q.state !== 'none').sort((a, b) => (b.slot === usual()) - (a.slot === usual()));
    return Object.assign({}, slots[0], { slots });
  };
  // What is next in the career, in a few words. '' without one.
  Road.news = () => Road.preview().news;
  function news(v) {
    if (!v) return '';
    if (v.stage === 'pack') return 'A PACK IS WAITING';
    if (v.stage === 'captain') return 'PICK YOUR CAPTAIN';
    const next = v.chapters.find((q) => q.state === 'open');
    if (v.stage === 'cleared') return next ? 'NEXT STOP: ' + next.place.toUpperCase() : v.chapter.place.toUpperCase() + ' IS YOURS';
    if (v.chapter.own) return v.chapter.next ? 'STOP ' + (v.chapter.done + 1) + ' OF ' + v.chapter.of + '  ·  ' + v.chapter.next : v.chapter.place.toUpperCase();
    return 'MATCH ' + v.fixture.n + ' OF ' + v.fixtures.length + '  ·  ' + v.fixture.title;
  }
  // Another tab saved. Take it, unless a match is on: full time sorts that out.
  window.addEventListener('storage', (e) => {
    if (!c || (e && e.key && e.key !== FS.CareerSave.keyOf(c.rules))) return;
    if (FS.App.match && FS.App.match.career && FS.App.state !== 'career') return;
    if (c.sync() && FS.App.state === 'career') hub();
  });

  // ---------------------------------------------------------------- a match
  function kick(what) {
    const plan = c.begin(what);
    if (!plan) return HELP.told() || rest();
    // A told chapter may have the last word on its own fixtures too.
    const ch = FS.CareerChapters.get(plan.chapter);
    const rules = ch && ch.dress && (ch.fixtures || []).some((f) => f.id === plan.fixture);
    if (start(plan, rules && ((m) => ch.dress(m, plan)))) mine = false;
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
    if (camp) camp = own().resume; // the report that was up is over: afterwards the chapter's own screen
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
      if (o) out = { attempt: r.attempt, chem: o.chem, milestones: o.milestones, powers: o.powers, show: o.show };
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
    for (const r of won) FS.Legends.keepPower(r.power, true);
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
    else rest();
    return false;
  };
  // What goes around the figures, whichever kind of chapter it was.
  function beside(ctx, t, o) {
    if (o.show) return V().drawShow(ctx, t, o.show, { won: o.won, replay: o.replay, milestones: o.milestones, powers: o.powers, chem: o.chem, own: !!mine });
    FS.ChemView.drawResult(ctx, t, o.chem);
    V().drawMilestones(ctx, t, o.milestones);
    if (o.powers) FS.PowerView.drawNews(ctx, t, o.powers.news);
  }
  // The full-time screen of a career match, in the shape of FS.Ladder.after.
  Road.after = function (m) {
    if (!m || !m.career) return null;
    if (!out || out.attempt !== m.career) return { buttons: [{ label: 'CONTINUE', go: home }, { label: 'MENU', go: () => FS.App.toTitle() }], draw() {} };
    const quiet = (go) => () => {
      FS.Audio.sfx('ok');
      calm();
      go();
    };
    if (mine) return { buttons: [{ label: 'CONTINUE', go: quiet(own().paper) }, { label: 'MAP', go: home }], draw: (ctx, t) => (own().drawResult(ctx, t), beside(ctx, t, out)) };
    const o = out;
    const on = { label: 'CONTINUE', go: quiet(() => grew(next)) };
    const side = !!o.scouting;
    const retry = side ? !o.scouting.met : !o.won && o.next === 'match' && c.view().fixture.id === o.fixture;
    // Somebody who has lost it often enough is asked whether he wants a hand.
    const coach = retry && !side && !o.replay && !!c.view().fixture.coach;
    const again = coach ? { label: 'TRY AGAIN', go: quiet(() => show('hub', { coach: true })) } : { label: 'TRY AGAIN', go: () => { FS.Audio.sfx('ok'); kick(side ? { scout: true } : o.replay ? { fx: o.fixture } : undefined); } };
    return { buttons: retry ? [again, on] : [on, { label: 'CAREER', go: quiet(hub) }], draw: (ctx, t) => (V().drawResult(ctx, t, o), beside(ctx, t, o)) };
  };
  // Where the story goes once the match has been talked about.
  function next() {
    const v = c.view();
    if (v.stage === 'pack') show('pack');
    else if (v.stage === 'captain') captain();
    else if (v.stage === 'cleared' && out && out.cleared) show('summary');
    else rest();
  }

  // ---------------------------------------------------------------- training
  // One choice after another, then on to `go`. Whoever said LATER is not asked again
  // until the next match.
  function grew(go) {
    then = go;
    const bonds = c.chem.news(); // told once, before anybody trains
    if (bonds.length) return show('chemnews', { news: bonds });
    // What a training pack or a prize made of somebody is told where the choice is.
    const grown = c.grown();
    const key = (grown && c.view().training.find((k) => grown.list.some((e) => e.key === k))) || c.view().training.find((k) => !later.includes(k));
    if (key) return train(key, grown);
    then = null;
    go();
  }
  function train(key, grown) {
    const choice = c.choice(key);
    const p = choice && c.profile(key);
    if (!p) return then ? grew(then) : rest();
    show('train', { key, card: p.card, choice, grown: grown || null });
  }
  // back: from a screen that was opened there, so on the page it was left on.
  function profile(key, from, back) {
    const p = c.profile(key);
    if (p) p.titles = !!c.titles(key); // a Classic career has no nicknames
    if (p) show('profile', { profile: p, from, back: !!back });
    else rest();
  }

  // ---------------------------------------------------------------- the moves
  // docs/legends/powers-interface.md. Only a Rookie career has any.
  const powerPage = (key, id, back) => {
    const p = c.powers(key);
    if (p) show('powers', { powers: p, card: c.profile(key).card, look: id || p.equipped, back: !!back });
    else rest();
  };
  const powerBook = (back) => {
    const a = c.powerAlbum();
    if (a) show('powerAlbum', { powers: a, back: !!back });
    else rest();
  };
  Road.openPowers = (key) => {
    const from = V().screen;
    if (from !== 'powers') aside(from, from === 'profile' && V().kit.S.extra.profile.card.key);
    powerPage(key);
  };
  Road.openPowerAlbum = () => {
    const from = V().screen;
    if (from !== 'powerAlbum') aside(from);
    powerBook();
  };
  Road.powerSeen = () => c.powerSeen();
  // The new view, or null when he may not have it.
  Road.equipMove = (key, id) => {
    const p = c.equip(key, id);
    if (p) V().refresh(c.view(), { powers: p, card: c.profile(key).card });
    return p;
  };
  // A move in practice, earned or not, and back to the same card. The career is not in it.
  let trying = null;
  Road.tryMove = (key, id) => {
    const App = FS.App;
    const plan = c.tryMove(key, id);
    App.noLegends();
    const m = plan && FS.CareerMatch.start(plan, { fight: App.cfg.fight }, App.practiceWith());
    if (!m) return false;
    trying = { key, id, away };
    m.trying = true;
    own().leave();
    App.tryOut(m, m.players.find((p) => p.team === 0 && (key === 'captain' ? p.look.legend : p.look.id === key)));
    return true;
  };
  // Practice is over. true when it was one of these.
  Road.tried = (m) => {
    if (!m || !m.trying || !trying) return false;
    const q = trying;
    trying = null;
    FS.CareerMatch.end();
    calm();
    away = q.away;
    powerPage(q.key, q.id, true);
    return true;
  };

  // ---------------------------------------------------------------- your captain
  // Legends won along the way stand in front of the player's own shelf.
  const won = () => c.view().captain.offers || [];
  const captain = () => show('captain', { shelf: won().concat(c.cards(FS.Legends.store.list)) });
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
  const passport = () => show('passport', { passport: c.passport() });
  // Nicknames, and how your captain behaves. Both are opened from a profile. docs/legends/wave-3b-interface.md
  const nicks = (key) => {
    const t = c.titles(key);
    return t && { titles: t, card: c.profile(key).card };
  };
  const manner = () => {
    const q = c.manners();
    return q && Object.assign({ voice: null, cel: null, card: c.profile('captain').card }, q);
  };
  function nicknames(key) {
    const x = nicks(key);
    if (!x) return;
    aside('profile', key);
    show('titles', x);
  }
  function voices() {
    const x = manner();
    if (!x) return;
    aside('profile', 'captain');
    show('voice', x);
  }
  const GO = { titles: nicknames, voice: voices, origin: origins, captain, passport, album, scouting: board, rivalry, train: (key) => train(key || c.view().training[0]) };

  // After a match of a chapter that runs itself: what it did for the career. Its own
  // screens have told the story and shown the prizes. Skipped when nothing happened.
  function report(o, go) {
    const quiet = o.replay && !o.rivalry && !o.challenge && !o.gains.some((g) => g.gained || g.up || g.marks.length || g.badges.length);
    if (quiet) return grew(go);
    // Opening a pack from here comes back here, so CONTINUE still goes on.
    const again = (seen) => {
      show('report', { report: o, seen });
      camp = () => again(true);
      onward = () => {
        camp = null;
        grew(go);
      };
    };
    again(false);
  }

  // What js/roadchapter.js needs of us.
  const HELP = {
    play(plan, dress) {
      mine = start(plan, dress);
    },
    // Its screens are on: the shared ones lead back to them from now on.
    here() {
      away = then = onward = null;
      camp = own().resume;
    },
    // What a chapter's own map may show of the career, beside its story: vm.career.
    career() {
      const v = c.view();
      const next = v.chapters.find((q) => q.state === 'open');
      const dare = v.rivalry && v.rivalry.challenge;
      return { packs: v.packs, training: v.training.length, challenge: dare ? { kind: dare.kind, title: dare.title } : null, next: next ? { id: next.id, place: next.place } : null };
    },
    // The shared screens it may open.
    crew: () => show('lineup'),
    packs: () => (c.view().packs ? show(c.view().packs > 1 ? 'packs' : 'pack') : own().resume()),
    train() {
      later = [];
      grew(own().resume);
    },
    rivalry: () => rivalry(),
    travel: (id) => DO.travel({ id }),
    // Somebody your rival took, then on.
    news(signing, go) {
      show('news', { signing });
      onward = go;
    },
    report,
    // What your rival has prepared, before anybody picks a crew. go: on to the match.
    tactic(tactic, go) {
      const again = () => {
        show('tactic', { tactic });
        camp = again;
        onward = go;
      };
      again();
    },
    home: hub,
    // Its saved state is damaged. The rest of the career goes on without it.
    unreadable() {
      hub();
      show('hub', { notice: 'The progress of this chapter could not be read. The rest of your career is fine.' });
    },
    // Something happened that the chapter's own screens cannot tell. true when it was told.
    told() {
      const x = notice();
      const stage = c.exists() && c.view().stage;
      if (x.notice) {
        hub();
        show('hub', x);
      } else if (isOwn() && stage === 'pack') show('pack');
      else if (isOwn() && stage === 'captain') captain();
      else return false;
      return true;
    },
    grew,
    powers,
  };

  // A screen somebody comes back to, with what it shows, on the page it was left on.
  const AGAIN = { album: () => ({ album: c.album(), back: true }), powerAlbum: () => ({ powers: c.powerAlbum(), back: true }), passport: () => ({ passport: c.passport(), back: true }), rivalry: () => ({ rivalry: c.rivalry(), back: true }) };
  const again = (name) => show(name, AGAIN[name] && AGAIN[name]());
  // BACK from the next screen comes to `from` again. at: whose profile that was.
  function aside(from, at) {
    const was = away;
    away = () => {
      if (from === 'report') return camp();
      if (at) profile(at, from, true);
      else again(from);
      away = was;
    };
  }

  // ---------------------------------------------------------------- what the screens ask for
  const DO = {
    start: (q) => {
      if (c.start(q.origin, q.friend)) {
        how = hows[c.rules] = 'ok';
        before = null;
        remember(c.rules);
      }
      hub();
    },
    play: (q) => (isOwn() ? front() : kick(q.coached ? { coached: true } : undefined)),
    // A told chapter's match goes by fx, one of a chapter that runs itself by e and leg.
    replay: (q) => {
      if (!isOwn()) return kick({ fx: q.fx });
      front();
      if (own().on) own().play({ e: q.e, leg: q.leg });
    },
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
      const at = from === 'profile' && (q.who || V().kit.S.extra.profile.card.key);
      if (from !== 'bonds') aside(from, at);
      show('bonds', { key: q.key || null, who: q.who || null });
    },
    title: (q) => {
      c.title(q.key, q.id);
      V().refresh(c.view(), nicks(q.key));
    },
    behave: (q) => {
      c.behave(q.patch);
      V().refresh(c.view(), manner());
    },
    duo: (q) => {
      c.chem.lead(q.key, q.id);
      V().refresh(c.view());
    },
    bonded: () => (then ? grew(then) : rest()),
    lineup: (q) => {
      c.lineup({ gk: q.gk, out: q.out });
      V().refresh(c.view());
    },
    choose: (q) => {
      if (V().screen !== 'pack') return; // a second press: that pack is open already
      const signing = c.choose(q.id, q.pack, q.leaves);
      if (signing && signing.training) grew(rest);
      else if (signing) show('news', { signing });
      else rest();
    },
    theme: (q) => {
      c.theme(q.pack, q.id);
      if (c.view().pack) V().refresh(c.view());
      else rest();
    },
    open: (q) => {
      if (c.open(q.pack)) show('pack');
      else rest();
    },
    drop: (q) => {
      c.drop(q.id);
      V().refresh(c.view());
    },
    // Not this match after all: back to the chapter's own screen.
    leave: () => {
      camp = own().resume;
      rest();
    },
    wear: (q) => {
      c.wear(q.id);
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
      else rest();
    },
    // Every choice of one player's again, one after the other.
    retrain: (q) => {
      if (c.retrain(q.key)) train(q.key);
      else profile(q.key, null, true);
    },
    later: () => {
      later = later.concat(c.view().training);
      if (then) grew(then);
      else rest();
    },
    next: () => {
      const go = onward;
      onward = null;
      if (go) go();
      else if (V().screen === 'news') show('lineup', { fresh: (c.view().signing || { you: {} }).you.key });
      else rest();
    },
    captain: (q) => {
      if (q.how === 'create') FS.Workshop.makeFor((l) => (l ? lead(l) : captain()), c.rules);
      else if (q.how !== 'shelf') lead(null);
      else lead(q.i < won().length ? won()[q.i].id : FS.Legends.store.list[q.i - won().length]);
    },
    back: () => {
      if (V().screen === 'origin' && before) {
        // No new career after all: back to the one they came from.
        use(before);
        before = null;
        if (c.exists()) rest();
        else FS.Workshop.open();
      } else if (onward) DO.next();
      else if (away) {
        const go = away;
        away = null;
        go();
      } else if (c.exists() && V().screen !== 'hub') rest();
      else FS.Workshop.open();
    },
  };
  FS.CareerView.on = (q) => DO[q.a] && DO[q.a](q);

  Road.step = (M, dt) => (own().on ? own() : V()).step(M, dt);
  Road.tap = (x, y) => (own().on ? own() : V()).tap(x, y);
  Road.draw = (ctx) => (own().on ? own() : V()).draw(ctx);
})();
