'use strict';
// A Rookie career through the real menus and buttons, next to a Classic one, with a
// new device after every step: start, train, sign, rematch, a captain of your own,
// Capt. Salsa, Buenos Aires, back to Classic, and an old copy put back.
//   node tools/rookieroadcheck.js
const K = require('./legend21kit.js');
const { device, where, hit, has, ids, press, finish, settle, bue, plain, STOPS, errors } = K;
const CLASSIC = 'fightsoccer.career.v2';
const ROOKIE = 'fightsoccer.career.rookie';
const LEGENDS = 'fightsoccer.legends';
let bad = 0;
let count = 0;
const ok = (what, yes, more) => {
  count++;
  if (!yes && bad++ < 40) console.log('  FAIL  ' + what + (more === undefined ? '' : ': ' + (JSON.stringify(more) || '').slice(0, 300)));
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const fx = require('./rookiefixture.js')(device({}).FS);
const mem = { [CLASSIC]: JSON.stringify(fx.classic()), [LEGENDS]: JSON.stringify({ list: [fx.imported()] }) };
const classicWas = mem[CLASSIC];
const shelfWas = JSON.stringify(device({ ...mem }).FS.Legends.store.list);
const people = () => JSON.parse(mem[ROOKIE]).people;
const quiet = (what) => ok(what + ': the Classic save has not moved', mem[CLASSIC] === classicWas);

// Another day: a new page on the same storage, in through the menu. slot: whose door.
function day(slot, what) {
  const before = mem[slot === 'classic' ? CLASSIC : ROOKIE];
  const w = device(mem);
  w.key('KeyL');
  w.frames(10);
  const P = w.FS.Road.preview().slots;
  hit(w, P[0].slot === slot ? 'road' : 'road:' + slot);
  w.frames(5);
  ok(what + ': the door opens the career it names', w.FS.Career.live && w.FS.Career.live.rules === slot, where(w));
  ok(what + ': opening it changes nothing', mem[slot === 'classic' ? CLASSIC : ROOKIE] === before);
  return w;
}

// Everything that waits on the hub, until there is a match to play or a captain to pick.
function ready(w, stop) {
  settle(w, { stop });
  for (let i = 0; i < 12 && where(w) === 'career/hub'; i++) {
    const last = ids(w).pop(); // the big button
    const waits = ['pack', 'captain'].includes(last) ? last : has(w, 'train') ? 'train' : '';
    if (!waits) break;
    hit(w, waits);
    settle(w, { stop });
  }
}

// ---------------------------------------------------------------- the start
{
  const w = device(mem);
  w.key('KeyL');
  w.frames(10);
  ok('both doors are there', has(w, 'road') && has(w, 'road:rookie'), ids(w));
  hit(w, 'road:rookie');
  hit(w, 'pair:barcelona');
  hit(w, 'origin:barcelona');
  hit(w, 'yes');
  w.frames(5);
  ok('it starts on the hub', where(w) === 'career/hub', where(w));
  ok('as a Rookie save', JSON.parse(mem[ROOKIE]).rules === 'rookie');
  const v = w.FS.Career.live.view();
  ok('about 75, everybody', [v.team.captain, v.team.gk].concat(v.team.out).every((c) => c.ovr >= 70 && c.ovr <= 78 && c.level === 1));
  quiet('the start');
}
console.log('ok    a career starts beside the old one');

// ---------------------------------------------------------------- Rio
let trained = false;
let signed = false;
let own = false;
const stops = [];
for (let i = 0; i < 6; i++) {
  let w = day('rookie', 'Rio ' + (i + 1));
  const stop = ['career/captain'];
  ready(w, stop);
  if (where(w) === 'career/captain') {
    // The captain you made before: a small one of him comes, the design stays.
    hit(w, 'shelf:0');
    w.frames(10);
    if (has(w, 'yes')) hit(w, 'yes');
    settle(w);
    w = day('rookie', 'a captain of your own');
    ready(w);
    const c = w.FS.Career.live.view().team.captain;
    ok('your own captain plays', c.n === fx.imported().n, c.n);
    ok('as a rookie at the level reached', w.FS.CareerRules.legal(plain(c.base.stats)) && c.level > 1, [c.level, c.base.stats]);
    own = true;
  }
  const was = people();
  hit(w, 'play');
  const m = w.FS.App.match;
  const v = w.FS.Career.live.view();
  for (const c of [v.team.captain, v.team.gk].concat(v.team.out)) {
    const p = m.players.find((q) => q.team === 0 && q.look.n === c.n);
    ok(c.n + ' is on the pitch as on the card', p && w.FS.Legends && Object.keys(c.stats).every((k) => p.look.stats[k] === c.stats[k]), p && p.look.stats);
  }
  stops.push(v.fixture ? v.fixture.id : '');
  finish(w, i ? 2 : 1, i ? 1 : 2);
  press(w, 'rematch');
  quiet('Rio ' + (i + 1));
  ready(day('rookie', 'after a match'), stop);
  const now = people();
  if (now.captain.picks.length > was.captain.picks.length) trained = true;
  if (Object.keys(now).length > Object.keys(was).length) signed = true;
  if (JSON.parse(mem[ROOKIE]).chapters.rio.cleared) break;
}
ok('Rio is won through its five matches', JSON.parse(mem[ROOKIE]).chapters.rio.cleared, stops);
ok('with training', trained);
ok('somebody signed', signed);
ok('and a captain of your own', own);
ok('the design on the shelf is as it was', JSON.stringify(device(mem).FS.Legends.store.list) === shelfWas);
console.log('ok    Rio, with a new page after every step');

// ---------------------------------------------------------------- training again
{
  const w = day('rookie', 'the player card');
  ready(w);
  const over = (what) => {
    const list = K.items(w);
    for (const a of list) for (const b of list) if (a !== b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) ok(what + ': ' + a.id + ' and ' + b.id + ' are not on top of each other', false);
  };
  const c = w.FS.Career.live;
  const key = c.view().team.gk.key;
  K.say(w, { a: 'profile', key });
  over('the player card');
  const was = c.profile(key).card;
  ok('there is a button to train again', was.level > 1 && has(w, 'retrain'), ids(w));
  hit(w, 'retrain');
  ok('it asks first', c.profile(key).card.pending === 0);
  hit(w, 'retrain');
  const card = c.profile(key).card;
  ok('every choice comes back, and no XP goes', card.pending === was.level - 1 && card.xp === was.xp, [card.pending, card.xp]);
  over('after it');
  ready(day('rookie', 'after retraining'));
  ok('and is made again', people()[key].picks.length === was.level - 1);
}
console.log('ok    training again, from the player card');

// ---------------------------------------------------------------- nicknames, and how a captain behaves
{
  // A long career, so that everything a card can have on it is there.
  const all = require('./w3careers.js').read();
  for (const name of ['rematch', 'toured']) {
    const far = { [CLASSIC]: classicWas, [ROOKIE]: all[name].save };
    const w = device(far);
    w.key('KeyL');
    w.frames(10);
    hit(w, w.FS.Road.preview().slots[0].slot === 'rookie' ? 'road' : 'road:rookie');
    ready(w);
    const c = w.FS.Career.live;
    const apart = (what) => {
      const list = K.items(w);
      const clash = [];
      for (const a of list) for (const b of list) if (a.id < b.id && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) clash.push(a.id + '/' + b.id);
      ok(name + ', ' + what + ': no button lies on another', !clash.length, clash);
      ok(name + ', ' + what + ': every button is on the screen', list.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= 1280 && b.y + b.h <= 720), list);
    };
    for (const key of ['captain'].concat(c.view().team.out.map((q) => q.key))) {
      K.say(w, { a: 'profile', key });
      apart('the card of ' + key);
      ok(name + ': ' + key + ' has a button for the nickname', has(w, 'titles') && has(w, 'voice') === (key === 'captain'), ids(w));
      hit(w, 'titles');
      ok(name + ': it opens', where(w) === 'career/titles', where(w));
      apart('the nicknames of ' + key);
      const open = c.titles(key).list.find((q) => q.state === 'open');
      if (open) {
        c.title(key, open.id);
        K.say(w, { a: 'title', key, id: open.id });
        ok(name + ': a nickname is worn, and on the card', c.titles(key).worn === open.id && c.profile(key).card.title.id === open.id);
        K.say(w, { a: 'title', key, id: null });
        ok(name + ': and taken off', c.titles(key).worn === null && !c.profile(key).card.title);
      }
      hit(w, 'back');
      ok(name + ': and back', where(w) === 'career/profile', where(w));
    }
    K.say(w, { a: 'profile', key: 'captain' });
    hit(w, 'voice');
    ok(name + ': the captain has a style', where(w) === 'career/voice', where(w));
    apart('the styles');
    hit(w, 'voice:warrior');
    hit(w, 'cel:joker');
    ok(name + ': kept as soon as it is pressed', same(JSON.parse(far[ROOKIE]).captain.voice, 'warrior') && JSON.parse(far[ROOKIE]).captain.cel === 'joker', JSON.parse(far[ROOKIE]).captain);
    hit(w, 'voice:none');
    hit(w, 'cel:none');
    ok(name + ': and gone again', !('voice' in JSON.parse(far[ROOKIE]).captain) && !('cel' in JSON.parse(far[ROOKIE]).captain));
    hit(w, 'done');
    ok(name + ': done leads back to the card', where(w) === 'career/profile', where(w));
    ok(name + ': the Classic save has not moved', far[CLASSIC] === classicWas);
  }
}
console.log('ok    nicknames, and how a captain behaves');

