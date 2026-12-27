'use strict';
// Fight Soccer — Wave 4B, history: the shelf, the album and a career that hold what this
// game cannot read: damaged text, and things a newer game put there. None of it may be
// written over or quietly thrown away. docs/legends/wave-4b-compatibility.md
//   node tools/compat-history-newer.js
const K = require('./compatkit.js');

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 300)));
}
function part(what, f) {
  try {
    f();
  } catch (e) {
    ok(what + ' threw', false, String(e.stack || e).split('\n').slice(0, 4).join(' | '));
  }
}
const J = JSON.stringify;
const SHELF = K.KEYS.legends;
const ALBUM = K.KEYS.album;
const CAREER = K.KEYS.classic;
const full = () => K.get('v30/veteran').store;
const names = (t) => JSON.parse(t).list.map((l) => l.n);

// ------------------------------------------------------------------- the shelf
const touch = (d) => {
  d.FS.Legends.store.best += 1;
  return d.FS.Legends.save();
};
part('a damaged shelf', () => {
  const whole = full()[SHELF];
  const texts = [whole.slice(0, whole.length - 40), whole.slice(0, 200), '[1,2]', '"x"', '7', '{"list":"' + 'gone"}'];
  for (const text of texts) {
    const mem = { [SHELF]: text };
    const d = K.device(mem);
    ok('a damaged shelf is not written over by loading: ' + text.slice(0, 20), mem[SHELF] === text);
    touch(d);
    ok('it is put aside before the next save: ' + text.slice(0, 20), mem[SHELF + '.bad'] === text, Object.keys(mem));
  }
  // Nothing is put aside for a shelf that reads whole, from any version of the game.
  const spurious = K.names().filter((n) => {
    const mem = K.get(n).store;
    if (mem[SHELF] === undefined) return false;
    touch(K.device(mem));
    return mem[SHELF + '.bad'] !== undefined;
  });
  ok('no shelf of an old game is taken for damaged', spurious.length === 0, spurious);
});
part('a shelf from a newer game', () => {
  const o = JSON.parse(full()[SHELF]);
  o.v = 2;
  o.trophies = ['gold'];
  const text = J(o);
  const mem = { [SHELF]: text };
  const d = K.device(mem);
  ok('what can be read of it is used', d.FS.Legends.store.list.length === 6);
  d.FS.Legends.store.list.pop();
  const kept = touch(d);
  d.FS.Legends.result({ won: true, diff: 'normal' });
  ok('it is never written over, and save says so', mem[SHELF] === text && kept === false, kept);
});
part('a shelf with things this game does not know', () => {
  const o = JSON.parse(full()[SHELF]);
  o.accs = o.accs.concat('jetpack');
  o.titles = { a: 1 };
  o.list[0].look.acc = 'jetpack';
  o.list[1].aura = 'gold';
  const text = J(o);
  const mem = { [SHELF]: text };
  touch(K.device(mem));
  ok('the whole text is put aside before it is written smaller', mem[SHELF + '.bad'] === text);
  ok('unknown things beside the shelf stay on it', J(JSON.parse(mem[SHELF]).titles) === '{"a":1}', JSON.parse(mem[SHELF]).titles);
  ok('the known Legends are all still there', J(names(mem[SHELF])) === J(names(text)));
});

