'use strict';
// The career's history: node tools/passportcheck.js   (exit code 0 when all is well)
// Fresh and old careers, completed chapters, custom captains, people who leave, replays,
// side matches, the same result twice, two tabs, storage that fails, backup codes, damage,
// a chapter nobody has written yet, chemistry, and long careers with the size of their saves.
// docs/legends/career-passport.md. The screens are checked by passportviewcheck.js and
// legacyviewcheck.js.
const kit = require('./passportkit.js');
const shape = require('./careershape.js');

let bad = 0;
let done = 0;
function ok(what, yes, more) {
  done++;
  if (yes) return;
  bad++;
  console.log('  FAIL ' + what + (more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 400)));
}
const same = (what, a, b) => ok(what, JSON.stringify(a) === JSON.stringify(b), [a, b]);
const section = (s) => console.log((bad ? 'FAIL ' : 'ok   ') + s);
const copy = (o) => JSON.parse(JSON.stringify(o));
const { KEY, OLD } = kit;
// Everything a career can show, held against the shapes. Returns the Passport.
function shown(p, tag) {
  const v = p.c.passport();
  ok(tag + ': the Passport has its shape', !shape.passport(v).length, shape.passport(v));
  ok(tag + ': the rivalry has its shape', !shape.rivalry(p.c.rivalry()).length, shape.rivalry(p.c.rivalry()));
  for (const q of v.people) {
    const one = p.c.profile(q.key);
    const wrong = one ? shape.profile(one).concat(one.legacy ? [] : ['no legacy']) : ['no profile'];
    ok(tag + ': the profile of ' + q.key + ' has its shape', !wrong.length, wrong);
  }
  const ids = v.timeline.map((m) => m.id);
  ok(tag + ': nothing is told twice', new Set(ids).size === ids.length, ids.filter((id, i) => ids.indexOf(id) !== i));
  const cups = v.trophies.map((m) => m.id);
  ok(tag + ': no trophy stands there twice', new Set(cups).size === cups.length, cups);
  // Dated things are in order.
  const raw = p.raw().past;
  ok(tag + ': bounded', raw.matches.length <= p.FS.CareerHistory.MATCHES && raw.miles.length <= p.FS.CareerHistory.MILES && raw.captains.length <= p.FS.CareerHistory.CAPTAINS && raw.last.length <= 8);
  return v;
}
const start = (o, origin) => {
  const p = kit.player({}, o);
  p.start(origin || 'brazil');
  return p;
};
const past = (p) => p.raw().past;

// ------------------------------------------------------------ 1. a new career
{
  const p = kit.player(kit.store('fresh'));
  const v = shown(p, 'fresh');
  ok('a new career has played nothing', v.totals.games === 0 && !v.trophies.length && !v.records.length && v.old === '' && v.unknown === '', v.totals);
  ok('and begins with a stamp', v.timeline.length === 1 && v.stamps[0].state === 'visited' && v.stamps.slice(1).every((s) => s.state === 'ahead'), v.timeline);
  // The first match, told in full.
  const q = start({ seed: 5 });
  const got = q.next({ goals: [[1, 'bala', null, 12], [0, 'tarzan', 'captain', 40], [0, 'becks', null, 85]], saves: { loco: 5 } });
  ok('two milestones at most, the biggest first', got.milestones.length === 2 && got.milestones[0].id === 'derby', got.milestones);
  const w = shown(q, 'first');
  const m = w.timeline.find((e) => e.match).match;
  same('the score', m.score, [2, 1]);
  ok('who scored, who decided it, who saved', m.goals.map((g) => g.key).join() === 'tarzan,becks' && m.goals[0].assist !== '' && m.winner.key === 'becks' && m.keeper.key === 'loco' && m.keeper.saves === 5, m);
  ok('the totals are the career\'s own', w.totals.games === 1 && w.totals.goals === 2 && w.totals.saves === 5 && w.totals.assists === 1 && !w.blank.length && !v.blank.length, w.totals);
  ok('the first goal is somebody\'s', past(q).miles.find((e) => e.id === 'goal').w === 'tarzan');
}
section('a new career, and its first match');

