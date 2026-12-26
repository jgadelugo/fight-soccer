'use strict';
// Headless check of the nicknames (js/careertitles.js, js/titlebook.js) and of the deeds the
// history keeps (js/careerhistory.js, js/careerstory.js), through the real career engine.
//   node tools/titlecheck.js
const B = require('./w3bfixture.js');
const game = require('./headless.js');
const kit = require('./passportkit.js');
const careers = require('./w3careers.js').read();

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
const part = (name) => console.log('\n' + name);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const RIO = careers.rematch.save;
const IDS = ['goals', 'street', 'clean', 'acrobat', 'rival', 'maestro', 'myth', 'immortal'];
const title = (q, key, id) => ((q.c.titles(key) || {}).list || []).find((t) => t.id === id) || null;
const who = (q, key) => q.c.titles(key).who;
const events = (got) => ((got && got.show && [got.show.main].concat(got.show.rest)) || []).filter((e) => e && e.k === 'title');
// A save read once, so that it has its titles; then changed.
const read = (save) => {
  const q = B.open(save);
  q.c.title('captain', null);
  return q.text();
};
const BASE = read(RIO);
const rules = game().FS;
const bare = (f) => B.patch(BASE, (s) => { s.titles.got = {}; s.powers = rules.CareerMoves.read(s.powers); s.powers.use = {}; f(s); });

// Whatever waits before the next match: the captain's armband stays, choices are made.
const ready = (q) => {
  if (q.c.view().stage === 'captain') q.c.captain(null);
  B.settle(q);
  return q;
};
const play = (q, want) => B.play(ready(q), want);

part('every nickname below, at and above its line');
{
  const moves = game().FS.MoveList;
  const foils = (key, n) => (s) => moves.SLOTS.concat(key === 'captain' ? [] : ['evo']).slice(0, n).forEach((slot) => {
    const id = slot === 'evo' ? moves.evo(key) : moves.of(key).find((m) => m.slot === slot).id;
    s.powers.use[id] = { uses: 1, good: 1, goals: 0, assists: 0, saves: 0, wins: 0, first: {}, foil: {} };
  });
  const whoOf = (s, key) => (key === 'captain' ? 'r:' + s.captain.id : key);
  const cases = [
    ['goals', 'becks', 50, (n) => (s) => (s.people.becks.st.goals = n)],
    ['street', 'becks', 25, (n) => (s) => (s.people.becks.st.fights = n)],
    ['clean', 'loco', 20, (n) => (s) => (s.people.loco.st.clean = n)],
    ['acrobat', 'becks', 15, (n) => (s) => (s.titles.bici.becks = n)],
    ['rival', 'becks', 5, (n) => (s) => (s.titles.rw[whoOf(s, 'becks')] = n)],
    ['maestro', 'becks', 100, (n) => (s) => (s.people.becks.st.assists = n)],
    ['myth', 'becks', 5, (n) => foils('becks', Math.min(5, n))],
    ['immortal', 'becks', 4, (n) => (s) => (s.people.becks.cups = ['rio', 'bue', 'par', 'tour'].slice(0, n))],
  ];
  for (const [id, key, need, set] of cases) {
    const at = (n) => title(B.open(bare(set(n))), key, id);
    const below = at(need - 1);
    const on = at(need);
    const above = at(need + 1);
    ok(id + ': one short is locked', below && below.state === 'locked' && !below.got && below.n === need - 1, below);
    ok(id + ': earned on the line', on && on.state === 'open' && on.got, on);
    ok(id + ': still earned past it', above && above.got && above.n >= need, above);
  }
  ok('the list is the eight of the brief', same(game().FS.CareerTitles.LIST.map((q) => q.id), IDS));
}

part('who can earn what');
{
  const q = B.open(BASE);
  const ids = (key) => q.c.titles(key).list.map((t) => t.id);
  ok('a keeper has no goals, fights or bicycle kicks', same(ids('loco'), ['clean', 'rival', 'maestro', 'myth', 'immortal']), ids('loco'));
  ok('an outfielder keeps no clean sheets', !ids('becks').includes('clean') && ids('becks').length === 7, ids('becks'));
  ok('nor does a captain', !ids('captain').includes('clean'), ids('captain'));
  ok('nobody outside the crew has a page', q.c.titles('nobody') === null && q.c.title('nobody', 'goals') === null);
  const late = B.open(bare((s) => { s.chapters.rio = Object.assign(s.chapters.rio || {}, { cleared: true }); s.people.becks.cups = []; }));
  ok('a city won without somebody takes The Immortal off the page', !late.c.titles('becks').list.some((t) => t.id === 'immortal'));
}