// ------------------------------------------------------------------- the album
part('a damaged album', () => {
  const whole = full()[ALBUM];
  for (const text of [whole.slice(0, whole.length - 25), '[]', '{"stars":7}', 'null']) {
    const mem = { [ALBUM]: text };
    const a = K.device(mem).FS.Collection.open({ getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) });
    a.sign('zizou', { career: 'x' });
    ok('a damaged album is put aside before it is written: ' + text.slice(0, 20), mem[ALBUM + '.bad'] === text && a.has('zizou'), Object.keys(mem));
  }
  const spurious = K.names().filter((n) => {
    const mem = K.get(n).store;
    if (mem[ALBUM] === undefined) return false;
    const d = K.device(mem);
    d.FS.Collection.open(d.w.localStorage).sign('zizou', { career: 'x' });
    return mem[ALBUM + '.bad'] !== undefined;
  });
  ok('no album of an old game is taken for damaged', spurious.length === 0, spurious);
});
part('an album from a newer game', () => {
  const o = JSON.parse(full()[ALBUM]);
  o.v = 2;
  o.frames = { rei: 3 };
  o.stars.zzz = { careers: ['q'], best: 30, shiny: true };
  const text = J(o);
  const mem = { [ALBUM]: text };
  const d = K.device(mem);
  const a = d.FS.Collection.open(d.w.localStorage);
  const had = Object.keys(o.stars).filter((k) => d.FS.STARS.some((s) => s.id === k));
  ok('what can be read of it is used', had.every((k) => a.has(k)));
  a.sign('zizou', { career: 'x' });
  a.see();
  ok('it is never written over', mem[ALBUM] === text);
  ok('this page still knows what it added, and says it is not stored', a.has('zizou') && a.saved === false);
  ok('a backup takes the newer text as it stands', a.data() === text);
  const S = d.FS.Save;
  S.restore(d.w.localStorage, { v: 1, album: { v: 1, stars: { pulga: { careers: ['c'], best: 1 } } } });
  ok('a restore leaves it as it is', mem[ALBUM] === text, (mem[ALBUM] || '').slice(0, 80));
});
part('an album with more in it than this game keeps', () => {
  const o = JSON.parse(full()[ALBUM]);
  o.stars[Object.keys(o.stars)[0]].best = 40;
  o.frames = { rei: 3 };
  const text = J(o);
  const mem = { [ALBUM]: text };
  const d = K.device(mem);
  d.FS.Collection.open(d.w.localStorage).sign('zizou', { career: 'x' });
  ok('the whole text is put aside before it is written smaller', mem[ALBUM + '.bad'] === text);
});

