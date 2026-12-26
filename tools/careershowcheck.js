'use strict';
// What a match is worth showing (js/careershow.js), who somebody is (lid), how a captain
// behaves (voice, cel), and that all of it stays out of a Classic career, an old link and
// the match itself. No browser needed.
//   node tools/careershowcheck.js
const B = require('./w3bfixture.js');
const game = require('./headless.js');
const kit = require('./passportkit.js');

let failed = 0;
const ok = (what, yes, seen) => {
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || seen === undefined ? '' : ': ' + JSON.stringify(seen)));
  if (!yes) failed++;
};
const plain = (o) => JSON.parse(JSON.stringify(o));
const say = (e) => e.k + ':' + (e.key || '') + ':' + e.id;

console.log('one highlight, the rest behind it');
const WANT = {
  quiet: 'star:captain:star', loss: '', promo3: 'promo:becks:Prospect star:captain:star', promo5: 'promo:becks:Rising Star star:captain:star',
  promo7: 'promo:becks:Superstar star:captain:star', promo9: 'promo:becks:Elite star:captain:star', promo10: 'promo:becks:Legend star:captain:star',
  many: 'promo:becks:Elite promo:tarzan:Superstar promo:loco:Rising Star promo:captain:Prospect star:captain:star', banked: 'star:captain:star',
  cashed: 'legend:becks:becks.satellite promo:becks:Legend star:captain:star', easy: 'legend:becks:becks.satellite star:captain:star',
  first: 'first:becks:becks.corner star:captain:star', title: 'title:becks:goals star:becks:star', replay: '',
  final: 'champ::tour legend:becks:becks.satellite promo:becks:Legend promo:tarzan:Elite star', training: 'promo:becks:Superstar',
};
for (const name of B.NAMES) {
  const q = B.make(name);
  const seen = q.show ? q.show.list : [];
  if (name === 'final') {
    // Played for real, so other nicknames or powers may come with it: these must, in this order.
    const kinds = seen.map((e) => e.k);
    ok('final: the cup comes first, then the legendary move, then the ranks', kinds[0] === 'champ' && kinds[1] === 'legend' && kinds[2] === 'promo' && kinds.every((k, i) => !i || q.FS.CareerShow.KINDS.indexOf(k) >= q.FS.CareerShow.KINDS.indexOf(kinds[i - 1])), kinds);
  } else ok(name + ': ' + (WANT[name] || 'nothing'), seen.map((e) => (e.k === 'champ' ? 'champ::' + e.id : e.k === 'promo' ? 'promo:' + e.key + ':' + e.id.toLowerCase() : say(e))).join(' ') === WANT[name].split(' ').join(' ').replace(/promo:(\w+):([\w ]+?)(?= \w+:|$)/g, (m, k, r) => 'promo:' + k + ':' + r.toLowerCase()), seen.map(say));
  ok(name + ': every line has words and a card', seen.every((e) => e.head && typeof e.name === 'string' && e.text && e.icon && e.card && e.card.n && !/undefined|null|NaN/.test(e.head + e.name + e.text)), seen.map((e) => [e.head, e.name, e.text]));
  // The same save again tells nothing: not after a reload, not after a second press.
  const text = q.text();
  if (q.plan) ok(name + ': the same full time twice counts once', q.c.finish(B.result(q.FS, q.plan, B.SCENES[name].want)) === null && q.text() === text);
  const again = B.open(text);
  ok(name + ': a reload tells nothing', again.c.grown() === null && again.FS.CareerShow.diff(again.state(), again.state(), { G: again.FS.CareerGrowth.under('rookie'), members: (s) => ['captain', s.team.gk].concat(s.team.out, s.team.bench), whoOf: (s, k) => k }).length === 0);
}
{
  const q = B.open(B.start('promo7'));
  B.settle(q);
  const before = q.text();
  const show = () => {
    const p = B.open(before);
    const got = B.play(p, {});
    return JSON.stringify(got.show.list.map((e) => [say(e), e.text, e.cue]));
  };
  ok('a restored save tells exactly the same', show() === show());
  const plan = q.c.begin();
  q.c.quit(plan.attempt);
  ok('a match that is left tells nothing and gives nothing', q.c.grown() === null && q.state().people.becks.xp === JSON.parse(before).people.becks.xp);
  // Retraining and the same choices again are no promotion.
  const e = B.open(B.make('promo7').text());
  B.settle(e);
  e.c.retrain('becks');
  B.settle(e);
  ok('retraining is no promotion', e.c.grown() === null);
}

