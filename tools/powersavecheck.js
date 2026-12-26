'use strict';
// The switchable moves through a whole career: earning, switching, playing, mastering,
// starting again, copies of the save, other tabs and full browsers. All made up: never a
// real save. docs/legends/powers-interface.md
//   node tools/powersavecheck.js
const game = require('./headless.js');
let bad = 0;
const ok = (yes, what) => {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what);
};
const copy = (o) => JSON.parse(JSON.stringify(o));
const ROOKIE = 'fightsoccer.career.rookie';
const CLASSIC = 'fightsoccer.career.v2';
const POWERS = 'fightsoccer.powers.v1';
// A browser with these things stored.
function page(mem) {
  const w = game({ store: mem });
  const FS = w.FS;
  return { w, FS, fx: require('./rookiefixture.js')(FS), px: require('./powerfixture.js')(FS), open: (slot) => { const c = FS.Career.create({ slot: slot || 'rookie', random: () => 0.4 }); c.load(); return c; } };
}
const first = page({});
const XP = first.FS.CareerGrowth.XP;
const M = first.FS.MoveList;
// A Rookie career with everybody at this level and nothing said about moves: from before Wave 2.
function at(level, more) {
  const s = first.fx.rookie();
  const G = first.FS.CareerGrowth.under('rookie');
  for (const k of Object.keys(s.people)) {
    const base = k === 'captain' ? first.FS.Legends.star(first.FS.CareerRookie.captain(first.FS.Career.ready('mareo'))) : first.FS.CareerRookie.star(k);
    s.people[k].xp = XP[level - 1];
    s.people[k].picks = first.FS.CareerRookie.picks(base, level);
    s.people[k] = G.reconcile(s.people[k], base);
  }
  return Object.assign(s, more);
}
const stored = (mem, k) => JSON.parse(mem[k || ROOKIE]);
// A finished match with these lines, played through the career's own door.
function play(p, c, lines, o) {
  o = o || {};
  const plan = c.begin(o.what);
  if (!plan) return null;
  const players = plan.sides.reduce((a, side, t) => a.concat([side.gk, 'captain'].concat(side.out).map((key, i) => ({ key, team: t, place: i, pos: 'fwd', legend: key === 'captain', winner: 0, goals: 0, assists: 0, saves: 0, steals: 0, blocks: 0, shots: 0, own: 0, red: 0, yellow: 0, fights: 0, lost: 0, skills: 0, specials: 0, specialGoals: 0, green: 0, greenGoals: 0, chips: 0, volleys: 0, items: 0, touches: 1, hurt: 0 }))), []);
  const sum = [0, 1].map(() => ({}));
  const won = o.won !== false;
  const r = {
    attempt: plan.attempt, score: won ? [2, 1] : [1, 2], pens: null, winner: won ? 0 : 1, chem: null,
    report: { v: 1, score: won ? [2, 1] : [1, 2], pens: null, won, team: sum, players, goals: [], fights: [], cards: [], trailed: 0, led: 1, comeback: false, late: false, clean: false, potm: { team: 1, key: 'captain' } },
    moves: lines.map((q) => p.px.line(q[0], q[1], q[2], q[3])),
  };
  return { plan, r, got: c.finish(r) };
}

console.log('A Rookie career from before there were moves');
{
  for (const level of [1, 3, 5, 7, 9, 10]) {
    const mem = { [ROOKIE]: JSON.stringify(at(level)) };
    const was = stored(mem);
    const p = page(mem);
    const c = p.open();
    const v = c.powers('becks');
    const open = v.moves.filter((q) => q.state !== 'locked').map((q) => q.slot);
    ok(JSON.stringify(open) === JSON.stringify([1, 3, 7].filter((s) => level >= s)), 'level ' + level + ': open are ' + open.join(', ') + ', never the legendary one');
    ok(v.equipped === 'becks.bend', 'and he still plays with BEND IT');
    const s = c.view();
    ok(s.team.captain.xp === was.people.captain.xp && JSON.stringify(stored(mem).people.becks.picks) === JSON.stringify(was.people.becks.picks), 'XP and training are untouched');
    const b = c.powerAlbum().stars.find((q) => q.id === 'becks');
    ok(b.got === [1, 3, 5, 7].filter((l) => level >= l).length, 'the album has what his level had earned: ' + b.got);
    ok(b.entries.every((e) => !e.story.got && !e.story.first && !e.story.foil && e.facts.uses === 0) && !b.mastered, 'with no made-up past and no mastery');
  }
}