part('a match that earns one, and wearing it');
{
  const q = B.make('title');
  const got = events(q.got);
  ok('the 50th goal is told once', got.length === 1 && got[0].id === 'goals' && got[0].key === 'becks', got);
  ok('it is in the book', q.c.titleData().includes('"goals"'));
  ok('it can be worn', !!q.c.title('becks', 'goals') && title(q, 'becks', 'goals').state === 'on');
  ok('the card carries it', (q.c.profile('becks').card.title || {}).id === 'goals');
  ok('one not earned cannot', q.c.title('becks', 'maestro') === null && q.c.titles('becks').worn === 'goals');
  ok('an id there is none of cannot', q.c.title('becks', 'zzz') === null);
  ok('NONE takes it off', q.c.title('becks', null).worn === null && !q.c.profile('becks').card.title);
  const deeds = () => (q.state().past.deeds || []).filter((d) => d.k === 'title' && d.id === 'goals');
  ok('the history keeps it once', deeds().length === 1, q.state().past.deeds);
  const again = play(q, { goals: [[0, 'becks', null, 40]] });
  ok('the next goal says nothing more', !events(again).some((e) => e.id === 'goals') && deeds().length === 1);
  const tl = q.c.passport().timeline;
  ok('the story tells it', tl.some((m) => /GOAL MACHINE/.test(m.title + m.text)), tl.slice(-4));
  ok('and so do his memories', q.c.profile('becks').legacy.moments.some((m) => /GOAL MACHINE/.test(m.title + m.text)));
  // An old copy put back: the career forgets, the device does not.
  const store = q.store;
  store[q.FS.CareerSave.ROOKIE] = q.before;
  const back = B.open(null, { store });
  back.c.load();
  const t = title(back, 'becks', 'goals');
  ok('after an old copy is put back it can still be worn', t && t.state === 'open' && !t.got && !!back.c.title('becks', 'goals'), t);
  const twice = play(back, { goals: [[0, 'becks', null, 40]] });
  ok('and earning it there again counts again for that career', events(twice).some((e) => e.id === 'goals'));
  ok('once in that history', back.state().past.deeds.filter((d) => d.k === 'title' && d.id === 'goals').length === 1);
}

part('a result counts once');
{
  const q = B.open(bare((s) => (s.titles.bici = {})));
  B.settle(q);
  const plan = q.c.begin();
  const r = B.result(q.FS, plan, { goals: [[0, 'becks', null, 20, { bici: true }], [1, 'captain', null, 40, { bici: true }], [0, 'captain', null, 60]] });
  ok('the match counts', !!q.c.finish(r));
  const n = q.state().titles.bici;
  ok('a bicycle kick is counted, theirs is not', n.becks === 1 && Object.keys(n).length === 1, n);
  ok('finishing it again does nothing', q.c.finish(r) === null && same(q.state().titles.bici, n));
  const p = B.open(bare((s) => (s.titles.bici = {})));
  B.settle(p);
  play(p, { goals: [[0, 'becks', null, 30], [1, 'captain', null, 50]], pens: [3, 2] });
  ok('a shootout scores no goals for anybody', p.state().people.becks.st.goals === JSON.parse(BASE).people.becks.st.goals + 1, p.state().people.becks.st);
}

part('wins over the rival');
{
  const q = ready(B.open(BASE));
  const cap = who(q, 'captain');
  const rw = () => q.state().titles.rw;
  const before = Object.assign({}, rw());
  play(q, {});
  ok('a derby won counts for those who played', rw()[cap] === (before[cap] || 0) + 1 && rw().becks === (before.becks || 0) + 1, rw());
  const won = Object.assign({}, rw());
  play(q, { replay: 'first' });
  ok('a replay wins nothing from them', same(rw(), won), rw());
  const l = ready(B.open(BASE));
  const had = l.state().titles.rw;
  play(l, { goals: [[1, 'captain', null, 30]] });
  ok('nor does a defeat', same(l.state().titles.rw, had), l.state().titles.rw);
}