// ---------------------------------------------------------------- back to Classic
const rookieWas = mem[ROOKIE];
{
  const w = day('classic', 'back to Classic');
  ok('Classic is where it was', w.FS.Career.live.view().team.captain.level === 3 && !w.FS.Career.live.rookie);
  ready(w);
  hit(w, 'play');
  finish(w, 3, 0);
  press(w, 'rematch');
  settle(w);
  ok('Classic goes on', mem[CLASSIC] !== classicWas && !('rules' in JSON.parse(mem[CLASSIC])));
  ok('and Rookie has not moved', mem[ROOKIE] === rookieWas);
}
console.log('ok    back to Classic, and it goes on');

// ---------------------------------------------------------------- an old copy
{
  const w = device(mem);
  const S = w.FS.Save;
  const store = w.localStorage;
  // What the game before this one put in a copy: no word about Rookie.
  const old = { v: 1, at: '2026-12-01', career: JSON.parse(classicWas) };
  ok('an old copy goes in', S.restore(store, old) === true);
  ok('Classic is the one of the copy', same(JSON.parse(mem[CLASSIC]).people, JSON.parse(classicWas).people));
  ok('Rookie is still here', mem[ROOKIE] === rookieWas);
  const c = device(mem);
  const both = c.FS.Save.collect(c.localStorage);
  ok('a new copy holds both', !!both.career && !!both.rookie);
  const other = {};
  const n = device(other);
  ok('and brings both to a new device', n.FS.Save.restore(n.localStorage, plain(both)) && same(JSON.parse(other[ROOKIE]), JSON.parse(rookieWas)) && !!other[CLASSIC]);
  ok('undo brings Classic back too', c.FS.Save.undo(c.localStorage) === true && mem[ROOKIE] === rookieWas);
}
console.log('ok    an old copy, and a new one');

// ---------------------------------------------------------------- Buenos Aires
{
  const classic = mem[CLASSIC];
  let w = day('rookie', 'Buenos Aires');
  ready(w);
  hit(w, 'next');
  w.frames(10);
  settle(w);
  ok('the way to Buenos Aires', where(w) === 'own/map', [where(w), ids(w)]);
  for (const [e, leg] of STOPS) {
    ready(w);
    if (where(w) === 'career/hub') hit(w, 'play');
    w.frames(10);
    if (where(w) !== 'own/map') break;
    bue(w, e, { leg, all: true });
    w = day('rookie', 'after ' + e);
    settle(w);
  }
  ok('Buenos Aires is won', JSON.parse(mem[ROOKIE]).chapters.bue && JSON.parse(mem[ROOKIE]).chapters.bue.cleared, where(w));
  ok('Classic did not notice', mem[CLASSIC] === classic);
}
console.log('ok    Buenos Aires, with a new page after every stop');

ok('nothing was reported as an error', errors.length === 0, errors.slice(0, 3));
console.log(bad ? 'FAILED (' + bad + ' of ' + count + ')' : 'OK (' + count + ')');
process.exit(bad ? 1 : 0);
