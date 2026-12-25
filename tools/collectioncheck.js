'use strict';
// Headless check of the album (js/collection.js) and of recruitment in js/career.js:
// packs, the bench of six, scouting, and that the album only ever grows.
//   node tools/collectioncheck.js
const game = require('./headless.js');
const shape = require('./careershape.js');

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
function part(what, f) {
  try {
    f();
  } catch (e) {
    ok(what + ' threw', false, String(e.stack || e).split('\n').slice(0, 4).join(' | '));
  }
}
const J = JSON.stringify;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const w = game();
const FS = w.FS;
const C = FS.Career;
const Col = FS.Collection;
const Sc = FS.CareerScout;
const KEY = C.KEY;
const ALBUM = Col.KEY;
const ORIGINS = Object.keys(C.ORIGINS);
const STARS = FS.STARS.map((s) => s.id);

// A device. fail: writes throw from the nth on.
function device() {
  const d = { mem: {}, writes: 0, fail: Infinity };
  d.getItem = (k) => (Object.prototype.hasOwnProperty.call(d.mem, k) ? d.mem[k] : null);
  d.setItem = (k, v) => {
    if (++d.writes >= d.fail) throw new Error('full');
    d.mem[k] = String(v);
  };
  d.removeItem = (k) => delete d.mem[k];
  return d;
}
const tab = (d, seed) => {
  const c = C.create({ storage: d, random: seeded(seed === undefined ? 1 : seed) });
  c.load();
  return c;
};
const res = (p, won) => ({ attempt: p.attempt, score: won ? [2, 1] : [1, 2], pens: null, winner: won ? 0 : 1, report: null });
const play = (c, won, what) => {
  const p = c.begin(what);
  return p && c.finish(res(p, won));
};
const misshapen = [];
const shaped = (kind, v) => {
  if (v) for (const p of shape[kind](v)) if (misshapen.length < 8) misshapen.push(kind + ' ' + p);
  return v;
};

// ------------------------------------------------------------------- the list
part('the stars', () => {
  const tiers = STARS.map(Col.rarity);
  ok('every star has a rarity and a clue, every rarity is used', tiers.every((t) => Col.RARITY[t]) && Object.keys(Col.RARITY).every((t) => tiers.includes(t)) && STARS.every((id) => Col.clue(id).length > 0 && Col.clue(id).length <= 70) && new Set(STARS.map(Col.clue)).size === STARS.length);
  ok('rewards go up to everybody, OLD FRIEND first at 6', Col.REWARDS[0].id === 'friend' && Col.REWARDS[0].at === 6 && Col.REWARDS.every((r, i) => r.at <= STARS.length && (!i || r.at > Col.REWARDS[i - 1].at)) && Col.REWARDS[Col.REWARDS.length - 1].at === STARS.length);
});

// ------------------------------------------------------------------- merging
function anything(r) {
  const some = (list) => list.filter(() => r() < 0.4);
  const d = { stars: {}, cups: {}, careers: {}, seen: some(STARS) };
  for (const id of some(STARS)) d.stars[id] = { careers: ['a', 'b', 'c', 'd'].filter(() => r() < 0.5).concat('e'), best: 1 + Math.floor(r() * 9) };
  for (const id of some(['rio', 'tokyo'])) d.cups[id] = { name: id.toUpperCase(), icon: '🏆', careers: some(['a', 'b']) };
  for (const id of some(['a', 'b'])) d.careers[id] = { origin: 'brazil', chapters: some(['rio', 'tokyo']) };
  return d;
}
const holds = (big, small) => {
  const s = Col.read(small);
  return J(Col.merge(big, s)) === J(Col.read(big));
};
part('merge', () => {
  const r = seeded(5);
  let fine = true;
  for (let i = 0; i < 500; i++) {
    const [a, b, c] = [anything(r), anything(r), anything(r)];
    const ab = Col.merge(a, b);
    fine = fine && J(ab) === J(Col.merge(b, a)) && J(Col.merge(ab, ab)) === J(ab) && J(Col.merge(ab, c)) === J(Col.merge(a, Col.merge(b, c))) && holds(ab, a) && holds(ab, b);
  }
  ok('a union: order does not matter, nothing goes down', fine);
  const junk = [null, undefined, 7, 'x', [], { stars: 7 }, { stars: { rei: null, __proto__: 1 } }, { stars: { rei: { careers: 'a', best: -1 } } }, { cups: { a: { name: 3 } }, careers: [1], seen: {} }, JSON.parse('{"stars":{"__proto__":{"careers":["a"]}},"cups":{"constructor":{}}}')];
  ok('junk reads as an empty album, never null', junk.every((v) => Col.count(Col.read(v)) === 0 && J(Col.read(Col.read(v))) === J(Col.read(v))));
});