// ------------------------------------------------------------ 2. nothing is counted twice
{
  const p = start({ seed: 9 });
  p.story(2, { won: true });
  const plan = p.c.begin();
  const r = p.result(plan, { won: true });
  ok('a result counts', !!p.c.finish(r));
  const text = p.mem[KEY];
  for (let i = 0; i < 4; i++) ok('the same result again does not', p.c.finish(copy(r)) === null && p.mem[KEY] === text);
  // After a reload, and in a tab that never had it open.
  const again = kit.player(p.mem);
  ok('nor after a reload', again.c.finish(copy(r)) === null && p.mem[KEY] === text);
  // The recorder by itself: called again for a match it has had.
  const H = p.FS.CareerHistory;
  const a = p.raw();
  const b = copy(a);
  const same2 = H.track(copy(a), b, { attempt: plan.attempt, r, keys: ['loco', 'captain', 'tarzan', 'becks'], replay: false, ch: 'rio', fx: 'x', title: 'X', kind: 'local', foe: 'X', captain: 'X' });
  ok('and the history itself refuses it', same2.length === 0 && JSON.stringify(b.past) === JSON.stringify(a.past));
  // Left before the end: nothing happened.
  const before = p.mem[KEY];
  p.tidy();
  const tidy = JSON.stringify(past(p).matches);
  const plan2 = p.c.begin();
  p.c.quit(plan2.attempt);
  ok('a match that was left is no match', p.c.finish(p.result(plan2)) === null && JSON.stringify(past(p).matches) === tidy && !!before);
}
{
  // A replay: in the appearances, as before, and nowhere else.
  const p = kit.player(kit.store('done'));
  for (const won of [true, false]) {
    p.tidy();
    const was = past(p);
    const v = p.c.passport();
    const rec = p.c.rivalry().record;
    ok('a replay is played', !!p.replay({ won, pens: false }));
    const now = past(p);
    same('a replay moves no sums', now.sums, was.sums);
    const did = (q) => Object.keys(q.theirs).sort().map((k) => [k, q.theirs[k].p, q.theirs[k].g, q.theirs[k].win]);
    same('nor anybody\'s derby numbers', did(now), did(was));
    same('nor the record', p.c.rivalry().record, rec);
    ok('nor the trophies', p.c.passport().trophies.filter((q) => q.kind !== 'feat').length === v.trophies.filter((q) => q.kind !== 'feat').length);
  }
}
{
  // Two tabs. The one left behind loses, and the winner has it once.
  const p = start({ seed: 14 });
  p.story(1);
  const b = kit.player(p.mem, { seed: 2 });
  const planA = (p.tidy(), p.c.begin());
  const planB = b.c.begin();
  const first = p.c.finish(p.result(planA, { won: true }));
  const text = p.mem[KEY];
  const second = planB ? b.c.finish(b.result(planB, { won: true })) : null;
  ok('the first tab counts, the second does not', !!first && !second && p.mem[KEY] === text);
  b.c.sync();
  same('and both tell the same story', b.c.passport().timeline, kit.player(p.mem).c.passport().timeline);
  ok('two tabs keep playing: one appearance a match', p.c.passport().totals.games === 2);
}
{
  // Storage that says no: what is on screen and what is saved never disagree.
  const mem = {};
  const p = kit.player(mem, { seed: 6 });
  p.start('madrid');
  p.story(2, { won: true });
  p.tidy();
  const text = mem[KEY];
  const plan = p.c.begin();
  const set = p.w.localStorage.setItem;
  p.w.localStorage.setItem = () => {
    throw new Error('QuotaExceededError');
  };
  const got = p.c.finish(p.result(plan, { won: true }));
  p.w.localStorage.setItem = set;
  ok('a full device does not break the match', mem[KEY] === undefined || typeof mem[KEY] === 'string');
  const games = p.c.passport().totals.games;
  const matches = p.c.passport().counted;
  ok('counted once or not at all, and the two agree', games === (got ? 3 : 2) && matches === games, [games, matches, !!got]);
  ok('nothing half written', mem[KEY] === text || !!JSON.parse(mem[KEY]));
}
section('the same result, a reload, a replay, two tabs, a full device');

