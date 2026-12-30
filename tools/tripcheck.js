'use strict';
// Colombia and Mexico (docs/legends/colombia-mexico.md): the rules on the pitch, the tie
// over two legs, the bonus goals, and whole trips through both in either kind of career.
//   node tools/tripcheck.js
//   node tools/tripcheck.js measure [saves] [times] [col:rey,mex:axolote]    how often each kind of player wins each match. No pass or fail
const K = require('./w3kit.js');
const bench = require('./w4campaign.js');
const headless = require('./headless.js');

const CHAPTERS = ['col', 'mex'];
const STEP = 1 / 60;

// ---------------------------------------------------------------- a Rookie career at its end
// A trip through Venezuela kept by tools/w4campaign.js, with its last match won.
function champion(i, seed) {
  const g = K.open({ seed });
  const FS = g.FS;
  g.store[FS.CareerSave.ROOKIE] = bench.work({ part: 'trip', i, seed }).find((q) => q.e === 'salto').save;
  const run = K.career(g, { style: 'strong' });
  for (let n = 0; n < 40 && run.view().chapter.id === 'ven' && run.view().stage !== 'cleared'; n++) run.next();
  return { g, FS, run };
}
// The whole road through both, every match played by the computer for real.
function road(q) {
  const { g, FS, run } = champion(q.i, q.seed);
  const out = { lines: [], saves: {}, bad: [] };
  if (!run.c.travel('col')) return { bad: ['no way to Colombia from ' + run.view().stage] };
  run.opts.style = q.style || 'normal';
  run.opts.each = (l) => out.lines.push({ ch: l.ch, fx: l.fx, won: l.won, score: l.score, pens: l.pens, coached: l.coached, extra: l.report.extra || null, goals: l.goals });
  for (let n = 0; n < 90; n++) {
    run.chores();
    const v = run.view();
    if (v.chapter.id === 'mex' && v.stage === 'cleared') break;
    if (v.stage === 'match' && v.fixture) {
      const at = v.chapter.id + ':' + v.fixture.id;
      if (!out.saves[at]) out.saves[at] = g.store[FS.CareerSave.ROOKIE];
      const text = JSON.stringify(v.fixture);
      if (/undefined|NaN|\[object/.test(text)) out.bad.push(at + ' says ' + text.slice(0, 200));
    }
    if (!run.next()) break;
  }
  const v = run.view();
  out.end = [v.chapter.id, v.stage];
  out.badges = run.state().badges || null;
  out.reload = (() => {
    const c = FS.Career.create({ slot: 'rookie', storage: g.w.localStorage });
    return [c.load(), c.view().chapter.id, c.view().stage];
  })();
  return out;
}
// One match from a save, again and again.
function probe(q) {
  const g = K.open({ seed: q.seed });
  g.store[g.FS.CareerSave.ROOKIE] = q.save;
  const run = K.career(g, { style: q.style });
  run.chores();
  const l = run.match(q.what);
  return { won: l.won, score: l.score, pens: !!l.pens, extra: l.report.extra || {} };
}
module.exports = { road };
if (K.serve((q) => (q.save ? probe(q) : road(q)))) return;

let bad = 0;
let seen = 0;
const ok = (yes, what, got) => {
  if (!yes && bad++ < 40) console.log('  FAIL ' + what + (got === undefined ? '' : ': ' + JSON.stringify(got)));
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what, a);
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};