// ------------------------------------------------------------------ the album
part('album', () => {
  const d = device();
  const a = Col.open(d);
  const b = Col.open(d);
  a.load();
  b.load();
  const got = a.sign('rei', { career: 'one' });
  b.sign('diez', { career: 'two' });
  a.sign('pulga', { career: 'one' });
  ok('two tabs only add', ['rei', 'diez', 'pulga'].every((id) => Col.open(d).has(id)) && got.fresh && got.times === 1 && got.frame === 0);
  const twice = a.sign('rei', { career: 'one' });
  const frames = ['b', 'c', 'd', 'e', 'f', 'g'].map((career) => a.sign('rei', { career }).frame);
  ok('a career counts a star once; frames at 2, 4 and 7 careers', !twice.fresh && twice.times === 1 && J(frames) === J([1, 1, 2, 2, 2, 3]), frames);
  a.best('rei', 5);
  b.best('rei', 3);
  const v = shaped('album', a.view());
  const rei = v.stars.find((s) => s.id === 'rei');
  ok('the view: every star, the best level, what is next', v.of === STARS.length && v.got === 3 && rei.got && rei.best === 5 && rei.card.level === 5 && !rei.card.pending && v.stars.filter((s) => !s.got).every((s) => s.clue) && v.next.id === 'friend');
  ok('new signings are marked until the album is looked at', a.summary().fresh.length === 3 && (a.see(), a.summary().fresh.length === 0) && b.summary().fresh.length === 0);

  d.mem[ALBUM] = '{broken';
  let fine = true;
  try {
    const c = Col.open(d);
    c.load();
    c.sign('zizou', { career: 'x' });
    fine = Col.open(d).has('zizou');
  } catch (e) {
    fine = e.message;
  }
  ok('a damaged album never throws, and is written over', fine === true, fine);
  ok('what this page knew comes back with its next write', (a.sign('kyky', { career: 'one' }), Col.open(d).has('rei') && Col.open(d).has('zizou')));
  delete d.mem[ALBUM];
  d.fail = 0;
  const e = Col.open(d);
  e.sign('dinho', { career: 'x' });
  e.sign('migue', { career: 'x' });
  ok('with storage failing it lives in memory, and data() has it', !e.saved && e.has('dinho') && e.has('migue') && Object.keys(JSON.parse(e.data()).stars).length === 2 && d.mem[ALBUM] === undefined);
  const boom = () => {
    throw new Error('no');
  };
  const f = Col.open({ getItem: boom, setItem: boom });
  const g = Col.open(null);
  ok('blocked or missing storage never throws', !f.sign('rei', {}).frame && f.has('rei') && !g.sign('rei', {}).frame && g.view().got === 1);
});