// ------------------------------------------------------------ 3. chapters, trophies, people
{
  const p = kit.player(kit.store('done'));
  const v = shown(p, 'done');
  ok('every chapter is stamped as won, with a day', v.stamps.filter((s) => s.state === 'won').every((s) => s.won && s.first) && v.stamps.length >= 2 && v.stamps.every((s) => s.state === 'won'), v.stamps.map((s) => [s.id, s.state, s.won]));
  const badges = p.raw().badges.map((b) => b.id);
  ok('every trophy of the career is in the room', badges.every((id) => v.trophies.some((t) => t.id === id)), badges);
  ok('with how, where and when', v.trophies.every((t) => t.how && (t.day || t.old)), v.trophies.filter((t) => !t.how || !(t.day || t.old)));
  const moo = v.trophies.find((t) => t.kind === 'boss' && t.chapter === 'bue');
  ok('who scored the winner against the last boss', moo && moo.match && moo.match.won && moo.match.winner && moo.who, moo);
  const n = (k) => v.people.reduce((a, q) => a + q[k], 0);
  ok('the totals are everybody added up', v.totals.goals === n('goals') && v.totals.saves === n('saves') && v.totals.assists === n('assists'), v.totals);
  ok('matches won and lost make the games', v.totals.wins + v.totals.losses === v.totals.games);
}
{
  // Somebody leaves, and comes back.
  const p = kit.player(kit.store('long'));
  let v = shown(p, 'long');
  const bench = p.c.view().team.bench;
  const who = bench[0].id;
  const was = p.c.profile(who);
  p.day(3);
  p.c.drop(who);
  v = shown(p, 'somebody left');
  const now = p.c.profile(who);
  ok('whoever left still has a story', now.legacy.here === false && now.legacy.left && now.legacy.left.day !== '' && now.legacy.moments.length >= was.legacy.moments.length, now.legacy.left);
  ok('and stays in the Passport', v.people.some((q) => q.key === who && !q.here && q.left !== '' && q.games === v.people.find((e) => e.key === who).games));
  same('with every number', now.st, was.st);
  ok('nobody who left is the longest-serving', v.records.filter((r) => r.id === 'longest').every((r) => r.here));
}
{
  // Your own Legend takes the armband.
  const v = shown(kit.player(kit.store('custom')), 'custom');
  ok('a captain of your own is on the photo', v.captain.n === 'Tía Turbo' && v.captains.length === 2 && v.captains[1].name === 'Tía Turbo' && v.captains[1].day !== '', v.captains);
  ok('the first one is remembered', v.captains[0].name !== 'Tía Turbo');
  ok('and a home of your own', v.origin.name === 'Los Primos' && v.rival.origin.name === 'Las Primas', v.origin);
  ok('matches name the captain of that day', v.timeline.filter((m) => m.match && !m.old).every((m) => m.match.cast.every((q) => q.name)));
}
{
  // Side matches are part of the story, and no part of a chapter.
  const p = kit.player(kit.store('done'));
  const v = p.c.passport();
  const games = v.totals.games;
  const out = p.challenge({ won: true, pens: false });
  ok('a challenge is played', !!out);
  const now = shown(p, 'challenge');
  ok('and counts as one match', now.totals.games === games + 1 && now.stamps.every((s, i) => s.done === v.stamps[i].done));
  ok('and is in the rivalry\'s past', p.c.rivalry().past.timeline.some((m) => m.match && m.match.kind === 'challenge'));
  const s = p.scout({ won: true, pens: false });
  ok('a scouting match as well', !!s && p.c.passport().totals.games === games + 2);
}
{
  // Everybody you passed over, and what became of them.
  const p = kit.player(kit.store('long'));
  const d = p.c.rivalry().past;
  const raw = p.raw();
  ok('those passed over are there', d.passed.length > 0 && d.passed.every((q) => raw.past.theirs[q.key].how === 'pack'));
  ok('and stand where they are now', d.passed.every((q) => (q.now === 'theirs') === [raw.rival.gk].concat(raw.rival.out, raw.rival.bench).includes(q.key)), d.passed.map((q) => [q.key, q.now]));
}
section('completed chapters, trophies, departures, captains, side matches');

