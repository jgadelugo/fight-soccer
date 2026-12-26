'use strict';
// Made-up careers for the Wave 3B checks and preview, each one step before something worth
// showing, and the step itself through the real career engine. Nobody's real save is in here.
// Not a check itself. docs/legends/wave-3b-interface.md
//   const B = require('./w3bfixture.js');
//   B.NAMES                       every scene, in the order of B.SCENES
//   const q = B.make('promo2');   { about, FS, c, store, before, got, show }
//       before: the text of the save one step earlier. got: what c.finish gave (null for a
//       scene without a match). show: the highlight, also for what grew in training.
//   B.open(save, o)               a career on any of these saves: { FS, c, store }
//   B.patch(save, (s, FS) => {})  a save with something changed, as text
//   B.play(q, want)               one story match with a made-up result. want: { goals, saves,
//                                 fights, moves, pens, replay }, see B.result
const game = require('./headless.js');
const kit = require('./passportkit.js');
const base = require('./w3careers.js').read();

const XP = [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080]; // a Rookie career's levels
const LEVEL = (n) => XP[n - 1];

function open(save, o) {
  const store = Object.assign({}, (o && o.store) || {});
  const w = game({ store });
  const { FS } = w;
  if (save) store[FS.CareerSave.ROOKIE] = save;
  const c = FS.Career.create({ slot: 'rookie', storage: w.localStorage, random: kit.seeded((o && o.seed) || 7) });
  if (save && c.load() !== 'ok') throw new Error('the made-up save cannot be read');
  return { w, FS, c, store, text: () => store[FS.CareerSave.ROOKIE], state: () => JSON.parse(store[FS.CareerSave.ROOKIE]) };
}
function patch(save, f) {
  const s = JSON.parse(save);
  f(s);
  return JSON.stringify(s);
}
// Everybody on these levels, less so many XP. Choices already due are made, or one would be
// asked for before the next match: up: false leaves them.
function levels(s, want) {
  for (const k of Object.keys(want)) {
    const [level, less] = [].concat(want[k], 0);
    s.people[k].xp = LEVEL(level) - less;
    s.people[k].picks = s.people[k].picks.filter((q) => q.l <= level - (less ? 1 : 0));
  }
}
const line = (key, id, o) => Object.assign({ team: 0, key, id, evo: null, uses: 1, good: 0, goals: 0, assists: 0, saves: 0, wins: 0, target: 0, recoveries: 0, feat: 0, tags: [] }, o);

// A result for a plan. goals: [[team, key, assist, clock, { special, bici }]]. moves: { key: [id, { good, feat, ... }] }
function result(FS, plan, want) {
  want = want || {};
  const side = plan.sides[0];
  const goals = want.goals || [[0, 'captain', side.out[0], 30], [0, side.out[1], null, 60]];
  const report = kit.report(FS, plan, goals, want);
  goals.forEach((g, i) => (report.goals[i].bici = !!(g[4] && g[4].bici)));
  if (want.potm) report.potm = { team: 0, key: want.potm };
  const by = want.pens || report.score;
  return {
    attempt: plan.attempt, score: report.score.slice(), pens: want.pens || null, winner: by[0] > by[1] ? 0 : 1, report,
    moves: Object.keys(want.moves || {}).map((k) => line(k, want.moves[k][0], want.moves[k][1])),
  };
}
function play(q, want) {
  const plan = q.c.begin(want && want.replay ? { fx: want.replay } : undefined);
  if (!plan) throw new Error('no match to play: ' + q.c.view().stage);
  q.plan = plan;
  return q.c.finish(result(q.FS, plan, want));
}
// The Tour's last match for real, by the computer, until somebody's seed wins it.
function final(save) {
  const K = require('./w3kit.js');
  for (let seed = 1; seed < 30; seed++) {
    const g = K.open({ seed, store: {} });
    g.store[g.FS.CareerSave.ROOKIE] = save;
    let got = null;
    const run = K.career(g, { style: 'strong', each: (l, q) => (got = q.got) });
    run.chores();
    const before = g.store[g.FS.CareerSave.ROOKIE];
    const l = run.match();
    if (l && l.won) return { w: g.w, FS: g.FS, c: run.c, store: g.store, text: () => g.store[g.FS.CareerSave.ROOKIE], state: run.state, before, got };
  }
  throw new Error('nobody won the final');
}

const RIO = base.rematch.save; // four starters, one story match to go in Rio, no picks waiting
const four = ['captain', 'loco', 'tarzan', 'becks'];
const quiet = (s) => { // nobody close to anything
  s.packs = [];
  levels(s, { captain: [4, -10], loco: [4, -10], tarzan: [4, -10], becks: [4, -10] });
  for (const k of four) for (const l of [2, 3, 4]) if (!s.people[k].picks.some((q) => q.l === l)) s.people[k].picks.push(pickFor(k, l));
};
const pickFor = (k, l) => (l === 3 ? { l, id: k === 'loco' ? 'brick' : 'lungs' } : { l, id: k === 'loco' ? 'ref' : 'spd' });
// Everybody has used and succeeded with what he has, so that no first time gets in the way.
const used = (s, FS) => {
  s.powers = FS.CareerMoves.read(s.powers);
  // Not the upgrades and the level 10 moves, or everybody would have The Myth already.
  for (const id of FS.CareerMoves.IDS.filter((q) => !/\.evo$/.test(q) && (FS.MoveList.get(q) || {}).slot !== 10)) s.powers.use[id] = { uses: 1, good: 1, goals: 0, assists: 0, saves: 0, wins: 0, first: {}, foil: {} };
};