console.log('Earning, switching, playing');
{
  const mem = { [ROOKIE]: JSON.stringify(at(7)) };
  const p = page(mem);
  const c = p.open();
  ok(c.equip('becks', 'becks.satellite') === null && c.equip('becks', 'oscar.freight') === null && c.equip('becks', 'nonsense') === null && c.equip('kyky', 'kyky.jet') === null, 'nobody gets a locked move, somebody else’s, one that is none, or one for a player he has not got');
  const before = c.view().team.out.find((q) => q.key === 'becks');
  ok(c.equip('becks', 'becks.corner').equipped === 'becks.corner', 'AROUND THE CORNER goes on');
  const after = c.view().team.out.find((q) => q.key === 'becks');
  ok(JSON.stringify(before.stats) === JSON.stringify(after.stats) && before.ovr === after.ovr && after.special.name === 'AROUND THE CORNER', 'his ratings stay, his card shows the move');
  ok(c.powers('becks').evo.state === 'asleep' && c.equip('becks', 'becks.bend') && c.powers('becks').evo.state === 'on', 'the upgrade sleeps on it and wakes up on BEND IT');
  c.equip('becks', 'becks.corner');
  const q = p.open();
  ok(q.powers('becks').equipped === 'becks.corner', 'the choice is there after a reload');
  const a = play(p, q, [[0, 'becks', 'becks.corner', { uses: 2, good: 1, assists: 1, target: 1 }], [0, 'loco', 'loco.scorpion', { uses: 1, good: 1, saves: 1 }], [1, 'rainha', 'rainha.circle', { uses: 1 }]]);
  ok(a.plan.sides[0].mv.becks === 'becks.corner' && a.plan.sides[0].mv.captain === 'c.basic', 'the plan says so');
  ok(!!a.got && a.got.powers.news.some((n) => n.id === 'becks.corner' && n.k === 'foil'), 'a pass that ends in a goal turns the card to foil');
  const e = (id) => q.powerAlbum().stars.reduce((x, s) => x || s.entries.find((y) => y.id === id), null);
  ok(e('becks.corner').state === 'foil' && e('becks.corner').facts.uses === 2 && e('becks.corner').story.first.ch === 'rio' && !!e('becks.corner').story.first.foe, 'the album remembers where and against whom');
  ok(e('rainha.circle').state === 'seen' && e('rainha.parade').state === 'hidden' && e('rainha.parade').name === null, 'a rival’s move is discovered, the rest stays a mystery');
  ok(q.finish(a.r) === null && e('becks.corner').facts.uses === 2, 'the same result again counts nothing');
  const was = mem[ROOKIE];
  const book = mem[POWERS];
  const plan = q.begin();
  q.quit(plan.attempt);
  ok(JSON.stringify(stored(mem).powers) === JSON.stringify(JSON.parse(was).powers) && mem[POWERS] === book, 'a match somebody left counts nothing');
  const t = q.tryMove('becks', 'becks.satellite');
  ok(!!t && t.sides[0].mv.becks === 'becks.satellite' && mem[POWERS] === book && q.powers('becks').equipped === 'becks.corner', 'a locked move can be tried, and nothing is saved');
  const m = p.FS.CareerMatch.start(t, {}, { power: 1 });
  ok(!!m && !!m.prac && !m.career && p.FS.CareerMatch.result(m) === null, 'practice has no result');
}