part('the armband: numbers belong to the person');
{
  const legend = (lid, n) => Object.assign({}, kit.LEGEND, { lid, n });
  const open = (save) => B.open(B.patch(save, (s) => (s.captainOpen = true)));
  const give = (save, l) => {
    const q = open(save);
    ok(l.n + ' (' + l.lid + ') takes the armband', q.c.captain(l));
    B.settle(q);
    return q;
  };
  const goal = (q) => (play(q, { goals: [[0, 'captain', null, 30]] }), q);
  const goals = (q) => title(q, 'captain', 'goals').n;
  const place = (q) => q.state().people.captain.st.goals;
  const first = B.open(BASE);
  const mareo = goals(first);
  let q = give(BASE, legend('aaaa1111', 'Turbo'));
  ok('a new captain starts from nothing', goals(q) === 0, goals(q));
  ok('the place keeps its numbers', place(q) === place(first));
  goal(q);
  q.c.title('captain', null);
  ok('his goal is his', goals(q) === 1);
  q = give(q.text(), legend('bbbb2222', 'Turbo'));
  ok('one with the same name starts from nothing', goals(q) === 0);
  goal(goal(q));
  ok('and has his own', goals(q) === 2 && who(q, 'captain') === 'l:bbbb2222');
  q = give(q.text(), legend('aaaa1111', 'Turbo renamed'));
  ok('the first one comes back where he was', goals(q) === 1, goals(q));
  goal(q);
  ok('and goes on', goals(q) === 2);
  const cap = q.state().titles.cap;
  ok('the one before him is put by', cap.held['r:' + first.state().captain.id].goals === mareo && cap.held['l:bbbb2222'].goals === 2, cap.held);
  // Earned by one, not worn by the next.
  const full = B.open(B.patch(q.text(), (s) => (s.people.captain.st.goals += 50)));
  full.c.title('captain', 'goals');
  ok('the captain who scored 50 wears it', full.c.titles('captain').worn === 'goals');
  const next = give(full.text(), legend('cccc3333', 'Turbo'));
  ok('the next does not', next.c.titles('captain').worn === null && title(next, 'captain', 'goals').state === 'locked');
  const many = (() => {
    let save = BASE;
    for (let i = 0; i < 30; i++) {
      const g = open(save);
      g.c.captain(legend('many' + String(1000 + i), 'N' + i));
      save = g.text();
    }
    return JSON.parse(save).titles.cap;
  })();
  ok('at most 24 captains are kept', many.order.length === 24 && Object.keys(many.held).length <= 24, many.order.length);
}

part('leaving and coming back');
{
  const q = B.make('title');
  q.c.title('becks', 'goals');
  const used = (s) => [s.team.gk, s.rival.gk].concat(s.team.out, s.team.bench, s.rival.out, s.rival.bench);
  let other;
  const away = B.patch(q.text(), (s) => {
    other = rules.STARS.find((p) => p.pos !== 'gk' && !used(s).includes(p.id)).id;
    s.team.out = s.team.out.map((k) => (k === 'becks' ? other : k));
  });
  const a = B.open(away);
  a.c.title('captain', null);
  ok('gone, his nickname is kept', !!a.state().titles.got.becks.goals && a.c.titles('becks') === null);
  const home = B.patch(a.text(), (s) => (s.team.out = s.team.out.map((k) => (k === other ? 'becks' : k))));
  const h = B.open(home);
  ok('back again, he wears it', h.c.titles('becks').worn === 'goals');
}

part('careers from before there were nicknames');
{
  const loud = [];
  for (const name of Object.keys(careers)) {
    const q = B.open(careers[name].save);
    const s = JSON.parse(careers[name].save);
    const keys = ['captain', s.team.gk].concat(s.team.out, s.team.bench);
    const fine = keys.every((k) => q.c.titles(k));
    q.c.title('captain', null);
    const one = q.state();
    const two = B.open(q.text());
    two.c.title('captain', null);
    const t = two.state().titles;
    if (!fine || q.c.grown() !== null || !same(t, one.titles) || (one.past.deeds || []).length) loud.push({ name, fine, t, was: one.titles });
  }
  ok('every made-up career reads in silence and stays as read', !loud.length, loud);
  const q = B.open(careers.toured.save);
  ok('what was already done is there', title(q, 'becks', 'immortal').got, title(q, 'becks', 'immortal'));
  ok('bicycle kicks say since when', /Counting since/.test(title(q, 'becks', 'acrobat').since));
  const two = B.open(B.patch(careers.toured.save, (s) => {
    s.captain = { kind: 'custom', legend: kit.LEGEND }; // a ready captain is never replaced: only a design can be somebody new
    s.past.from.old = 'v2';
  }));
  ok('with a history that cannot prove one captain, his counts start now', two.c.titles('captain').list.every((t) => t.id === 'myth' || t.n === 0 || t.id === 'rival') && /Counting since/.test(title(two, 'captain', 'goals').since), two.c.titles('captain').list);
}

