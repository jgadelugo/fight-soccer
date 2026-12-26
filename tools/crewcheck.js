'use strict';
// Headless check of Bring Your Crew from end to end: the whole game with a pretend screen,
// two devices with a career each, driven by taps, keys, links and the clipboard.
// 1. The adapter: what is sent is what a story match would begin with, and reading it writes nothing.
// 2. A sends, B opens the link, plays and sends back, A plays the return. Both saves stay as they were.
// 3. Quitting, starting again, rematches, reloads, penalties.
// 4. Changing the line-up on the way, two careers, mixed rules, no career, a career that cannot be read.
// 5. Links: never into a match, next to the other kinds, bad ones, old ones, several at once.
// 6. Sharing that works, that is called off, and that fails.
// 7. The lines of tools/crewhooks.js, and ordinary matches after a friendly.
//   node tools/crewcheck.js
const game = require('./crewgame.js');
const hooks = require('./crewhooks.js');
const fixture = require('./crewfixture.js');

let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 40) console.log('  FAIL ' + what);
};
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => ((o[k] = sorted(v[k])), o), {}) : v);
const same = (a, b, what) => {
  const [x, y] = [a, b].map((v) => JSON.stringify(sorted(plain(v))));
  ok(x === y, what + ': ' + String(x).slice(0, 300) + ' / ' + String(y).slice(0, 300));
};
const settle = () => new Promise((r) => setImmediate(r));

const kit = game({ only: true });
const cx = fixture(kit.FS);

// A device. mem: its localStorage. o: { hash, tab: its sessionStorage, share, clip, search }
function device(mem, o) {
  o = Object.assign({ tab: {}, hash: '' }, o);
  let clock = 0;
  const store = { getItem: (k) => (k in o.tab ? o.tab[k] : null), setItem: (k, v) => (o.tab[k] = String(v)), removeItem: (k) => delete o.tab[k] };
  // What a browser has and headless.js does not: put there before js/main.js starts.
  const at = { hash: o.hash, search: '', protocol: 'https:', origin: 'https://soccer.test', pathname: '/play/', href: 'https://soccer.test/play/' };
  const w = game({
    store: mem, now: () => clock,
    browser(win) {
      win.location = at;
      win.sessionStorage = store;
      win.history = { replaceState: (a, b, url) => (at.hash = String(url).includes('#') ? '#' + String(url).split('#')[1] : '') };
      win.navigator = {};
      if (o.clip) win.navigator.clipboard = { writeText: (t) => (o.clip === 'no' ? Promise.reject(new Error('no')) : ((win.copied = t), Promise.resolve())) };
      if (o.share) win.navigator.share = (q) => ((win.shared = q), o.share === 'stop' ? Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })) : o.share === 'no' ? Promise.reject(new Error('no')) : Promise.resolve());
    },
  });
  const { FS } = w;
  const { App } = FS;
  w.mem = mem;
  w.o = o;
  w.frames = (n) => {
    for (let i = 0; i < n; i++) {
      clock += 1000 / 30;
      App.tick(1 / 30, clock);
    }
  };
  w.key = (code) => {
    for (const e of ['keydown', 'keyup']) w.fire(e, { code, key: code, repeat: false, preventDefault() {} });
    w.frames(1);
  };
  w.link = (hash) => {
    at.hash = hash;
    w.fire('hashchange', {});
    w.frames(2);
  };
  w.tapAt = (x, y) => {
    App.tap(x, y);
    if (App.state === 'crew') FS.Crew.click(x, y);
  };
  // Lets a screen settle, then taps the middle of one of its buttons.
  w.hit = async (id) => {
    w.frames(24);
    const list = Array.from(App.state === 'crew' ? FS.CrewView.items() : FS.CareerView.items());
    const b = list.find((q) => q.id === id && !q.off);
    if (!b) return ok(false, 'no ' + id + ' on ' + where(w) + ': ' + list.map((q) => q.id + (q.off ? '(off)' : '')).join(' '));
    w.tapAt(b.x + b.w / 2, b.y + b.h / 2);
    await settle();
    w.frames(1);
  };
  w.has = (id) => Array.from(FS.CrewView.items()).some((q) => q.id === id && !q.off);
  w.frames(2);
  return w;
}
const where = (w) => (w.FS.App.state === 'crew' ? 'crew/' + w.FS.CrewView.screen : w.FS.App.state === 'career' ? 'career/' + w.FS.CareerView.screen : w.FS.App.state);
const at = (w, s, what) => ok(where(w) === s, (what || '') + ' expected ' + s + ', got ' + where(w));
const st = (w) => w.FS.Crew.peek().state;
// Everything that is stored on a device. What opening a career writes by itself is there before.
// How late this screen's taps are (js/core.js) belongs to the device, not to a career: any
// match may learn it.
const TAPS = 'fightSoccerTapFix';
const shot = (w) => JSON.stringify(sorted(Object.assign({}, w.mem, { [TAPS]: 0 })));
// To My Crew by the usual way, then the button.
async function myCrew(w, slot) {
  w.FS.Road.open(slot);
  w.frames(12);
  w.FS.CareerView.on({ a: 'go', to: 'lineup' });
  w.frames(2);
}
// Ends the match now with this score.
function finish(w, a, b) {
  const m = w.FS.App.match;
  m.score = [a, b];
  if (a === b) m.pens = { team: 0, n: [3, 2], m: [[1, 1, 0, 1, 0], [1, 0, 1, 0, 0]], t: 0, p: null, res: '' };
  m.winner = a >= b ? 0 : 1;
  m.done = true;
  w.frames(2);
}
const four = (crew) => [crew.gk, 'captain'].concat(crew.out);
// Is this crew, trained like this, what stands on the pitch?
function stands(w, t, crew, what) {
  const m = w.FS.App.match;
  const look = m.players.filter((p) => p.team === t).map((p) => (p.look.legend ? 'captain:' + p.look.n : p.look.id) + ':' + p.look.ovr);
  const cards = Array.from(w.FS.CrewMatch.cards(crew, w.FS.Crew.peek().kick.format), (c) => (c.key === 'captain' ? 'captain:' + c.n : c.id) + ':' + c.ovr);
  same(look.slice().sort(), cards.slice().sort(), what + ': who is on the pitch');
}