console.log('Mastery');
for (const how of ['feat', 'easy']) {
  const mem = { [ROOKIE]: JSON.stringify(at(9)) };
  const p = page(mem);
  const c = p.open();
  const F = p.FS.MoveList.FEATS.becks;
  ok(c.powers('becks').challenge.state === 'open' && c.powers('becks').moves[3].state === 'locked', 'level 9: the challenge is open, the move is not');
  const line = how === 'feat' ? { uses: 1, good: 1, assists: 1, feat: F.feat.need } : { target: F.easy.need };
  ok(!!play(p, c, [[0, 'becks', c.powers('becks').equipped, line]], { won: false }).got, 'a lost match');
  const v = c.powers('becks');
  ok(v.challenge.by === how, 'still counts, by the ' + how + ' way');
  ok((v.level < 10 ? v.challenge.state === 'banked' : v.challenge.state === 'done') , 'and waits for level 10 when it must (' + v.challenge.state + ' at ' + v.level + ')');
  for (let i = 0; i < 12 && c.powers('becks').level < 10; i++) if (c.view().stage === 'pack') c.choose(c.view().pack.offer ? c.view().pack.offer[0].id || c.view().pack.offer[0].key : null); else if (!play(p, c, [], { won: true })) break;
  const s = stored(mem);
  if (s.people.becks.xp < XP[9]) { s.people.becks.xp = XP[9]; s.rev++; mem[ROOKIE] = JSON.stringify(s); }
  const d = p.open();
  ok(d.powers('becks').challenge.state === 'done' && !!d.equip('becks', 'becks.satellite'), 'at level 10 SATELLITE KICK is his');
  if (d.retrain('becks')) ok(d.powers('becks').equipped === 'becks.satellite' && d.powerAlbum().stars.find((q) => q.id === 'becks').got === 5, 'and stays his after training again');
}

console.log('A new career');
{
  const s = at(10);
  const mem = { [ROOKIE]: JSON.stringify(s) };
  const p = page(mem);
  const c = p.open();
  play(p, c, [[0, 'becks', 'becks.bend', { uses: 3, goals: 1, good: 1 }]]);
  const got = c.powerAlbum().got;
  ok(c.start('madrid') || c.start(Object.keys(p.FS.Career.PAIRS)[0]), 'a fresh run');
  ok(c.powerAlbum().got === got && got > 0, 'keeps every card: ' + got);
  ok(c.powers('becks').level === 1 && c.powers('becks').moves.filter((q) => q.state !== 'locked').length === 1 && c.powers('becks').moves[1].note !== '', 'and earns the moves again: ' + c.powers('becks').moves[1].note);
}

console.log('Copies of the save');
{
  const mem = { [ROOKIE]: JSON.stringify(at(7)), [CLASSIC]: JSON.stringify(first.fx.classic()) };
  const p = page(mem);
  const S = p.FS.Save;
  const c = p.open();
  const classic = mem[CLASSIC];
  const old = copy(S.collect(p.w.localStorage)); // before the match
  delete old.powers;
  c.equip('becks', 'becks.corner');
  play(p, c, [[0, 'becks', 'becks.corner', { uses: 2, good: 1, assists: 1 }]]);
  const now = copy(S.collect(p.w.localStorage));
  ok(!!now.powers && S.describe(now).say.some((t) => /Power Album/.test(t)), 'a copy has the Power Album: ' + S.describe(now).say.filter((t) => /Power/.test(t)));
  ok(S.fromText(S.toCode(now)).data.powers !== undefined, 'and it survives being a code');
  const book = mem[POWERS];
  ok(S.restore(p.w.localStorage, old) && mem[POWERS] === book, 'an older copy brings the career back and leaves the album');
  ok(S.undo(p.w.localStorage) && JSON.stringify(stored(mem).powers) === JSON.stringify(now.rookie.powers) && mem[POWERS] === book, 'UNDO puts the career back, the album stays');
  const uses = () => p.open().powerAlbum().stars.find((q) => q.id === 'becks').entries[1].facts.uses;
  for (let i = 0; i < 3; i++) S.restore(p.w.localStorage, now);
  ok(uses() === 2, 'the same copy three times still means two uses');
  const other = {};
  const p2 = page(other);
  ok(p2.FS.Save.restore(p2.w.localStorage, now) && p2.open().powers('becks').equipped === 'becks.corner' && p2.open().powerAlbum().got === p.open().powerAlbum().got, 'a new phone gets both');
  ok(mem[CLASSIC] === classic, 'the Classic career next to it is the same to the letter');
  // A page from before an update must not rewrite what the newer game keeps.
  const later = JSON.stringify(Object.assign(JSON.parse(mem[POWERS]), { v: 9, more: { new: 1 } }));
  mem[POWERS] = later;
  S.restore(p.w.localStorage, now);
  ok(mem[POWERS] === later, 'an album from a newer game stays as it is');
}