// --------------------------------------------------- a career fills the album
const crewOf = (s) => [s.team.gk].concat(s.team.out, s.team.bench);
const theirsOf = (s) => [s.rival.gk].concat(s.rival.out, s.rival.bench);
// What must be true of any saved career, and of the album beside it.
function wrong(d, c) {
  const s = JSON.parse(d.mem[KEY]);
  const mine = crewOf(s);
  const theirs = theirsOf(s);
  if (new Set(mine.concat(theirs)).size !== mine.length + theirs.length) return 'somebody twice: ' + mine + ' / ' + theirs;
  if (s.team.bench.length > 6 || s.rival.bench.length > 2 || s.team.out.length !== 2) return 'crew size';
  for (const p of s.packs) {
    if (!p.offer) continue;
    if (new Set(p.offer).size !== p.offer.length || !p.offer.length || p.offer.length > 3) return 'offer ' + p.offer;
    if (p.offer.some((id) => (p.kind === 'training' ? !mine.includes(id) : mine.includes(id) || theirs.includes(id)))) return p.kind + ' offers ' + p.offer;
  }
  if (!mine.every((id) => c.album().stars.find((q) => q.id === id).got)) return 'crew missing from the album';
  return null;
}
// One random thing a player might do.
function move(c, r) {
  const pick = (list) => list[Math.floor(r() * list.length)];
  const v = c.view();
  const p = v.pack;
  const bench = v.team.bench.map((q) => q.id);
  const what = Math.floor(r() * 12);
  if (v.stage === 'captain' && what < 6) return c.captain(null);
  if (p && (v.stage === 'pack' || what < 4)) {
    const one = r() < 0.5 ? p : pick(v.packList);
    c.choose('nobody', one.id);
    if (p.themes && !p.offer) return c.theme(p.id, pick(p.themes).id);
    return p.offer && c.choose(pick(p.offer).id, p.id, v.team.full ? pick(bench) : undefined);
  }
  if (what === 4) return c.target(pick(STARS));
  if (what === 5 && bench.length) return c.drop(pick(bench));
  if (what === 6 && v.training.length) {
    const key = pick(v.training);
    const choice = c.choice(key);
    return c.train(key, choice.options.find((o) => !o.off).id);
  }
  if (what === 7) return c.lineup(v.team.suggested);
  if (what === 8 || what === 9) {
    const got = play(c, r() < 0.75, { scout: true });
    return shaped('outcome', got);
  }
  if (what === 10) return play(c, r() < 0.75, { fx: pick(v.fixtures).id });
  return shaped('outcome', play(c, r() < 0.75));
}
const states = []; // careers to sign from, kept for the guaranteed path
part('thousands of careers', () => {
  let problem = null;
  let moves = 0;
  let lost = 0;
  const kinds = new Set();
  let full = false;
  let scouted = 0;
  const N = 1200;
  for (let seed = 0; seed < N && !problem; seed++) {
    const d = device();
    const r = seeded(seed * 7 + 1);
    let c = tab(d, seed);
    c.start(ORIGINS[seed % 4]);
    const steps = seed < 60 ? 80 : 8;
    for (let i = 0; i < steps && !problem; i++) {
      move(c, r);
      moves++;
      problem = wrong(d, c);
      if (seed < 60) {
        const v = c.view();
        shaped('vm', v);
        v.packList.forEach((q) => kinds.add(q.kind));
        full = full || v.team.full;
        scouted += v.scouting ? 1 : 0;
        const next = tab(d, seed + 1000 + i);
        if (J(next.view()) !== J(v)) lost++;
        c = next;
      }
    }
    if (seed < 60 ? seed % 5 === 0 : seed % 200 === 0) states.push(d);
  }
  ok(N + ' careers, ' + moves + ' moves: nobody in two crews, no offer of somebody taken, everybody in the album', !problem, problem);
  ok('every step is the same after a reload', lost === 0, lost);
  ok('full benches, scouting and every kind of pack came up', full && scouted > 0 && ['scout', 'victory', 'training', 'rivalry', 'poach', 'boss', 'champion'].every((k) => kinds.has(k)), [full, scouted, [...kinds]]);
});

