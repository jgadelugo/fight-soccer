'use strict';
// Headless check of Bring Your Crew's friendly match (js/crewmatch.js).
//   cards    what is shown, and that it is what walks onto the pitch
//   parity   with nobody twice it is the career's own match, to the last random number
//   mirror   the same stars and the same captain on both sides, each their own
//   matches  to the end, penalties and highlights, quitting and rematches
//   safety   bad input, the other modes, and nothing anywhere changed
//   node tools/crewmatchcheck.js [part ...]     all of them unless told, about 90 s
const vm = require('vm');
const lib = require('./careermatchcheck.js');

const STEP = 1 / 120;
const quiet = { log() {}, warn() {}, error: console.error };
// Somebody's device, with a career on it: it must be the same afterwards.
const store = { 'fightsoccer.test': 'as it was' };
let writes = 0;
const w = require('./crewgame.js')({ only: true, console: quiet, store });
const FS = w.FS;
const CM = FS.CrewMatch;
const L = FS.Legends;
const cx = require('./crewfixture.js')(FS);
for (const k of ['setItem', 'removeItem']) {
  const real = w.localStorage[k];
  w.localStorage[k] = (...a) => (writes++, real.apply(w.localStorage, a));
}
let seed = 1;
const reseed = (n) => (seed = 1 + ((n * 7919) % 2147483000));
vm.runInContext('Math', w).random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

let bad = 0;
let checks = 0;
const ok = (yes, what) => {
  checks++;
  if (!yes && bad++ < 30) console.log('  FAIL ' + what);
};
const json = (v) => JSON.stringify(v === undefined ? null : v);
const same = (a, b, what) => ok(json(a) === json(b), what + ': ' + json(a).slice(0, 300) + ' / ' + json(b).slice(0, 300));

const keyOf = (p) => (p.look.legend ? 'captain' : p.look.id);
const man = (m, t, key) => m.players.find((p) => p.team === t && keyOf(p) === key);
const crew = cx.crew;
const make = (name, o) => crew(cx.make(Object.assign(cx.copy(cx.CAREERS[name]), o)));
const start = (you, them, format, o, prefs) => CM.start(Object.assign({ you, them, format: format || 'trained', venue: 'bue', attempt: 'f1' }, o), prefs || { humans: [null, null] });
function play(m, steps) {
  for (let s = 0; !m.done && s < (steps || 120 * 900); s++) m.update(STEP);
  return m;
}
// Both sides with the same four, and the two specials that make copies or take over the screen.
const tricksters = () => make('barcelona', { id: 'cxtrk', gk: 'dibu', out: ['chipi', 'magic'], bench: ['becks'], level: 10, lv: {}, mv: {}, duos: [['captain', 'chipi', 'engines', 3], ['dibu', 'magic', 'wall', 2]] });