part('a fresh career on a device with a book');
{
  const store = { 'fightsoccer.titles.v1': JSON.stringify({ v: 1, people: { becks: { goals: { d: 1, c: 'old' }, unheard: {} } } }) };
  const q = B.open(null, { store });
  q.c.load();
  ok('it starts', q.c.start('brazil'));
  const key = q.state().team.out.includes('becks') ? 'becks' : q.state().team.out[0];
  if (key !== 'becks') store['fightsoccer.titles.v1'] = JSON.stringify({ v: 1, people: { [key]: { goals: { d: 1, c: 'old' } } } });
  const t = title(q, key, 'goals');
  ok('a nickname from another career is there to wear', t.state === 'open' && !t.got && t.n === 0, t);
  ok('and worn', !!q.c.title(key, 'goals') && q.c.titles(key).worn === 'goals');
  ok('without a word about it', q.c.grown() === null && !(q.state().past.deeds || []).length);
}

part('damaged and newer saves');
{
  const junk = ['junk', 5, [], { v: 1 }, { v: 1, on: 5, got: [1], bici: 'x', rw: null, cap: 'x' }, { v: 1, got: { becks: { goals: 7 }, __proto__x: {} }, cap: { who: 'becks', base: 3, held: [1], order: 'x' } }];
  for (const [i, t] of junk.entries()) {
    const q = B.open(B.patch(RIO, (s) => (s.titles = t)));
    ok('damage ' + (i + 1) + ' is mended', !!q.c.titles('becks') && !!q.c.titles('captain') && !!q.c.title('captain', null) === true && q.state().titles.v === 1);
  }
  const newer = { v: 9, on: { becks: 'goals' }, other: [1, 2] };
  const q = B.open(B.patch(RIO, (s) => (s.titles = newer)));
  B.settle(q);
  ok('a match on a newer game\'s titles counts', !!play(q, {}));
  ok('and leaves them exactly as they were', same(q.state().titles, newer), q.state().titles);
  ok('with no page of ours', q.c.titles('becks') === null && q.c.title('becks', 'goals') === null);
  const u = B.open(B.patch(BASE, (s) => { s.titles.got.becks = { zzz: { n: 3 } }; s.titles.on.becks = 'zzz'; s.titles.extra = { a: 1 }; }));
  ok('an unknown nickname is never shown', u.c.titles('becks').worn === null && !u.c.titles('becks').list.some((t) => t.id === 'zzz') && !u.c.profile('becks').card.title);
  u.c.title('captain', null);
  const t = u.state().titles;
  ok('and is kept, with what else was there', !!t.got.becks.zzz && t.on.becks === 'zzz' && same(t.extra, { a: 1 }), t);
}

