'use strict';
// Headless check that nothing a player has is lost to a restore, an undo, a new career, a
// browser that stops half way or a second tab. The devices are the old saves of
// tools/compatkit.js, all made up. docs/legends/wave-4b-compatibility.md
//   node tools/compat-recovery.js
const K = require('./compatkit.js');
let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 300)));
}
// A check that cannot run on a broken game counts as failed, and the rest still run.
function part(name, f) {
  console.log(name);
  try {
    f();
  } catch (e) {
    ok(name + ' ran to the end', false, String(e && e.stack).slice(0, 280));
  }
}
const KEY = K.KEYS;
const BEFORE = KEY.before;
const copy = (o) => Object.assign({}, o);
// What the parts an undo replaces hold, as one text.
const PARTS = ['legends', 'practice', 'v1', 'classic', 'rookie'];
const held = (mem) => JSON.stringify(PARTS.map((k) => (KEY[k] in mem ? mem[KEY[k]] : null)));
const all = (mem) => JSON.stringify(Object.keys(mem).sort().map((k) => [k, mem[k]]));
const values = (mem) => Object.keys(mem).map((k) => mem[k]);

// A storage that hands on to mem. o.room: a byte limit. o.die: how many writes it takes
// before the page is gone. o.full: the write that fails, once.
function disk(mem, o) {
  o = o || {};
  let n = 0;
  const size = () => Object.keys(mem).reduce((t, k) => t + k.length + mem[k].length, 0);
  const step = () => {
    if (o.die !== undefined && n >= o.die) throw new Error('gone');
    if (o.full === n++) throw new Error('full');
  };
  return {
    mem,
    writes: () => n,
    size,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null),
    setItem(k, v) {
      step();
      v = String(v);
      if (o.room !== undefined && size() - (k in mem ? k.length + mem[k].length : 0) + k.length + v.length > o.room) throw new Error('quota');
      mem[k] = v;
    },
    removeItem(k) {
      step();
      delete mem[k];
    },
  };
}
const dev = (mem) => K.device(mem);
const codeOf = (name) => {
  const d = dev(K.get(name).store);
  return d.S.toCode(d.S.collect(d.w.localStorage));
};
const dataOf = (d, name) => d.S.fromText(codeOf(name)).data;
const play = (c, won) => {
  const p = c.begin();
  return p && c.finish({ attempt: p.attempt, score: won ? [2, 1] : [0, 1], pens: null, winner: won ? 0 : 1 });
};
// A Rookie career that has been started, and played when asked.
const rookieText = (home, played) => {
  const mem = {};
  const c = dev(mem).open('rookie', () => (home.length % 7) / 10);
  c.start(home);
  if (played) play(c, true);
  return mem[KEY.rookie];
};
// A copy with a career that has a match ready to play.
const newStart = () => ({ v: 1, at: '2026-12-27', rookie: JSON.parse(rookieText('brazil', false)) });
const DEVICE = 'ven/veteran';
const OTHER = 'w3b/veteran';

part('copies', () => {
  for (const name of K.names()) {
    const from = K.get(name).store;
    const d = dev(copy(from));
    const data = d.S.collect(d.w.localStorage);
    const made = d.S.fromText(d.S.toCode(data));
    const to = {};
    const e = dev(to);
    const did = !!made.data && e.S.restore(e.w.localStorage, made.data);
    // A copy moves a version 1 career to the new shape: it is compared in that shape.
    const had = copy(from);
    if (from[KEY.v1] && !from[KEY.classic]) had[KEY.classic] = JSON.stringify(d.FS.CareerSave.read(JSON.parse(from[KEY.v1])));
    const gone = K.lost(K.ledger(had), K.ledger(to)).filter((t) => !/^aside/.test(t));
    if (!did || gone.length) ok(name + ' goes to a new device with nothing lost', false, gone);
  }
  ok('every old device was copied to a new one', true);
});