// ------------------------------------------------------------------ cards
function onPitch(you, them, format, what) {
  reseed(5);
  const m = start(you, them, format);
  ok(!!m, what + ': starts');
  if (!m) return;
  [you, them].forEach((c, t) => {
    const cards = CM.cards(c, format);
    same(cards.map((q) => q.key), [c.gk, 'captain', c.out[0], c.out[1]], what + ': the four in order');
    for (const q of cards) {
      const p = man(m, t, q.key);
      const at = what + ' team ' + t + ' ' + q.key;
      ok(!!p, at + ': on the pitch');
      if (!p) continue;
      same([p.look.n, p.look.num, p.look.ovr, p.look.stats], [q.n, q.num, q.ovr, q.stats], at + ': ratings');
      same([p.sig.name, p.sig.k, p.sig.mv || null, p.sig.wait || null], [q.special.name, q.star.sig.k, q.star.sig.mv || null, q.star.sig.wait || null], at + ': special');
      same(p.perk, q.star.perk, at + ': perk');
      if (m.teams[t].def.players.indexOf(p.look) < 0) ok(false, at + ': drawn from his own side');
    }
  });
  CM.end();
}
function cards() {
  const names = cx.NAMES;
  for (const name of names) {
    const c = crew(name);
    for (const format of ['trained', 'level']) {
      const vm2 = CM.team(c, format);
      ok(!!vm2 && vm2.cards.length === 4, name + ' ' + format + ': a team');
      if (!vm2) continue;
      same(vm2.ovr, Math.round(vm2.cards.reduce((a, q) => a + q.ovr, 0) / 4), name + ': the mean');
      ok(vm2.cards.every((q) => q.ovr <= vm2.cards.find((o) => o.key === vm2.top).ovr), name + ': the strongest');
      for (const q of vm2.cards) {
        ok(!!q.special.name && !!q.special.icon && !!q.n && q.pending === 0 && Number.isFinite(q.ovr), name + ' ' + q.key + ': a whole card');
        ok(q.legend === (q.key === 'captain') && (q.legend || !!q.rarity), name + ' ' + q.key + ': rarity');
      }
      if (format === 'level') {
        same(vm2.duos, [], name + ': no duos on the level field');
        const cap = man({ players: vm2.cards.map((q) => ({ team: 0, look: q.star })) }, 0, 'captain').look;
        same(Object.values(vm2.captain.stats).reduce((a, b) => a + b, 0), FS.CareerRules.POINTS, name + ': captain budget');
        same(vm2.captain.power, L.basic(vm2.captain.power), name + ': small power');
        ok(cap.sig.w.size === 1 && cap.sig.w.cost === 'none', name + ': plays it small');
        ok(vm2.cards.every((q) => q.level === 1 && q.ovr <= 80 && (!q.move || q.move.slot === 1) && !q.evo.length && !q.traits.length), name + ': level 1, nothing extra');
      } else {
        same(vm2.duos.map((d) => [d.id, d.a, d.b, d.tier]), c.duos.map((d) => [d.id, d.a, d.b, d.tier]), name + ': duos');
      }
    }
    for (const line of CM.changes(c)) ok(!!line.key && !!line.n && !!line.icon && !!line.text && !/[—–]/.test(line.text + line.n), name + ': change ' + json(line));
    ok(CM.changes(c).length > 0 || name === 'fresh', name + ': something is left out');
  }
  same(CM.changes(crew('fresh')), [], 'a new crew loses nothing');
  ok(CM.changes(crew('classic')).some((q) => q.key === 'captain' && q.text.includes('small power')), 'a Classic captain loses the big power');
  ok(!CM.changes(crew('barcelona')).some((q) => q.text.includes('small power')), 'a rookie on a switched move has none to lose');
  ok(CM.changes(crew('barcelona')).some((q) => q.text.includes(FS.MoveList.get('dibu.stare').name)), 'the switched move is named');

  // Everybody against everybody, in every format that may be played.
  names.forEach((a, i) => {
    const b = names[(i + 1) % names.length];
    const x = crew(a);
    const y = crew(b);
    const mixed = x.rules !== y.rules;
    for (const [one, two] of [[x, y], [y, x], [x, x]]) {
      onPitch(one, two, 'level', a + ' v ' + b + ' level');
      if (one.rules === two.rules) onPitch(one, two, 'trained', a + ' v ' + b + ' trained');
      else ok(start(one, two, 'trained') === null, a + ' v ' + b + ': mixed rules cannot play as trained');
    }
    const f = CM.formats(x, y);
    same([f.map((q) => q.id), !!f[0].off, f[1].off], [['trained', 'level'], mixed, ''], a + ' v ' + b + ': formats');
    ok(!!CM.suggest(x, y).why && !/[—–]/.test(CM.suggest(x, y).why), a + ' v ' + b + ': says why');
    if (mixed) same(CM.suggest(x, y).id, 'level', 'mixed rules: level field');
  });
  same(CM.suggest(crew('maxed'), crew('fresh')).id, 'level', 'far apart: level field');
  same(CM.suggest(crew('barcelona'), crew('madrid')).id, 'trained', 'close: as trained');
  same(CM.suggest(null, crew('madrid')).id, 'trained', 'no career here');
  same(CM.formats(null, crew('madrid'))[0].off, '', 'no career here: nothing is off');
}