// ------------------------------------------------------------ 4. careers from before
for (const name of ['old1', 'old1done', 'old2', 'old2done', 'old2rio']) {
  const mem = kit.store(name);
  const p = kit.player(mem);
  const v = p.c.passport();
  ok(name + ' has its shape', !shape.passport(v).length, shape.passport(v));
  ok(name + ' says where it came from', v.old === (name.startsWith('old1') ? 'v1' : 'v2') && v.unknown !== '', [v.old, v.unknown]);
  ok(name + ': nothing recovered has a day', v.timeline.every((m) => m.day === '' && m.old) && v.trophies.every((t) => t.day === '' && t.old), v.timeline.filter((m) => m.day));
  ok(name + ': no match says who scored', v.timeline.every((m) => !m.match || (!m.match.goals.length && !m.match.cast.length && !m.match.winner)));
  ok(name + ': no first is claimed', !v.trophies.some((t) => t.kind === 'feat') && !v.timeline.some((m) => /^FIRST (GOAL|WIN|CLEAN|DERBY)/.test(m.title)), v.timeline.map((m) => m.title));
  const won = v.stamps.some((q) => q.state === 'won') || v.totals.wins > 0;
  ok(name + ': what was never counted is not called none', !won || v.totals.goals > 0 || v.blank.includes('goals'), [v.totals, v.blank]);
  ok(name + ': what was counted is shown', v.blank.every((k) => v.totals[k] === 0), [v.totals, v.blank]);
  // Old matches are ones the save lists.
  const s = p.raw && mem[KEY] ? JSON.parse(mem[KEY]) : null;
  if (s) {
    const listed = s.meetings.length + Object.keys(s.chapters).reduce((n, id) => n + Object.keys((s.chapters[id] || {}).fx || {}).length, 0);
    ok(name + ': no more matches than the save knows', v.timeline.filter((m) => m.match).length <= listed, [v.timeline.filter((m) => m.match).length, listed]);
  }
  same(name + ': the same again after a reload', kit.player(mem).c.passport(), v);
  // And from here on it is written down.
  const before = v.totals.games;
  const got = p.next({ won: true, pens: false }) || p.replay({ won: true, pens: false });
  const now = shown(p, name + ' and a match');
  ok(name + ': goes on, with a day', !!got && now.totals.games === before + 1 && (got.replay || now.timeline.some((m) => m.day !== '')), now.totals);
  ok(name + ': firsts long past are not celebrated', !got.milestones.some((m) => ['win', 'goal'].includes(m.id)) || name === 'old1', got.milestones);
  same(name + ': and what was recovered stays', now.timeline.filter((m) => m.old).map((m) => m.id), v.timeline.filter((m) => m.old).map((m) => m.id));
}
section('careers from before the Passport: old saves of both kinds');

// ------------------------------------------------------------ 5. damage, newer games, backup
{
  const text = kit.save('done');
  const broken = [null, 7, 'x', [], {}, { v: 1 }, { v: 1, from: 3 }, { v: 0, from: {} }, { v: 1, from: { n: 1, g: 1, old: 'zz' }, matches: 'no', miles: { a: 1 }, cups: [], people: 5, theirs: null, places: 'x', captains: [null, 4], sums: 'x', last: [NaN, 'a'] }];
  for (const past1 of broken) {
    const s = JSON.parse(text);
    s.past = past1;
    const p = kit.player({ [KEY]: JSON.stringify(s) });
    const v = p.c.passport();
    ok('damage is mended: ' + JSON.stringify(past1).slice(0, 30), v && !shape.passport(v).length && v.totals.games === s.people.captain.st.games, v && shape.passport(v));
    ok('and the career goes on', !!(p.next() || p.replay()));
  }
  // One bad piece costs that piece.
  const s = JSON.parse(text);
  const n = s.past.matches.length;
  s.past.matches[0].s = [-1, 'x'];
  s.past.matches[1].u = ['nobody', '__proto__', 'captain'];
  s.past.matches.push(copy(s.past.matches[2]));
  s.past.people.ghost = { win: 4 };
  s.past.miles.push(s.past.miles[0]);
  const p = kit.player({ [KEY]: JSON.stringify(s) });
  p.replay();
  ok('one bad match is dropped, the copy as well', past(p).matches.filter((m) => m.n <= s.seq).length === n - 1, [past(p).matches.length, n]);
  ok('nobody nobody knows', !past(p).people.ghost);
  shown(p, 'mended');
  // Written by a newer game: kept as it is, letter for letter.
  const t = JSON.parse(text);
  t.past = { v: 9, wonders: [1, 2, 3] };
  const q = kit.player({ [KEY]: JSON.stringify(t) });
  const view = q.c.passport();
  ok('a newer history still gives a Passport', !shape.passport(view).length && view.totals.games === t.people.captain.st.games, shape.passport(view));
  ok('and a match', !!q.replay());
  same('and is left alone', past(q), t.past);
}
{
  // A copy brings the whole journey to another device, and UNDO takes it away again.
  const from = kit.player(kit.store('long'));
  const to = kit.player(kit.store('first'));
  const was = to.mem[KEY];
  const data = from.FS.Save.collect(from.w.localStorage, 0);
  ok('the copy holds the career', !!data && JSON.stringify(data).length < 400000, data && Object.keys(data));
  ok('and is put back', to.FS.Save.restore(to.w.localStorage, copy(data)));
  const there = kit.player(to.mem);
  same('with every memory', there.c.passport(), kit.player(kit.store('long')).c.passport());
  ok('and goes on', !!(there.next() || there.replay()));
  ok('and can be undone', to.FS.Save.undo(to.w.localStorage) && JSON.stringify(JSON.parse(to.mem[KEY]).past) === JSON.stringify(JSON.parse(was).past));
}
{
  // The album is the device's, not the career's: a new career has an empty Passport and
  // the same album.
  const p = kit.player(kit.store('done'));
  const album = p.c.album().got;
  ok('a new career starts', p.start('madrid'));
  const v = shown(p, 'started over');
  ok('starting over begins a new Passport', v.totals.games === 0 && !v.trophies.length && v.old === '' && v.timeline.length === 1, v.timeline.map((m) => m.title));
  ok('and the album stays', p.c.album().got >= album && album > 0, [album, p.c.album().got]);
}
section('damage, a newer game, backup, starting over');