part('a restore and its undo, again and again', () => {
  let mem = K.get(DEVICE).store;
  const was = held(mem);
  const ledger = K.ledger(mem);
  let d = dev(mem);
  ok('a restore goes in', d.S.restore(d.w.localStorage, dataOf(d, OTHER)));
  const restored = held(mem);
  for (let i = 0; i < 4; i++) {
    d = dev(mem);
    ok('undo ' + (i + 1) + ' after a reload', d.S.undo(d.w.localStorage) && held(mem) === (i % 2 ? restored : was), K.lost(ledger, K.ledger(mem)));
    ok('and it can be undone too', d.S.canUndo(d.w.localStorage));
  }
});

part('undo after playing on', () => {
  const mem = K.get(DEVICE).store;
  let d = dev(mem);
  d.S.restore(d.w.localStorage, newStart());
  d = dev(mem);
  ok('nothing earned yet: nothing to ask', !!d.S.undoInfo && d.S.undoInfo(d.w.localStorage).ask === false);
  play(d.open('rookie'), true);
  const after = K.ledger(mem);
  d = dev(mem);
  const info = d.S.undoInfo && d.S.undoInfo(d.w.localStorage);
  ok('something earned since: it asks first', !!info && info.ask === true && info.parts.some((p) => /Rookie/.test(p.title)), info);
  d.S.undo(d.w.localStorage);
  d = dev(mem);
  ok('and what was earned can be brought back', d.S.undo(d.w.localStorage) && !K.lost(after, K.ledger(mem)).length, K.lost(after, K.ledger(mem)));
});

part('undo data written by the game published today', () => {
  const old = K.get(OTHER).store;
  const mem = K.get(DEVICE).store;
  mem[BEFORE] = JSON.stringify({ [KEY.rookie]: old[KEY.rookie], [KEY.classic]: old[KEY.classic] });
  const was = held(mem);
  let d = dev(mem);
  ok('it asks, since it cannot know', !!d.S.undoInfo && d.S.undoInfo(d.w.localStorage).ask === true);
  ok('it is still accepted', d.S.undo(d.w.localStorage) && mem[KEY.rookie] === old[KEY.rookie]);
  d = dev(mem);
  ok('and can itself be undone', d.S.undo(d.w.localStorage) && held(mem) === was);
});

part('two restores in a row', () => {
  const mem = K.get(DEVICE).store;
  const was = held(mem);
  let d = dev(mem);
  d.S.restore(d.w.localStorage, dataOf(d, OTHER));
  d = dev(mem);
  d.S.restore(d.w.localStorage, dataOf(d, OTHER));
  d = dev(mem);
  d.S.restore(d.w.localStorage, dataOf(d, 'w2/veteran'));
  d = dev(mem);
  ok('the first undo is kept: it brings back what was here before them all', d.S.undo(d.w.localStorage) && held(mem) === was);
  d = dev(mem);
  d.S.restore(d.w.localStorage, newStart());
  play(dev(mem).open('rookie'), true);
  const earned = held(mem);
  d = dev(mem);
  d.S.restore(d.w.localStorage, dataOf(d, 'w2/veteran'));
  d = dev(mem);
  ok('but with something earned in between, that is what undo brings back', d.S.undo(d.w.localStorage) && held(mem) === earned);
});

part('a copy with only an album keeps the undo there is', () => {
  const mem = K.get(DEVICE).store;
  const was = held(mem);
  const d = dev(mem);
  d.S.restore(d.w.localStorage, dataOf(d, OTHER));
  d.S.restore(d.w.localStorage, { v: 1, album: JSON.parse(K.get('w1/veteran').store[KEY.album]) });
  ok('undo still brings back what the first restore replaced', d.S.undo(d.w.localStorage) && held(mem) === was);
});