// ---------------------------------------------------------- the guaranteed path
part('guaranteed path', () => {
  let worst = 0;
  const stuck = [];
  let tried = 0;
  for (const d of states) {
    const text = J(d.mem);
    for (const id of STARS) {
      const copy = device();
      copy.mem = JSON.parse(text);
      const c = tab(copy, 3);
      // Whatever is waiting first: it is not a match.
      for (let i = 0; i < 20 && ['pack', 'captain'].includes(c.view().stage); i++) {
        const v = c.view();
        if (v.stage === 'captain') c.captain(null);
        else if (v.pack.offer) c.choose(v.pack.offer[0].id, v.pack.id, v.team.full ? v.team.bench[0].id : undefined);
        else c.theme(v.pack.id, v.pack.themes[0].id);
      }
      const state = c.missions().find((m) => m.star.id === id).state;
      if (state !== 'open' && state !== 'on') continue;
      tried++;
      c.target(id);
      let wins = 0;
      let signed = false;
      while (!signed && wins <= Sc.EASY) {
        const out = play(c, true, { scout: true });
        if (!out) break;
        wins++;
        signed = out.scouting.met && out.scouting.star.id === id;
      }
      worst = Math.max(worst, wins);
      const v = c.view();
      const here = v.team.bench.some((q) => q.id === id) || v.packList.length > 0;
      if (!signed || !here) stuck.push([id, wins, v.stage]);
    }
  }
  ok('every star not with the rival signs within ' + (Sc.EASY + 1) + ' won matches (' + tried + ' tried, at most ' + worst + ')', tried > 200 && !stuck.length && worst <= Sc.EASY + 1, stuck.slice(0, 5));
});

// ------------------------------------------------------------------- scouting
part('scouting', () => {
  const d = device();
  const c = tab(d);
  c.start('barcelona');
  ok('not while a must pack waits', (play(c, true), c.target('zizou'), c.begin({ scout: true }) === null));
  c.theme(c.view().pack.id, c.view().pack.themes[0].id);
  c.choose(c.view().pack.offer[0].id);
  ok('the rival’s stars are a challenge, yours are yours', !c.target('bala') && !c.target('tarzan') && !c.target('nobody') && c.missions().find((m) => m.star.id === 'bala').state === 'rival' && c.missions().find((m) => m.star.id === 'tarzan').state === 'mine');
  const id = c.missions().find((m) => m.state === 'open').star.id;
  c.target(id);
  ok('the target is first, and on the view', c.missions()[0].star.id === id && c.missions()[0].state === 'on' && c.view().scouting.star.id === id && c.missions().every((m) => shaped('mission', m)));
  const xp = () => c.view().team.gk.xp;
  const gains = [];
  for (let i = 0; i < 3; i++) {
    const was = xp();
    const out = shaped('outcome', play(c, false, { scout: true }));
    gains.push(xp() - was);
    if (!out || out.kind !== 'side' || out.scouting.signed) gains.push('bad');
  }
  ok('XP for the first two between story matches, then none', gains[0] > 0 && gains[1] > 0 && gains[2] === 0, gains);
  ok('three tries make it easy, and nothing moves the story', c.view().scouting.easy && c.view().scouting.tries === 3 && c.view().fixture.n === 2 && c.view().rival.record.w + c.view().rival.record.l === 1);
  const p = c.begin({ scout: true });
  c.target(null);
  ok('a match for a target since dropped is not counted', c.finish(res(p, true)) === null);
  c.target(id);
  const out = play(c, true, { scout: true });
  ok('a win then signs, and the target is done', out.scouting.signed && c.view().scouting === null && c.view().team.bench.some((q) => q.id === id) && c.album().stars.find((s) => s.id === id).got);
  c.drop(id);
  ok('let go, he is free again and comes back as he was', c.target(id) && c.album().stars.find((s) => s.id === id).got && JSON.parse(d.mem[KEY]).people[id] !== undefined);
});