// ------------------------------------------------------------ 6. a chapter nobody has written yet
{
  const zed = (FS) => {
    const ui = { open() {}, refresh() {}, step() {}, tap() {}, draw() {}, drawResult() {}, items: () => [] };
    const yes = FS.CareerChapters.add({
      id: 'zed', v: 1, n: 7, name: 'THE FAR END', city: 'Zed Town', venue: 'rio', after: 'bue', ui: () => ui,
      fresh: () => ({ v: 1, n: 0 }), read: (s) => (s && s.v === 1 ? { v: 1, n: s.n } : null), view: (s) => ({ n: s.n }),
      plan(s, x, attempt, o) {
        return {
          v: 2, attempt, chapter: 'zed', fixture: 'top', n: 1, kind: 'boss', title: 'THE TOP', replay: s.n > 0, venue: 'rio', difficulty: 'easy', duration: 60, items: null, ending: 'pens', fight: null, start: null,
          sides: [
            { name: x.origin.name, short: x.origin.short, full: x.origin.crew, kit: x.origin.kit, captain: x.you.captain, gk: x.you.gk, out: x.you.out },
            { name: 'Zeds', short: 'ZED', full: 'Zeds', kit: x.origin.kit, captain: FS.Legends.clean(Array.from(FS.Rivals).find((r) => r.n === 'Profe Siesta')), gk: x.you.gk === 'arana' ? 'dibu' : 'arana', out: FS.STARS.filter((q) => q.pos !== 'gk' && !x.you.owned.includes(q.id)).slice(0, 2).map((q) => q.id) },
          ],
        };
      },
      report: () => ({}),
      finish: (s, x, plan, r) => ({ state: { v: 1, n: s.n + (r.winner === 0 ? 1 : 0) }, outcome: { attempt: plan.attempt, won: r.winner === 0, replay: plan.replay, next: 'map' }, grants: r.winner === 0 ? [{ key: 'zed:cup', kind: 'trophy', id: 'zed-cup', name: 'THE FAR CUP', icon: '🏺', text: 'Very far. Very shiny.' }] : [] }),
      act: () => null, stars: (s) => ({ got: Math.min(1, s.n), max: 1 }), cleared: (s) => s.n > 0,
    });
    if (!yes) throw new Error('the chapter was refused');
  };
  const mem = kit.store('done');
  const p = kit.player(mem, { add: zed });
  ok('its stamp waits', p.c.passport().stamps.some((s) => s.id === 'zed' && s.state === 'ahead' && s.place === 'Zed Town'));
  ok('the way is open', p.c.travel('zed'));
  p.finish(p.c.own.begin('zed', {}), { won: true, pens: false });
  const v = shown(p, 'a chapter from the future');
  const stamp = v.stamps.find((s) => s.id === 'zed');
  ok('stamped, with a day and its match', stamp.state === 'won' && stamp.won !== '' && !!stamp.match && stamp.trophies.length === 1, stamp);
  const cup = v.trophies.find((t) => t.id === 'zed-cup');
  ok('its trophy is in the room, and how it was won', cup && cup.chapter === 'zed' && cup.day !== '' && !!cup.match && /Profe Siesta|Zeds/.test(cup.how), cup);
  ok('its boss as well', v.trophies.some((t) => t.kind === 'boss' && t.chapter === 'zed'));
  ok('and the day is in the story', v.timeline.some((m) => m.title === 'ZED TOWN IS YOURS') && v.timeline.some((m) => m.title === 'WELCOME TO ZED TOWN'));
  // The same save in a game that does not have the chapter.
  const w = kit.player(Object.assign({}, mem));
  const less = w.c.passport();
  ok('without the chapter the trophy still stands', !shape.passport(less).length && less.trophies.some((t) => t.id === 'zed-cup'), shape.passport(less));
  ok('and nothing of it is lost', !!w.raw().past.places.zed);
}
section('a chapter nobody has written yet');