// ------------------------------------------------------------------ parity
function snap(m) {
  return json([
    m.phase, m.clock, m.time, m.score, m.meter, m.pens && m.pens.n,
    [m.ball.x, m.ball.y, m.ball.z, m.ball.vx, m.ball.vy, m.ball.kickId],
    m.players.map((p) => [p.name, p.num, p.x, p.y, p.z, p.state, p.stamina, p.yellow, p.cdSig, p.eff, keyOf(p), p.sig && p.sig.name, p.perk, p.look.stats, p.mv || null]),
  ]);
}
// The same two sides as a career's own plan.
function planOf(a, b) {
  const rookie = a.rules === 'rookie';
  const side = (c) =>
    cx.copy(Object.assign({ name: c.name, short: c.short, full: c.full, kit: c.kit, captain: c.captain, gk: c.gk, out: c.out, up: c.up, duos: c.duos }, rookie ? { lv: c.lv, mv: c.mv } : {}));
  return { v: 2, attempt: 'f1', venue: 'bue', difficulty: 'normal', duration: 90, items: [], ending: 'pens', fight: null, start: null, ruleset: a.rules, sides: [side(a), side(b)] };
}
function parity() {
  const pairs = [
    ['rookie', crew('barcelona'), make('madrid', { gk: 'arana', out: ['bala', 'rainha'], bench: ['loco'], lv: { captain: 7, arana: 6, bala: 8, rainha: 9 }, mv: { bala: 'bala.ricochet' }, duos: [['bala', 'rainha', 'magic', 2]] })],
    ['rookie, big', crew('home'), crew('maxed')],
    ['classic', crew('classic'), make('classictwo', { gk: 'arana', out: ['diez', 'migue'], duos: [['captain', 'diez', 'force', 3]] })],
  ];
  const PREFS = { fight: 0, replay: false };
  for (const [what, a, b] of pairs) {
    for (let n = 1; n <= 3; n++) {
      const states = [];
      reseed(n * 101);
      const one = FS.CareerMatch.start(planOf(a, b), PREFS);
      ok(!!one, what + ': the career takes the same sides');
      if (!one) return;
      lib.cpu(w, one);
      for (let s = 0; !one.done && s < 120 * 900; s++) {
        one.update(STEP);
        if (s % 60 === 0) states.push(snap(one));
      }
      const was = FS.CareerMatch.result(one);
      const end = seed;
      FS.CareerMatch.end();
      reseed(n * 101);
      const two = lib.cpu(w, CM.start({ you: a, them: b, format: 'trained', venue: 'bue', attempt: 'f1' }, PREFS));
      let i = 0;
      let split = -1;
      for (let s = 0; !two.done && s < 120 * 900; s++) {
        two.update(STEP);
        if (s % 60 === 0 && snap(two) !== states[i++] && split < 0) split = s;
      }
      const now = CM.result(two);
      ok(split < 0 && i === states.length, what + ' ' + n + ': the same match all the way (first apart at step ' + split + ')');
      same(seed, end, what + ' ' + n + ': the same random numbers');
      ok(!!was && !!now, what + ' ' + n + ': both finish');
      if (was && now) {
        const bare = Object.assign({}, now);
        delete bare.highlights;
        // Only a story match tells the rival how somebody plays (js/rivaltrack.js).
        ok(!('habits' in now), what + ' ' + n + ': a friendly teaches the rival nothing');
        const story = Object.assign({}, was);
        delete story.habits;
        same(bare, story, what + ' ' + n + ': the same result');
      }
      CM.end();
    }
  }
}