console.log('who somebody is');
{
  const { FS } = game();
  const L = FS.Legends;
  const plainOne = L.clean(L.fresh());
  ok('a design without a style has the keys it always had', !['voice', 'cel', 'lid'].some((k) => k in plainOne));
  ok('and the link it always had', L.toCode(plainOne) === L.toCode(L.bare(Object.assign({}, plainOne, { lid: 'abcd' }))));
  for (const v of L.VOICES) {
    const l = L.clean(Object.assign({}, plainOne, { voice: v, cel: L.VOICES[0], lid: 'me-1234' }));
    const back = L.fromCode(L.toCode(l));
    ok(v + ' travels in a link, and who he is does not', back && back.voice === v && back.cel === L.VOICES[0] && !back.lid, back);
  }
  const rk = L.fromCode(L.toCode(L.clean(Object.assign(L.toRookie(plainOne), { voice: 'joker' }))));
  ok('a rookie stays a rookie in the link', L.isRookie(rk) && rk.voice === 'joker' && !rk.cel, rk);
  const old = L.fromCode(L.toCode(Object.assign({}, plainOne, { voice: 'joker' })));
  ok('and the others stay what they are', !L.isRookie(old));
  const bad = L.clean(Object.assign({}, plainOne, { voice: 'robot', cel: {}, lid: '<b>' }));
  ok('nonsense is left out', !('voice' in bad) && !('cel' in bad) && !('lid' in bad));
  ok('the number of an old design is always the same, and another design has another', L.lidOf(plainOne) === L.lidOf(L.clean(plain(plainOne))) && L.lidOf(plainOne) !== L.lidOf(L.clean(Object.assign({}, plainOne, { num: plainOne.num === 9 ? 8 : 9 }))) && L.LID.test(L.lidOf(plainOne)));
}

console.log('a captain in a career');
{
  const q = B.open(B.patch(B.start('quiet'), (s) => (s.captainOpen = true)));
  const c = q.c;
  const cap = () => c.view().team.captain;
  ok('a ready captain has a name of his own', cap().who === 'r:mareo' && !cap().star.show.voice, cap().who);
  ok('he takes a style, and it is kept', c.behave({ voice: 'warrior', cel: 'joker' }) && cap().star.show.voice === 'warrior' && B.open(q.text()).c.manners().cel === 'joker', c.manners());
  ok('nonsense is not kept', c.behave({ voice: 'robot' }) && c.manners().voice === 'warrior');
  ok('and he can drop it again', c.behave({ voice: null, cel: null }) && !Object.keys(c.manners()).length && !('voice' in q.state().captain));
  const people = plain(q.state().people);
  const L = q.FS.Legends;
  const one = Object.assign(L.toRookie(L.fresh()), { n: 'Same', voice: 'iceman' });
  c.captain(one);
  const first = cap().who;
  c.behave({ voice: 'hothead' });
  c.captain(Object.assign({}, one, { num: one.num === 9 ? 8 : 9 }));
  const second = cap().who;
  c.captain(one);
  ok('two of the same name are two people, and the first is himself again', first !== second && cap().who === first && /^l:/.test(first), [first, second, cap().who]);
  ok('the place keeps its level', plain(q.state().people.captain).xp === people.captain.xp);
  const plan = c.begin();
  const side = plan.sides[0];
  ok('the match knows how he behaves, beside the design and not in it', side.show.captain.voice === 'iceman' && !('voice' in side.captain) && !('lid' in side.captain), side.show);
}