const near = (level) => (s) => levels(s, { becks: [level, 1] });
const SCENES = {
  quiet: { about: 'A plain win: nothing but the best player', from: RIO, set: quiet, want: {} },
  loss: { about: 'A loss', from: RIO, set: quiet, want: { goals: [[1, 'captain', null, 30], [1, 'captain', null, 50]] } },
  promo3: { about: 'Becks becomes a Prospect (level 3)', from: RIO, set: near(3), want: {} },
  promo5: { about: 'Becks becomes a Rising Star (level 5)', from: RIO, set: near(5), want: {} },
  promo7: { about: 'Becks becomes a Superstar (level 7)', from: RIO, set: near(7), want: {} },
  promo9: { about: 'Becks becomes Elite (level 9)', from: RIO, set: near(9), want: {} },
  promo10: { about: 'Becks reaches level 10 with the challenge still open', from: RIO, set: near(10), want: {} },
  many: { about: 'Four new ranks in one match', from: RIO, set: (s) => levels(s, { captain: [3, 1], loco: [5, 1], tarzan: [7, 1], becks: [9, 1] }), want: {} },
  banked: { about: 'Becks finishes his challenge at level 9: it waits for level 10', from: RIO, set: (s) => levels(s, { becks: [9, -5] }), want: { moves: { becks: ['becks.corner', { good: 1, assists: 1, feat: 3 }] } } },
  cashed: { about: 'Level 10 with the challenge done before: rank and legendary move at once', from: RIO, set: (s) => { levels(s, { becks: [10, 1] }); s.powers.ch.becks = { n: 1, tags: [], easy: 0, by: 'feat' }; }, want: {} },
  easy: { about: 'Level 10 already, and the legendary move the steady way', from: RIO, set: (s) => { levels(s, { becks: [10, -200] }); s.powers.ch.becks = { n: 0, tags: [], easy: 5, by: '' }; }, want: { moves: { becks: ['becks.bend', { good: 1, target: 4 }] } } },
  first: { about: 'The first time a power comes off', from: RIO, set: (s) => { levels(s, { becks: [6, -10] }); s.powers.use = {}; }, want: { moves: { becks: ['becks.corner', { good: 1, assists: 1 }] } } },
  title: { about: 'Becks scores his 50th: a nickname', from: RIO, set: (s) => { quiet(s); s.people.becks.st.goals = 49; }, want: { goals: [[0, 'becks', null, 40]] } },
  replay: { about: 'An old match again: half the XP and no prizes', from: RIO, set: quiet, want: { replay: 'first' } },
  final: { about: 'The Tour is won, with a trophy, an emblem and new ranks', from: base.final.save, set: (s) => { levels(s, { becks: [10, 1], tarzan: [9, 1] }); s.powers.ch.becks = { n: 1, tags: [], easy: 0, by: 'feat' }; delete s.powers.got['becks.satellite']; }, run: final },
  training: { about: 'A training pack makes a Superstar', from: RIO, set: (s) => { quiet(s); levels(s, { becks: [7, 5] }); s.packs = [{ id: 'k' + ++s.packN, kind: 'training', must: false, ch: 'rio', fx: null, themes: null, theme: null, offer: ['tarzan', 'becks', 'loco'] }]; }, act: (q) => q.c.choose('becks', q.c.view().pack.id) },
};

function start(name) {
  const o = SCENES[name];
  if (!o) throw new Error('no scene called ' + name);
  const FS = game().FS;
  return patch(o.from, (s) => {
    if (name !== 'first') used(s, FS);
    o.set(s, FS);
  });
}
function make(name) {
  const o = SCENES[name];
  const save = start(name);
  if (o.run) {
    const q = o.run(save);
    return Object.assign(q, { name, about: o.about, show: q.got.show });
  }
  const q = Object.assign(open(save), { name, about: o.about, got: null });
  settle(q);
  q.before = q.text();
  if (o.act) {
    o.act(q);
    q.show = q.c.grown();
    return q;
  }
  q.got = play(q, o.want);
  if (!q.got) throw new Error(name + ': the match did not count');
  q.show = q.got.show;
  return q;
}
// Every choice that waits, made: the first there is.
function settle(q) {
  q.c.grown();
  for (let i = 0; i < 100 && q.c.view().training.length; i++) {
    const k = q.c.view().training[0];
    q.c.train(k, q.c.choice(k).options.find((x) => !x.off).id);
  }
}

module.exports = { XP, LEVEL, SCENES, NAMES: Object.keys(SCENES), open, patch, levels, result, play, make, start, settle, line };

if (require.main === module) {
  for (const n of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES)) {
    const q = make(n);
    const say = (e) => e.k + ' ' + (e.key || '') + ' ' + e.name;
    console.log(n.padEnd(9) + ' main: ' + (q.show && q.show.main ? say(q.show.main) : '-') + (q.show ? '   rest: ' + q.show.rest.map(say).join(', ') : ''));
  }
}