// ----------------------------------------------------------- the bench of six
part('full bench', () => {
  const d = device();
  const c = tab(d);
  c.start('barcelona');
  const s = JSON.parse(d.mem[KEY]);
  const free = STARS.filter((id) => !crewOf(s).includes(id) && !theirsOf(s).includes(id));
  s.team.bench = free.slice(0, 6);
  s.packs = [{ id: 'k9', kind: 'victory', must: false, offer: free.slice(6, 8) }];
  s.people[s.team.bench[0]] = { xp: 77, picks: [], st: {}, how: { k: 'pack' }, marks: [], cups: [] };
  d.mem[KEY] = J(s);
  const e = tab(d);
  const want = free[6];
  ok('signing with a full bench needs somebody to leave', e.view().team.full && e.choose(want) === null && e.choose(want, 'k9', 'tarzan') === null && e.choose(want, 'k9', free[9]) === null);
  const gone = s.team.bench[0];
  const got = e.choose(want, 'k9', gone);
  ok('who leaves keeps what he was', got && got.you.id === want && e.view().team.bench.length === 6 && !e.view().team.bench.some((q) => q.id === gone) && JSON.parse(d.mem[KEY]).people[gone].xp === 77);
  e.target(gone);
  for (let i = 0; i < 4; i++) play(e, true, { scout: true });
  const waiting = e.view().packList.map((q) => (e.open(q.id), e.view().pack)).find((q) => q.offer && q.offer.length === 1 && q.offer[0].id === gone);
  ok('won with a full bench, he waits as a pack of one', !!waiting && e.missions().find((m) => m.star.id === gone).state === 'done' && !e.target(gone));
  ok('and comes back as he was', e.drop(want) && e.choose(gone, waiting.id) && e.view().team.bench.some((q) => q.id === gone && q.xp >= 77));
});

// ------------------------------------------------------- careers and rewards
part('old careers', () => {
  const d = device();
  d.mem[C.KEY.replace('v2', 'v1')] = '{"v":1,"origin":"brazil","seq":5,"captain":{"kind":"ready","id":"iman"},"captainDone":true,"team":{"gk":"loco","out":["diez","becks"],"bench":["tarzan"]},"rival":{"captain":"beto","gk":"dibu","out":["bala","oscar"]},"xp":{"captain":130,"loco":130,"tarzan":20,"becks":130,"diez":110},"results":[{"n":1,"won":false,"score":[1,2],"pens":null},{"n":2,"won":true,"score":[2,1],"pens":null},{"n":3,"won":true,"score":[2,1],"pens":null},{"n":4,"won":true,"score":[2,1],"pens":null}],"finalLosses":1,"offer":null,"signing":{"you":"diez","rival":"oscar","replaced":"rainha"}}';
  const c = tab(d);
  const owed = c.view().packList.map((q) => q.kind).sort();
  ok('a version 1 career: its crew is in the album and the packs it earned wait', c.album().got === 4 && J(owed) === J(['poach', 'rivalry', 'training']) && !c.view().pack.must, [c.album().got, owed]);
  ok('looking writes no career, and a reload draws the same', d.mem[KEY] === undefined && J(tab(d, 99).view()) === J(c.view()));
  c.lineup(c.view().team.suggested);
  ok('the next choice saves them, once', JSON.parse(d.mem[KEY]).packs.length === 3 && tab(d).view().packs === 3);
});

