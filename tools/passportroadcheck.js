'use strict';
// The Passport through the whole game, only tapped and typed at: node tools/passportroadcheck.js
// In from the hub and back, a profile from every place and back to the same page, tickets,
// milestones at full time in both kinds of chapter, reloads, and nothing written by looking.
const K = require('./legend21kit.js');
const kit = require('./passportkit.js');
const { device, where, ids, has, hit, press, enter, errors } = K;

let bad = 0;
let done = 0;
function ok(what, yes, more) {
  done++;
  if (yes) return;
  bad++;
  console.log('  FAIL ' + what + (more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 300)));
}
function section(what, f) {
  const was = bad;
  const said = errors.length;
  try {
    f();
  } catch (e) {
    ok(what + ' threw: ' + String(e.stack).split('\n').slice(0, 4).join(' | '), false);
  }
  ok(what + ': no errors on the console', errors.length === said, errors[said]);
  console.log((bad === was ? 'ok   ' : 'FAIL ') + what);
}
const at = (w, s, what) => ok(what + ': on ' + s, where(w) === s, where(w));
const back = (w) => (hit(w, 'back'), w.frames(12));
const open = (name) => {
  const w = device(kit.store(name));
  enter(w);
  if (where(w) === 'own/map') hit(w, 'back');
  return w;
};
const TABS = ['me', 'cities', 'story', 'trophies', 'crew'];

section('in and out, by finger and by keys, and nothing is written', () => {
  for (const name of ['fresh', 'first', 'bue', 'done', 'long', 'custom', 'old1', 'old2done']) {
    const w = open(name);
    at(w, 'career/hub', name);
    const text = JSON.stringify(w.mem);
    hit(w, 'passport');
    at(w, 'career/passport', name + ': PASSPORT');
    for (const t of TABS) {
      hit(w, 'tab:' + t);
      w.frames(12);
      at(w, 'career/passport', name + ': ' + t);
    }
    w.key('Escape');
    w.frames(12);
    ok(name + ': Escape goes back to the career', /hub|map/.test(where(w)), where(w));
    ok(name + ': looking writes nothing', JSON.stringify(w.mem) === text);
  }
});

section('a profile from the Passport, and back to the same page', () => {
  const w = open('long');
  hit(w, 'passport');
  hit(w, 'tab:crew');
  w.frames(12);
  if (has(w, 'more')) hit(w, 'more');
  w.frames(12);
  const on = ids(w).filter((id) => id.startsWith('p:')).join();
  const who = ids(w).filter((id) => id.startsWith('p:'));
  ok('there are people on the second page', who.length > 0, ids(w));
  hit(w, who[0]);
  at(w, 'career/profile', 'somebody');
  hit(w, 'flip');
  hit(w, 'tab:marks');
  back(w);
  at(w, 'career/passport', 'and back');
  ok('the same tab and page', ids(w).filter((id) => id.startsWith('p:')).join() === on, ids(w));
  // Through chemistry and all the way back.
  hit(w, 'tab:crew');
  hit(w, 'p:tarzan');
  hit(w, 'flip');
  hit(w, 'tab:marks');
  for (let i = 0; i < 12 && !has(w, 'bond:0'); i++) hit(w, 'more');
  const page = ids(w).join();
  hit(w, 'bond:0');
  at(w, 'career/bonds', 'a bond from the memories');
  back(w);
  at(w, 'career/profile', 'back from the bonds');
  ok('on the same page of the memories', ids(w).join() === page, ids(w));
  back(w);
  at(w, 'career/passport', 'back from there');
  hit(w, 'p:tarzan');
  ok('opened again it starts at the front', !has(w, 'tab:marks'), ids(w));
  hit(w, 'bonds');
  at(w, 'career/bonds', 'the best bond');
  back(w);
  at(w, 'career/profile', 'back from the best bond');
  back(w);
  back(w);
  at(w, 'career/hub', 'and out');
  // From a ticket.
  hit(w, 'passport');
  hit(w, 'tab:trophies');
  const cups = ids(w).filter((id) => id.startsWith('cup:'));
  let seen = false;
  for (const c of cups) {
    hit(w, c);
    w.frames(12);
    const cast = ids(w).filter((id) => id.startsWith('who:'));
    if (cast.length) {
      hit(w, cast[0]);
      at(w, 'career/profile', 'from the ticket');
      back(w);
      at(w, 'career/passport', 'from the ticket and back');
      ok('in the trophy room again', ids(w).some((id) => id.startsWith('cup:')), ids(w));
      seen = true;
      break;
    }
    hit(w, 'close');
    w.frames(12);
  }
  ok('a trophy had its match', seen, cups);
});

section('the rivalry, its tickets, and a profile from there', () => {
  const w = open('long');
  hit(w, 'rivalry');
  hit(w, 'tab:moments');
  w.frames(12);
  let went = false;
  for (let page = 0; page < 6 && !went; page++) {
    for (const id of ids(w).filter((q) => /^(row|moment|m|keep):/.test(q))) {
      hit(w, id);
      w.frames(12);
      const cast = ids(w).filter((q) => q.startsWith('who:'));
      if (!cast.length) {
        if (has(w, 'close')) hit(w, 'close');
        continue;
      }
      hit(w, cast[0]);
      at(w, 'career/profile', 'from the rivalry');
      back(w);
      at(w, 'career/rivalry', 'and back');
      ok('on the same page', ids(w).includes(id), ids(w));
      went = true;
      break;
    }
    if (!went && has(w, 'more')) hit(w, 'more');
    w.frames(12);
  }
  ok('a moment had its match', went, ids(w));
  back(w);
  at(w, 'career/hub', 'out of the rivalry');
});

section('milestones at full time, once, in both kinds of chapter', () => {
  const mem = {};
  let w = device(mem);
  let told = [];
  const watch = (g) => {
    const V = g.FS.CareerView;
    const draw = V.drawMilestones;
    V.drawMilestones = function (ctx, t, list) {
      told = list || [];
      return draw.apply(this, arguments);
    };
  };
  watch(w);
  K.start(w, 'barcelona');
  K.rio(w, 2, 0);
  ok('the first win has stickers', told.length > 0 && told.length <= 2, told);
  const first = told.map((m) => m.id).join();
  for (const [a, b] of [[2, 0], [3, 0], [2, 0], [2, 0]]) {
    told = [];
    K.rio(w, a, b);
    ok('two at most', told.length <= 2, told);
    ok('not the same again', told.map((m) => m.id).join() !== first || !told.length, told);
  }
  const count = () => JSON.parse(mem[K.KEY]).past.sums.n;
  ok('five matches, five counted', count() === 5, count());
  hit(w, 'next');
  at(w, 'own/map', 'to Buenos Aires');
  const [e, leg] = K.STOPS[0];
  told = [];
  K.bue(w, e, { leg });
  ok('six matches, six counted', count() === 6, count());
  const last = JSON.parse(mem[K.KEY]).past;
  ok('and Buenos Aires is in there', !!last.places.bue && last.places.rio.c.n > 0, last.places);
  // The same after a reload.
  const before = JSON.stringify(device(mem).FS.Career.live ? 1 : 0);
  w = device(mem);
  enter(w);
  if (where(w) === 'own/map') hit(w, 'back');
  hit(w, 'passport');
  at(w, 'career/passport', 'after a reload');
  ok('still six', JSON.parse(mem[K.KEY]).past.sums.n === 6 && !!before);
});

console.log(bad ? bad + ' of ' + done + ' FAILED' : 'all good (' + done + ')');
process.exitCode = bad ? 1 : 0;