console.log('Classic');
{
  const mem = { [CLASSIC]: JSON.stringify(first.fx.classic()) };
  const p = page(mem);
  const c = p.open('classic');
  ok(c.powers('becks') === null && c.equip('becks', 'becks.corner') === null && c.powerAlbum() === null && c.view().powers === null && c.tryMove('becks', 'becks.bend') === null, 'has none of it');
  const plan = c.begin();
  ok(!('mv' in plan.sides[0]) && !('powers' in stored(mem, CLASSIC)) && !(POWERS in mem), 'not in a plan, not in the save, and no album is made');
}

console.log('Trouble');
{
  const mem = { [ROOKIE]: JSON.stringify(at(7)) };
  const p = page(mem);
  const a = p.open();
  const b = page(mem).open();
  a.equip('becks', 'becks.corner');
  ok(b.equip('becks', 'becks.backspin') === null && b.powers('becks').equipped === 'becks.corner', 'an older tab takes the newer choice first and overwrites nothing');
  p.w.breakStore = true;
  ok(!!a.equip('becks', 'becks.backspin') && a.view().saved === false && a.powers('becks').equipped === 'becks.backspin', 'a full browser: the choice lasts for the page, and it says so');
  ok(!!p.FS.Career.lives.rookie.unsaved(), 'and a copy can still be made of it');
  for (const junk of [null, 7, 'x', [], { eq: 5, ch: [], got: { __proto__: 1 }, use: { 'becks.corner': { uses: 'many' } } }, { eq: { becks: 'becks.satellite', loco: 'oscar.freight' }, ch: { becks: { n: 1e99, by: 'magic' } } }]) {
    const s = at(7);
    s.powers = junk;
    const c = page({ [ROOKIE]: JSON.stringify(s) }).open();
    ok(!!c.view() && c.powers('becks').equipped === 'becks.bend' && c.powers('loco').equipped === 'loco.scorpion', 'a damaged or invented ' + JSON.stringify(junk).slice(0, 40) + ' costs nothing and gives nothing');
  }
  const gone = { [ROOKIE]: JSON.stringify(at(7)), [POWERS]: '{"v":99,"later":true}' };
  page(gone).open().equip('becks', 'becks.corner');
  ok(gone[POWERS] === '{"v":99,"later":true}', 'an album from a newer game is left alone');
}

console.log('Told at full time');
{
  const s = at(2);
  for (const k of Object.keys(s.people)) s.people[k].xp = XP[2] - 1; // the next match makes it level 3
  const mem = { [ROOKIE]: JSON.stringify(s) };
  const p = page(mem);
  const c = p.open();
  const a = play(p, c, [[0, 'becks', 'becks.bend', { uses: 1, good: 1 }], [0, 'captain', 'c.basic', { uses: 1 }]]);
  const news = a.got.powers.news;
  ok(news.some((n) => n.k === 'earned' && n.id === 'becks.corner'), 'a level that opens a move says so');
  ok(stored(mem).powers.got['becks.corner'].ch === a.plan.chapter, 'and the card remembers the city');
  const own = c.view().team.captain.special.name;
  ok(news.some((n) => n.id === 'c.basic' && n.text.includes(own)) && !news.some((n) => /OWN SPECIAL|FULL POWER/.test(n.text)), "the captain's special goes by its own name: " + own);
}

console.log('Captains');
{
  const mem = { [ROOKIE]: JSON.stringify(at(7, { captainOpen: true })) };
  const p = page(mem);
  const c = p.open();
  const v = c.powers('captain');
  ok(v.moves.filter((q) => q.state === 'open').some((q) => q.id === 'c.cross') && v.moves.find((q) => q.id === 'c.full').state === 'locked', 'a ready captain has moves to learn');
  ok(!!c.equip('captain', 'c.cross'), 'and takes BENDING CROSS');
  const xp = stored(mem).people.captain.xp;
  ok(c.captain(p.fx.imported()) && stored(mem).people.captain.xp === xp && c.powers('captain').equipped === 'c.cross', 'a new captain keeps the level, the XP and the move');
  const plan = c.begin();
  ok(plan && plan.sides[0].mv.captain === 'c.cross' && !!p.FS.CareerMatch.start(plan, {}), 'and plays with it');
}
console.log(bad ? bad + ' FAILED' : 'OK');
process.exit(bad ? 1 : 0);