// The page is gone after write n: then it is opened again.
function cut(what, start, act, fine) {
  let n = 0;
  for (; n < 40; n++) {
    const mem = copy(start);
    const d = dev(mem);
    const store = disk(mem, { die: n });
    let done = false;
    try {
      done = act(d, store);
    } catch (e) {
      // the page is gone
    }
    if (done) break;
    const why = fine(mem);
    if (why !== true) return ok(what + ': gone after write ' + n, false, why);
  }
  ok(what + ': gone after any of its ' + n + ' writes, the old or the new can be had back', n > 1);
}
part('interrupted', () => {
  const start = K.get(DEVICE).store;
  const was = held(start);
  const d0 = dev(copy(start));
  const data = dataOf(d0, OTHER);
  const restored = (() => {
    const mem = copy(start);
    const d = dev(mem);
    d.S.restore(d.w.localStorage, data);
    return mem;
  })();
  const undone = (mem) => {
    const now = held(mem);
    if (now === was) return true;
    const d = dev(mem);
    if (!d.S.undo(d.w.localStorage)) return 'no undo';
    return held(mem) === was || K.lost(K.ledger(start), K.ledger(mem));
  };
  cut('a restore', start, (d, store) => d.S.restore(store, data), undone);
  // The same undo, finished after the cut: what was before, and then what there was.
  cut('an undo', restored, (d, store) => d.S.undo(store), (mem) => {
    const now = held(mem);
    let d = dev(mem);
    if (now !== was && (!d.S.undo(d.w.localStorage) || held(mem) !== was)) return ['the old one is not back', K.lost(K.ledger(start), K.ledger(mem))];
    if (now === held(restored)) return true;
    d = dev(mem);
    if (now === was) return true;
    return (d.S.undo(d.w.localStorage) && held(mem) === held(restored)) || 'the newer one is not back';
  });
  // A second restore of the same copy, cut: the first undo is still the one.
  cut('a restore tried again', restored, (d, store) => d.S.restore(store, data), undone);
  // A new Rookie career over one that was played, with another one already put aside.
  const two = copy(start);
  two[KEY.aside] = rookieText('brazil', false);
  cut('a new career', two, (d, store) => d.FS.Career.create({ slot: 'rookie', storage: store }).start('argentina') && store.writes() > 0 && JSON.parse(store.mem[KEY.rookie]).origin === 'argentina', (mem) =>
    values(mem).includes(start[KEY.rookie]) || 'the old career is nowhere');
  // Bringing the replaced one back.
  two[KEY.aside] = rookieText('brazil', true);
  cut('bringing a career back', two, (d, store) => d.S.swap(store), (mem) => (values(mem).includes(two[KEY.rookie]) && values(mem).includes(two[KEY.aside]) ? true : 'one is nowhere'));
  // And it is offered again.
  for (let n = 1; n < 4; n++) {
    const mem = copy(two);
    const d = dev(mem);
    d.S.swap(disk(mem, { die: n }));
    const e = dev(mem);
    const have = [mem[KEY.rookie]].concat((e.S.kept ? e.S.kept(e.w.localStorage) : []).map((q) => mem[q.key]));
    ok('after a cut at write ' + n + ' both careers are on show', have.includes(two[KEY.rookie]) && have.includes(two[KEY.aside]));
  }
  // An ordinary save: one write.
  const one = copy(start);
  const d = dev(one);
  const c = d.FS.Career.create({ slot: 'rookie', storage: disk(one, { die: 0 }) });
  c.load();
  play(c, true);
  ok('a save that never happens leaves the old one', one[KEY.rookie] === start[KEY.rookie]);
});

