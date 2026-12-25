'use strict';
// Paris: the cast obeys the creator, the crews are legal, and everything anybody
// can say fits its place, whatever happened before. docs/legends/paris.md
//   node tools/paris-castcheck.js
const { load, ok, same, section, done } = require('./paris-load.js');
const w = load();
const FS = w.FS;
const L = FS.Legends;
const Cast = FS.ParisCast;
const fx = require('./paris-fixture.js')(FS);

for (const id of Object.keys(Cast.PEOPLE)) {
  const P = Cast.PEOPLE[id];
  const l = Cast.legend(id);
  ok(P.id === id && P.nick && P.role && P.bio && P.style && P.icon && /^[A-Z]{3}$/.test(P.short) && P.crew.length <= 18, id + ': who');
  ok(P.bio.length <= 70 && P.style.length <= 50, id + ': bio ' + P.bio.length + ', style ' + P.style.length);
  if (Cast.RAW[id]) same(l, Cast.RAW[id], id + ' as written');
  if (Cast.RAW[id]) ok(L.left(l) === 0, id + ' spends the budget');
  if (Cast.RAW[id]) ok(!FS.Words.bad(l.n) && !FS.Words.bad(l.power.name) && !FS.Words.bad(l.power.shout), id + ': clean words');
}
for (const p of [Cast.THREAD, Cast.BELL]) same(L.cleanPower(p), p, p.name);
const cow = require('fs').readFileSync(require('path').join(__dirname, '../js/chapters/buenosaires.js'), 'utf8').match(/const COWBELL = (\{.*?\});/)[1];
same(new Function('return ' + cow)(), Cast.BELL, 'the cowbell is the one from Buenos Aires');
section('nine people, and two powers to sew with');

const all = FS.STARS.map((s) => s.id);
for (const home of fx.HOMES.concat('mine')) {
  for (const o of [{}, { big: true }]) {
    const c = fx.ctx(home, o);
    if (o.big) c.you.owned = all.slice();
    for (const id of Object.keys(Cast.PEOPLE)) {
      const t = Cast.squad(id, { you: c.you, rival: c.rival });
      const four = [c.you.gk].concat(c.you.out);
      ok(FS.STARS.find((s) => s.id === t.gk).pos === 'gk' && !four.includes(t.gk), id + ': keeper');
      ok(t.out.length === 2 && t.out[0] !== t.out[1] && t.out.every((k) => FS.STARS.find((s) => s.id === k).pos !== 'gk' && !four.includes(k)), id + ': two outfield, not yours');
      if (id === 'odile') ok(t.out.every((k) => FS.STARS.find((s) => s.id === k).stats.spd >= 90), 'the couriers are fast');
      same(Cast.squad(id, { you: c.you, rival: c.rival }), t, id + ': the same every time');
    }
  }
}
section('legal crews against any collection');

const EVENTS = ['train', 'critic', 'rush', 'roof', 'guests', 'duo', 'chef', 'mime', 'ourlet', 'pigeon'];
const WHO = Object.keys(Cast.PEOPLE).concat('you', 'rival', 'gerard');
const R = (won, a, b, pens) => ({ won, score: [a, b], pens: pens || null });
let n = 0;
const seen = new Set();
function hear(list, what) {
  ok(Array.isArray(list) && list.length >= 1 && list.length <= 4, what + ': ' + (list && list.length) + ' lines');
  for (const q of list) {
    n++;
    seen.add(q.text);
    ok(WHO.includes(q.who), what + ': who is ' + q.who);
    ok(typeof q.text === 'string' && q.text && q.text.length <= 90 && !/undefined|null|NaN|\[object/.test(q.text), what + ' (' + (q.text || '').length + '): ' + q.text);
    ok(!/[—]/.test(q.text), what + ': a long dash: ' + q.text);
  }
}
const captains = Object.values(FS.Career.CAPTAINS).filter((c) => !['Profe Siesta', 'Nonna Cañón'].includes(c));
same(captains.slice().sort(), Cast.VOICES.slice().sort(), 'every rival captain has a voice');
const long = 'WWWWWWWWWWWW';
for (const rivalCaptain of captains.concat('Somebody New')) {
  for (const last of [null, R(true, 9, 1), R(false, 0, 9), R(true, 2, 2, [13, 12]), R(false, 2, 2, [12, 13])]) {
    for (const record of [{ w: 0, l: 0 }, { w: 3, l: 0 }, { w: 0, l: 3 }, { w: 2, l: 2 }]) {
      for (const k of [0, 1, 2, 3]) {
        const some = { rivalCaptain, last, record, count: record.w + record.l, captain: long, you: long, rival: 'MMMMMMMMMMMM', signedRival: k & 1 ? 'Juan Chote' : '', signedYou: k & 2 ? 'Caroloca' : '', cold: k === 3,
          duo: k ? { a: long, b: 'MMMMMMMMMMMM', name: k > 1 ? 'THE MAGICIANS' : '', bond: k === 3 ? 'RIDE OR DIE' : 'CAGE MATES', n: record.w } : null,
          theirs: k > 1 ? { a: long, b: k === 2 ? 'MMMMMMMMMMMM' : '', name: 'THE ENFORCERS', counter: '', star: !!record.l } : null, fired: k ? { name: 'THE MAGICIANS', n: k === 1 ? 1 : 99 } : null, foeFired: k > 1 ? { name: 'THE ENFORCERS', n: 2 } : null, friends: k * 2, look: ['', 'feet', 'boot', 'heart'][k], dented: !!(k & 1), nina: !!(k & 2), power: k ? 'WWWWWWWWWWWWWWWWWW' : '', wear: k > 1, style: k * 400, stars: k * 8, wins: k, lost: k, help: k >= 2, best: k * 3 };
        for (const e of EVENTS) {
          const about = Object.assign({}, some, { won: !!(k & 1), score: k & 1 ? [k + 1, 0] : [0, k + 1], pens: k === 2 ? [2, 3] : null });
          hear(Cast.scene(e, 'before', some), rivalCaptain + ' ' + e + ' before');
          hear(Cast.scene(e, 'after', about), rivalCaptain + ' ' + e + ' after');
          const t = Cast.news(e, about);
          ok(t.title && t.title.length <= 34 && t.sub && t.sub.length <= 80, e + ' news: ' + t.title + ' / ' + t.sub);
          const b = Cast.blurb(e, some);
          ok(b && b.length <= 90, e + ' blurb: ' + b);
        }
        for (const when of ['look', 'atelier', 'sewn', 'champion']) hear(Cast.scene('', when, some), when);
      }
    }
  }
}
hear(Cast.scene('guests', 'before', {}), 'with nothing known');
section(n + ' lines heard, ' + seen.size + ' different, all of them fit');
done('cast: all good');