// ---------------------------------------------------------------- the rules, by hand
const w = headless();
const FS = w.FS;
const R = FS.TripRules;
// A match standing still: everybody far from everything, the ball in the middle.
function still(rules, o) {
  const m = new FS.Match(Object.assign({ venue: 'bog', teams: [0, 1], squads: [['arana', 'rei', 'diez', 'pulga'], ['loco', 'bala', 'oscar', 'zizou']].map((q) => q.map((id) => FS.STARS.findIndex((s) => s.id === id))), duration: 120 }, o));
  R.apply(m, rules);
  for (let i = 0; i < 600 && m.phase !== 'play'; i++) m.update(STEP);
  m.players.forEach((p, i) => Object.assign(p, { x: 60 + i * 12, y: 30, vx: 0, vy: 0, state: 'free' }));
  m.aiOutfield = m.aiKeeper = () => {};
  Object.assign(m.ball, { owner: null, x: 625, y: 500, z: 0, vx: 0, vy: 0, vz: 0, lastTeam: 0, inNet: null });
  m.itemT = 1e9;
  m.items.length = 0;
  return m;
}
const FAR = { x: 1000, y: 100 };
{
  const m = still({ tejo: 2 });
  ok(m.phase === 'play' && m.tejo.length === 2, 'two targets are laid', [m.phase, m.tejo.length]);
  const [a, b] = m.tejo;
  ok(Math.hypot(a.x - b.x, a.y - b.y) >= 150, 'apart from each other');
  Object.assign(a, { x: 300, y: 300 });
  Object.assign(b, FAR);
  const foe = m.players[5];
  const mate = m.players[1];
  const keeper = m.players[4];
  for (const p of [foe, mate, keeper]) Object.assign(p, { x: 340, y: 320, state: 'free' });
  Object.assign(m.ball, { x: 300, y: 300, z: 90, vz: 0 });
  m.update(STEP);
  same(m.extra.tejo, [0, 0], 'a ball high over it sets nothing off');
  Object.assign(m.ball, { x: 300, y: 300, z: 0, vz: 0, vx: 0, vy: 0, owner: m.players[2] });
  Object.assign(m.players[2], { x: 300, y: 300 });
  m.update(STEP);
  same(m.extra.tejo, [0, 0], 'nor one that is carried');
  Object.assign(m.players[2], { x: 60, y: 30 });
  Object.assign(m.ball, { owner: null, x: 300, y: 300, z: 0, vz: 0, lastTeam: 0 });
  m.players[2].noBallT = mate.noBallT = foe.noBallT = keeper.noBallT = 9;
  m.meter = [0.1, 0.1];
  m.update(STEP);
  same(m.extra.tejo, [1, 0], 'a loose one does, for whoever sent it');
  ok(Math.abs(m.meter[0] - 0.1 - R.TEJO.fill) < 0.02 && m.meter[1] < 0.12, 'their star meter jumps', m.meter);
  ok(foe.state === 'down' && mate.state !== 'down' && keeper.state !== 'down', 'an opponent beside it goes over, a friend and the keepers do not', [foe.state, mate.state, keeper.state]);
  ok(a.rest > 0, 'and it is gone for a while');
  Object.assign(m.ball, { x: 625, y: 500, owner: null });
  for (let i = 0; i < 60 * (R.TEJO.rest + 1); i++) m.update(STEP);
  ok(a.rest <= 0 && m.extra.tejo[0] === 1 && a.x > 0 && a.x < FS.PITCH.w, 'a new one is laid');
  // The other side has the same right to it.
  Object.assign(a, { x: 300, y: 300, rest: 0 });
  Object.assign(b, FAR);
  Object.assign(m.ball, { owner: null, x: 300, y: 300, z: 0, vz: 0, lastTeam: 1 });
  m.meter = [0, 0.95];
  m.update(STEP);
  ok(m.extra.tejo[1] === 1 && m.meter[1] === 1, 'theirs count for them, and a full meter is full', [m.extra.tejo, m.meter]);
}
section('tejo');
{
  const m = still({ pinata: true });
  const q = m.pinata;
  for (let i = 0; i < 180; i++) m.update(STEP);
  ok(q.rest <= 0 && q.left === R.PINATA.hits, 'one hangs over the pitch', q);
  const hit = (team) => {
    q.since = 9;
    Object.assign(m.ball, { owner: null, x: q.x, y: q.y, z: 60, vx: 200, vy: 0, vz: 0, lastTeam: team });
    m.update(STEP);
    Object.assign(m.ball, { x: 60, y: 540, z: 0, vx: 0, vy: 0, vz: 0 });
  };
  hit(1);
  ok(q.left === 2, 'the ball hits it', q.left);
  Object.assign(m.ball, { x: q.x, y: q.y, z: 60, vz: 0 });
  m.update(STEP);
  ok(q.left === 2, 'once, not on every step');
  Object.assign(m.ball, { x: 60, y: 540, z: 0, vz: 0 });
  q.since = 9;
  const p = m.players[1];
  Object.assign(p, { x: q.x - 20, y: q.y, state: 'punch', st: 0.2, dir: 1 });
  m.update(STEP);
  ok(q.left === 1, 'so does a fist', [q.left, p.state]);
  p.state = 'free';
  Object.assign(p, { x: 60, y: 30 });
  hit(0);
  same(m.extra.pinata, [1, 0], 'the last hit breaks it, whoever began');
  ok(m.items.length === R.PINATA.gifts && m.items.every((i) => FS.ITEMS[i.type]), 'three things fall out', m.items.map((i) => i.type));
  ok(q.rest > 0, 'and the next one takes its time');
  const only = still({ pinata: true }, { items: ['fuego'] });
  for (let i = 0; i < 180; i++) only.update(STEP);
  for (let i = 0; i < 3; i++) {
    only.pinata.since = 9;
    Object.assign(only.ball, { owner: null, x: only.pinata.x, y: only.pinata.y, z: 60, vz: 0 });
    only.update(STEP);
  }
  ok(only.items.length === 3 && only.items.every((i) => i.type === 'fuego'), 'only what may drop in that match', only.items.map((i) => i.type));
}
section('the piñata');
{
  const m = still({ relevo: true });
  const rested = [new Set(), new Set()];
  let most = 0;
  let none = 0;
  for (let i = 0; i < 60 * 75 && m.phase !== 'done'; i++) {
    Object.assign(m.ball, { owner: null, x: 625, y: 540, z: 0, vx: 0, vy: 0, vz: 0, inNet: null });
    m.update(STEP);
    for (const t of [0, 1]) {
      most = Math.max(most, m.benchCount(t));
      if (i > 60 * 8 && i < 60 * 50 && !m.benchCount(t)) none++;
      m.players.forEach((p) => p.state === 'bin' && rested[p.team].add(p.role + p.slot + m.players.indexOf(p)));
    }
  }
  ok(most === 1, 'one of each side rests, never two', most);
  ok(rested.every((s) => s.size === 3), 'everybody has a turn', rested.map((s) => s.size));
  ok(none < 60 * 6, 'and there is hardly a moment without', none);
  const g = still({ regrow: 0.5 });
  g.bin(g.players[1], 20);
  g.bin(g.players[5], 20);
  same([g.players[1].binT, g.players[5].binT], [20, 10], 'his crew sits out half the time, yours all of it');
}
section('the tag team, and the axolotl');
{
  // Everything that is painted, with nothing on the pitch and with all of it.
  const ctx = w.document.createElement('canvas').getContext('2d');
  for (const venue of Object.keys(FS.TripCourts.VENUES)) {
    FS.TripCourts.draw(venue, ctx);
    for (const rules of [{}, { tejo: 3, pinata: true, relevo: true, regrow: 0.5 }]) {
      const m = still(rules, { venue });
      for (let i = 0; i < 100; i++) m.update(STEP);
      for (const f of ['under', 'over', 'hud']) m.paint[f](ctx, m);
      ok(JSON.stringify(m.extra) && FS.VENUES[venue].name, venue);
    }
  }
}
section('seven courts, painted');

