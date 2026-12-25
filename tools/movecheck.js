'use strict';
// Headless check of the moves (js/movelist.js, js/movetext.js) and of who may use
// which (js/careermoves.js): words, eligibility, challenges, foils and the rivals' pick.
//   node tools/movecheck.js
const game = require('./headless.js');

let bad = 0;
let done = 0;
function ok(what, yes, more) {
  done++;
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
const w = game();
const FS = w.FS;
const M = FS.MoveList;
const C = FS.CareerMoves;
const px = require('./powerfixture.js')(FS);

const KEYS = M.STARS.concat('captain');
const at = { ch: 'rio', foe: 'Chancla' };
const line = (key, id, o) => px.line(0, key, id, o);
const crew = (key, level, evo) => [{ key, level, evo: evo || null }];
const ALL = M.STARS; // every star in the album
const pos = (k) => (k === 'captain' ? 'def' : FS.STARS.find((s) => s.id === k).pos);
const legend = (k) => M.of(k).find((q) => q.slot === 10).id;
const kinds = (news) => news.map((n) => n.k + ':' + n.id);

// Which switched moves keep the upgrade is js/moves.js. Here a made-up answer: the
// level 3 move keeps 'keep', the legendary one keeps 'time', nothing else does.
FS.Moves = FS.Moves || {};
FS.Moves.arm = (star, id) => {
  const q = M.get(id);
  return { sig: q.slot === 3 ? { evoOf: {}, evoOk: ['keep'] } : q.slot === 10 ? { evoOf: {}, evoOk: ['time'] } : {} };
};

part('the catalogue', () => {
  const ids = KEYS.reduce((a, k) => a.concat(M.of(k).map((q) => q.id)), []);
  ok('110 entries, five a star, 98 moves', M.ENTRIES.length === 110 && new Set(M.ENTRIES).size === 110 && ids.length === 98 && M.STARS.every((s) => M.ENTRIES.filter((id) => id.split('.')[0] === s).length === 5));
  ok('no captain id among the 110', !M.ENTRIES.some((id) => id.startsWith('c.')));
  const wrong = [];
  for (const id of ids) {
    const q = M.get(id);
    for (const [k, most] of [['tip', 92], ['act', 62], ['warn', 62], ['weak', 62], ['beat', 62], ['clue', 62]]) {
      if (typeof q[k] !== 'string' || !q[k] || q[k].length > most || /[—–]| - /.test(q[k])) wrong.push(id + ' ' + k);
    }
    const clue = String(q.clue).toLowerCase();
    for (const word of q.name.toLowerCase().split(/[^a-z]+/)) if (word.length > 3 && new RegExp('\\b' + word + '\\b').test(clue)) wrong.push(id + ' clue says ' + word);
  }
  ok('every move has short words, no dashes, a clue that does not name it', !wrong.length, wrong);
  ok('every clue is different', new Set(ids.map((id) => M.get(id).clue)).size === ids.length);
  ok('an upgrade clue for every star, all different', M.STARS.every((s) => M.EVO_CLUES[s] && M.EVO_CLUES[s].length <= 62) && new Set(Object.values(M.EVO_CLUES)).size === 22);
  const k = { gk: 'saves', def: 'recoveries', fwd: 'target' };
  ok('a feat and an easier way for every star and the captain', KEYS.every((key) => {
    const F = M.FEATS[key];
    return F && F.feat.text && F.feat.text.length <= 62 && F.feat.need >= 1 && ['count', 'tag'].includes(F.feat.by) && F.easy.text && F.easy.need >= 1 && F.easy.k === k[pos(key)];
  }), KEYS.filter((key) => !M.FEATS[key]));
  // A feat that needs one move by name must name one he owns before the legendary one.
  const named = KEYS.filter((key) => M.of(key).some((q) => q.slot === 10 && M.FEATS[key].feat.text.includes(q.name)));
  ok('no feat asks for the move it unlocks', !named.length, named);
});

part('reading', () => {
  ok('nothing at all is a fresh one', [null, undefined, 7, 'x', [], {}].every((v) => J(C.read(v)) === J(C.fresh())));
  const raw = JSON.parse('{"__proto__":{"a":1},"constructor":{"b":1},"newer":{"x":[1]},"eq":{"becks":"loco.nap","loco":"loco.nap","__proto__":"x","nobody":"c.cross"},"ch":{"becks":{"n":-3,"tags":["a","a",7,"b"],"easy":1e99,"by":"cheat","later":5}},"seen":["becks.bend","nope",7],"got":{"becks.bend":{"ch":"rio","foe":""},"becks.corner":"yes","becks.evo":{"ch":"__proto__"},"zz.zz":{}},"use":{"becks.bend":{"uses":"9","goals":2,"first":{}}}}');
  const before = J(raw);
  const P = C.read(raw);
  ok('the input is never changed', J(raw) === before);
  ok('another player’s move and unknown keys are left out', J(P.eq) === J({ loco: 'loco.nap' }), P.eq);
  ok('numbers that are none become none, huge ones are held', P.ch.becks.n === 0 && P.ch.becks.easy === 1e9 && P.ch.becks.by === '' && J(P.ch.becks.tags) === J(['a', 'b']) && P.ch.becks.later === 5, P.ch.becks);
  ok('a city with no opponent is kept', J(P.got['becks.bend']) === J({ ch: 'rio', foe: '' }) && J(P.got['becks.evo']) === '{}' && !P.got['becks.corner'] && !P.got['zz.zz'], P.got);
  ok('only known ids are seen', J(P.seen) === J(['becks.bend']));
  ok('a newer game’s key stays, prototype keys do not', J(P.newer) === J({ x: [1] }) && !Object.prototype.hasOwnProperty.call(P, '__proto__') && !Object.prototype.hasOwnProperty.call(P, 'constructor') && P.a === undefined);
  ok('a damaged use is made whole', P.use['becks.bend'].uses === 0 && P.use['becks.bend'].goals === 2 && J(P.use['becks.bend'].first) === '{}');
  ok('reading twice is reading once', J(C.read(P)) === J(P));
  const big = C.read({ ch: { dinho: { n: 1, tags: Array.from({ length: 500 }, (_, i) => 't' + i) } }, seen: Array(9999).fill('becks.bend'), huge: 'x'.repeat(9999) });
  ok('it stays small', big.ch.dinho.tags.length <= 8 && big.seen.length === 1 && big.huge === undefined);
});

part('who may use what', () => {
  const wrong = [];
  for (const s of M.STARS) {
    const q = M.of(s).map((o) => o.id);
    const want = { 1: 1, 3: 2, 5: 2, 7: 3, 9: 3, 10: 3 };
    for (const level of [1, 3, 5, 7, 9, 10]) if (J(C.open(C.fresh(), s, level, {})) !== J(q.slice(0, want[level]))) wrong.push(s + ' ' + level);
    for (const by of ['feat', 'easy']) {
      const P = { ch: { [s]: { by } } };
      if (C.open(P, s, 10, {}).length !== 4 || C.open(P, s, 9, {}).length !== 3) wrong.push(s + ' ' + by);
    }
  }
  ok('by level for all 22, the legendary one with level 10 and a challenge', !wrong.length, wrong);
  ok('a captain’s free moves come by level, the copies need the star', J(C.open(C.fresh(), 'captain', 7, {})) === J(['c.basic', 'c.cross', 'c.lane', 'c.turn', 'c.charge']) && C.open(C.fresh(), 'captain', 7, { stars: ['bala', 'tarzan', 'rainha', 'kyky'] }).length === 9);
  ok('FULL POWER needs level 10 and the challenge', !C.open(C.fresh(), 'captain', 10, { stars: ALL }).includes('c.full') && C.open({ ch: { captain: { by: 'easy' } } }, 'captain', 10, {}).includes('c.full'));
  const P = C.fresh();
  const Q = C.equip(P, 'becks', 'becks.corner', 3, {});
  ok('equip gives a new one', Q && Q.eq.becks === 'becks.corner' && J(P) === J(C.fresh()));
  ok('too early, another’s or unknown is refused', [['becks', 'becks.corner', 2], ['becks', 'becks.satellite', 10], ['becks', 'loco.nap', 10], ['becks', 'x', 10], ['nobody', 'x', 10], ['captain', 'c.bank', 10]].every((a) => C.equip(P, a[0], a[1], a[2], {}) === null));
  ok('the wish stays while it is not open, his first plays', C.equipped(Q, 'becks', 1, {}) === 'becks.bend' && Q.eq.becks === 'becks.corner' && C.equipped(Q, 'becks', 3, {}) === 'becks.corner' && C.equipped(P, 'nobody', 3, {}) === null);
});

part('the rivals', () => {
  const wrong = [];
  for (const k of KEYS) {
    for (const level of [1, 3, 7, 9, 10]) {
      const got = new Set();
      for (let i = 0; i < 200; i++) {
        const id = C.foe(k, level, 'c' + i, { stars: ALL });
        if (id !== C.foe(k, level, 'c' + i, { stars: ALL })) wrong.push(k + ' not the same twice');
        got.add(id);
      }
      const can = M.of(k).filter((q) => level >= q.slot).map((q) => q.id);
      if (got.size !== can.length || ![...got].every((id) => can.includes(id))) wrong.push(k + ' ' + level + ' ' + [...got]);
    }
  }
  ok('the same for the same seed, everything open to them and nothing else', !wrong.length, wrong.slice(0, 4));
});

part('what a level earns', () => {
  const P = C.sync(C.fresh(), crew('becks', 10, 'keep'), null);
  ok('somebody there already: cards with no story, no legendary one', J(Object.keys(P.got)) === J(['becks.bend', 'becks.corner', 'becks.backspin', 'becks.evo']) && Object.values(P.got).every((r) => J(r) === '{}') && !Object.keys(P.use).length && !P.ch.becks, P.got);
  ok('once: a second time changes nothing', J(C.sync(P, crew('becks', 10, 'keep'), at)) === J(P));
  const Q = C.sync(C.fresh(), crew('loco', 5), { ch: 'bue', foe: '' });
  ok('between matches the city is kept; no upgrade without a pick', J(Q.got['loco.nap']) === J({ ch: 'bue', foe: '' }) && !Q.got['loco.evo'] && !Q.got['loco.pinball']);
  const R = C.sync(P, crew('becks', 1), at);
  ok('retraining, the bench or a lower level take nothing away', J(R.got) === J(P.got));
  ok('a copy of a star’s move waits until it is used', !C.sync(C.fresh(), crew('captain', 10), at).got['c.bank']);
});

part('challenges', () => {
  const wrong = [];
  for (const k of KEYS) {
    const F = M.FEATS[k];
    const first = M.first(k);
    const feat = (i) => line(k, first, { feat: F.feat.by === 'count' ? F.feat.need : 1, tags: F.feat.by === 'tag' ? ['t' + i] : [] });
    let P = C.fresh();
    if (C.after(P, crew(k, 8), [feat(0)], {}, at).P.ch[k]) wrong.push(k + ' counted at 8');
    let r;
    for (let i = 0; i < (F.feat.by === 'tag' ? F.feat.need : 1); i++) {
      r = C.after(P, crew(k, 9), [feat(i)], {}, at);
      P = r.P;
    }
    if (P.ch[k].by !== 'feat' || !kinds(r.news).includes('challenge:' + legend(k)) || P.got[legend(k)]) wrong.push(k + ' feat not banked');
    const s = C.after(P, crew(k, 10), [], {}, at);
    if (!s.P.got[legend(k)] || !kinds(s.news).includes('earned:' + legend(k))) wrong.push(k + ' not earned at 10');
    if (!C.open(s.P, k, 10, {}).includes(legend(k))) wrong.push(k + ' not open');
    // The easier way, over several matches, lost ones and replays being matches too.
    let E = C.fresh();
    const step = Math.ceil(F.easy.need / 3);
    for (let i = 0; i < 3; i++) {
      const l = line(k, first, F.easy.k === 'saves' ? { saves: 1 } : { [F.easy.k]: step });
      E = C.after(E, crew(k, 10), [l], { [k]: { saves: step } }, at).P;
      if (i === 1 && E.ch[k].by) wrong.push(k + ' easy too soon');
    }
    if (E.ch[k].by !== 'easy' || !E.got[legend(k)]) wrong.push(k + ' easy ' + J(E.ch[k]));
  }
  ok('each of the 23: not at 8, banked at 9, earned at 10, and the easier way', !wrong.length, wrong);
  let P = C.fresh();
  const assist = (tag) => [line('dinho', 'dinho.nolook', { tags: [tag] })];
  for (const t of ['becks', 'becks']) P = C.after(P, crew('dinho', 10), assist(t), {}, at).P;
  ok('the same team mate twice is one', P.ch.dinho.n === 1 && !P.ch.dinho.by);
  P = C.after(P, crew('dinho', 10), assist('rei'), {}, at).P;
  ok('a second one finishes it', P.ch.dinho.by === 'feat' && P.got['dinho.carnival']);
  const again = C.after(P, crew('dinho', 10), assist('pulga'), {}, at);
  ok('done stays done and is told once', !kinds(again.news).some((n) => n.startsWith('challenge') || n.startsWith('earned:dinho')));
  const theirs = C.after(C.fresh(), crew('becks', 10), [px.line(1, 'becks', 'becks.bend', { uses: 1, feat: 3, target: 9, goals: 1 })], {}, at);
  ok('the other side’s play counts for nothing of yours', !theirs.P.ch.becks.n && !theirs.P.ch.becks.easy && !theirs.P.use['becks.bend']);
});

part('discovery and foils', () => {
  const lines = px.lines();
  const P0 = C.fresh();
  const given = J([P0, lines]);
  const levels = ['loco', 'captain', 'oscar', 'becks'].map((key) => ({ key, level: 7, evo: key === 'oscar' ? 'time' : null }));
  const r = C.after(P0, levels, lines, {}, at);
  ok('nothing given is changed', J([P0, lines]) === given);
  ok('seeing a rival’s move discovers it', r.P.seen.includes('dibu.mind') && r.P.seen.includes('bala.ricochet') && !r.P.got['dibu.mind'] && !r.P.use['dibu.mind']);
  ok('one that never went off is not seen', !r.P.seen.includes('rainha.samba') && !r.P.seen.includes('c.basic'));
  ok('uses, firsts and foils for yours', r.P.use['loco.pinball'].saves === 2 && J(r.P.use['loco.pinball'].first) === J(at) && J(r.P.use['becks.corner'].foil) === J(at) && kinds(r.news).includes('foil:c.cross'));
  const flop = C.after(C.fresh(), crew('becks', 3), [line('becks', 'becks.corner', { uses: 2 })], {}, at);
  ok('used and nothing came of it: a first, no foil', flop.P.use['becks.corner'].first && !flop.P.use['becks.corner'].foil);
  const play = (id, evo, level) => C.after(C.fresh(), crew('becks', level || 7, evo), [line('becks', id, { evo, uses: 1, good: 1 })], {}, at).P;
  ok('the upgrade shines on the original', !!play('becks.bend', 'speed').use['becks.evo'].foil);
  ok('and on a move that keeps that pick', !!play('becks.corner', 'keep').use['becks.evo'].foil);
  const asleep = play('becks.corner', 'speed');
  ok('asleep on the others: no foil, not seen', !asleep.use['becks.evo'] && !asleep.seen.includes('becks.evo'));
  ok('the legendary one shines only when earned', !play('becks.satellite', null, 10).use['becks.satellite'].foil);
  const earned = C.after({ ch: { becks: { by: 'feat' } } }, crew('becks', 10, 'time'), [line('becks', 'becks.satellite', { evo: 'time', uses: 1, goals: 1 })], {}, at).P;
  ok('the earned one does, with its upgrade', earned.use['becks.satellite'].foil && earned.use['becks.evo'].foil);
  const twice = C.after(r.P, levels, lines, {}, { ch: 'bue', foe: 'Toro' }).P;
  ok('firsts and foils stay the first ones, uses add up', J(twice.use['loco.pinball'].first) === J(at) && J(twice.use['becks.corner'].foil) === J(at) && twice.use['loco.pinball'].saves === 4);
  const swap = C.after(twice, crew('captain', 1), [], {}, at).P;
  ok('the captain’s history survives a new captain', J(swap.use['c.cross']) === J(twice.use['c.cross']) && J(swap.ch.captain) === J(twice.ch.captain));
  ok('junk lines are ignored', J(C.after(C.fresh(), null, [null, 7, {}, { key: '__proto__', id: 'x', uses: 1 }, line('becks', 'loco.nap', { uses: 1 })], null, null).P) === J(C.fresh()));
});

part('the view', () => {
  const sample = px.playerView('becks', 'mid');
  const who = (key, level, evo) => ({ key, star: null, level, evo: evo || null, evoCard: evo ? { name: 'WHIP IT', icon: '🚀', text: 'Shot 15% faster' } : null, special: { name: 'HOT SOUP', tip: 'Very hot', icon: '🥣' } });
  const P = C.read(px.P());
  const v = C.view(P, who('becks', 7, 'speed'), {}, null);
  ok('the shape of the sample', J(Object.keys(v)) === J(Object.keys(sample)) && J(Object.keys(v.moves[0]).sort()) === J(Object.keys(sample.moves[0]).sort()) && J(Object.keys(v.evo)) === J(Object.keys(sample.evo)) && J(Object.keys(v.challenge)) === J(Object.keys(sample.challenge)), [Object.keys(v.moves[0]), Object.keys(sample.moves[0])]);
  ok('equipped, locked and the upgrade asleep', v.equipped === 'becks.corner' && v.moves.map((q) => q.state).join() === 'open,on,open,locked' && v.moves[3].lock === 'Reach level 10' && v.evo.state === 'asleep' && J(v.evo.works) === J(['becks.bend']) && v.n === 'Becks' && v.pos === 'fwd', v.evo);
  ok('the upgrade: none, pick, on', C.view(P, who('becks', 4), {}).evo.state === 'none' && C.view(P, who('becks', 5), {}).evo.state === 'pick' && C.view(C.fresh(), who('becks', 5, 'speed'), {}).evo.state === 'on');
  const states = [[8, '', 'locked'], [9, '', 'open'], [9, 'feat', 'banked'], [10, 'easy', 'done'], [10, '', 'open']];
  ok('the challenge’s states', states.every(([l, by, s]) => C.view({ ch: { becks: { by } } }, who('becks', l), {}).challenge.state === s));
  const album = { entries: { 'becks.backspin': { seen: 1, got: {}, by: { a: [4, 1, 0, 0, 0, 0] } } } };
  for (const given of [album, J(album), FS.PowerAlbum.open({ getItem: () => J(album), setItem() {} }).view()]) {
    const c = C.view(C.fresh(), who('becks', 1), {}, given).moves[2];
    ok('a card from an earlier career says so', c.got && c.uses === 4 && c.state === 'locked' && c.note === 'Collected · Reach level 7 this career', c);
  }
  const cap = C.view(C.fresh(), who('captain', 7), { stars: [] });
  ok('the captain: his own power, and whom to sign', cap.moves[0].name === 'HOT SOUP' && cap.moves[0].tip === 'Very hot' && cap.moves[9].name === 'HOT SOUP MAX' && cap.moves[3].lock === 'Sign Hombre Bala first' && cap.moves[1].kind === 'own', cap.moves[3]);
  ok('nobody: null', C.view(P, null) === null && C.view(P, { key: 'x' }) === null);
});

console.log(bad ? bad + ' of ' + done + ' failed' : 'all good (' + done + ')');
process.exitCode = bad ? 1 : 0;