// ------------------------------------------------------------------ mirrors
// Counts, player by player, what each one really did, to hold the reports against.
function watched(m) {
  const did = m.players.map(() => ({ special: 0, keeper: 0 }));
  const sig = m.signature;
  m.signature = function (p, ...a) {
    const out = sig.call(this, p, ...a);
    if (out && !this.pens) did[this.players.indexOf(p)].special++;
    return out;
  };
  const keep = m.keeperSignature;
  m.keeperSignature = function (p) {
    const was = p.cdSig;
    keep.call(this, p);
    if (p.cdSig !== was && !this.pens) did[this.players.indexOf(p)].keeper++;
  };
  return did;
}
function attributed(m, did, what) {
  const r = CM.result(m);
  ok(!!r, what + ': finishes');
  if (!r) return r;
  m.players.forEach((p, i) => {
    const line = r.report.players[i];
    const at = what + ' ' + p.team + ' ' + keyOf(p);
    same([line.team, line.key], [p.team, keyOf(p)], at + ': the line is theirs');
    same(line.specials, did[i].special, at + ': specials counted to who did them');
    if (r.moves.length) same([r.moves[i].team, r.moves[i].key, r.moves[i].id, r.moves[i].uses], [p.team, keyOf(p), p.mv.id, did[i].special + did[i].keeper], at + ': moves');
  });
  for (const t of [0, 1]) {
    same(r.report.goals.filter((g) => g.team === t).length, r.score[t], what + ': goals of team ' + t);
    same(r.report.players.filter((q) => q.team === t).reduce((a, q) => a + q.goals, 0) + r.report.players.filter((q) => q.team !== t).reduce((a, q) => a + q.own, 0), r.score[t], what + ': scorers of team ' + t);
  }
  for (const d of (m.chem && m.chem.duos) || []) ok(d.a.team === d.team && d.b.team === d.team, what + ': a duo is one side’s own');
  return r;
}
function highlightsTrue(m, r, what) {
  ok(r.highlights.length <= 4, what + ': at most four');
  for (const h of r.highlights) {
    const at = what + ' ' + h.id;
    ok((h.team === 0 || h.team === 1) && !!h.icon && !!h.text && h.title === h.title.toUpperCase() && !/[—–]|undefined|NaN/.test(h.title + h.text), at + ': ' + json(h));
    const line = r.report.players.find((q) => q.team === h.team && q.key === h.key);
    if (h.id === 'pens') ok(!!r.pens && h.team === r.winner, at);
    else if (h.id === 'winner') ok(!r.pens && !!line && line.goals > 0 && h.team === r.winner && h.text.includes(man(m, h.team, h.key).name), at);
    else if (h.id === 'hattrick') ok(line.goals >= 3, at);
    else if (h.id === 'brace') ok(line.goals === 2, at);
    else if (h.id === 'special') ok(line.specialGoals > 0 && h.text.includes(man(m, h.team, h.key).sig.name), at);
    else if (h.id === 'saves') ok(line.pos === 'gk' && h.text.includes(' ' + line.saves + ' saves'), at);
    else if (h.id === 'assists') ok(line.assists >= 2, at);
    else if (h.id === 'tackles') ok(line.steals + line.blocks >= 6, at);
    else if (h.id === 'clean') ok(line.pos === 'gk' && r.score[1 - h.team] === 0 && !r.pens, at);
    else if (h.id.startsWith('duo-')) ok(r.chem.duos.some((d) => d.team === h.team && d.id === h.id.slice(4) && d.fired > 0 && d.key.split('|').includes(h.key)), at);
    else ok(false, at + ': unknown');
  }
}
function mirror() {
  // Each side its own: trained one way against the same four trained another.
  reseed(7);
  let m = start(crew('barcelona'), crew('mirror'));
  for (const key of ['dibu', 'oscar', 'becks', 'captain']) {
    const a = man(m, 0, key);
    const b = man(m, 1, key);
    ok(a !== b && a.look !== b.look && a.perk !== b.perk && a.sig !== b.sig && a.look.stats !== b.look.stats, key + ': two of them, nothing shared');
    ok(a.look !== FS.STARS.find((s) => s.id === key) && json(a.look.stats) !== json(b.look.stats), key + ': each their own ratings');
  }
  same([man(m, 0, 'dibu').mv.id, man(m, 1, 'dibu').mv.id], ['dibu.stare', 'dibu'].map((id, i) => (i ? FS.MoveList.first('dibu') : id)), 'keeper moves');
  // An upgrade belongs to the first move: whoever has switched plays without it.
  same([man(m, 0, 'becks').mv.evo, man(m, 1, 'becks').mv.evo], [null, 'speed'], 'evolutions by side');
  same([man(m, 0, 'oscar').mv.id, man(m, 1, 'oscar').mv.id], [FS.MoveList.first('oscar'), 'oscar.inferno'], 'outfield moves');
  same([man(m, 0, 'captain').mv.id, man(m, 1, 'captain').mv.id], ['c.cross', 'c.basic'], 'captain moves');
  same([man(m, 0, 'captain').n || man(m, 0, 'captain').name, man(m, 1, 'captain').name], ['Abuela', 'Abuela'], 'the same captain twice');
  same(m.chem.duos.map((d) => d.team + d.id + d.tier), ['0engines2', '0wall1', '0friends2', '1force3', '1friends3'], 'duos by side');
  // A special spends its own side’s meter and is counted to the one who did it.
  play(m, 700);
  for (let i = 0; m.phase !== 'play' && i < 2000; i++) m.update(STEP);
  for (const t of [1, 0]) {
    const p = man(m, t, 'becks');
    Object.assign(p, { state: 'free', trick: 0, z: 0, dizzy: 0, frozen: 0, noBallT: 0, st: 0 });
    m.ball.owner = p;
    Object.assign(m.ball, { x: p.x, y: p.y, z: 0 });
    m.meter = [1, 1];
    const before = m.players.map((q) => m.tally.lines[m.players.indexOf(q)].specials);
    ok(m.signature(p, p.dir, 0), 'team ' + t + ' Becks: it goes off');
    ok(m.meter[t] < 1 && m.meter[1 - t] === 1, 'team ' + t + ': their own meter');
    same(m.players.map((q, i) => m.tally.lines[i].specials - before[i]), m.players.map((q) => (q === p ? 1 : 0)), 'team ' + t + ': counted to them only');
    same(m.banner.team, t, 'team ' + t + ': the banner is theirs');
  }
  CM.end();

  // The same duo on both sides: only the side that does it gets it.
  for (const t of [0, 1]) {
    reseed(11 + t);
    m = start(crew('madrid'), crew('madrid'));
    for (let i = 0; m.phase !== 'play' && i < 2000; i++) m.update(STEP);
    m.meter = [0.2, 0.2];
    m.credit(man(m, t, 'bala'), 'skill');
    m.credit(man(m, t, 'becks'), 'skill');
    same(m.chem.duos.map((d) => d.fired), [t ? 0 : 1, t ? 1 : 0], 'the magicians of team ' + t);
    ok(m.meter[t] > 0.2 && m.meter[1 - t] === 0.2, 'the magicians fill their own meter');
    CM.end();
  }

  // A keeper who has switched goes off without touching the other one.
  reseed(13);
  m = start(crew('madrid'), crew('barcelona'));
  for (let i = 0; m.phase !== 'play' && i < 2000; i++) m.update(STEP);
  const one = man(m, 0, 'dibu');
  const two = man(m, 1, 'dibu');
  one.cdSig = two.cdSig = 0;
  m.keeperSignature(one);
  ok(one.cdSig > 0 && two.cdSig === 0 && two.eff.star === 0 && one.sig.mv !== two.sig.mv, 'keeper cooldowns are apart');
  CM.end();

  // One at level 1, the other at level 10, and whole matches between mirrors.
  const low = make('barcelona', { level: 1, lv: {}, mv: {}, duos: [] });
  const high = make('barcelona', { level: 10, lv: {} });
  reseed(17);
  m = start(low, high);
  ok(['dibu', 'oscar', 'becks', 'captain'].every((k) => man(m, 0, k).look.ovr < man(m, 1, k).look.ovr && man(m, 0, k).look.level === 1 && man(m, 1, k).look.level === 10), 'level 1 against level 10');
  CM.end();
  const all = [
    ['itself', crew('barcelona'), crew('barcelona')],
    ['mirror', crew('barcelona'), crew('mirror')],
    ['1 v 10', low, high],
    ['madrid itself', crew('madrid'), crew('madrid')],
    ['maxed itself', crew('maxed'), crew('maxed')],
    ['classic itself', crew('classic'), crew('classic')],
    ['chipi and magic twice', tricksters(), tricksters()],
    ['longest captain twice', crew('home'), crew('home')],
  ];
  const used = [0, 0];
  all.forEach(([what, a, b], i) => {
    for (const format of ['trained', 'level']) {
      for (let n = 0; n < 2; n++) {
        reseed(i * 31 + n + (format === 'level' ? 500 : 0));
        const game = start(a, b, format);
        const did = watched(game);
        play(game);
        const r = attributed(game, did, what + ' ' + format + ' ' + n);
        if (r) highlightsTrue(game, r, what + ' ' + format);
        did.forEach((q, p) => (used[game.players[p].team] += q.special + q.keeper));
        CM.end();
      }
    }
  });
  ok(used[0] > 10 && used[1] > 10, 'both sides use their specials: ' + used);
}