// ---------------------------------------------------------------- on paper
{
  const fx = FS.CareerChapters.fixture('col', 'vuelta');
  const from = (score, pens) => FS.CareerChapters.start(fx.start, { result: () => ({ won: true, score, pens: pens || null }) });
  same(from([3, 2]), { score: [1, 0] }, 'one ahead');
  same(from([6, 0]), { score: [2, 0] }, 'never more than two');
  same(from([0, 5]), { score: [0, 1] }, 'never more than one behind');
  same(from([2, 2], [4, 3]), null, 'penalties leave it level');
  same(FS.CareerChapters.start(fx.start, { result: () => null }), null, 'nothing played, nothing carried');
  const say = (r) => FS.CareerChapters.say(fx.blurb, { result: () => r });
  ok(/2-0 up/.test(say({ score: [4, 1] })) && /0-1 down/.test(say({ score: [0, 3] })) && /level/.test(say({ score: [1, 1], pens: [3, 2] })), 'and the words agree');
  for (const id of CHAPTERS) {
    const ch = FS.CareerChapters.get(id);
    for (const f of ch.fixtures) {
      for (const g of f.objectives || []) {
        const none = { score: [0, 0], won: false, goals: [], fights: [], trailed: 0 };
        ok(g.id === 'clean' || g.test(none) === false, id + ' ' + f.id + ' ' + g.id + ': not for nothing, and without extra too');
      }
    }
  }
}
section('two legs, and the bonus goals');

