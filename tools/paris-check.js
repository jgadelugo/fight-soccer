'use strict';
// Headless check of chapter 3 from end to end: the real game, the chapter and the
// preview's host, with a pretend screen. The parts run side by side.
// 1. The whole chapter on ENTER alone, from every home, with reloads on the way.
// 2. The same, losing whatever can be lost, then playing everything again for the stars.
// 3. Every match played for real by the CPU through the game's own loop.
// 4. The look, the atelier, quitting, a repeated full time, damaged and old saves.
// 5. By controller alone, and by touch alone: a stop, its match, the look, the atelier.
// 6. Nothing leaks: the ladder, the Legends shelf, powers, the setup, other matches.
// 7. What the Passport keeps of it: the stamp, the trophies, the nights by name.
//   node tools/paris-check.js
const { fork } = require('child_process');
const { load, ok, same, plain, section, done } = require('./paris-load.js');

const HOST = ['tools/buenosaires-fixture.js', 'tools/paris-fixture.js', 'tools/paris-host.js'];
const KEY = 'fightsoccer.career.v2';
const LEGS = ['chef', 'mime', 'ourlet'];
const game = (search, mem, deaf) => {
  const w = load({ search, mem, deaf, after: HOST });
  w.frames(12);
  return w;
};
const H = (w) => w.ParisHost;
const reload = (w) => game('', w.mem);
const press = (w, key) => {
  w.frames(100); // long enough for anything that switches on
  w.key(key || 'Enter');
  w.frames(2);
};
// Ends the match now, the way it ends by itself.
function finish(w, a, b, pens) {
  const m = w.FS.App.match;
  m.fight = m.magic = null;
  m.score = [a, b];
  m.pens = pens ? { team: 0, n: pens, m: [[1, 1, 0, 1, 0], [1, 0, 1, 0, 0]], t: 0, p: null, res: '' } : null;
  m.penStats = m.stats;
  m.endMatch();
  m.phaseT = 0.05;
  for (let i = 0; i < 40 && w.FS.App.state === 'match'; i++) w.frames(1); // a goal may still be in slow motion
  ok(w.FS.App.state === 'result', 'no full time, but ' + w.FS.App.state);
}
const shelf = (w) => plain(w.FS.Legends.store.list);
const box = (w) => plain(w.FS.Legends.store.powers.map((q) => q.name));
const keysOf = (w) => plain(H(w).save().claimed.filter((k) => k.startsWith('par:')));
const xpOf = (w) => plain(Object.entries(H(w).save().people).map(([k, q]) => [k, q.xp]));
// Plays one match to a given score, then closes the page and opens it again.
function go(w, e, leg, a, b, pens) {
  H(w).kick(e, leg);
  w.frames(3);
  ok(w.FS.App.state === 'match', 'no match for ' + e + ' ' + leg);
  finish(w, a, b, pens);
  const out = plain(H(w).out);
  w = reload(w);
  return { w, out, v: H(w).view() };
}

