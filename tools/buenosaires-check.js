'use strict';
// Headless check of chapter 2 from end to end: the real game, the chapter and the
// dev host, with a pretend screen.
// 1. The whole chapter on ENTER alone, from each home, with a reload after every screen.
// 2. The same, losing whatever can be lost, then playing everything again for the stars.
// 3. Every fixture played for real by the CPU through the game's own loop.
// 4. Quitting, a repeated full time, a save that is refused.
// 5. Nothing leaks: the career, the ladder, the Legends shelf, the setup, other matches.
//   node tools/buenosaires-check.js
const { load, ok, same, plain, section, done } = require('./buenosaires-load.js');

const HOST = ['tools/buenosaires-fixture.js', 'tools/buenosaires-host.js'];
const KEY = 'fightsoccer.career.v2';
const game = (search, mem, deaf) => {
  const w = load({ search, mem, deaf, after: HOST });
  w.frames(12);
  return w;
};
const H = (w) => w.BueHost;
const reload = (w) => game('', w.mem);
const enter = (w) => {
  w.frames(100); // long enough for anything that spins in
  w.key('Enter');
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
  w.frames(3);
  ok(w.FS.App.state === 'result', 'no full time, but ' + w.FS.App.state);
}
const NEVER = ['fightsoccer.career.v1'];
const shelf = (w) => plain(w.FS.Legends.store.list);
// What the real career has kept.
const keysOf = (w) => H(w).save().claimed.filter((k) => k.startsWith('bue:'));
const xpOf = (w) => {
  const q = H(w).save().people;
  return Object.keys(q).map((k) => [k, q[k].xp]);
};
const crewOf = (w) => {
  const t = H(w).save().team;
  return [t.gk].concat(t.out, t.bench);
};

// ------------------------------------------------------------ 1. ENTER alone
for (const home of ['barcelona', 'madrid', 'brazil', 'argentina', 'usa', 'mine']) {
  let w = game('?new&home=' + home, {});
  const before = shelf(w);
  const cfg = plain(w.FS.App.cfg);
  let steps = 0;
  const played = [];
  while (steps++ < 400 && !w.FS.CareerChapters.bue.cleared(H(w).state)) {
    const s = H(w).screen;
    if (s === 'match') {
      const p = H(w).open;
      played.push(p.e + (p.leg && ':' + p.leg));
      finish(w, 3, 1);
      const st = plain(H(w).save());
      for (let i = 0; i < 3; i++) w.FS.Road.finished(w.FS.App.match); // full time comes again
      same(H(w).save(), st, home + ' ' + p.e + ' paid twice');
      w.frames(30);
      if (steps % 2) enter(w);
      else w = reload(w); // closing the page on the full-time screen loses nothing
    } else {
      const o = H(w).view().offer;
      ok(!o || /^You won/.test(o.line), home + ' a won signing starts: ' + (o && o.line));
      enter(w);
      if (H(w).screen !== 'match' && H(w).screen !== 'result' && steps % 3 === 0) {
        const st = plain(H(w).save());
        w = reload(w);
        same(H(w).save(), st, home + ' a reload changed the career');
      }
    }
  }
  same(played, ['dirt', 'enforcers', 'scout', 'uninvited', 'short', 'cup:semi', 'cup:final', 'revenge', 'moo'], home + ' order of matches');
  const v = H(w).view();
  ok(v.stage === 'cleared' && v.champion && v.champion.record.w === 3 + (0) && v.champion.record.l === 1, home + ' champion ' + JSON.stringify(v.champion && v.champion.record));
  const keys = plain(keysOf(w));
  ok(new Set(keys).size === keys.length && ['bue:scout:sign', 'bue:cup:trophy', 'bue:revenge:page', 'bue:moo:power', 'bue:moo:title'].every((k) => keys.includes(k)), home + ' rewards ' + keys);
  same(shelf(w), before, home + ' the Legends shelf changed');
  same(w.FS.App.cfg, cfg, home + ' the setup changed');
  for (const k of NEVER) same(w.mem[k], null, home + ' wrote ' + k);
}
section('the whole chapter on ENTER alone, from every home, reloading on the way');