// ---------------------------------------------------------------- both, from end to end
function classic() {
  const store = {};
  const q = headless({ store });
  const F = q.FS;
  const kit = require('./venezuela-career.js')(F, { par: require('./paris-fixture.js'), bue: require('./buenosaires-fixture.js') });
  let c = kit.cleared({ slot: 'classic', home: 'mexico' });
  same(Array.from(c.view().chapters, (x) => x.n + ' ' + x.id), ['1 rio', '2 bue', '3 par', '4 ven', '5 col', '6 mex'], 'Classic has them last');
  ok(!c.travel('col'), 'and closed until Venezuela is won');
  // Venezuela, won: only the mark of it. tools/venezuela-check.js plays it.
  const key = Object.keys(store).find((k) => /"par"/.test(store[k]) && JSON.parse(store[k]).chapters);
  const s = JSON.parse(store[key]);
  s.chapters.ven = { fx: {}, goals: [], cleared: true, state: null };
  store[key] = JSON.stringify(s);
  c = F.Career.create({ slot: 'classic' });
  same(c.load(), 'ok', 'Classic: the save opens');
  let legs = null;
  for (const id of CHAPTERS) {
    if (!c.travel(id)) return ok(false, 'Classic: no way to ' + id);
    const ids = [];
    for (let i = 0; i < 40 && c.view().stage !== 'cleared'; i++) {
      kit.unpack(c);
      const p = c.begin();
      if (!p) break;
      const m = F.CareerMatch.start(p, { fight: 0, replay: false });
      if (!m) {
        ok(false, 'Classic: ' + p.fixture + ' would not start');
        break;
      }
      F.CareerChapters.get(id).dress(m, p);
      if (p.fixture === 'vuelta') legs = Array.from(m.score);
      ids.push(p.fixture);
      m.update(STEP);
      F.CareerMatch.end();
      c.finish(p.fixture === 'ida' ? Object.assign(kit.won(p), { score: [4, 1] }) : kit.won(p));
      kit.train(c);
    }
    kit.unpack(c);
    same([ids.length, c.view().stage], [8, 'cleared'], 'Classic: ' + id + ', eight matches');
  }
  same(legs, [2, 0], 'Classic: the second leg starts with the first');
  const states = Array.from(c.view().chapters, (x) => x.state);
  same(states, ['done', 'done', 'done', 'done', 'done', 'now'], 'Classic: the whole road is done');
}
async function main() {
  if (process.argv[2] === 'measure') return measure(Number(process.argv[3]) || 3, Number(process.argv[4]) || 12, (process.argv[5] || '').split(',').filter(Boolean));
  classic();
  section('a Classic career goes through both');
  const all = await K.pool(__filename, [{ i: 0, seed: 7 }, { i: 1, seed: 8 }, { i: 2, seed: 9 }], 3);
  all.forEach((r, i) => {
    const who = 'Rookie ' + (i + 1) + ': ';
    ok(!r.bad.length, who + 'every word is there', r.bad);
    if (!r.lines) return;
    same(r.end, ['mex', 'cleared'], who + 'reaches the end');
    same(r.reload, ['ok', 'mex', 'cleared'], who + 'and is still there after a reload');
    for (const id of CHAPTERS) {
      const played = new Set(r.lines.filter((l) => l.ch === id).map((l) => l.fx));
      ok(played.size === 8, who + id + ' has eight matches', [...played]);
    }
    const extra = (id, k) => r.lines.filter((l) => l.ch + ':' + l.fx === id).every((l) => l.extra && Array.isArray(l.extra[k]) && l.extra[k].length === 2);
    ok(extra('col:tejo', 'tejo') && extra('col:rey', 'tejo') && extra('mex:gallo', 'pinata') && extra('mex:axolote', 'pinata'), who + 'what happened on the ground is in the report');
    const ida = r.lines.find((l) => l.fx === 'ida');
    const vuelta = r.lines.find((l) => l.fx === 'vuelta');
    const lead = ida.pens ? 0 : Math.max(-1, Math.min(2, ida.score[0] - ida.score[1]));
    ok(vuelta.score[0] >= Math.max(0, lead) && vuelta.score[1] >= Math.max(0, -lead), who + 'the second leg starts with the first', [ida.score, vuelta.score]);
  });
  section('three Rookie careers go through both, every match played');
  console.log(bad ? bad + ' PROBLEMS' : 'Colombia and Mexico: all good');
  process.exitCode = bad ? 1 : 0;
}

async function measure(saves, times, only) {
  const STYLES = ['beginner', 'easy', 'normal', 'strong'];
  const roads = await K.pool(__filename, Array.from({ length: saves }, (q, i) => ({ i: i % 3, seed: 7 + i, style: 'strong' })));
  const jobs = [];
  for (const id of CHAPTERS) for (const f of FS.CareerChapters.get(id).fixtures) for (const style of STYLES) for (const r of roads) {
    const save = r.saves && r.saves[id + ':' + f.id];
    if (save && (!only.length || only.includes(id + ':' + f.id))) for (let n = 0; n < times; n++) jobs.push({ at: id + ':' + f.id, style, save, seed: 5000 + n });
  }
  const got = await K.pool(__filename, jobs);
  console.log('won by ' + STYLES.join(', ') + ' · goals for and against, went to penalties, tejo and piñatas of the normal one');
  for (const at of new Set(jobs.map((j) => j.at))) {
    const of = (style) => got.filter((q, i) => jobs[i].at === at && jobs[i].style === style);
    const n = of('normal');
    const mean = (f) => (n.reduce((a, q) => a + f(q), 0) / n.length).toFixed(1);
    const pair = (k) => (n[0].extra[k] ? ' · ' + k + ' ' + mean((q) => q.extra[k][0]) + ' ' + mean((q) => q.extra[k][1]) : '');
    console.log(at.padEnd(14) + STYLES.map((s) => { const a = of(s); return (Math.round((a.filter((q) => q.won).length / a.length) * 100) + '%').padStart(5); }).join('') + '   ' + mean((q) => q.score[0]) + '-' + mean((q) => q.score[1]) + ' · pens ' + Math.round((n.filter((q) => q.pens).length / n.length) * 100) + '%' + pair('tejo') + pair('pinata'));
  }
}
if (require.main === module) main();