part('the book');
{
  const { FS } = game();
  const Bk = FS.TitleBook;
  const device = (o) => {
    const m = {};
    const d = { m, full: false, blocked: false };
    d.getItem = (k) => { if (d.blocked) throw new Error('blocked'); return k in m ? m[k] : null; };
    d.setItem = (k, v) => { if (d.blocked || d.full) throw new Error('full'); m[k] = String(v); };
    return Object.assign(d, o);
  };
  const t = (who, id, d) => ({ got: { [who]: { [id]: d ? { d } : {} } } });
  const a = { v: 1, people: { becks: { goals: { d: 5, c: 'a' }, new9: {} }, 'l:abcd1234': { rival: {} } } };
  const b = { v: 1, people: { becks: { goals: { d: 3, c: 'b' } }, loco: { clean: { d: 9 } } } };
  const ab = Bk.merge(a, b);
  ok('merging is the same both ways', same(ab, Bk.merge(b, a)));
  ok('and again changes nothing', same(Bk.merge(ab, a), ab) && same(Bk.merge(ab, ab), ab));
  ok('nothing is lost, the earlier day is kept', Bk.count(ab) === 4 && ab.people.becks.goals.d === 3, ab);
  const dev = device();
  const one = Bk.open(dev);
  const two = Bk.open(dev);
  one.add('c1', t('becks', 'goals', 2));
  two.add('c2', t('loco', 'clean', 3));
  one.add('c1', t('becks', 'street', 4));
  ok('two tabs only ever add', Bk.count(JSON.parse(dev.m[Bk.KEY])) === 3, dev.m[Bk.KEY]);
  const empty = device();
  Bk.open(empty).add('c1', {});
  ok('nothing to say is nothing written', !(Bk.KEY in empty.m));
  const blocked = device({ blocked: true });
  const x = Bk.open(blocked);
  x.add('c1', t('becks', 'goals'));
  ok('blocked storage is survived and remembered in the page', !x.saved && x.of('becks').includes('goals') && typeof x.data() === 'string');
  const full = device({ full: true });
  const f = Bk.open(full);
  f.add('c1', t('becks', 'goals'));
  full.full = false;
  f.add('c1', {});
  ok('a full device gets it the next time', f.saved && /goals/.test(full.m[Bk.KEY] || ''));
  const bad1 = device();
  bad1.m[Bk.KEY] = '{nonsense';
  Bk.open(bad1).add('c1', t('becks', 'goals'));
  ok('unreadable text is put aside', bad1.m[Bk.KEY + '.bad'] === '{nonsense' && /goals/.test(bad1.m[Bk.KEY]));
  const next = device();
  next.m[Bk.KEY] = '{"v":7,"people":{"becks":{"goals":{}}},"more":1}';
  const n = Bk.open(next);
  n.add('c1', t('loco', 'clean'));
  ok('a newer book is read and never written over', !n.saved && next.m[Bk.KEY].includes('"more":1') && n.of('becks').includes('goals') && n.data() === next.m[Bk.KEY]);
  const big = { people: {} };
  for (let i = 0; i < 300; i++) big.people['l:d' + String(10000 + i)] = i < 10 ? { goals: {}, street: {} } : { goals: { d: 1000 - i } };
  big.people.becks = { goals: {} };
  const cut = Bk.read(big);
  const kept = Object.keys(cut.people);
  ok('at most ' + Bk.DESIGNS + ' designs, and the stars beside them', kept.length === Bk.DESIGNS + 1 && !!cut.people.becks, kept.length);
  ok('those with most stay, then the earliest', !!cut.people['l:d10009'] && !!cut.people['l:d10299'] && !cut.people['l:d10010']);
  ok('cutting again changes nothing', same(Bk.read(cut), cut));
}

part('the deeds, when there are too many');
{
  const { FS } = game();
  const deeds = [];
  const add = (k, n) => { for (let i = 0; i < n; i++) deeds.push({ k, id: k + i, who: 'becks', key: 'becks', n: i }); };
  add('first', 60);
  add('champ', 4);
  add('legend', 15);
  add('title', 30);
  add('promo', 20);
  deeds.push(Object.assign({}, deeds[60]), { k: 'sparkle', id: 'x', who: 'becks', key: 'becks' });
  const s = JSON.parse(RIO);
  s.past.deeds = deeds;
  const got = FS.CareerHistory.read(s).deeds;
  const count = (k) => got.filter((d) => d.k === k).length;
  ok('at most 72', got.length <= FS.CareerHistory.DEEDS && FS.CareerHistory.DEEDS === 72, got.length);
  ok('nobody twice for the same thing', new Set(got.map((d) => d.k + d.who + d.id)).size === got.length);
  ok('championships, legends and titles all stay', count('champ') === 4 && count('legend') === 15 && count('title') === 30, [count('champ'), count('legend'), count('title')]);
  ok('first successes go first', count('promo') === 20 && count('first') === 72 - 69, [count('promo'), count('first')]);
}

part('records from what was there already');
{
  const got = B.open(careers.toured.save).c.passport().records;
  const duo = got.find((r) => r.id === 'duo');
  ok('the best partnership is told from the chemistry', !!duo && duo.n > 0 && / & /.test(duo.name), got.map((r) => r.id));
  ok('and who beat the rival most', got.some((r) => r.id === 'rivalwins'));
}

part('Classic is as it was');
{
  const run = (without) => {
    const mem = {};
    const p = kit.player(mem, { seed: 5, add: without ? (FS) => { delete FS.CareerTitles; delete FS.TitleBook; } : null });
    p.start('brazil');
    for (let i = 0; i < 8; i++) {
      p.tidy();
      const plan = p.c.begin();
      if (plan) p.finish(plan, {});
    }
    return { mem, p };
  };
  const a = run(false);
  const b = run(true);
  ok('the same bytes with the nicknames and without', a.mem[kit.KEY] === b.mem[kit.KEY]);
  const s = JSON.parse(a.mem[kit.KEY]);
  ok('no new field', s.titles === undefined && s.past.deeds === undefined && !('fightsoccer.titles.v1' in a.mem));
  ok('no page, no book', a.p.c.titles('captain') === null && a.p.c.title('captain', null) === null && a.p.c.titleData() === null);
}

console.log(bad ? '\n' + bad + ' FAILED' : '\nall ok');
process.exit(bad ? 1 : 0);
