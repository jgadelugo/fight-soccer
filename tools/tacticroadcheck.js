'use strict';
// Wave 3A where its parts meet, through the real career, the real screens and the real
// buttons: the plan of the rival from the save to the pitch, the emblem, a coached try, and
// a Classic career that knows nothing of any of it. docs/legends/wave-3a-interface.md
//   node tools/tacticroadcheck.js
// What the rival thinks of is not judged here (tools/tacticcheck.js): it is told what to
// answer, so that this only fails when something between the parts is broken.
const K = require('./legend21kit.js');
const { device, where, hit, has, ids, press, plain, errors } = K;
const saves = require('./w3careers.js').read();
const ROOKIE = 'fightsoccer.career.rookie';
const CLASSIC = 'fightsoccer.career.v2';
let bad = 0;
let count = 0;
const ok = (what, yes, more) => {
  count++;
  if (!yes && bad++ < 40) console.log('  FAIL  ' + what + (more === undefined ? '' : ': ' + (JSON.stringify(more) || '').slice(0, 300)));
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const section = (s) => console.log(s);

const PLAN = { v: 1, id: 'receiver', facts: { goals: 4, assisted: 3 }, swap: null, target: null };
const TELL = { id: 'receiver', icon: '🧤', title: 'COVER THE RECEIVER', why: 'They saw your passes.', warn: 'They are marking your receiver.', weak: 'Carry it yourself.' };
// A rival who always answers `plan`. asked: what he was asked.
function rigged(plan) {
  const asked = [];
  const install = (w) => {
    const R = w.FS.CareerRival;
    R.plan = (q) => (asked.push(plain(q)), plan && plain(plan));
    R.planOk = (p) => !!p && p.v === 1 && typeof p.id === 'string';
    R.tell = () => plain(TELL);
  };
  return { asked, install };
}
// As they were before the rival had thought about anything.
const before = (name) => {
  const s = JSON.parse(saves[name].save);
  delete s.tactics;
  // Two lost in a row would keep him quiet, and that has a section of its own.
  const last = s.meetings[s.meetings.length - 1];
  if (last && !last.won) Object.assign(last, { won: true, score: [2, 1], pens: null });
  return JSON.stringify(s);
};
const open = (mem, install, name) => {
  if (name) mem[ROOKIE] = before(name);
  return device(mem, { install });
};
const career = (w) => {
  const c = w.FS.Career.create({ slot: 'rookie', storage: w.localStorage, random: () => 0.4 });
  c.load();
  return c;
};
const raw = (mem) => JSON.parse(mem[ROOKIE]);

section('the plan is made once for a derby');
{
  const r = rigged(PLAN);
  const mem = {};
  const w = open(mem, r.install, 'derby');
  const c = career(w);
  const told = plain(c.own.tactic('bue'));
  ok('it is told before anybody picks a crew', told && told.key === 'bue:uninvited' && told.warn === TELL.warn, told);
  ok('the view says the same', same(plain(c.view().tactic), told), c.view().tactic);
  ok('he looks back two meetings at the most', r.asked.length === 1 && r.asked[0].meetings.length <= 2 && r.asked[0].team.out.length === 2, r.asked);
  ok('and at the levels of his own four', Object.keys(r.asked[0].levels).length === 4 && Object.values(r.asked[0].levels).every((n) => n >= 1 && n <= 10), r.asked[0].levels);
  ok('looking writes nothing', mem[ROOKIE] === before('derby'));
  const p = c.own.begin('bue', {});
  ok('it is in the plan of the match', same(plain(p.tactic), PLAN), p.tactic);
  ok('and kept in the save before the kick-off', same(raw(mem).tactics, { 'bue:uninvited': PLAN }), raw(mem).tactics);
  c.quit(p.attempt);
  // Another answer now would show: nobody may ask again.
  const other = rigged(Object.assign({}, PLAN, { id: 'press' }));
  const c2 = career(open(mem, other.install));
  ok('leaving and loading again changes nothing', same(plain(c2.own.begin('bue', {}).tactic), PLAN) && !other.asked.length, other.asked);
  // A change of crew is not something he can see.
  const t = c2.view().team;
  c2.lineup({ gk: t.gk.id, out: [t.out[1].id, t.out[0].id] });
  ok('nor does another crew', same(plain(c2.own.begin('bue', {}).tactic), PLAN) && !other.asked.length);
}

section('and it goes away when it should');
{
  const lost = JSON.parse(before('derby'));
  const meet = (won) => ({ ch: 'rio', fx: 'first', n: 1, seq: 1, won, score: won ? [1, 0] : [0, 1], pens: null, tags: [], hero: null, fights: [0, 0], cards: [0, 0], challenge: null });
  const with2 = (list, more) => JSON.stringify(Object.assign({}, lost, { meetings: list, totals: undefined }, more));
  const tactic = (save, plan) => {
    const r = rigged(plan === undefined ? PLAN : plan);
    const mem = { [ROOKIE]: save };
    const c = career(open(mem, r.install));
    return { told: plain(c.own.tactic('bue')), plan: plain((c.own.begin('bue', {}) || {}).tactic), asked: r.asked, mem };
  };
  let q = tactic(with2([meet(false), meet(false)]));
  ok('two derbies lost in a row: an ordinary rival', !q.told && !q.plan && !q.asked.length, q);
  ok('and that is remembered for this one', same(raw(q.mem).tactics, { 'bue:uninvited': null }), raw(q.mem).tactics);
  q = tactic(with2([meet(false), meet(true)]));
  ok('one lost and one won: he plans', !!q.told && !!q.plan);
  q = tactic(with2([meet(false), meet(true), Object.assign(meet(false), { challenge: 'dare' })]));
  ok('a dare is not a meeting he learns from', q.asked[0].meetings.length === 2 && !!q.plan, q.asked);
  q = tactic(with2([meet(true)]), null);
  ok('no answer is an answer too', !q.told && !q.plan && same(raw(q.mem).tactics, { 'bue:uninvited': null }));
  q = tactic(with2([meet(true), meet(true)], { tactics: { 'bue:uninvited': PLAN, 'bad key': PLAN, 'par:guests': { v: 9 }, __proto__: null } }));
  ok('what cannot be read is dropped, and the rest stays', same(raw(q.mem).tactics, { 'bue:uninvited': PLAN }), raw(q.mem).tactics);
  // One of theirs has switched his move, and then left their crew.
  const swap = Object.assign({}, PLAN, { id: 'move', swap: { key: lost.rival.out[0], id: 'nothing' } });
  q = tactic(with2([meet(true), meet(true)], { tactics: { 'bue:uninvited': swap } }));
  ok('a move nobody may use is never played', !q.told && !q.plan, q);
}

section('Paris: nobody plans against somebody who is being helped');
{
  const r = rigged(PLAN);
  const s = JSON.parse(before('guests'));
  const at = (cold) => {
    const n = plain(s);
    // Two lost in a row on the way here, as the chapter counts them.
    const st = n.chapters.par.state;
    st.cold = cold;
    if (cold) for (const e of ['rush', 'roof']) Object.assign(st.events[e], { won: 0, stars: [false].concat(st.events[e].stars.slice(1)), best: { score: [0, 1], pens: null } });
    return n;
  };
  const w = open({ [ROOKIE]: JSON.stringify(at(0)) }, r.install);
  const par = w.FS.CareerChapters.get('par');
  ok('par: helping is a yes or no', par.helping(at(0).chapters.par.state) === false && par.helping(at(2).chapters.par.state) === true && par.helping(null) === false && par.helping({ v: 'no' }) === false);
  const c = career(w);
  ok('without help there is a plan', !!c.own.tactic('par'));
  const cold = career(open({ [ROOKIE]: JSON.stringify(at(2)) }, r.install));
  const p = cold.own.begin('par', {});
  ok('after two losses in a row he is being helped, and there is none', cold.own.tactic('par') === null && !!p && !plain(p).tactic, p && p.tactic);
}

section('through the buttons');
{
  const r = rigged(PLAN);
  const mem = {};
  let applied = null;
  const w = open(mem, (q) => {
    r.install(q);
    q.FS.RivalPlan.apply = (m, plan) => (applied = plain(plan));
  }, 'derby');
  w.key('KeyL');
  w.frames(10);
  hit(w, 'road');
  w.frames(5);
  // To the street, and the event that is next.
  if (has(w, 'play')) hit(w, 'play');
  w.frames(10);
  w.FS.RoadChapter.play({ e: 'uninvited' });
  w.frames(5);
  ok('the plan comes first', where(w) === 'career/tactic', where(w));
  ok('with three ways on', same(ids(w), ['back', 'crew', 'go']), ids(w));
  hit(w, 'crew');
  ok('the crew can still be changed', where(w) === 'career/lineup', where(w));
  hit(w, 'back');
  ok('and then the plan is there again', where(w) === 'career/tactic', where(w));
  hit(w, 'back');
  ok('BACK is not the kick-off', where(w).startsWith('own/'), where(w));
  w.FS.RoadChapter.play({ e: 'uninvited' });
  w.key('Escape');
  w.frames(5);
  ok('nor is ESC', where(w).startsWith('own/'), where(w));
  w.FS.RoadChapter.play({ e: 'uninvited' });
  hit(w, 'go');
  w.frames(5);
  const m = w.FS.App.match;
  ok('KICK OFF starts the match', !!m && !!m.career, where(w));
  ok('and they do what they said', same(applied, PLAN), applied);
  // Won, and told.
  m.score = [2, 1];
  m.clock = 0.01;
  m.goalsFor = undefined;
  for (let i = 0; i < 400 && !m.done; i++) w.frames(1);
  w.frames(30);
  ok('the match counted', raw(mem).meetings.length === JSON.parse(before('derby')).meetings.length + 1);
  const last = raw(mem).meetings.slice(-1)[0];
  ok('the meeting knows what they tried', last.tactic === 'receiver', last);
  const again = rigged(Object.assign({}, PLAN, { id: 'press' }));
  const c = career(open(mem, again.install));
  ok('the next stop is no derby: nothing is planned', c.own.tactic('bue') === null, c.own.tactic('bue'));
  ok('playing it again meets the same plan', same(plain(c.own.begin('bue', { e: 'uninvited' }).tactic), PLAN) && !again.asked.length);
}

section('a coached try, through the buttons');
{
  const mem = { [ROOKIE]: saves.salsa.save };
  const begun = [];
  const w = device(mem, {
    install(q) {
      const fx = q.FS.CareerChapters.fixture('rio', 'salsa');
      if (!fx.coach) fx.coach = { after: 2, hint: 'Pass early.', rules: { difficulty: 'easy' } };
      const start = q.FS.CareerMatch.start;
      q.FS.CareerMatch.start = function (plan) {
        begun.push(plain(plan));
        return start.apply(this, arguments);
      };
    },
  });
  const lose = () => {
    const m = w.FS.App.match;
    m.score = [0, 1];
    m.clock = 0.01;
    for (let i = 0; i < 600 && !m.done; i++) {
      if (m.phase === 'play') { m.score = [0, Math.max(1, m.score[0] + 1)]; m.clock = Math.min(m.clock, 0.01); }
      w.frames(1);
    }
    w.frames(60);
  };
  w.key('KeyL');
  w.frames(10);
  hit(w, 'road');
  ok('at the hub after two losses', where(w) === 'career/hub' && has(w, 'play'), where(w));
  const saved = mem[ROOKIE];
  hit(w, 'play');
  ok('PLAY asks whether he wants a hand', same(ids(w), ['coached', 'alone', 'no']), ids(w));
  hit(w, 'no');
  ok('NOT NOW is the hub again, nothing written', where(w) === 'career/hub' && has(w, 'play') && mem[ROOKIE] === saved && !begun.length);
  hit(w, 'play');
  hit(w, 'alone');
  w.frames(5);
  ok('NO THANKS is the match as it was', begun.length === 1 && !begun[0].coached, begun.length);
  lose();
  ok('that loss counted', raw(mem).chapters.rio.fx.salsa.lost === JSON.parse(saved).chapters.rio.fx.salsa.lost + 1, raw(mem).chapters.rio.fx.salsa);
  press(w, 'rematch');
  w.frames(10);
  // Straight to the question, unless something waits at the hub first.
  for (let i = 0; i < 8 && !has(w, 'coached'); i++) {
    if (where(w) === 'career/hub' && has(w, 'play')) hit(w, 'play');
    else if (ids(w).length) hit(w, ids(w).filter((q) => q !== 'back').pop());
    w.frames(10);
  }
  ok('TRY AGAIN leads to the question', has(w, 'coached'), where(w) + ' ' + ids(w));
  hit(w, 'coached');
  w.frames(5);
  ok('the coached try is the same match with other rules', begun.length === 2 && begun[1].coached === true && begun[1].fixture === begun[0].fixture && !same([begun[1].rules, begun[1].difficulty], [begun[0].rules, begun[0].difficulty]), begun.map((q) => [q.fixture, q.coached, q.difficulty, q.rules]));
}

section('the emblem');
{
  const mem = {};
  const w = open(mem, null, 'champion');
  let c = career(w);
  ok('nobody has one to begin with', same(plain(c.emblems()), []) && c.wear('tour') === false);
  const s = raw(mem);
  s.badges.push({ id: 'tour-cup', name: 'THE LEGEND CUP', icon: '🏆' });
  mem[ROOKIE] = JSON.stringify(s);
  c = career(open(mem));
  ok('with the cup there is one', same(plain(c.emblems()), [{ id: 'tour', name: 'LEGEND TOUR', text: 'For winning the Legend Tour', worn: false }]), c.emblems());
  ok('it can be put on', c.wear('tour') && raw(mem).emblem === 'tour' && c.view().team.captain.star.emblem === 'tour');
  c.travel('rio');
  const p = c.begin({ fx: 'first' });
  ok('it is in the plan of the match', p && p.sides[0].emblem === 'tour' && !p.sides[1].emblem, p && p.sides[0].emblem);
  const w2 = open(mem);
  const m = w2.FS.CareerMatch.start(plain(p), { fight: 0 });
  ok('on the shirts of your four and nobody else', m.players.every((q) => (q.look.emblem === 'tour') === (q.team === 0)));
  ok('and nowhere on the shared stars', w2.FS.STARS.every((q) => q.emblem === undefined));
  w2.FS.CareerMatch.end();
  c = career(open(mem));
  ok('it is still on after loading', c.view().team.captain.star.emblem === 'tour');
  ok('it can be taken off, and stays off', c.wear(null) && raw(mem).emblem === null && !career(open(mem)).view().team.captain.star.emblem);
  ok('one that is not theirs is refused', c.wear('crown') === false && c.wear('__proto__') === false);
  // A new career on the same device: the album remembers.
  c = career(open(mem));
  c.load();
  ok('a new career may wear it too', c.start('milan') && c.emblems().length === 1 && raw(mem).emblem === undefined && c.wear('tour'), c.emblems());
  mem[ROOKIE] = JSON.stringify(Object.assign(raw(mem), { emblem: { x: 1 } }));
  ok('nonsense in the save is dropped', career(open(mem)).view().team.captain.star.emblem === undefined);
}

section('a Classic career');
{
  const fx = require('./rookiefixture.js')(device({}).FS);
  const mem = { [CLASSIC]: JSON.stringify(fx.classic()) };
  const w = device(mem);
  const Ch = w.FS.CareerChapters;
  const c = w.FS.Career.create({ storage: w.localStorage, random: () => 0.4 });
  c.load();
  const v = c.view();
  ok('it has the chapters it always had, and the World Tour', same(Array.from(v.chapters, (q) => q.id), ['rio', 'bue', 'par', 'ven', 'col', 'mex']), v.chapters.map((q) => q.id));
  ok('no plan, no emblem', v.tactic === null && v.emblems.length === 0 && c.own.tactic('bue') === null && c.wear('tour') === false);
  ok('the passport has six places', c.passport().stamps ? c.passport().stamps.length === 6 : true);
  if (Ch.get('tour')) {
    ok('the Tour is not on its road', !Ch.list('classic').some((q) => q.id === 'tour') && Ch.list('rookie').some((q) => q.id === 'tour'));
    ok('and cannot be travelled to', c.travel('tour') === false && c.own.view('tour') === null && c.own.begin('tour', {}) === null);
  }
  c.begin({ coached: true });
  const p = c.begin();
  ok('no coached try either', p && p.coached === undefined);
  const s = JSON.parse(mem[CLASSIC]);
  ok('and nothing new in its save', ['tactics', 'emblem', 'powers', 'rules'].every((k) => s[k] === undefined) && s.meetings.every((m) => m.habits === undefined), Object.keys(s));
}

ok('nobody complained on the console', !errors.length, errors);
console.log(bad ? 'FAILED: ' + bad + ' of ' + count : 'OK: ' + count);
process.exitCode = bad ? 1 : 0;