console.log('nicknames in a backup');
{
  const q = B.make('title');
  const KEY = q.FS.TitleBook.KEY;
  const S = q.FS.Save;
  const has = (store, who, id) => !!((JSON.parse(store[KEY] || '{}').people || {})[who] || {})[id];
  ok('earned, and in the book of this device', has(q.store, 'becks', 'goals'), q.store[KEY]);
  const copy = plain(S.fromText(S.toCode(S.collect(q.w.localStorage))).data);
  ok('the copy holds it, and says so', !!copy.titles && S.describe(copy).say.some((t) => /nickname/.test(t)), S.describe(copy));
  // Another device with a nickname of its own.
  const other = B.open(B.patch(B.start('quiet'), (s) => { s.id = 'other1'; s.people.tarzan.st.fights = 25; }));
  other.c.behave({ voice: 'joker' });
  ok('the other device has its own', has(other.store, 'tarzan', 'street'), other.store[KEY]);
  const was = other.text();
  ok('the copy goes in', other.FS.Save.restore(other.w.localStorage, copy) === true);
  ok('both nicknames are there afterwards', has(other.store, 'tarzan', 'street') && has(other.store, 'becks', 'goals'), other.store[KEY]);
  ok('undo brings the career back and takes no nickname away', other.FS.Save.undo(other.w.localStorage) === true && other.text() === was && has(other.store, 'becks', 'goals'));
  // A copy from before there were nicknames.
  const old = plain(copy);
  delete old.titles;
  ok('an old copy takes nothing away', other.FS.Save.restore(other.w.localStorage, old) === true && has(other.store, 'tarzan', 'street'));
  // A fresh career, and a nickname from the one before.
  const next = B.open(B.patch(B.start('quiet'), (s) => { s.id = 'fresh1'; }), { store: { [KEY]: q.store[KEY] } });
  ok('a fresh career may wear what an old one earned', !!next.c.title('becks', 'goals') && next.c.view().team.out.find((k) => k.key === 'becks').title.id === 'goals');
  ok('but has not earned it here', next.c.titles('becks').list.find((t) => t.id === 'goals').got === false);
  ok('and nobody wears what he never earned', next.c.title('becks', 'maestro') === null && next.c.titles('becks').worn === 'goals');
  // A browser that will not store.
  const full = B.open(B.start('title'));
  B.settle(full);
  full.w.localStorage.setItem = () => { throw new Error('full'); };
  const got = B.play(full, B.SCENES.title.want);
  ok('without storage the match still counts, and is still shown', !!got && got.show.main.k === 'title' && full.c.saved === false, got && got.show.main && got.show.main.k);
}

console.log('a Classic career');
{
  const mem = {};
  const p = kit.player(mem, { seed: 5 });
  p.start('brazil');
  p.story(3);
  const L = p.FS.Legends;
  p.c.captain && p.c.captain(Object.assign(L.fresh(), { voice: 'joker', cel: 'joker', lid: 'me-1234' }));
  const text = mem['fightsoccer.career.v2'];
  ok('no style, no nickname, no number in its save', !/"(voice|cel|lid|titles|deeds)"/.test(text), (text.match(/"(voice|cel|lid|titles|deeds)"/) || [])[0]);
  const card = p.c.view().team.captain;
  ok('nor on its cards', !('who' in card) && !('title' in card) && !('show' in card.star) && !card.rookie);
  ok('and nothing to ask it for', p.c.manners() === null && !p.c.behave({ voice: 'joker' }) && p.c.titles('captain') === null && p.c.title('captain', 'goals') === null);
}

console.log(failed ? failed + ' failed' : 'OK');
process.exitCode = failed ? 1 : 0;