part('no room', () => {
  const start = K.get(DEVICE).store;
  const d0 = dev(copy(start));
  const big = dataOf(d0, OTHER);
  const size = disk(copy(start)).size();
  let lies = 0;
  let wins = 0;
  for (let room = size; room < size * 2.4; room += 3989) {
    const mem = copy(start);
    const d = dev(mem);
    if (d.S.restore(disk(mem, { room }), big)) wins++;
    else if (all(mem) !== all(start)) lies++;
  }
  ok('a restore that does not fit changes nothing at all', !lies, lies);
  ok('and one that fits goes in', wins > 0);
  const mem0 = copy(start);
  const d = dev(mem0);
  d.S.restore(d.w.localStorage, big);
  const full = disk(copy(mem0)).size();
  lies = 0;
  let back = 0;
  for (let room = full; room < full * 2; room += 3989) {
    const mem = copy(mem0);
    const e = dev(mem);
    if (e.S.undo(disk(mem, { room }))) back++;
    else if (all(mem) !== all(mem0)) lies++;
  }
  ok('an undo that does not fit changes nothing at all', !lies, lies);
  ok('and it works with a little room', back > 0, back);
  // Rolling back with no room to spare: one key shrinks and another grows, and the
  // shrunk one can only go back once the grown one has.
  const powers = Array.from({ length: 40 }, (x, i) => ({ name: 'POWER ' + i, shout: 'TOMA', act: 'throw', fx: 'knock' }));
  const small = { [KEY.legends]: JSON.stringify(dev({}).FS.Legends.cleanStore({ powers })), [KEY.rookie]: rookieText('brazil', false), [KEY.practice]: '{"best":1}' };
  const grow = { v: 1, legends: { list: [], best: 1 }, rookie: JSON.parse(start[KEY.rookie]) };
  const after = copy(small);
  {
    const e = dev(after);
    e.S.restore(e.w.localStorage, grow);
    delete after[BEFORE];
  }
  lies = 0;
  let stopped = 0;
  for (const spare of [200, 3000, 12000, 20000]) {
    // n: a write that also fails on top, the ones of the rollback among them.
    for (let n = -1; n < 9; n++) {
      const mem = copy(small);
      const e = dev(mem);
      const room = Math.max(disk(copy(small)).size(), disk(copy(after)).size()) + spare;
      if (e.S.restore(disk(mem, { room, full: n }), grow) || all(mem) === all(small)) continue;
      // Not all put back: only when a write failed on top, and then it says so and can be undone.
      stopped++;
      const f = dev(mem);
      if (n < 0 || !e.S.stuck || (held(mem) !== held(small) && !(f.S.undo(f.w.localStorage) && held(mem) === held(small)))) lies++;
    }
  }
  ok('a rollback with no room to spare puts everything back, or says it could not', !lies, [lies, stopped]);
});

part('a browser that will not', () => {
  const start = K.get(DEVICE).store;
  const d0 = dev(copy(start));
  const data = dataOf(d0, OTHER);
  const no = () => {
    throw new Error('blocked');
  };
  for (const [name, store] of [['nothing works', { getItem: no, setItem: no, removeItem: no }], ['it will not read', { getItem: no, setItem() {}, removeItem() {} }], ['there is none', null]]) {
    const d = dev({});
    ok(name + ': nothing throws and nothing claims to be done', !d.S.restore(store, data) && !d.S.undo(store) && !d.S.canUndo(store) && !d.S.swap(store) && !d.S.stuck);
    const c = d.FS.Career.create({ slot: 'rookie', storage: store });
    c.load();
    ok(name + ': a career can still be played, and says it is not saved', c.start('brazil') && !!play(c, true) && !c.saved);
  }
  const mem = copy(start);
  const d = dev(mem);
  d.w.breakStore = true;
  ok('it will not write: a restore changes nothing', !d.S.restore(d.w.localStorage, data) && all(mem) === all(start));
  // Stops taking writes half way, and stays stopped.
  const half = copy(start);
  const e = dev(half);
  const did = e.S.restore(disk(half, { die: 3 }), data);
  ok('stopped half way for good: it does not say nothing changed, and undo is there', !did && e.S.stuck === true && e.S.canUndo(disk(half)), e.S.stuck);
});