// --------------------------------------------------- 2. losing, then replaying
{
  let w = game('?new&home=madrid&custom', {});
  let said = '';
  const go = (e, leg, a, b, pens) => {
    H(w).kick(e, leg);
    w.frames(3);
    ok(w.FS.App.state === 'match', 'no match for ' + e);
    finish(w, a, b, pens);
    said = JSON.stringify(H(w).out);
    w = reload(w);
    return H(w).view();
  };
  let v = go('dirt', '', 0, 2);
  ok(v.at === 1, 'a lost first match should move on');
  go('enforcers', '', 1, 4);
  v = go('scout', '', 0, 1);
  ok(v.stage === 'offer' && v.offer.cards.length === 1 && v.offer.cards[0].id !== v.offer.target, 'a lost scout match offers somebody else');
  ok(/^You lost/.test(v.offer.line), 'a lost signing starts: ' + v.offer.line);
  const card = v.offer.cards[0].id;
  w = reload(w);
  same(H(w).view().offer.cards[0].id, card, 'the offer was rerolled');
  // Your rival signs that very star first: another one takes the place, never the scout's man.
  {
    const mem = Object.assign({}, w.mem);
    const o = JSON.parse(mem[KEY]);
    const text = JSON.stringify(o);
    const was = plain(H(w).save()).rival.out[0];
    for (const k of Object.keys(mem)) if (typeof mem[k] === 'string') mem[k] = mem[k].split('"' + card + '"').join('"@"').split('"' + was + '"').join('"' + card + '"').split('"@"').join('"' + card + '"');
    ok(text !== mem[KEY], 'the rival did not change');
    const r = game('', mem);
    const now = H(r).view();
    ok(plain(H(r).save()).rival.out.includes(card), 'the rival has not signed ' + card);
    ok(now.offer && now.offer.cards.length === 1 && now.offer.cards[0].id !== card && now.offer.cards[0].id !== now.offer.target, 'your rival signed ' + card + ': offered ' + (now.offer && now.offer.cards.map((c) => c.id)) + ', their man is ' + (now.offer && now.offer.target));
  }
  w.FS.BueView.on({ a: 'sign', id: card });
  ok(crewOf(w).includes(card), 'the signing did not join');
  w = reload(w);
  ok(crewOf(w).includes(card) && H(w).view().at === 3, 'the signing was forgotten');
  go('uninvited', '', 1, 1, [2, 4]);
  go('short', '', 0, 3);
  v = go('cup', 'semi', 0, 1);
  ok(v.at === 5 && v.cup.leg === 'semi' && v.cup.lost === 1, 'a lost semifinal should wait');
  ok(!/thrown out/.test(said), 'thrown out a match too early');
  v = go('cup', 'semi', 0, 1);
  ok(v.cup.leg === 'final' && v.cup.bye, 'two lost semifinals should let you through');
  ok(/thrown out/.test(said) && /FIFTH COUSIN/.test(said), 'nobody says why you are through: ' + said);
  v = go('cup', 'final', 1, 2);
  ok(v.at === 6 && v.cup.leg === 'over' && !v.cup.won, 'runners-up should move on');
  ok(!keysOf(w).includes('bue:cup:trophy'), 'runners-up got the cup');
  v = go('revenge', '', 0, 1);
  ok(!keysOf(w).includes('bue:revenge:page'), 'a lost revenge paid');
  go('moo', '', 0, 1);
  v = go('moo', '', 0, 1);
  ok(v.at === 7 && v.events[7].help, 'no help after two losses');
  H(w).kick('moo', '');
  ok(H(w).open.difficulty === 'easy', 'the help is not real');
  finish(w, 0, 1);
  go('moo', '', 0, 1);
  w = reload(w); // closing the page keeps the help, and does not add to it
  ok(/cake/.test(H(w).view().events[7].help), 'four losses are forgotten after a reload');
  H(w).kick('moo', '');
  ok(H(w).open.difficulty === 'beginner' && !!w.FS.App.match, 'no more of it after four');
  finish(w, 1, 0);
  w = reload(w);
  v = H(w).view();
  ok(v.stage === 'cleared' && keysOf(w).includes('bue:moo:power'), 'Big Moo was beaten');
  ok(!/sock/i.test(JSON.stringify(v.events[7].scene)), 'the sock is still in for a replay');
  const l = v.champion.record;
  // Everything again, for what was missed. Prizes once, the record left alone.
  let keysWere = null;
  for (let round = 0; round < 2; round++) {
    for (const q of ['dirt', 'enforcers', 'uninvited', 'short', 'revenge', 'moo', 'scout']) v = go(q, '', 2, 0);
    go('cup', 'semi', 2, 0);
    v = go('cup', 'final', 2, 0);
    if (!round) ok(['bue:cup:trophy', 'bue:revenge:page'].every((k) => keysOf(w).includes(k)), 'a replayed win should pay what was missed');
    else same(keysOf(w), keysWere, 'prizes farmed');
    keysWere = plain(keysOf(w));
    const xp = plain(xpOf(w));
    go('dirt', '', 2, 0);
    same(xpOf(w), xp, 'XP farmed');
  }
  same(H(w).view().champion.record, l, 'replays changed the rivalry');
  ok(H(w).view().events.every((e) => e.stars[0].got), 'the wins on replay did not count for the stars');
}
section('losing everything that can be lost, then replaying for the rest');