const PARTS = {
  // ---------------------------------------------------------- ENTER alone
  enter(home) {
    let w = game('?new&home=' + home + (home === 'usa' ? '&custom' : ''), {});
    const before = shelf(w);
    const cfg = plain(w.FS.App.cfg);
    const played = [];
    const screens = new Set();
    let steps = 0;
    while (steps++ < 500 && !w.FS.CareerChapters.par.cleared(H(w).state)) {
      const s = H(w).screen;
      screens.add(s);
      if (s === 'match') {
        const p = H(w).open;
        played.push(p.e + (p.leg && ':' + p.leg));
        finish(w, 3, 1);
        const st = plain(H(w).save());
        for (let i = 0; i < 3; i++) w.FS.Road.finished(w.FS.App.match); // full time comes again
        same(H(w).save(), st, home + ' ' + p.e + ' paid twice');
        w.frames(30);
        if (steps % 2) press(w);
        else w = reload(w); // closing the page on the full-time screen loses nothing
      } else {
        press(w);
        if (H(w).screen !== 'match' && H(w).screen !== 'result' && steps % 3 === 0) {
          const st = plain(H(w).save());
          w = reload(w);
          same(H(w).save(), st, home + ' a reload changed the career');
        }
      }
    }
    same(played, ['train', 'critic', 'rush', 'roof', 'guests', 'duo', 'night:chef', 'night:mime', 'night:ourlet', 'pigeon'], home + ' order of matches');
    const v = H(w).view();
    ok(v.stage === 'cleared' && !!v.champion && v.champion.played === 10, home + ' champion');
    const keys = keysOf(w);
    ok(new Set(keys).size === keys.length && ['par:guests:pass', 'par:night:thread', 'par:night:trophy', 'par:pigeon:title'].every((k) => keys.includes(k)), home + ' rewards ' + keys);
    same(shelf(w), before, home + ' the Legends shelf changed');
    same(w.FS.App.cfg, cfg, home + ' the setup changed');
    ok(box(w).includes('COWBELL') && box(w).includes('THE LAST TRAIN'), home + ' powers in the box: ' + box(w));
    section(home + ': the whole chapter on ENTER alone, through ' + Array.from(screens).join(', '));
  },

  // ------------------------------------------------- losing, then replaying
  losing() {
    let w = game('?new&home=madrid&custom&losing', {});
    let v;
    let out;
    const play = (...a) => ({ w, out, v } = go(w, ...a));
    play('train', '', 0, 2);
    ok(v.at === 1 && !v.cold, 'a lost first match moves on, without help yet');
    play('critic', '', 1, 4);
    ok(v.at === 2 && v.cold, 'two lost in a row: Lulu helps');
    ok(/lights up/.test(JSON.stringify(v.events[2].scene)), 'and says so');
    H(w).kick('rush');
    ok(H(w).open.rules.flair.gain > 1 && H(w).open.rules.flair.wants === 1, 'the help is real');
    finish(w, 2, 0);
    w = reload(w);
    ok(!H(w).view().cold, 'a win ends it');
    play('roof', '', 0, 1);
    H(w).kick('guests');
    same(H(w).open.rules.flair.start, [0, 25], 'the crowd is with whoever won last time');
    finish(w, 1, 1, [2, 4]);
    out = plain(H(w).out);
    ok(out.meeting === true && !out.won && out.pens[1] === 4, 'lost to the rival on penalties');
    w = reload(w);
    ok(H(w).save().meetings.filter((m) => m.ch === 'par').length === 1, 'the career remembers the meeting');
    play('duo', '', 0, 3);
    play('night', 'chef', 0, 1);
    ok(v.at === 6 && v.night.leg === 'mime' && out.next === 'night', 'a lost show: on to the next');
    play('night', 'mime', 0, 1);
    play('night', 'ourlet', 0, 1);
    ok(v.at === 7 && v.night.over && !v.night.won && v.atelier.open, 'a lost night still ends at the atelier');
    ok(keysOf(w).includes('par:night:thread') && !keysOf(w).includes('par:night:trophy'), 'the thread, not the hanger: ' + keysOf(w));
    play('pigeon', '', 0, 1);
    ok(v.at === 7 && v.events[7].retry && !/Gérard/.test(v.events[7].help), 'one lost to Lady Pigeon');
    play('pigeon', '', 0, 1);
    ok(/Gérard/.test(v.events[7].help), 'help after two');
    H(w).kick('pigeon');
    ok(H(w).open.difficulty === 'easy' && H(w).open.rules.boss.warn > 1.8, 'and it is real');
    finish(w, 0, 1);
    w = reload(w);
    play('pigeon', '', 0, 1);
    H(w).kick('pigeon');
    ok(H(w).open.difficulty === 'beginner' && !!w.FS.App.match, 'and more of it after four');
    finish(w, 1, 0);
    w = reload(w);
    v = H(w).view();
    ok(v.stage === 'cleared' && keysOf(w).includes('par:pigeon:title'), 'Lady Pigeon was beaten');
    ok(!v.events[7].help, 'no help in a replay');
    const record = plain(v.champion.record);
    let were = null;
    for (let round = 0; round < 2; round++) {
      for (const e of ['train', 'critic', 'rush', 'roof', 'guests', 'duo', 'pigeon']) play(e, '', 2, 0);
      for (const l of LEGS) play('night', l, 2, 0);
      if (!round) ok(['par:night:trophy', 'par:guests:pass'].every((k) => keysOf(w).includes(k)), 'a replayed win pays what was missed');
      else same(keysOf(w), were, 'prizes farmed');
      were = keysOf(w);
      const xp = xpOf(w);
      play('train', '', 2, 0);
      same(xpOf(w), xp, 'XP farmed');
    }
    same(H(w).view().champion.record, record, 'replays changed the rivalry');
    ok(H(w).view().events.every((e) => e.stars[0].got) && H(w).view().events[6].stars[1].got, 'the replayed wins count for the stars');
    section('losing everything that can be lost, then replaying for the rest');
  },

  // --------------------------------------------------- every match for real
  real(home) {
    const w = game('?new&auto&at=8&home=' + home + (home === 'mine' ? '&custom' : ''), {});
    ok(H(w).view().stage === 'cleared', 'the shortcut stopped at ' + H(w).state.at);
    const scores = [];
    for (const e of w.FS.CareerChapters.par.EVENTS.map((q) => q.e)) {
      for (const leg of e === 'night' ? LEGS : ['']) {
        H(w).kick(e, leg);
        const m = w.FS.App.match;
        ok(w.FS.App.state === 'match' && !!m.career, home + ' ' + e + ' did not start');
        for (let i = 0; i < 30 * 700 && w.FS.App.state === 'match'; i++) w.frames(1);
        ok(w.FS.App.state === 'result', home + ' ' + e + ' ' + leg + ' never ended');
        const o = H(w).out;
        ok(!!o && o.e === e && o.leg === leg && (m.score[0] !== m.score[1] || !!m.pens), home + ' ' + e + ' has no outcome');
        ok(m.players.every((p) => [p.x, p.y, p.z].every(Number.isFinite)), home + ' ' + e + ' NaN');
        scores.push(m.score.join('-'));
        w.frames(30);
      }
    }
    section(home + ': every match played for real, ' + scores.join(' '));
  },

  // ------------------------------------------------------ choices, odd exits
  odd() {
    let w = game('?new&at=1', {});
    H(w).skip(H(w).career);
    w = reload(w);
    ok(H(w).view().at === 2 && H(w).view().look.id === 'feet', 'a look chosen is kept');
    for (const id of ['boot', 'heart', 'nonsense', undefined]) w.FS.ParisView.on({ a: 'dress', id, to: 'map' });
    w = reload(w);
    ok(H(w).view().look.id === 'heart', 'the last good choice stands');
    H(w).kick('rush');
    ok(H(w).open.rules.flair.look === 'heart', 'and plays');
    w.frames(200);
    const st = plain(H(w).state);
    w.FS.App.quitMatch();
    ok(H(w).screen === 'map', 'quitting goes to the map, not ' + H(w).screen);
    same(H(w).state, st, 'quitting counted');
    H(w).kick('rush');
    w = reload(w);
    same(H(w).state, st, 'closing the page counted');

    // The atelier, by hand, on a box that is full.
    w = game('?new&at=7', {});
    const L = w.FS.Legends;
    const many = Array.from({ length: 45 }, (_, i) => ({ act: 'dash', fx: 'push', size: 1, cost: 'none', name: 'OLD ' + i, shout: '', color: '#ffffff', icon: '⚡', by: 'You' }));
    const had = box(w);
    for (const q of many.slice(0, 38)) L.keepPower(q);
    L.save();
    const kept = box(w);
    ok(had.every((n) => kept.includes(n)) && kept.length === 40, 'a full box: ' + kept.length);
    const captain = plain(H(w).save().captain);
    w.FS.ParisView.on({ a: 'sew', cloth: 'own', cut: 9, wear: true, to: 'atelier' });
    ok(!H(w).view().atelier.sewn, 'a cut that is not there');
    w.FS.ParisView.on({ a: 'sew', cloth: 'bell', cut: 0, wear: true, to: 'atelier' });
    ok(H(w).screen === 'atelier', 'and the atelier stays open, not ' + H(w).screen);
    const made = H(w).view().atelier.sewn;
    ok(!!made && box(w)[0] === made.name && kept.every((n) => box(w).includes(n)), 'a new power, and none of the old ones gone: ' + box(w).length);
    w.FS.ParisView.on({ a: 'sew', cloth: 'rival', cut: 1, wear: true, to: 'atelier' });
    same(H(w).view().atelier.sewn.name, made.name, 'only once');
    w = reload(w);
    ok(kept.every((n) => box(w).includes(n)) && box(w).includes(made.name), 'all of it after a reload');
    H(w).kick('pigeon');
    same(H(w).open.sides[0].captain.power.name, made.name, 'worn tonight');
    ok(w.FS.App.match.players.find((p) => p.team === 0 && p.look.legend).look.sig.name === made.name, 'on the pitch too');
    w.FS.App.quitMatch();
    same(H(w).save().captain, captain, 'the captain kept their own');
    w.FS.ParisView.on({ a: 'wear', on: false, to: 'atelier' });
    H(w).kick('pigeon');
    ok(H(w).open.sides[0].captain.power.name !== made.name, 'taken off again');
    H(w).kick('train');

    // Saves that cannot be written, are damaged or are older.
    w = game('?new', {}, true);
    ok(H(w).screen === 'map' && H(w).view().saved === false, 'a browser that will not save');
    H(w).kick('train');
    finish(w, 1, 0);
    ok(H(w).view().at === 1, 'no storage: the career should last until the page closes');
    const mem = game('?new&at=3', {}).mem;
    const o = JSON.parse(mem[KEY]);
    o.chapters.par.state.at = 8; // finished, it says, without the matches
    w = game('', { [KEY]: JSON.stringify(o) });
    ok(!H(w).view() || H(w).view().at === 0, 'a forged chapter was believed');
    w = game('', { [KEY]: '{"v":2' });
    ok(H(w).screen === 'map' && H(w).view().at === 0, 'a broken save');
    // A career from before Paris: Buenos Aires is won and nothing says `par`.
    const old = JSON.parse(game('?new', {}).mem[KEY]);
    old.chapter = 'bue';
    delete old.chapters.par;
    const store = { [KEY]: JSON.stringify(old) };
    const f = require('./headless.js')({ store }).FS;
    const c = f.Career.create();
    ok(c.load() === 'ok' && c.view().chapter.id === 'bue', 'an older career loads where it was');
    ok(c.travel('par') && c.own.view('par').at === 0, 'and goes on to Paris');
    // One that has not won Buenos Aires.
    const early = JSON.parse(JSON.stringify(old));
    early.chapters.bue = { state: null };
    const c2 = require('./headless.js')({ store: { [KEY]: JSON.stringify(early) } }).FS.Career.create();
    ok(c2.load() !== 'ok' || !c2.travel('par'), 'Paris was open before Buenos Aires was won');
    section('the look, the atelier, quitting, no storage, damaged and older saves');
  },

  // -------------------------------------------------- controller, and touch
  hands() {
    const w = game('?new', {});
    const V = w.FS.ParisView;
    const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    const b = (n) => {
      w.frames(100);
      pad.buttons[n].pressed = true;
      w.frames(2);
      pad.buttons[n].pressed = false;
      w.frames(4);
    };
    const [A, B, LEFT, RIGHT] = [0, 1, 14, 15];
    const at = () => H(w).screen;
    const on = () => (V.items().find((i) => i.on) || {}).id;
    w.navigator.getGamepads = () => [pad, null, null, null];
    b(A);
    ok(at() === 'event', 'pad: a stop opens, not ' + at());
    b(B);
    ok(at() === 'map', 'pad: B goes back, not to ' + at());
    const was = on();
    b(LEFT);
    b(RIGHT);
    ok(at() === 'map' && !!was, 'pad: walking about the map');
    V.on({ a: 'open', e: 'train' });
    b(A);
    ok(at() === 'match', 'pad: A plays, not ' + at());
    const m = w.FS.App.match;
    for (let i = 0; i < 400 && m.phase !== 'play'; i++) w.frames(1);
    const me = m.seats[0].ctrl;
    const x = me.x;
    pad.axes[0] = -1;
    w.frames(12);
    pad.axes[0] = 0;
    ok(me.x < x - 5, 'pad: the stick moves your player');
    finish(w, 2, 1);
    for (let i = 0; i < 24 && at() !== 'look'; i++) b(A); // a new bond may be celebrated on the way
    ok(at() === 'look', 'pad: on to the look, not ' + at());
    b(RIGHT);
    b(A);
    ok(at() === 'map' && !!H(w).view().look.id, 'pad: a look chosen');
    w.navigator.getGamepads = () => [null, null, null, null];

    // Touch: only taps on what is drawn.
    const tap = (id) => {
      w.frames(100);
      const i = V.items().find((q) => q.id === id || q.id.startsWith(id));
      if (!ok(!!i, 'touch: nothing called ' + id + ' on ' + at())) return;
      ok(i.w >= 44 && i.h >= 44, 'touch: ' + i.id + ' is too small for a finger');
      w.tap(i.x + i.w / 2, i.y + i.h / 2);
      w.frames(4);
    };
    tap('stop:critic');
    ok(at() === 'event', 'touch: a stop opens');
    tap('play');
    ok(at() === 'match', 'touch: play');
    finish(w, 2, 1);
    w.frames(100);
    for (let i = 0; i < 4 && at() === 'result'; i++) press(w); // the full-time buttons are the game's own
    ok(at() === 'paper', 'touch: the broadcast, not ' + at());
    tap('next');
    if (at() === 'paper') tap('next');
    const t = game('?new&at=7', {});
    const TV = t.FS.ParisView;
    const finger = (id) => {
      t.frames(100);
      const i = TV.items().find((q) => q.id.startsWith(id));
      if (ok(!!i, 'touch: nothing called ' + id + ' on ' + H(t).screen + ' of ' + TV.items().map((q) => q.id))) t.tap(i.x + i.w / 2, i.y + i.h / 2);
      t.frames(4);
    };
    for (const id of ['atelier', 'cloth:bell', 'cut:0', 'tonight']) finger(id);
    ok(!!H(t).view().atelier.sewn, 'touch: sewn');
    section('a controller alone, and fingers alone');
  },

  // ----------------------------------------------------------- the Passport
  passport() {
    let w = game('?new&at=6&duos', {});
    const stamp = () => plain(H(w).career.passport()).stamps.find((q) => q.id === 'par');
    ok(stamp().state === 'visited' && stamp().done === 6 && !stamp().won, 'on the way: ' + JSON.stringify(stamp()));
    for (const leg of LEGS) w = go(w, 'night', leg, 3, 1).w;
    w = go(w, 'pigeon', '', 1, 2).w;
    ok(stamp().state === 'visited', 'a lost finale wins no city');
    w = go(w, 'pigeon', '', 2, 1).w;
    const p = plain(H(w).career.passport());
    const q = stamp();
    ok(q.state === 'won' && q.done === 8 && q.of === 8 && q.stars.max === 24 && q.match.title === 'LADY PIGEON', 'the stamp: ' + JSON.stringify(q));
    same(q.trophies.map((t) => t.name), H(w).view().trophies.map((t) => t.name), 'its trophies are the chapter’s');
    same(p.trophies.filter((t) => t.chapter === 'par').map((t) => t.kind).filter((k) => k !== 'feat').sort(), ['boss', 'cup', 'title', 'trophy'], 'the trophy room');
    ok(p.trophies.some((t) => t.id === 'par-title' && /Lady Pigeon/.test(t.how)) && p.trophies.some((t) => t.kind === 'cup' && t.id === 'par-hanger' && /Mme Ourlet/.test(t.how)), 'and how they were won');
    // Three titles and two cups are more than one shelf: the titles come first.
    w.FS.Road.open();
    w.FS.CareerView.on({ a: 'go', to: 'passport' });
    w.frames(60);
    const page = w.FS.CareerView.items().find((i) => i.id === 'tab:trophies');
    w.tap(page.x + page.w / 2, page.y + page.h / 2);
    w.frames(60);
    const names = w.FS.CareerView.items().map((i) => i.label);
    for (const t of p.trophies.filter((q) => q.kind === 'title')) ok(names.includes(t.name), t.name + ' is not on the first shelf: ' + names);
    // Three shows in one night are three memories, each by its own name.
    const shows = H(w).save().past.matches.filter((m) => m.ch === 'par' && m.fx.startsWith('night-'));
    same(shows.map((m) => m.t), ['BUTTERFINGERS', 'THE FOURTH WALL', 'FINAL FITTING'].slice(0, shows.length), 'the shows by name');
    ok(shows.length === 3, 'all of them kept');
    ok(!/undefined|null|NaN/.test(p.timeline.map((m) => m.title + m.text).join() + p.trophies.map((t) => t.name + t.text + t.how).join()), 'words for all of it');
    section('what the Passport keeps of Paris');
  },

  // -------------------------------------------------------------- no leaks
  leaks() {
    const w = game('?new&at=7', {});
    const FS = w.FS;
    const all = () => plain({ s: FS.STARS, t: FS.TEAMS, d: FS.DIFF, r: Array.from(FS.Rivals), b: FS.Ladder.BOSSES, o: FS.Career.ORIGINS, i: FS.ITEMS, v: FS.VENUES, c: FS.ParisCast.PEOPLE, m: FS.ParisFlair.MOVES });
    const was = all();
    const names = Object.getOwnPropertyNames(FS.Match.prototype);
    const proto = names.map((k) => FS.Match.prototype[k]);
    for (const [e, leg] of [['pigeon', ''], ['night', 'chef'], ['night', 'mime'], ['roof', ''], ['rush', '']]) {
      H(w).kick(e, leg);
      ok(FS.App.match.boss === '', 'the chapter’s Lady Pigeon is the ladder’s');
      w.frames(60 * 30);
      if (FS.App.state === 'match') finish(w, 2, 1);
      w.frames(5);
    }
    same(all(), was, 'shared data changed');
    ok(names.every((k, i) => FS.Match.prototype[k] === proto[i]), 'the match engine was changed for everybody');
    ok(!FS.legendStars[0] && !FS.legendStars[1], 'a Legend was left behind');
    same([FS.Legends.store.beaten, FS.Legends.store.accs, FS.Legends.store.streak], [[], [], 0], 'Lady Pigeon paid the ladder’s prizes');
    ok(!box(w).includes('BREADCRUMBS'), 'nor her breadcrumbs');
    FS.App.toTitle();
    FS.App.cfg.stars = 0;
    FS.App.startMatch();
    const m = FS.App.match;
    ok(!m.par && !m.paint && !m.career && !m.stars && Object.keys(m).every((k) => typeof m[k] !== 'function'), 'an ordinary match has something of the chapter in it');
    section('nothing leaks into the rest of the game');
  },
};

const [, , part, arg] = process.argv;
if (part) {
  PARTS[part](arg);
  if (process.exitCode === undefined) done('');
} else {
  const { HOMES } = require('./paris-fixture.js')(load().FS);
  const jobs = HOMES.concat('mine').map((h) => ['enter', h]).concat([['losing'], ['odd'], ['hands'], ['passport'], ['leaks']], ['barcelona', 'mine', 'usa', 'turin'].map((h) => ['real', h]));
  let next = 0;
  let failed = 0;
  let left = jobs.length;
  const run = () => {
    const job = jobs[next++];
    if (!job) return;
    const p = fork(__filename, job, { silent: true });
    let said = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (said += d));
    p.on('close', (code) => {
      if (code) failed++;
      console.log(said.trim() + (code ? '\n  ^ in: ' + job.join(' ') : ''));
      if (!--left) {
        console.log(failed ? failed + ' PARTS FAILED' : 'chapter 3 holds together');
        process.exitCode = failed ? 1 : 0;
      } else run();
    });
  };
  for (let i = 0; i < 10; i++) run();
}
