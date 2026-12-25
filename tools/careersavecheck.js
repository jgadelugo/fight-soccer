'use strict';
// Headless check of what keeps a career safe: two tabs on one device, backups and
// restores when storage is behind, the suggested line-up, and old saves.
//   node tools/careersavecheck.js
const game = require('./headless.js');

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
// One check that throws is one failure, not the end of the run.
function part(what, f) {
  try {
    f();
  } catch (e) {
    ok(what + ' threw', false, String(e.stack || e).split('\n').slice(0, 3).join(' | '));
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

// A tab: the whole game, on storage it may share with other tabs.
const w0 = game();
function tab(mem, seed) {
  const w = game({ store: mem });
  const c = w.FS.Career.create(seed === undefined ? undefined : { random: seeded(seed) });
  c.load();
  return { w, c, FS: w.FS };
}
const plain = (o) => JSON.parse(J(o)); // out of the tab's own world
// The cards on offer, picking a scout pack's theme first.
const offered = (c) => {
  let p = c.view().pack;
  if (p && !p.offer && c.theme(p.id, p.themes[0].id)) p = c.view().pack;
  return (p && p.offer) || [];
};
const play = (c, won, what) => {
  const p = c.begin(what);
  return p && c.finish({ attempt: p.attempt, score: won ? [2, 1] : [1, 2], pens: null, winner: won ? 0 : 1, report: null });
};
const choose = (c) => {
  const q = offered(c)[0];
  return q && c.choose(q.id, c.view().pack.id);
};
// Rio from the start to the end, one move at a time.
const MOVES = [(c) => play(c, true), choose, (c) => play(c, true), (c) => play(c, true), (c) => play(c, true), (c) => c.captain(null), (c) => play(c, true)];
// How far the stored career has got: matches won, a signing, the captain.
function far(mem) {
  const v = tab(mem).c.view();
  if (!v) return -1;
  return v.fixtures.filter((f) => f.state === 'done').length * 10 + (v.signing ? 1 : 0) + (v.stage === 'cleared' ? 1 : 0);
}

// ------------------------------------------------------------------- two tabs
part('two tabs', () => {
  const mem = {};
  const a = tab(mem);
  a.c.start('barcelona');
  const b = tab(mem);
  MOVES.forEach((f) => f(a.c));
  const end = far(mem);
  const p = b.c.begin();
  if (p) b.c.finish({ attempt: p.attempt, score: [0, 1], pens: null, winner: 1, report: null });
  ok('a tab left behind cannot overwrite a finished career', end >= 50 && far(mem) === end, [end, far(mem)]);
});
part('every stale move', () => {
  // B was loaded at step k. A carries on to the end. Then B does anything at all.
  const ACTS = {
    begin: (c) => play(c, false),
    choose,
    captain: (c) => c.captain(null),
    lineup: (c) => {
      const t = c.view().team;
      return c.lineup({ gk: t.gk.id, out: [t.out[1].id, t.out[0].id] });
    },
    train: (c) => c.train && c.train('captain', 'spd'),
    start: (c) => c.start('madrid'),
    travel: (c) => c.travel && c.travel('rio'),
  };
  const lost = [];
  for (let k = 0; k < MOVES.length; k++) {
    for (const name of Object.keys(ACTS)) {
      const mem = {};
      const a = tab(mem, 1);
      a.c.start('barcelona');
      MOVES.slice(0, k).forEach((f) => f(a.c));
      const b = tab(mem, 2);
      MOVES.slice(k).forEach((f) => f(a.c));
      const end = far(mem);
      ACTS[name](b.c);
      if (far(mem) !== end) lost.push(name + ' from step ' + k);
    }
  }
  ok('no stale move of any kind loses progress', !lost.length, lost);
});
part('finish across tabs', () => {
  const mem = {};
  const a = tab(mem);
  a.c.start('barcelona');
  const p = a.c.begin();
  const b = tab(mem);
  const q = b.c.begin() || b.c.begin();
  const done = b.c.finish({ attempt: q.attempt, score: [3, 0], pens: null, winner: 0, report: null });
  const late = a.c.finish({ attempt: p.attempt, score: [0, 2], pens: null, winner: 1, report: null });
  const v = tab(mem).c.view();
  ok('a result for a match another tab has since played is dropped', !!done && late === null && v.fixtures[0].result.won === true, late);
  ok('and the tab says why, once', !!a.c.notice && a.c.notice() !== '' && a.c.notice() === '');
});

// ------------------------------------------------------------- failed storage
part('backup', () => {
  const mem = {};
  const a = tab(mem);
  a.c.start('barcelona');
  a.w.breakStore = true;
  play(a.c, true);
  a.FS.Legends.store.list.push(a.FS.Legends.fresh());
  a.FS.Legends.save();
  a.FS.App.prac.best = 9;
  const data = plain(a.FS.Save.collect(a.w.localStorage));
  const say = a.FS.Save.describe(data).say.join(' / ');
  ok('a backup holds the career that would not store', say.includes('1 of 5 matches'), say);
  ok('and the Legends and practice that would not', say.includes('1 Legend') && data.practice && data.practice.best === 9, say);

  // Room again, but what is stored is still behind. A restore of Legends only:
  a.w.breakStore = false;
  const other = plain({ v: 1, legends: a.FS.Legends.cleanStore({ list: [a.FS.Legends.fresh(), a.FS.Legends.fresh()] }) });
  a.FS.Save.restore(a.w.localStorage, other);
  ok('a restore does not lose what memory held for the parts it leaves', far(mem) >= 10, far(mem));
  a.FS.Save.undo(a.w.localStorage);
  const back = JSON.parse(mem['fightsoccer.legends'] || 'null');
  ok('undo brings back the newest, not what was last stored', far(mem) >= 10 && back && back.list.length === 1, [far(mem), back && back.list.length]);
});

// ------------------------------------------------------------ restore preview
part('preview', () => {
  const mem = {};
  const a = tab(mem);
  const L = a.FS.Legends;
  L.store = L.cleanStore({ list: [L.fresh(), L.fresh()] });
  L.save();
  a.c.start('barcelona');
  const copy = plain({ v: 1, legends: L.cleanStore({}), career: JSON.parse(mem[a.FS.Career.KEY]) });
  const S = a.FS.Save;
  const plan = S.plan ? plain(S.plan(a.w.localStorage, copy)) : [];
  const at = (n) => plan.find((q) => q.name === n) || {};
  ok('the preview accounts for every part', plan.length === 5, plan);
  ok('an empty shelf in a copy is shown as leaving yours', at('legends').use === false && /2 Legends/.test(at('legends').here), at('legends'));
  S.restore(a.w.localStorage, copy);
  ok('and it does leave yours', JSON.parse(mem['fightsoccer.legends']).list.length === 2);
});

// ---------------------------------------------------------- the suggested four
part('suggested', () => {
  const C = w0.FS.Career;
  const seen = new Map(); // origin and signing -> who sits
  for (let seed = 0; seed < 400; seed++) {
    const mem = {};
    const w = game({ store: mem, scripts: undefined });
    const c = w.FS.Career.create({ storage: w.localStorage, random: seeded(seed) });
    const origin = Object.keys(C.ORIGINS)[seed % 4];
    c.start(origin);
    play(c, true);
    for (const [i, q] of offered(c).entries()) {
      if (seen.has(origin + q.id)) continue;
      const m2 = Object.assign({}, mem);
      const w2 = game({ store: m2 });
      const d = w2.FS.Career.create({ storage: w2.localStorage, random: seeded(seed) });
      d.load();
      d.choose(offered(d)[i].id, d.view().pack.id);
      const t = d.view().team;
      const out = Array.from(t.suggested.out || t.suggested);
      const sits = t.out.concat(t.bench).map((x) => x.id).filter((id) => !out.includes(id));
      seen.set(origin + q.id, { sits: sits[0], new: q.id, why: t.suggested.why, benched: t.bench.map((x) => x.id) });
    }
    if (seen.size >= 4 * 16) break;
  }
  const all = [...seen.values()];
  ok('every kind of signing was tried', all.length >= 60, all.length);
  ok('a signing starts on the bench', all.every((r) => r.benched.includes(r.new)));
  const who = new Set(all.map((r) => (r.sits === r.new ? 'new' : r.sits)));
  ok('it is not always the same player who sits out', who.size >= 3, [...who]);
  ok('sometimes it is the new one, mostly not', all.some((r) => r.sits === r.new) && all.filter((r) => r.sits !== r.new).length > all.length / 2, all.filter((r) => r.sits === r.new).length);
  ok('and it says why', all.every((r) => typeof r.why === 'string' && r.why.length > 0 && r.why.length <= 90), all.find((r) => !r.why || r.why.length > 90));
});

// ----------------------------------------------------------------- old saves
// Written by the version 1 game itself: after match 1 with the pack waiting, after
// match 2, after a lost final, and with Rio won.
const V1 = {
  offer: '{"v":1,"origin":"barcelona","seq":1,"captain":{"kind":"ready","id":"mareo"},"captainDone":false,"team":{"gk":"loco","out":["tarzan","becks"],"bench":[]},"rival":{"captain":"chancla","gk":"dibu","out":["bala","rainha"]},"xp":{"captain":20,"loco":20,"tarzan":20,"becks":20},"results":[{"n":1,"won":false,"score":[1,2],"pens":null}],"finalLosses":0,"offer":["diez","josedelu","oscar"],"signing":null}',
  mid: '{"v":1,"origin":"madrid","seq":2,"captain":{"kind":"ready","id":"chancla"},"captainDone":false,"team":{"gk":"loco","out":["diez","becks"],"bench":["tarzan"]},"rival":{"captain":"mareo","gk":"dibu","out":["bala","oscar"]},"xp":{"captain":50,"loco":50,"tarzan":20,"becks":50,"diez":30},"results":[{"n":1,"won":false,"score":[1,2],"pens":null},{"n":2,"won":true,"score":[2,1],"pens":null}],"finalLosses":0,"offer":null,"signing":{"you":"diez","rival":"oscar","replaced":"rainha"}}',
  final: '{"v":1,"origin":"brazil","seq":5,"captain":{"kind":"ready","id":"iman"},"captainDone":true,"team":{"gk":"loco","out":["diez","becks"],"bench":["tarzan"]},"rival":{"captain":"beto","gk":"dibu","out":["bala","oscar"]},"xp":{"captain":130,"loco":130,"tarzan":20,"becks":130,"diez":110},"results":[{"n":1,"won":false,"score":[1,2],"pens":null},{"n":2,"won":true,"score":[2,1],"pens":null},{"n":3,"won":true,"score":[2,1],"pens":null},{"n":4,"won":true,"score":[2,1],"pens":null}],"finalLosses":1,"offer":null,"signing":{"you":"diez","rival":"oscar","replaced":"rainha"}}',
  cleared: '{"v":1,"origin":"barcelona","seq":6,"captain":{"kind":"ready","id":"mareo"},"captainDone":true,"team":{"gk":"loco","out":["diez","becks"],"bench":["tarzan"]},"rival":{"captain":"chancla","gk":"dibu","out":["bala","oscar"]},"xp":{"captain":160,"loco":160,"tarzan":20,"becks":160,"diez":140},"results":[{"n":1,"won":false,"score":[1,2],"pens":null},{"n":2,"won":true,"score":[2,1],"pens":null},{"n":3,"won":true,"score":[2,1],"pens":null},{"n":4,"won":true,"score":[2,1],"pens":null},{"n":5,"won":true,"score":[2,1],"pens":null}],"finalLosses":1,"offer":null,"signing":{"you":"diez","rival":"oscar","replaced":"rainha"}}',
};
const OLD = 'fightsoccer.career.v1';
const NEW = 'fightsoccer.career.v2';
const ids = (a) => a.map((q) => q.id);

part('moving over', () => {
  for (const name of Object.keys(V1)) {
    const old = JSON.parse(V1[name]);
    const mem = { [OLD]: V1[name] };
    const a = tab(mem, 3);
    const v = plain(a.c.view());
    const t = old.team;
    ok(name + ': same team, rival, captain and origin', v.origin.id === old.origin && v.team.gk.id === t.gk && J(ids(v.team.out)) === J(t.out) && J(ids(v.team.bench)) === J(t.bench) && J(v.rival.team.map((q) => q.id).filter((i, n) => n !== 1)) === J([old.rival.gk].concat(old.rival.out)) && v.rival.captain.id === old.rival.captain && v.team.captain.id === old.captain.id);
    const done = v.fixtures.filter((f) => f.state === 'done');
    ok(name + ': same results', done.length === old.results.length && done.every((f, i) => f.result.won === old.results[i].won && J(f.result.score) === J(old.results[i].score)));
    const stage = old.offer ? 'pack' : old.results.length === 5 ? 'cleared' : 'match';
    ok(name + ': same place in the story', v.stage === stage && v.fixture.retry === (old.finalLosses > 0 && stage !== 'cleared') && (!old.offer || J(ids(v.pack.offer)) === J(old.offer)) && (v.signing ? v.signing.you.id === old.signing.you && v.rival.signed.id === old.signing.rival : !old.signing), v.stage);
    const keys = { captain: v.team.captain, [t.gk]: v.team.gk };
    for (const q of v.team.out.concat(v.team.bench)) keys[q.id] = q;
    const level = (xp) => (xp >= 80 ? 3 : xp >= 40 ? 2 : 1);
    ok(name + ': nobody drops a level', Object.keys(old.xp).every((k) => keys[k].level >= level(old.xp[k])));
    ok(name + ': looking writes nothing', mem[NEW] === undefined && mem[OLD] === V1[name]);
    if (a.c.view().stage === 'pack') choose(a.c);
    else if (a.c.view().stage === 'match') play(a.c, true);
    else play(a.c, true);
    ok(name + ': playing on writes version 2 and keeps the old text', !!mem[NEW] && JSON.parse(mem[NEW]).v === 2 && mem[OLD] === V1[name] && tab(mem).c.load() === 'ok');
  }
  // An old tab still running the old game writes its own key only.
  const mem = { [OLD]: V1.offer };
  const a = tab(mem);
  mem[OLD] = V1.mid;
  ok('before version 2 is written, an old tab’s newer match is taken', a.c.begin() === null && a.c.view().origin.id === 'madrid');
  play(a.c, true);
  const kept = mem[NEW];
  mem[OLD] = V1.offer;
  ok('afterwards the old key is ignored', a.c.sync() === false && tab(mem).c.view().origin.id === 'madrid' && mem[NEW] === kept);
});

part('old codes', () => {
  const mem = {};
  const a = tab(mem);
  a.c.start('argentina');
  play(a.c, true);
  const mine = mem[NEW];
  const S = a.FS.Save;
  const code = S.toCode({ v: 1, at: '2026-12-25', career: JSON.parse(V1.mid) });
  const data = S.fromText(code).data;
  ok('an old code is read and described', S.describe(data).say[0] === 'Madrid career, 2 of 5 matches', plain(S.describe(data)));
  ok('it restores over a version 2 career', S.restore(a.w.localStorage, data) && JSON.parse(mem[NEW]).v === 2 && tab(mem).c.view().origin.id === 'madrid');
  ok('and the live career reads it at once', a.c.view().origin.id === 'madrid');
  ok('undo brings the version 2 career back exactly', S.undo(a.w.localStorage) && mem[NEW] === mine && a.c.view().origin.id === 'argentina' && mem[OLD] === undefined);
  // An UNDO written by the version 1 game, then pressed in this one.
  const m2 = { [NEW]: mine, 'fightsoccer.before-restore': J({ [OLD]: V1.mid }) };
  const b = tab(m2);
  ok('an old UNDO still works', b.FS.Save.undo(b.w.localStorage) && tab(m2).c.view().origin.id === 'madrid');
});

part('a restore under another tab', () => {
  const mem = {};
  const a = tab(mem);
  a.c.start('barcelona');
  const early = tab(mem).FS.Save.collect({ getItem: (k) => (k in mem ? mem[k] : null) });
  MOVES.slice(0, 4).forEach((f) => f(a.c));
  const b = tab(mem);
  b.FS.Save.restore(b.w.localStorage, plain(early));
  const after = mem[NEW];
  const p = a.c.begin();
  ok('a tab left open does not write over a restored copy', p === null && mem[NEW] === after && a.c.view().stage === 'match' && a.c.view().fixtures[0].state === 'next');
});

console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