async function main() {
  // ---------------------------------------------------------------- 1. the adapter
  for (const name of cx.NAMES) {
    const mem = cx.store(name);
    const slot = mem[kit.FS.CareerSave.SLOT];
    const box = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = v), removeItem: (k) => delete mem[k] };
    const c = kit.FS.Career.create({ slot, storage: box });
    c.load();
    const was = JSON.stringify(mem);
    let wrote = 0;
    const crew = kit.FS.CrewCareer.crew(slot, { getItem: box.getItem, setItem: () => wrote++, removeItem: () => wrote++ });
    ok(crew && wrote === 0 && JSON.stringify(mem) === was, name + ': reading a career wrote something');
    const side = c.begin().sides[0];
    for (const k of ['name', 'short', 'full', 'kit', 'captain', 'gk', 'out', 'up', 'duos']) same(crew[k], side[k], name + ': ' + k + ' as in a story match');
    if (slot === 'rookie') for (const k of ['lv', 'mv']) same(crew[k], side[k], name + ': ' + k + ' as in a story match');
    ok(kit.FS.CrewCode.check(crew).crew, name + ': its own crew is refused');
  }
  // Who a captain is on this device, how he behaves and his nicknames stay at home.
  for (const [name, slot] of [['barcelona', 'ROOKIE'], ['madrid', 'ROOKIE'], ['home', 'ROOKIE'], ['classictwo', 'KEY']]) {
    const mem = cx.store(name);
    const { FS } = kit;
    const at = FS.CareerSave[slot];
    const s = JSON.parse(mem[at]);
    const send = (q) => {
      const crew = FS.CrewCareer.crew(slot === 'KEY' ? 'classic' : 'rookie', { getItem: (k) => (k === at ? JSON.stringify(q) : k in mem ? mem[k] : null) });
      return { crew, code: FS.CrewCode.encode({ v: 1, crew, format: 'trained', venue: 'rio', claim: null }) };
    };
    const before = send(s);
    Object.assign(s.captain.kind === 'custom' ? s.captain.legend : s.captain, { lid: 'lsecret1234', voice: 'joker', cel: 'warrior' });
    const after = send(s);
    ok(before.code && before.code === after.code, name + ': the code changes with things that stay on the device');
    ok(!/lid|voice|"cel"|lsecret|show|title/.test(JSON.stringify(after.crew)), name + ': something of the device is in the crew');
    for (const more of [{ lid: 'lsecret1234' }, { voice: 'joker' }, { cel: 'warrior' }]) {
      const odd = plain(after.crew);
      Object.assign(odd.captain, more);
      ok(!FS.CrewCode.check(odd).crew && !FS.CrewMatch.cards(odd, 'trained').length, name + ': a crew with ' + Object.keys(more)[0] + ' is let in');
    }
  }
  section('1. the four that are sent are the four of a story match');

  // ---------------------------------------------------------------- 2. there and back
  const A = device(cx.store('barcelona'), { clip: 'yes' });
  await myCrew(A);
  at(A, 'career/lineup', 'My Crew');
  const saveA = shot(A);
  await A.hit('crew');
  at(A, 'crew/poster', 'CHALLENGE A FRIEND');
  await A.hit('venue:par');
  await A.hit('share');
  const link = String(A.copied || '').split(' ').pop();
  ok(/^https:\/\/soccer\.test\/play\/#crew=FS-C1-[\w-]+$/.test(link), 'the link that was copied: ' + A.copied);
  ok(link.length < 2000, 'a link of ' + link.length);
  await A.hit('copy');
  ok(/^FS-C1-[\w-]+$/.test(A.copied) && link.endsWith(A.copied), 'the code that was copied: ' + A.copied);
  ok(!/cxbcn|rev|heat|chipi|arana/.test(Buffer.from(A.copied.slice(6), 'base64url').toString()), 'something of the career or the bench is in the code');

  // B taps the link: a cold start.
  const memB = cx.store('madrid');
  const before = device(memB);
  await myCrew(before); // what opening a career writes by itself
  const B = device(memB, { hash: link.slice(link.indexOf('#')), clip: 'yes' });
  const saveB = shot(B);
  at(B, 'crew/received', 'a cold start with a link');
  ok(!B.location.hash, 'the link stays in the address');
  same(st(B).them, A.FS.Crew.peek().state.you, 'their crew as A sent it');
  ok(st(B).venue === 'par' && st(B).format === 'trained' && st(B).you.name === 'Madrid', 'the challenge as B sees it');
  for (const side of ['you', 'them']) same(B.FS.CrewMatch.team(st(B)[side], 'trained').cards.map((c) => [c.key, c.ovr, c.level]), A.FS.CrewMatch.team(st(B)[side], 'trained').cards.map((c) => [c.key, c.ovr, c.level]), side + ': the same ratings on both devices');
  // The cards are those of the careers.
  for (const [w, crew] of [[A, st(A).you], [B, st(B).you]]) {
    const v = w === A ? A.FS.Career.live.view() : (B.FS.Road.preview(), B.FS.Career.live.view());
    same(w.FS.CrewMatch.cards(crew, 'trained').map((c) => [c.key, c.ovr, c.stats, c.level, c.special.name]), [v.team.gk, v.team.captain].concat(v.team.out).map((c) => [c.key, c.ovr, c.stats, c.level, c.special.name]), crew.name + ': the cards of My Crew');
  }
  await B.hit('play');
  at(B, 'match', 'PLAY');
  ok(B.FS.App.match.venueKey === 'par' && B.FS.App.match.teams[1].human === null && B.FS.App.match.teams[0].human === 0, 'the match B plays');
  stands(B, 0, st(B).you, 'Madrid');
  stands(B, 1, st(B).them, 'Barcelona');
  B.frames(90);
  const kicked = plain(B.FS.Crew.peek().kick);
  finish(B, 3, 2);
  at(B, 'crew/result', 'full time');
  same(B.FS.Crew.peek().last.score, [3, 2], 'the score');
  await B.hit('return');
  at(B, 'crew/poster', 'SEND RETURN');
  await B.hit('share');
  const reply = B.copied;
  ok(/I beat your Barcelona 3–2/.test(reply) && /Madrid/.test(reply), 'what the return says: ' + reply.slice(0, 90));
  const back = B.FS.CrewCode.decode(reply);
  ok(back.ok, 'the return cannot be read: ' + back.why);
  same(back.challenge && back.challenge.crew, kicked.you, 'the return has the crew from the kickoff');
  same(back.challenge && back.challenge.claim, { you: 3, them: 2, pens: null, name: 'Barcelona' }, 'the score in it');
  same([back.challenge.format, back.challenge.venue], ['trained', 'par'], 'format and street of the return');
  await B.hit('back');
  at(B, 'crew/result', 'back from the return');
  await B.hit('done');
  at(B, 'title', 'DONE');
  ok(shot(B) === saveB, 'B: something was written');

  // A gets it while the game is open, still on the poster.
  A.link('#crew=' + A.FS.CrewCode.find(reply));
  at(A, 'crew/received', 'the return, with the game open');
  ok(st(A).them.name === 'Madrid' && st(A).you.name === 'Barcelona', 'who is who in the return');
  await A.hit('play');
  stands(A, 0, st(A).you, 'Barcelona');
  stands(A, 1, st(A).them, 'Madrid');
  A.frames(60);
  finish(A, 1, 1);
  at(A, 'crew/result', 'a draw');
  same(A.FS.Crew.peek().last.pens, [3, 2], 'penalties');
  await A.hit('return');
  await A.hit('copy');
  same(A.FS.CrewCode.decode(A.copied).challenge.claim, { you: 1, them: 1, pens: [3, 2], name: 'Madrid' }, 'penalties in the return');
  ok(!Buffer.from(A.copied.slice(6), 'base64url').toString().includes('Gatos'), 'somebody else’s crew is in the return');
  await A.hit('back');
  let tune = null; // full time is silent, My Crew is not
  const { music } = A.FS.Audio;
  A.FS.Audio.music = (k) => music.call(A.FS.Audio, (tune = k));
  await A.hit('done');
  A.FS.Audio.music = music;
  at(A, 'career/lineup', 'DONE goes back to where it began');
  ok(tune, 'My Crew is silent after a friendly');
  ok(shot(A) === saveA, 'A: something was written');
  section('2. there and back again, and both careers as they were');

  // ---------------------------------------------------------------- 3. quitting and the rest
  const code = A.FS.CrewCode.encode(plain(cx.challenge('mirror', { venue: 'bue' })));
  {
    const mem = cx.store('barcelona');
    await myCrew(device(mem));
    const w = device(mem, { hash: '#crew=' + code, clip: 'yes' });
    const was = shot(w);
    at(w, 'crew/received', 'a mirror');
    await w.hit('play');
    stands(w, 0, st(w).you, 'mirror, you');
    stands(w, 1, st(w).them, 'mirror, them');
    w.frames(60);
    w.FS.App.togglePause();
    w.FS.App.quitMatch();
    w.frames(1);
    at(w, 'crew/received', 'quitting');
    ok(!w.FS.Crew.peek().last, 'a match that was left has a result');
    const L = w.FS.Legends;
    await w.hit('play');
    finish(w, 0, 4);
    at(w, 'crew/result', 'losing');
    const kickoff = plain(w.FS.Crew.peek().kick);
    for (let i = 0; i < 2; i++) {
      await w.hit('rematch');
      at(w, 'match', 'a rematch');
      same(w.FS.Crew.peek().kick, kickoff, 'the crews of a rematch');
      w.frames(30);
      if (i) finish(w, 2, 1);
      else {
        // Leaving at the full-time banner: it was over, so it has a score.
        const m = w.FS.App.match;
        m.score = [1, 0];
        m.winner = 0;
        m.phase = 'fulltime';
        w.FS.App.quitMatch();
        w.frames(1);
      }
      at(w, 'crew/result', 'after a rematch');
    }
    same(w.FS.Crew.peek().last.score, [2, 1], 'the last score counts');
    // The same tab, reloaded in the middle of it and on the screen before.
    await w.hit('rematch');
    const r = device(mem, { tab: w.o.tab });
    at(r, 'crew/received', 'a reload in a match');
    same(st(r).them, kickoff.them, 'the crew after a reload');
    await r.hit('back');
    at(r, 'title', 'BACK');
    at(device(mem, { tab: r.o.tab }), 'title', 'a reload after BACK');
    ok(L && shot(w) === was && shot(r) === was, 'something was written');
    // A real one from the first whistle to the last, with nobody at the controls.
    const q = device(mem, { hash: '#crew=' + code });
    await q.hit('play');
    for (let i = 0; i < 9000 && where(q) === 'match'; i++) {
      q.frames(1);
      if (i % 40 === 0) q.key('Space');
    }
    at(q, 'crew/result', 'a whole match');
    ok(q.FS.Crew.peek().last && [0, 1].includes(q.FS.Crew.peek().last.winner), 'a whole match has a winner');
    ok(shot(q) === was, 'a whole match wrote something: ' + Object.keys(q.mem).filter((k) => k !== TAPS && q.mem[k] !== JSON.parse(was)[k]));
  }
  section('3. quitting, rematches, reloads and a whole match');

  // ---------------------------------------------------------------- 4. careers
  {
    // The line-up is changed on the way, and the challenge waits.
    const mem = cx.store('madrid');
    await myCrew(device(mem));
    const w = device(mem, { hash: '#crew=' + code, clip: 'yes' });
    await w.hit('lineup');
    at(w, 'career/lineup', 'Change My Lineup');
    ok(w.FS.Crew.waiting(), 'the challenge does not wait');
    await w.hit('bench:rainha');
    await w.hit('swap:bala');
    await w.hit('crew');
    at(w, 'crew/received', 'back to the challenge');
    ok(st(w).you.out.includes('rainha') && !st(w).you.out.includes('bala'), 'the new four: ' + st(w).you.out);
    ok(st(w).them.name === 'Barcelona', 'the challenge that waited');
    await w.hit('back');
    at(w, 'career/lineup', 'BACK');
    // Two careers: the one that plays by the rules of the challenge, and the other one.
    const two = cx.store('classic', 'madrid');
    const t = device(two, { hash: '#crew=' + code });
    ok(st(t).you.rules === 'rookie' && st(t).slots.length === 2, 'which career takes a Rookie challenge');
    await t.hit('slot:classic');
    ok(st(t).you.name === 'London' && st(t).format === 'level', 'a Classic crew plays it on a level field: ' + st(t).format);
    await t.hit('play');
    const legends = t.FS.App.match.players.filter((p) => p.look.legend).map((p) => Object.values(p.look.stats).reduce((a, b) => a + b, 0));
    ok(legends.length === 2 && legends[0] === legends[1], 'captains on a level field: ' + legends);
    finish(t, 2, 0);
    await t.hit('done');
    // The other way round.
    const c = device(cx.store('barcelona'), { hash: '#crew=' + A.FS.CrewCode.encode(plain(cx.challenge('classic'))) });
    ok(st(c).format === 'level', 'a Classic challenge for a Rookie crew');
    // Nobody here yet.
    const none = device({}, { hash: '#crew=' + code, clip: 'yes' });
    at(none, 'crew/received', 'no career');
    ok(!none.has('play') && none.has('road') && none.has('copy') && none.has('back'), 'what somebody without a career may do');
    await none.hit('copy');
    ok(none.copied === code, 'the code to take along');
    ok(!Object.keys(none.mem).some((k) => /career/.test(k)), 'a career was made up');
    await none.hit('road');
    ok(where(none).startsWith('career/'), 'the way to a career: ' + where(none));
    // A career that cannot be read stays as it is.
    const hurt = { [kit.FS.CareerSave.ROOKIE]: '{"v":2,"oops', [kit.FS.CareerSave.SLOT]: 'rookie' };
    const h = device(Object.assign({}, hurt), { hash: '#crew=' + code });
    ok(where(h) === 'crew/received' && !h.has('play'), 'a career that cannot be read: ' + where(h));
    ok(h.mem[kit.FS.CareerSave.ROOKIE] === hurt[kit.FS.CareerSave.ROOKIE], 'it was written over');
  }
  // The Legend Tour's emblem goes along, on their shirts and nobody else's.
  {
    const crew = Object.assign(plain(cx.crew('madrid')), { emblem: 'tour' });
    const w = device(cx.store('barcelona'), { hash: '#crew=' + A.FS.CrewCode.encode(Object.assign(plain(cx.challenge('madrid')), { crew })) });
    for (const format of ['trained', 'level']) {
      await w.hit('format:' + format);
      await w.hit('play');
      same(w.FS.App.match.players.map((p) => p.look.emblem || ''), ['', '', '', '', 'tour', 'tour', 'tour', 'tour'], 'emblems, ' + format);
      w.FS.App.quitMatch();
      w.frames(20);
    }
    ok(!w.FS.STARS.some((q) => q.emblem), 'an emblem stayed on a star');
  }
  section('4. other line-ups, two careers, mixed rules, no career');

  // ---------------------------------------------------------------- 5. links
  {
    const mem = cx.store('barcelona');
    const w = device(mem);
    // Into the story: a career match goes on.
    w.FS.Road.open();
    w.frames(12);
    w.FS.CareerView.on({ a: 'play' });
    w.frames(10);
    at(w, 'match', 'a story match');
    const m = w.FS.App.match;
    const was = shot(w);
    w.link('#crew=' + code);
    w.frames(30);
    ok(where(w) === 'match' && w.FS.App.match === m && m.career, 'a link stopped a match');
    ok(shot(w) === was, 'a link wrote something');
    w.FS.App.quitMatch();
    w.frames(20);
    at(w, 'crew/received', 'the link after the match');
    // A second one takes the place of the first, but not in a match.
    w.link('#crew=' + A.FS.CrewCode.encode(plain(cx.challenge('maxed'))));
    ok(st(w).them.name === 'Brazil', 'the newest link: ' + st(w).them.name);
    await w.hit('play');
    w.link('#crew=' + code);
    w.frames(10);
    ok(where(w) === 'match' && st(w).them.name === 'Brazil', 'a link in the middle of a friendly');
    finish(w, 1, 0);
    w.frames(5);
    ok(where(w) === 'crew/received' || where(w) === 'crew/result', 'after that: ' + where(w));
    // Bad ones.
    for (const [text, why] of [['#crew=', 'empty'], ['#crew=FS-C1-', null], ['#crew=' + code.slice(0, 80), 'broken'], ['#crew=' + code.replace('C1', 'C9'), 'new'], ['#crew=' + code.replace('C1', 'C0'), 'old'], ['#crew=' + 'A'.repeat(50000), null]]) {
      const q = device(cx.store('madrid'), { hash: text });
      at(q, 'crew/trouble', text.slice(0, 24));
      const got = q.FS.CrewCode.decode(text);
      ok(!got.ok && (!why || got.why === why), text.slice(0, 24) + ': ' + got.why);
      ok(q.has('back') && q.has('paste'), 'the ways on');
      await q.hit('paste');
      at(q, 'crew/paste', 'I HAVE A CODE');
      q.FS.CrewView.on({ a: 'code', text: 'hello' });
      q.frames(1);
      at(q, 'crew/paste', 'something that is no code');
      q.FS.CrewView.on({ a: 'code', text: 'Can you beat me? https://soccer.test/play/#crew=' + code + ' xx' });
      q.frames(1);
      at(q, 'crew/received', 'a whole message');
    }
    // The other kinds of link are left alone.
    const l = device({}, { hash: '#legend=' + kit.FS.Legends.toCode(cx.legend('abuela')) });
    at(l, 'legends', 'a Legend in a link');
    l.link('#1234');
    ok(where(l) !== 'crew', 'a room code');
    const j = device({}, { hash: '' });
    j.FS.App.state = 'online';
    j.link('#crew=' + code);
    j.frames(5);
    at(j, 'online', 'a link while joining a match');
  }
  section('5. links');

  // ---------------------------------------------------------------- 6. sharing
  {
    for (const [o, state, what] of [[{ share: 'yes' }, 'shared', 'a share sheet'], [{ share: 'stop' }, '', 'called off'], [{ share: 'no', clip: 'yes' }, 'copied', 'a share sheet that fails'], [{ clip: 'no' }, 'failed', 'no clipboard allowed'], [{}, 'failed', 'no clipboard at all']]) {
      const w = device(cx.store('barcelona'), o);
      await myCrew(w);
      await w.hit('crew');
      await w.hit('share');
      await settle();
      w.frames(2);
      ok(st(w) && st(w).share === state, what + ': ' + (st(w) && st(w).share));
      at(w, 'crew/poster', what);
      if (o.share === 'yes') ok(/#crew=FS-C1-/.test(w.shared.url) && /Barcelona/.test(w.shared.text) && !/crew=/.test(w.shared.text), 'what is shared: ' + JSON.stringify(w.shared));
      if (state === 'failed') await w.hit('close'); // the code in a box, to copy by hand
      await w.hit('back');
      at(w, 'career/lineup', what + ', back');
    }
  }
  section('6. sharing, and when it does not work');

  // ---------------------------------------------------------------- 7. the shared files
  {
    const fs = require('fs');
    const path = require('path');
    for (const f of hooks.FILES) {
      const text = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
      const once = hooks.apply(f, text);
      ok(hooks.apply(f, once) === once && !hooks.missing(f, once).length, f + ': the hooks do not settle');
    }
    const w = device(cx.store('madrid'), { hash: '#crew=' + code });
    await w.hit('play');
    finish(w, 1, 0);
    await w.hit('done');
    at(w, 'title', 'the title');
    w.FS.App.startMatch();
    w.frames(5);
    const m = w.FS.App.match;
    ok(where(w) === 'match' && !m.crew && !m.career && !m.counted && m.players.every((p) => !p.look.legend), 'an ordinary match after a friendly');
    ok(w.FS.squadsOk ? !w.FS.squadsOk([[0, 5, 6, 7], [0, 8, 9, 10]]) : true, 'the same star twice in a draft');
  }
  section('7. the shared files, and ordinary matches afterwards');

  console.log(bad ? bad + ' FAILED' : 'OK');
  process.exit(bad ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