// ------------------------------------------------------------------ whole matches
function matches() {
  // Names, shirts and keepers of two crews that look alike.
  reseed(3);
  let m = start(crew('barcelona'), crew('barcelona'));
  const [a, b] = m.teams.map((t) => t.def);
  same([a.name, b.name, a.short, b.short, a.full, b.full], ['BARCELONA', 'BARCELONA 2', 'BCN', 'BC2', 'Rompeolas', 'Rompeolas 2'], 'told apart by name');
  ok(FS.CareerChapters.apart(a.c1, b.c1) >= 150 && FS.CareerChapters.apart(a.gk, b.gk) >= 100, 'told apart by shirt: ' + [a.c1, b.c1, a.gk, b.gk]);
  ok(FS.CareerChapters.apart(b.c2, a.c1) >= 100 && FS.CareerChapters.apart(b.c2, b.c1) >= 150, 'not your colour in their bands: ' + [a.c1, b.c1, b.c2]);
  same([a.c1, a.gk], [crew('barcelona').kit.c1, crew('barcelona').kit.gk], 'you keep your own shirt');
  same([m.career, m.boss, m.counted, m.crew, m.duration, m.diffKey, m.ending, m.venueKey, m.itemKeys.length], [undefined, '', true, 'f1', 90, 'normal', 'pens', 'bue', 0], 'the friendly');
  CM.end();
  const long = make('home', { origin: { name: 'Doce Letras!', crew: 'Dieciocho letras!!', kit: 6, rival: 'Sotano', rivalCrew: 'Abajo', rivalKit: 3 } });
  m = start(long, long);
  ok(m.teams[1].def.name.length <= 12 && m.teams[1].def.full.length <= 18 && m.teams[1].def.short.length <= 3 && m.teams[0].def.name !== m.teams[1].def.name, 'a long name still fits');
  CM.end();
  m = CM.start({ you: crew('barcelona'), them: crew('madrid'), format: 'trained', venue: 'nowhere' });
  same([m.venueKey, m.teams[0].human, m.teams[1].human, FS.Input.solo, m.crew], ['rio', 0, null, true, 'crew'], 'left to itself');
  CM.end();
  m = start(crew('barcelona'), crew('madrid'), 'trained', {}, { humans: [0, 1] });
  same([m.seats.length, FS.Input.solo], [2, false], 'two people, for later');
  CM.end();

  // To the end, shootouts and all.
  const pairs = [['barcelona', 'madrid'], ['madrid', 'barcelona'], ['maxed', 'fresh'], ['home', 'mirror'], ['classic', 'classictwo'], ['classic', 'barcelona']];
  let pens = 0;
  let lines = 0;
  for (let n = 0; n < 36; n++) {
    const [x, y] = pairs[n % pairs.length];
    const format = x === 'classic' && y === 'barcelona' ? 'level' : 'trained';
    reseed(1000 + n);
    const game = start(crew(x), crew(y), format);
    same(CM.result(game), null, 'no result before it is over');
    const did = watched(game);
    play(game);
    const r = attributed(game, did, x + ' v ' + y + ' ' + n);
    if (r) {
      highlightsTrue(game, r, x + ' v ' + y);
      lines += r.highlights.length;
      if (r.pens) {
        pens++;
        ok(r.score[0] === r.score[1] && r.pens[r.winner] > r.pens[1 - r.winner] && r.highlights.some((h) => h.id === 'pens'), 'a shootout is told');
      } else ok(r.score[r.winner] > r.score[1 - r.winner], 'the winner scored more');
      ok(FS.Workshop.count(game, game.boss) === null && FS.Workshop.count(game, game.boss, true) === null && FS.Ladder.ended(game) === null, 'no Workshop win, no ladder prize');
    }
    CM.end();
  }
  ok(pens > 0 && lines > 36, 'penalties came up (' + pens + ') and there is news (' + lines + ')');

  // Given up half way, started again, and a rematch: nothing is left over.
  const you = crew('barcelona');
  const them = crew('barcelona');
  const kept = json([you, them]);
  const whole = () => {
    reseed(42);
    const game = play(start(you, them));
    const out = json(CM.result(game));
    CM.end();
    return out;
  };
  const first = whole();
  reseed(42);
  m = play(start(you, them), 3000);
  same(CM.result(m), null, 'left half way: no result');
  CM.end();
  same(FS.starAt(FS.LEGEND), null, 'the captains are put away');
  same(whole(), first, 'started again: the same match');
  same(whole(), first, 'a rematch: the same match');
  same(json([you, them]), kept, 'the crews are as they were');
  reseed(42);
  m = start(you, them);
  for (let s = 0; m.phase !== 'fulltime' && s < 120 * 900; s++) m.update(STEP);
  m.done = true; // as App.quitMatch does when somebody leaves on the banner
  ok(!!CM.result(m), 'left on the full time banner: it counts');
  CM.end();
}

