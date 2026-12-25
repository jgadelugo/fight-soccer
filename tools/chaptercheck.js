'use strict';
// Headless check of the Road to Legend chapters (docs/legends/chapter-interface.md).
// 1. Every registered chapter is legal with the whole game loaded.
// 2. The registry: order, ids, what it turns down and why, and a broken chapter
//    never takes the game down with it.
// 3. A chapter that runs itself is accepted, by the same door.
//   node tools/chaptercheck.js
const game = require('./headless.js');

let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 30) console.log('  FAIL ' + what);
};
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};

const said = [];
const w = game({ console: Object.assign({}, console, { error: (t) => said.push(String(t)) }) });
const FS = w.FS;
const Ch = FS.CareerChapters;

ok(said.length === 0, 'the game loads without a complaint: ' + said.join(' / '));
ok(Ch.list().length > 0 && Ch.list()[0].id === 'rio', 'Rio comes first');
for (const ch of Ch.list()) {
  const p = Ch.problems(ch, true);
  ok(p.length === 0, ch.id + ': ' + p.join('; '));
  const i = Ch.info(ch);
  ok(i.after === null || !!Ch.get(i.after), ch.id + ' opens after ' + i.after + ', which is not there');
  ok(Ch[ch.id] === ch && Ch.get(ch.id) === ch, ch.id + ' is found by its id');
  if (Ch.runsItself(ch)) continue;
  // Every word comes out as text, with nothing in it that was never filled in.
  for (const ctx of [{ you: 'Barcelona', rival: 'Madrid', signed: 'Zizou', won: 1, lost: 0, chapter: ch.id, tries: 0 }, { you: 'Brazil', rival: 'Argentina', signed: null, won: 0, lost: 3, chapter: ch.id, tries: 2 }]) {
    const say = (words, what) => {
      if (words === undefined) return;
      for (let k = 0; k < (Array.isArray(words) ? words.length : 1); k++) {
        const t = Ch.say(words, ctx, k);
        ok(t && !/undefined|null|NaN|\[object/.test(t) && t.length <= 110, ch.id + ' ' + what + ' says: ' + t);
      }
    };
    say(ch.intro, 'intro');
    say(ch.done.line, 'done');
    for (const f of ch.fixtures) {
      say(f.blurb, f.id + ' blurb');
      for (const k of ['hello', 'again', 'won', 'lost']) say((f.talk || {})[k], f.id + ' ' + k);
      say((f.scene || {}).lines, f.id + ' scene');
    }
  }
}
section('every registered chapter is legal: ' + Ch.list().map((c) => c.id).join(', '));

// ------------------------------------------------------------ what it turns down
const kit = { c1: '#112233', c2: '#445566', shorts: '#778899', socks: '#aabbcc', gk: '#ddeeff' };
const good = (over) => Object.assign({
  id: 'test', order: 7, name: 'TEST', place: 'Test', venue: 'par', unlock: { after: 'rio' },
  fixtures: [{ id: 'one', kind: 'local', title: 'ONE', blurb: 'One.', opponent: { captain: 'siesta', short: 'TST', kit, gk: 'arana', out: ['rei', 'diez'] } }],
  done: { headline: 'DONE', line: 'Done.' },
}, over);
const fx = (over) => good({ fixtures: [Object.assign({}, good().fixtures[0], over)] });
ok(Ch.problems(good(), true).length === 0, 'a small chapter is fine: ' + Ch.problems(good(), true).join('; '));
const wrong = {
  'no id': good({ id: 'Not An Id' }), 'no such venue': good({ venue: 'mars' }), 'after itself': good({ unlock: { after: 'test' } }), 'no fixtures': good({ fixtures: [] }),
  'ten fixtures': good({ fixtures: Array.from({ length: 10 }, (q, i) => Object.assign({}, good().fixtures[0], { id: 'f' + i })) }),
  'the same id twice': good({ fixtures: [good().fixtures[0], good().fixtures[0]] }), 'no kind': fx({ kind: 'cup' }), 'a long title': fx({ title: 'X'.repeat(23) }),
  'an unknown captain': fx({ opponent: { captain: 'nobody', short: 'TST', kit, gk: 'arana', out: ['rei', 'diez'] } }),
  'an outfielder in goal': fx({ opponent: { captain: 'siesta', short: 'TST', kit, gk: 'rei', out: ['diez', 'zizou'] } }),
  'one outfielder': fx({ opponent: { captain: 'siesta', short: 'TST', kit, gk: 'arana', out: ['rei'] } }), 'an unknown item': fx({ rules: { items: ['rocket'] } }),
  'a rule nobody knows': fx({ rules: { gravity: 2 } }), 'a draw': fx({ rules: { ending: 'draw' } }), 'a huge start': fx({ start: { score: [9, 0] } }),
  'three in the bin': fx({ start: { bin: [[0, 1, 9], [0, 2, 9], [0, 3, 9]] } }), 'an unknown reward': fx({ rewards: { win: [{ k: 'money', n: 5 }] } }),
  'an objective with no test': fx({ objectives: [{ id: 'a', text: 'A' }] }),
  'a captain over budget': good({ captains: { boss: Object.assign({}, FS.Rivals[0], { stats: { spd: 99, sho: 99, pas: 99, skl: 99, str: 99 } }) } }),
};
for (const k of Object.keys(wrong)) ok(Ch.problems(wrong[k], true).length > 0, 'turned down: ' + k);
const before = Ch.list().length;
said.length = 0;
ok(Ch.add(wrong['no kind']) === false && said.length === 1 && Ch.list().length === before && Ch.get('test') === null, 'a broken chapter is left out, and the console says why');
ok(Ch.add(good({ id: 'rio' })) === false, 'an id that is taken');
ok(Ch.add(good({ id: 'list' })) === false && typeof Ch.list === 'function', 'an id that would cover up the registry');
ok(Ch.add(good({ order: 7 })) === true && Ch.list()[Ch.list().length - 1].id === 'test' && Ch.test.id === 'test', 'a good one goes in, in order');
ok(Ch.fixture('test', 'one').title === 'ONE' && Ch.fixture('test', 'two') === null && Ch.fixture('nope', 'one') === null, 'fixtures by id');
Ch.drop('test');
ok(Ch.get('test') === null && Ch.test === undefined && Ch.list().length === before, 'and out again');
ok(Ch.say(['a', 'b'], {}, 3) === 'b' && Ch.say((c) => c.you, { you: 'X' }) === 'X' && Ch.say(() => { throw new Error('no'); }) === '' && Ch.say(undefined) === '', 'words');
section('the registry');

// ------------------------------------------------------------ one that runs itself
const nothing = () => {};
const screens = { open: nothing, refresh: nothing, step: nothing, tap: nothing, draw: nothing, drawResult: nothing, items: () => [] };
const own = (over) => Object.assign({
  id: 'own', v: 1, n: 8, name: 'OWN', city: 'Own', venue: 'bue', after: 'rio', ui: () => screens, fresh: () => ({ v: 1, at: 0 }),
  read: (s) => (s && s.v === 1 ? { v: 1, at: s.at } : null), view: () => ({}), plan: () => null, report: () => ({}), finish: () => null, act: () => null, stars: () => ({ got: 0, max: 0 }), cleared: (s) => s.at > 0,
}, over);
ok(Ch.problems(own(), true).length === 0, 'fine: ' + Ch.problems(own(), true).join('; '));
ok(Ch.problems(own({ read: () => null }), true).length > 0, 'its read() must take its own fresh()');
ok(Ch.problems(own({ read: (s) => s }), true).length > 0, 'its read() must turn down nonsense');
ok(Ch.problems(own({ finish: undefined }), false).length > 0 && Ch.problems(own({ ui: screens }), false).length > 0, 'nothing may be missing');
ok(Ch.add(own()) && Ch.info(Ch.own).own === true && Ch.info(Ch.own).order === 8 && Ch.fixture('own', 'x') === null, 'by the same door');
Ch.drop('own');
section('a chapter that runs itself');

// Whatever you wear, they can be told from you, in every pairing there is.
{
  const homes = Array.from(FS.Career.origins(), (o) => o.origin.kit).concat(Array.from(FS.Career.KITS));
  const theirs = homes.concat(Array.from(Ch.rio.fixtures, (f) => f.opponent.kit).filter(Boolean));
  for (const you of homes) {
    for (const k of theirs) {
      const worn = Ch.kit(k, you);
      ok(Ch.apart(worn.c1, you.c1) >= 150, 'too alike: ' + you.c1 + ' and ' + worn.c1);
      ok(Ch.apart(k.c1, you.c1) < 150 || worn === k, 'changed for nothing: ' + k.c1);
    }
  }
  const K = Array.from(FS.Career.KITS);
  ok(K.every((a, i) => K.every((b, j) => i === j || Ch.apart(a.c1, b.c1) >= 150)), 'two kits of your own to pick from look the same');
  section('nobody wears your colours');
}

console.log(bad ? bad + ' PROBLEMS' : 'chapters: all good');
process.exit(bad ? 1 : 0);