// ------------------------------------------------------------ 7. chemistry, or none
{
  const p = start({ seed: 21 });
  p.story(3, { won: true });
  p.tidy();
  // The closest pair, one match away from as close as it gets.
  const s = p.raw();
  const C = p.FS.Chemistry;
  ok('this game keeps chemistry', !!C && !!s.chem);
  if (C) {
    for (const k of Object.keys(s.chem.you)) s.chem.you[k].x = C.MAX - 1;
    const q = kit.player({ [KEY]: JSON.stringify(s) });
    q.next({ won: true });
    const ties = past(q).miles.filter((e) => e.id.startsWith('bond-'));
    ok('the closest pairs are written down once', ties.length > 0 && new Set(ties.map((e) => e.id)).size === ties.length, ties);
    const v = shown(q, 'close friends');
    ok('and are in the story, in chemistry\'s own words', v.timeline.filter((m) => m.id.startsWith('bond-')).length === ties.length && v.timeline.some((m) => m.title === C.TIERS[3].name));
    const one = q.c.profile('captain').legacy.bonds;
    ok('a profile has the best three', one.length === 3 && one.every((b) => b.tier === 3 && b.name && b.games >= 0), one);
    q.next({ won: true });
    ok('not again after the next match', past(q).miles.filter((e) => e.id.startsWith('bond-')).length >= ties.length && new Set(past(q).miles.map((e) => e.id)).size === past(q).miles.length);
    // A game without it.
    q.c.chem = undefined;
    ok('without chemistry there are simply no bonds', q.c.profile('captain').legacy.bonds.length === 0);
  }
}
section('chemistry');

// ------------------------------------------------------------ 8. years of it
{
  const LIMIT = 400000; // js/save.js: what a copy may be
  const rows = [];
  for (const seed of [3, 77]) {
    const p = start({ seed, wins: seed === 3 ? 0.55 : 0.8 }, seed === 3 ? 'brazil' : 'madrid');
    p.all();
    let last = 0;
    for (const n of [100, 300, 600]) {
      while (p.played < n) p.side(Math.min(25, n - p.played));
      const text = p.mem[KEY];
      const mine = JSON.stringify(past(p)).length;
      rows.push([seed, p.played, text.length, mine]);
      ok('a career of ' + n + ' matches fits', text.length < LIMIT / 4, text.length);
      if (n === 600) ok('and its past has stopped growing', mine < last * 1.12, [last, mine]);
      last = mine;
    }
    const v = shown(p, 'years, ' + seed);
    ok('the first derby win and the first trophy are still told', ['derby', 'trophy', 'goal', 'win'].every((id) => past(p).miles.some((e) => e.id === id)));
    ok('and so is every boss', v.trophies.filter((t) => t.kind === 'boss' && t.match).length >= 1);
    const told = p.moments.filter((m) => m.length).length;
    ok('two at most, and most matches have none', p.moments.every((m) => m.length <= 2) && told < p.moments.length / 3, [told, p.moments.length]);
    ok('fewer and fewer as time goes by', p.moments.slice(-200).filter((m) => m.length).length <= p.moments.slice(0, 200).filter((m) => m.length).length);
    const t = Date.now();
    for (let i = 0; i < 20; i++) p.c.passport();
    ok('and quick to open', (Date.now() - t) / 20 < 60, (Date.now() - t) / 20);
  }
  console.log('     matches   save   of it the past');
  for (const [, n, all, mine] of rows) console.log('     ' + String(n).padStart(7) + String(all).padStart(8) + String(mine).padStart(9));
}
section('long careers, and what they weigh');

console.log(bad ? bad + ' of ' + done + ' FAILED' : 'all good (' + done + ')');
process.exitCode = bad ? 1 : 0;