// ------------------------------------------------------------------ the career
// A career that has been through this game: loaded, moved on and written.
function through(change) {
  const store = K.get('w2/champion').store;
  const s = JSON.parse(store[K.KEYS.rookie]);
  change(s);
  store[K.KEYS.rookie] = J(s);
  const d = K.device(store);
  const c = d.open('rookie');
  if (c.how !== 'ok') return { how: c.how, store };
  const v = c.view();
  c.lineup({ gk: v.team.gk.id, out: v.team.out.map((q) => q.id) });
  return { how: c.how, c, d, store, s: JSON.parse(store[K.KEYS.rookie]) };
}
const later = (s) => s.later || {};
part('a career with things from a newer game', () => {
  const base = through(() => {});
  ok('a career with nothing new gets no new field', base.how === 'ok' && base.s.later === undefined && !/"more"/.test(base.store[K.KEYS.rookie]));
  const free = base.d.FS.STARS.map((q) => q.id).filter((id) => ![base.s.team.gk].concat(base.s.team.out, base.s.team.bench, base.s.rival.gk, base.s.rival.out, base.s.rival.bench).includes(id));
  const pack = (id, o) => Object.assign({ id, kind: 'scout', must: false, ch: 'rio', fx: 'first', themes: null, theme: null, offer: null }, o);
  const q = through((s) => {
    s.packs = [pack('k901', { kind: 'galaxy', offer: [free[0]] }), pack('k902', { offer: [free[1] || free[0], 'nova'] }), pack('k903', { kind: 'galaxy', offer: ['nova', 'comet'] })];
    s.rival.bench = s.rival.bench.concat('nova');
    s.rivalSigned = (s.rivalSigned || []).concat({ id: 'comet', how: 'pack', ch: 'mars' });
    s.people.captain.picks.push({ l: 11, id: 'warp' });
    s.people.captain.marks.push({ k: 'comet', n: 2 });
    s.chapters.mars = { fx: { a: { score: [1, 0] } }, cleared: true, state: { at: 3 } };
    s.someday = { n: 1 };
  });
  ok('it loads and is played', q.how === 'ok', q.how);
  if (!q.s) return;
  const t = J(q.s);
  const got = (id) => q.s.packs.find((p) => p.id === id);
  ok('an unknown kind of pack keeps its name', got('k901') && got('k901').kind === 'galaxy', got('k901'));
  ok('an unknown star on offer is still there', /nova/.test(J(got('k902'))), got('k902'));
  ok('a pack with only unknown stars is not lost', J(later(q.s).packs || []).includes('k903') || !!got('k903'));
  ok('an unknown star on their bench is kept', J(later(q.s)).includes('nova'), q.s.later);
  ok('an unknown star they signed is kept', t.includes('"comet","how":"pack"'), q.s.later);
  ok('an unknown pick and mark are kept', t.includes('"warp"') && /"k":"comet"/.test(t), q.s.people.captain);
  ok('an unknown chapter and field are left as they were', J(q.s.chapters.mars.state) === '{"at":3}' && J(q.s.someday) === '{"n":1}');
  ok('the screens can show it all', !!q.c.view() && !!q.c.passport() && !!q.c.rivalry() && !!q.c.profile('captain'));
  // Again and again: nothing is doubled, nothing drops out.
  const again = through((s) => Object.assign(s, JSON.parse(t)));
  const more = (s) => J([s.later, s.people.captain.later, s.packs.find((p) => p.id === 'k902')]);
  ok('a second visit changes none of it', !!again.s && more(again.s) === more(q.s), [more(q.s), again.s && more(again.s)]);
});
part('what is kept comes back when it is known', () => {
  // As a game that knows them would find it: the names here are ones this game does know.
  const base = through(() => {});
  const s0 = base.s;
  const free = base.d.FS.STARS.filter((q) => q.pos !== 'gk').map((q) => q.id).filter((id) => ![].concat(s0.team.out, s0.team.bench, s0.rival.out, s0.rival.bench).includes(id));
  const q = through((s) => {
    s.later = { packs: [{ id: 'k903', kind: 'scout', must: false, ch: 'rio', fx: 'first', themes: null, theme: null, offer: [], more: [free[0]] }], signed: [{ id: free[1], how: 'pack', ch: 'rio' }] };
  });
  const p = q.s && q.s.packs.find((x) => x.id === 'k903');
  ok('a kept pack is a pack again', !!p && J(p.offer) === J([free[0]]) && p.more === undefined, p);
  ok('a kept signing is in the list again', !!q.s && q.s.rivalSigned.some((x) => x.id === free[1]) && q.s.later === undefined, q.s && q.s.later);
});
part('a newer career altogether', () => {
  for (const change of [(s) => (s.v = 3), (s) => (s.rules = 'legend')]) {
    const store = K.get('w2/champion').store;
    const s = JSON.parse(store[K.KEYS.rookie]);
    change(s);
    const text = (store[K.KEYS.rookie] = J(s));
    const c = K.device(store).open('rookie');
    ok('it reads as broken and stays untouched', c.how === 'broken' && store[K.KEYS.rookie] === text, c.how);
  }
});
part('a crew member with a damaged number', () => {
  const store = full();
  const s = JSON.parse(store[CAREER]);
  const id = s.team.out[0];
  const was = s.people[id];
  s.people[id] = Object.assign({}, was, { xp: String(was.xp) });
  store[CAREER] = J(s);
  const d = K.device(store);
  const c = d.open('classic');
  const t = c.view().team;
  c.lineup({ gk: t.gk.id, out: t.out.map((q) => q.id) });
  const now = JSON.parse(store[CAREER]).people[id];
  ok('XP written as text is still his XP, and the rest of him stays', now.xp === was.xp && J(now.st) === J(was.st), [was.xp, now.xp, now.st]);
});

if (bad) process.exitCode = 1;
console.log(bad ? '\n' + bad + ' failed' : '\nall ok');