// ---------------------------------------------------- 3. every match for real
{
  const LEGS = { cup: ['semi', 'final'] };
  const homes = ['barcelona', 'argentina'];
  for (const home of homes) {
    const w = game('?new&auto&at=8&home=' + home + (home === 'argentina' ? '&custom' : ''), {});
    ok(H(w).view().stage === 'cleared', 'the shortcut stopped at ' + H(w).state.at);
    for (const e of w.FS.CareerChapters.bue.EVENTS.map((q) => q.e)) {
      for (const leg of LEGS[e] || ['']) {
        H(w).kick(e, leg);
        const m = w.FS.App.match;
        ok(w.FS.App.state === 'match' && !!m.career, home + ' ' + e + ' did not start');
        for (let i = 0; i < 30 * 700 && w.FS.App.state === 'match'; i++) w.frames(1);
        ok(w.FS.App.state === 'result', home + ' ' + e + ' ' + leg + ' never ended');
        const o = H(w).out;
        ok(!!o && o.e === e && o.leg === leg && (m.score[0] !== m.score[1] || !!m.pens), home + ' ' + e + ' has no outcome');
        ok(m.players.every((p) => [p.x, p.y, p.z].every(Number.isFinite)), home + ' ' + e + ' NaN');
        w.frames(30);
      }
    }
  }
}
section('every match played for real, through the game’s own loop');

// ------------------------------------------------------------- 4. odd exits
{
  let w = game('?new', {});
  H(w).kick('dirt');
  w.frames(200);
  const st = plain(H(w).state);
  w.FS.App.quitMatch();
  ok(H(w).screen === 'map', 'quitting goes to the map, not ' + H(w).screen);
  same(H(w).state, st, 'quitting counted');
  H(w).kick('dirt');
  w = reload(w);
  same(H(w).state, st, 'closing the page counted');
  w = game('?new', {}, true);
  ok(H(w).screen === 'map' && H(w).view().saved === false, 'a browser that will not save');
  H(w).kick('dirt');
  finish(w, 1, 0);
  ok(H(w).view().at === 1, 'no storage: the career should last until the page closes');
  const mem = game('?new&at=3', {}).mem;
  const o = JSON.parse(mem[KEY]);
  o.chapters.bue.state.at = 8; // finished, it says, without the matches
  w = game('', { [KEY]: JSON.stringify(o) });
  ok(!H(w).view() || H(w).view().at === 0, 'a forged chapter was believed');
  w = game('', { [KEY]: '{"v":2' });
  ok(H(w).screen === 'map' && H(w).view().at === 0, 'a broken save');
}
section('quitting, closing the page, no storage, a broken save');

// -------------------------------------------------------------- 5. no leaks
{
  const w = game('?new&at=7', {});
  const FS = w.FS;
  const was = plain({ s: FS.STARS, t: FS.TEAMS, d: FS.DIFF, r: Array.from(FS.Rivals), b: FS.Ladder.BOSSES, o: FS.Career.ORIGINS, i: FS.ITEMS, v: FS.VENUES });
  const proto = Object.getOwnPropertyNames(FS.Match.prototype).map((k) => FS.Match.prototype[k]);
  H(w).kick('moo');
  const moo = FS.App.match;
  w.frames(60 * 30);
  finish(w, 2, 1);
  same({ s: FS.STARS, t: FS.TEAMS, d: FS.DIFF, r: Array.from(FS.Rivals), b: FS.Ladder.BOSSES, o: FS.Career.ORIGINS, i: FS.ITEMS, v: FS.VENUES }, was, 'shared data changed');
  ok(Object.getOwnPropertyNames(FS.Match.prototype).every((k, i) => FS.Match.prototype[k] === proto[i]), 'the match engine was changed for everybody');
  ok(!FS.legendStars[0] && !FS.legendStars[1], 'a Legend was left behind');
  same([FS.Legends.store.beaten, FS.Legends.store.accs, FS.Legends.store.powers.map((q) => q.name), FS.Legends.store.streak], [[], [], ['COWBELL'], 0], 'Big Moo paid the ladder’s prizes');
  ok(moo.boss === '', 'the chapter’s Big Moo is the ladder’s');
  FS.App.toTitle();
  FS.App.cfg.stars = 0;
  FS.App.startMatch();
  const m = FS.App.match;
  ok(!m.bue && !m.career && !m.stars && Object.keys(m).every((k) => typeof m[k] !== 'function'), 'an ordinary match has something of the chapter in it');
}
section('nothing leaks into the rest of the game');
done('chapter 2 holds together');