// ------------------------------------------------------------------ safety
function safety() {
  const good = crew('barcelona');
  const classic = crew('classic');
  const broke = [
    null, undefined, 7, 'crew', [], {},
    { v: 2 }, { rules: 'other' }, { rules: undefined }, { name: '' }, { name: 'THIRTEEN LONG' }, { short: 'FOUR' }, { full: 3 },
    { kit: null }, { kit: Object.assign({}, good.kit, { c1: 'red' }) }, { captain: null }, { captain: Object.assign({}, good.captain, { num: 1000 }) },
    { captain: classic.captain }, { captain: Object.assign({ extra: 1 }, good.captain) },
    { gk: 'oscar' }, { gk: 'nobody' }, { gk: '__proto__' }, { out: ['oscar'] }, { out: ['oscar', 'oscar'] }, { out: ['oscar', 'dibu'] }, { out: null },
    { lv: null }, { lv: Object.assign({}, good.lv, { dibu: 11 }) }, { lv: { dibu: 9 } },
    { up: null }, { up: { nobody: [] } }, { up: { dibu: 'x' } }, { up: { dibu: [{ l: 10, id: 'ref' }] } }, { up: { dibu: [{ l: 2, id: 'ref' }, { l: 2, id: 'ref' }] } }, { up: { dibu: [null] } },
    { mv: null }, { mv: { dibu: 'becks.corner' } }, { mv: { chipi: 'chipi' } }, { lv: Object.assign({}, good.lv, { dibu: 1 }), up: {} }, { mv: { constructor: 'dibu' } },
    { duos: null }, { duos: [null] }, { duos: [{ id: 'nothing', a: 'becks', b: 'captain', tier: 1 }] }, { duos: [{ id: 'engines', a: 'captain', b: 'becks', tier: 1 }] },
    { duos: [{ id: 'engines', a: 'becks', b: 'captain', tier: 4 }] }, { duos: [{ id: 'engines', a: 'becks', b: 'chipi', tier: 1 }] }, { duos: [{ id: 'wall', a: 'becks', b: 'oscar', tier: 1 }] },
    { duos: [{ id: 'engines', a: 'becks', b: 'captain', tier: 1 }, { id: 'magic', a: 'becks', b: 'oscar', tier: 1 }] },
  ].map((q) => (q && typeof q === 'object' && !Array.isArray(q) && Object.keys(q).length ? Object.assign(cx.copy(good), q) : q));
  broke.push(Object.assign(cx.copy(classic), { mv: { loco: 'loco' } }));
  broke.forEach((c, i) => {
    const what = 'broken crew ' + i + ' ' + json(c).slice(0, 80);
    try {
      for (const [you, them] of [[c, good], [good, c]]) {
        L.enter(good.captain, good.captain);
        ok(start(you, them, 'level') === null, what + ': refused');
        ok(FS.starAt(FS.LEGEND) === null, what + ': nothing left behind');
      }
      same([CM.cards(c, 'trained'), CM.team(c, 'level'), CM.changes(c)], [[], null, []], what + ': nothing to show');
      CM.suggest(c, good);
      CM.formats(c, good);
    } catch (e) {
      ok(false, what + ': threw ' + e.message);
    }
  });
  for (const o of [undefined, null, {}, { you: good, them: good }, { you: good, them: good, format: 'other' }, { you: good, them: classic, format: 'trained' }]) {
    ok(CM.start(o) === null && CM.start(o, null) === null, 'refused: ' + json(o).slice(0, 60));
  }
  ok(CM.result(null) === null && CM.result({}) === null, 'no match, no result');

  // The other modes still want nobody twice.
  const at = (id) => FS.STARS.findIndex((s) => s.id === id);
  const twice = [['dibu', 'oscar', 'becks', 'bala'], ['dibu', 'tarzan', 'chipi', 'rei']].map((q) => q.map(at));
  ok(!FS.squadsOk(twice) && !FS.Draft.squadsFit(twice, false), 'a draft refuses the same keeper twice');
  L.enter(good.captain, good.captain);
  const legends = [[at('dibu'), FS.LEGEND, at('oscar'), at('becks')], [at('dibu'), FS.LEGEND + 1, at('bala'), at('rei')]];
  ok(!FS.Draft.squadsFit(legends, true), 'a Legends draft too');
  L.enter(null, null);
  ok(FS.CareerMatch.start(planOf(good, crew('mirror')), { fight: 0 }) === null, 'and so does a career match');
}

// ------------------------------------------------------------------ run
const PARTS = { cards, parity, mirror, matches, safety };
const asked = process.argv.slice(2).filter((k) => k in PARTS);
const stars = json(FS.STARS);
const rookies = json(FS.STARS.map((s) => FS.CareerRookie.star(s.id)));
const crews = json(cx.NAMES.map(crew));
for (const name of asked.length ? asked : Object.keys(PARTS)) {
  const seen = bad;
  const t = Date.now();
  try {
    PARTS[name]();
  } catch (e) {
    ok(false, name + ' threw: ' + e.stack);
  }
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + name + ' (' + Math.round((Date.now() - t) / 1000) + ' s)');
}
same(json(FS.STARS), stars, 'FS.STARS untouched');
same(json(FS.STARS.map((s) => FS.CareerRookie.star(s.id))), rookies, 'the rookies untouched');
same(json(cx.NAMES.map(crew)), crews, 'the crews come out as before');
same([writes, store], [0, { 'fightsoccer.test': 'as it was' }], 'nothing stored');
console.log(bad ? 'FAILED: ' + bad + ' of ' + checks : 'OK: ' + checks + ' checks');
process.exit(bad ? 1 : 0);