part('new careers over old ones', () => {
  const played = K.get(DEVICE).store[KEY.rookie];
  const older = rookieText('brazil', true);
  const fresh = rookieText('madrid', false);
  const start = (mem, home) => {
    const c = dev(mem).open('rookie');
    return c.start(home) && c;
  };
  let mem = { [KEY.rookie]: played };
  start(mem, 'brazil');
  start(mem, 'argentina');
  start(mem, 'madrid');
  ok('starting again and again keeps the one that was played', mem[KEY.aside] === played);
  mem = { [KEY.aside]: played, [KEY.rookie]: fresh };
  start(mem, 'argentina');
  ok('an untouched one never pushes out a played one', mem[KEY.aside] === played);
  mem = { [KEY.aside]: played, [KEY.rookie]: '{"v":9,"rules":"rookie"}' };
  start(mem, 'argentina');
  ok('nor does one that cannot be read, and it is kept too', mem[KEY.aside] === played && mem[KEY.rookie + '.bad'] === '{"v":9,"rules":"rookie"}', Object.keys(mem));
  mem[KEY.rookie] = '{"v":10,"rules":"rookie"}';
  start(mem, 'brazil');
  ok('a second one that cannot be read does not write over the first', values(mem).includes('{"v":9,"rules":"rookie"}') && values(mem).includes('{"v":10,"rules":"rookie"}'));
  mem = { [KEY.aside]: '{"v":9,"rules":"rookie"}', [KEY.rookie]: played };
  start(mem, 'argentina');
  ok('what cannot be read in the recovery place is moved, not lost', mem[KEY.aside] === played && values(mem).includes('{"v":9,"rules":"rookie"}'));

  // A played one that would be lost for good is named before.
  mem = { [KEY.aside]: older, [KEY.rookie]: played };
  let d = dev(mem);
  ok('one that would be lost for good is named, with its level', !!d.S.doomed && /Brazil Rookie career.*captain level \d/.test(d.S.doomed(d.w.localStorage)), d.S.doomed && d.S.doomed(d.w.localStorage));
  for (const m of [{ [KEY.rookie]: played }, { [KEY.aside]: older, [KEY.rookie]: fresh }, { [KEY.aside]: fresh, [KEY.rookie]: played }]) {
    d = dev(m);
    ok('and nothing is named when nothing is lost', !!d.S.doomed && d.S.doomed(d.w.localStorage) === '');
  }
  d = dev(mem);
  d.FS.Road.open('rookie');
  d.FS.CareerView.on({ a: 'go', to: 'origin' });
  ok('the screen for a new career is told', /Brazil/.test(d.FS.CareerView.kit.S.extra.gone || ''), d.FS.CareerView.kit.S.extra);

  // Classic is only started over by code, but never over what cannot be read.
  mem = { [KEY.classic]: '{"v":9}' };
  d = dev(mem);
  const c = d.open('classic');
  ok('a Classic career that cannot be read is put aside before a new one', c.how === 'broken' && c.start('brazil') && mem[KEY.classic + '.bad'] === '{"v":9}', Object.keys(mem));
});

part('getting one back from SAVES', () => {
  const played = K.get(DEVICE).store[KEY.rookie];
  const odd = '{"v":9,"rules":"rookie","later":1}';
  const mem = { [KEY.rookie]: odd };
  let d = dev(mem);
  d.open('rookie').start('argentina');
  const mine = mem[KEY.rookie];
  d = dev(mem);
  const kept = d.S.kept ? d.S.kept(d.w.localStorage) : [];
  ok('one that cannot be read is on show', kept.length === 1 && kept[0].say === '', kept);
  ok('and can be put back, keeping the other', d.S.swap(d.w.localStorage, kept[0] && kept[0].key) && mem[KEY.rookie] === odd && values(mem).includes(mine));
  // One put aside by an older game into the recovery place itself.
  const old = { [KEY.aside]: odd, [KEY.rookie]: played };
  d = dev(old);
  const k2 = d.S.kept ? d.S.kept(d.w.localStorage) : [];
  ok('also one an older game put aside', k2.length === 1 && d.S.swap(d.w.localStorage, k2[0].key) && old[KEY.rookie] === odd && old[KEY.aside] === played);
  // A restore over a career this game cannot read keeps it, undo or not.
  const newer = K.get(DEVICE).store;
  newer[KEY.rookie] = odd;
  d = dev(newer);
  d.S.restore(d.w.localStorage, dataOf(d, OTHER));
  d.S.restore(d.w.localStorage, dataOf(d, 'w2/veteran'));
  play(d.open('rookie'), true);
  d.S.restore(d.w.localStorage, dataOf(d, OTHER));
  ok('a restore never writes over what cannot be read', newer[KEY.rookie + '.bad'] === odd, Object.keys(newer));
});