part('new careers and rewards', () => {
  const d = device();
  const c = tab(d);
  c.start('barcelona');
  const before = c.album().got;
  ok('no friend before the reward', c.friends().length === 0 && !c.start('brazil', 'rei'));
  const al = Col.open(d);
  ['rei', 'diez', 'pulga'].forEach((id) => al.sign(id, { career: 'old' }));
  const text = d.mem[ALBUM];
  ok('six stars: an old friend may come', c.album().got >= before + 3 && c.friends().some((q) => q.id === 'rei') && !c.friends().some((q) => q.id === 'tarzan') && !c.start('madrid', 'tarzan') && !c.start('madrid', 'zizou'));
  c.start('madrid', 'rei');
  ok('he starts on the bench', J(c.view().team.bench.map((q) => q.id)) === J(['rei']) && !wrong(d, c));
  c.start('argentina');
  ok('a new career says nothing and takes nothing from the album', c.view().team.bench.length === 0 && c.view().packs === 0 && holds(JSON.parse(d.mem[ALBUM]), JSON.parse(text)));
  STARS.forEach((id) => al.sign(id, { career: 'old' }));
  c.start('brazil', 'rei');
  const v = c.view();
  ok('later rewards: a head start and a champion’s pack', v.team.gk.xp === 40 && J(v.packList.map((q) => q.kind)) === J(['champion']) && c.album().next === null);
});

// ----------------------------------------------------------------- two tabs
part('two tabs and failing storage', () => {
  const d = device();
  const a = tab(d);
  a.start('barcelona');
  const b = tab(d, 2);
  b.start('brazil');
  a.sync();
  ok('each career’s crew is in the one album', ['tarzan', 'becks', 'loco'].every((id) => Col.open(d).has(id)) && JSON.parse(d.mem[ALBUM]).stars.tarzan.careers.length === 2);
  const problems = [];
  for (let n = 1; n <= 12; n++) {
    const e = device();
    const c = tab(e, n);
    c.start('barcelona');
    e.fail = e.writes + n;
    const r = seeded(n);
    try {
      for (let i = 0; i < 25; i++) move(c, r);
      const s = JSON.parse(e.mem[KEY]);
      if (!s || c.view().team.bench.length > 6 || !JSON.parse(c.albumData()).stars.tarzan) problems.push(n);
    } catch (x) {
      problems.push(x.message);
    }
  }
  ok('storage failing half way: the game and the album go on in memory', !problems.length, problems);
});

// -------------------------------------------------------------------- backups
part('backup', () => {
  const S = FS.Save;
  const old = device();
  const al = Col.open(old);
  ['rei', 'diez'].forEach((id) => al.sign(id, { career: 'old' }));
  al.best('rei', 7);
  const data = JSON.parse(J(S.collect(old)));
  ok('a copy holds the album', !!data.album && S.describe(data).say.includes('2 stars in the album') && !S.describe(data).bad.length, S.describe(data));

  const here = device();
  Col.open(here).sign('pulga', { career: 'new' });
  Col.open(here).sign('rei', { career: 'new' });
  const plan = S.plan(here, data).find((q) => q.name === 'album');
  ok('the preview knows both sides', plan.use && plan.here === '2 stars in the album' && plan.copy === '2 stars in the album', plan);
  ok('restoring joins the albums', S.restore(here, data) && ['rei', 'diez', 'pulga'].every((id) => Col.open(here).has(id)) && JSON.parse(here.mem[ALBUM]).stars.rei.best === 7 && JSON.parse(here.mem[ALBUM]).stars.rei.careers.length === 2);
  const joined = here.mem[ALBUM];
  S.undo(here);
  ok('and undo takes nothing out of it', here.mem[ALBUM] === joined);
  ok('a copy without an album, or with a smaller or broken one, leaves it', !S.plan(here, { v: 1, practice: { best: 3 } }).find((q) => q.name === 'album').use && (S.restore(here, { v: 1, practice: { best: 3 } }), S.restore(here, { v: 1, album: 'x' }), S.restore(here, { v: 1, album: {} }), here.mem[ALBUM] === joined));
  const bare = device();
  ok('onto a new device', S.restore(bare, data) && Col.count(Col.read(JSON.parse(bare.mem[ALBUM]))) === 2);
});

ok('everything handed out has its shape', !misshapen.length, misshapen);
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