part('a copy too big to read', () => {
  const d = dev({});
  const data = { v: 1, at: '2026-12-27', practice: { best: 1, pad: 'x'.repeat(1600000) } };
  ok('such a copy is not handed out', !!d.S.fileOf && d.S.fileOf(data) === null);
  const full = { v: 1, at: '2026-12-27', practice: { best: 1, pad: 'x'.repeat(1000000) } };
  ok('the fullest collection there can be fits in one', d.S.toCode(full).length > 1300000 && !!d.S.fromText(d.S.fileOf(full)).data);
  ok('any other is, and reads back', !!d.S.fileOf && !!d.S.fromText(d.S.fileOf({ v: 1, at: '2026-12-27', practice: { best: 2 } })).data);
});

part('two tabs, and twice', () => {
  const mem = { [KEY.rookie]: rookieText('brazil', false) };
  const a = dev(mem).open('rookie');
  const b = dev(mem).open('rookie');
  const p = a.begin();
  const r = { attempt: p.attempt, score: [0, 1], pens: null, winner: 1 };
  ok('the other tab cannot begin over it unaware', b.begin() === null);
  ok('a result counts once', !!a.finish(r));
  const once = mem[KEY.rookie];
  ok('the same result again does nothing', !a.finish(r) && mem[KEY.rookie] === once);
  ok('nor from the other tab', !b.finish(r) && mem[KEY.rookie] === once);
  // Both begin a match on the same career, the second after the first has.
  const m1 = { [KEY.rookie]: rookieText('madrid', false) };
  const c1 = dev(m1).open('rookie');
  const c2 = dev(m1).open('rookie');
  const q1 = c1.begin();
  c2.begin();
  const q2 = c2.begin();
  const lose = (c, plan) => c.finish({ attempt: plan.attempt, score: [0, 1], pens: null, winner: 1 });
  const first = lose(c1, q1);
  const second = q2 && lose(c2, q2);
  const career = JSON.parse(m1[KEY.rookie]);
  ok('of two matches on the same career exactly one counts', !first !== !second && career.meetings.length === 1, [!!first, !!second, career.meetings.length]);

  // A tab left open while another one restores: its next save must not put the old one back.
  const m2 = K.get(DEVICE).store;
  const stale = dev(m2).open('rookie');
  const t = dev(m2);
  t.S.restore(t.w.localStorage, dataOf(t, OTHER));
  const restored = m2[KEY.rookie];
  play(stale, true);
  ok('a tab left open takes what a restore put there', m2[KEY.rookie] === restored);
  // The Legends and practice of a tab left open, saved after another tab restored.
  const m4 = { [KEY.legends]: JSON.stringify(dev({}).FS.Legends.cleanStore({ best: 2 })), [KEY.practice]: '{"best":3}' };
  const open = dev(m4);
  const other = dev(m4);
  other.S.restore(other.w.localStorage, { v: 1, legends: { best: 9, beaten: ['salsa'] }, practice: { best: 20 } });
  open.FS.Legends.save();
  open.w.FS.App.match = { prac: {}, pracApply() {} };
  open.w.FS.App.practiceAct('slow');
  const shelf = JSON.parse(m4[KEY.legends]);
  ok('a tab left open does not take back what a restore brought, Legends or practice', shelf.best === 9 && shelf.beaten[0] === 'salsa' && JSON.parse(m4[KEY.practice]).best === 20, [shelf.best, m4[KEY.practice]]);
  // Warned in one tab, changed in another, pressed in the first.
  const m3 = { [KEY.rookie]: K.get(DEVICE).store[KEY.rookie] };
  const x = dev(m3).open('rookie');
  const y = dev(m3).open('rookie');
  y.start('brazil');
  const theirs = m3[KEY.rookie];
  ok('a new career from a tab left open does nothing the first time', x.start('argentina') === false && m3[KEY.rookie] === theirs && values(m3).includes(K.get(DEVICE).store[KEY.rookie]));
});

console.log(bad ? bad + ' FAILED' : 'OK');
process.exitCode = bad ? 1 : 0;
