'use strict';
// Headless check of two devices playing each other: the whole game on both (tools/peerkit.js),
// through the real buttons, with only text passing between them and no internet. Do they agree
// on the setup, the squads, the players, the ending and the result, in every draft? What
// happens with a different version, a message somebody made up, a lost line?
// docs/legends/wave-4c-multiplayer.md
//   node tools/peercheck.js
const kit = require('./peerkit.js')();
const fixture = require('./fairfixture.js');

let bad = 0;
const ok = (yes, what) => {
  if (yes) return;
  if (bad++ < 30) console.log('  FAIL ' + what);
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': host ' + JSON.stringify(a).slice(0, 160) + ', guest ' + JSON.stringify(b).slice(0, 160));

const OTHER_GAME = 'You and your friend have different versions of the game. Both reload the page, then try again.';
const KINDS = ['street crews', 'star draft', 'cash draft', 'Legends draft'];

// ---------------------------------------------------------------- the devices
// Loading the game takes a few seconds, so the same two are used over and over. Each has
// its own designs on its shelf.
const shelf = (names) => {
  const w = require('./headless.js')({});
  return fixture(w.FS).shelf(names);
};
const hostStore = shelf(['veteran', 'spiky']);
const guestStore = shelf(['rookie', 'loaded']);
const host = kit.device({ name: 'host', store: hostStore, seed: 11 });
const guest = kit.device({ name: 'guest', store: guestStore, seed: 12 });
const both = [host, guest];
const A = () => host.FS.App;
const B = () => guest.FS.App;
const frames = (n) => kit.frames(n, host, guest);
const until = (yes, max) => kit.until(yes, max, host, guest);

// Back to the title on both, with nothing left over.
function home(what) {
  kit.silence = false;
  kit.edit = null;
  kit.delay = 0;
  for (const d of both) d.FS.App.toTitle();
  frames(20);
  for (const d of both) {
    ok(d.FS.Net.role === null && d.FS.Net.status !== 'connected', what + ': ' + d.device + ' is still in a match (' + d.FS.Net.role + ', ' + d.FS.Net.status + ')');
    ok(d.FS.legendStars.every((s) => s === null), what + ': a Legend stayed on the ' + d.device);
    ok(d.FS.App.cfg.mode !== 2 && d.FS.App.state === 'title', what + ': ' + d.device + ' is not back at the title');
    ok(!d.FS.Input.remote, what + ': ' + d.device + ' still listens to the other one');
  }
}
function link(what) {
  const yes = kit.link(host, guest);
  ok(yes, what + ': they never got connected (' + host.FS.Net.status + ' ' + host.FS.Net.error + ' / ' + guest.FS.Net.status + ' ' + guest.FS.Net.error + ')');
  return yes;
}
// One row of the host's setup screen until it shows this.
function set(row, key, value) {
  for (let i = 0; i < 20 && A().cfg[key] !== value; i++) kit.row(host, row);
  frames(3);
  ok(A().cfg[key] === value, 'the setup screen never reached ' + key + ' ' + value);
}
const bytesOf = (from, t) => kit.log.filter((q) => q.from === from && q.msg.t === t);

// ---------------------------------------------------------------- do they agree?
const CFG = ['mode', 'venue', 't1', 't2', 'len', 'fight', 'stars', 'items', 'replay', 'end'];
const cfgOf = (d) => CFG.map((k) => d.FS.App.cfg[k]);
const manOf = (p) => ({
  n: p.name, team: p.team, role: p.role, num: p.num, look: p.look,
  seed: p.seed, perk: p.perk, power: p.sig && { k: p.sig.k, name: p.sig.name, tip: p.sig.tip, when: p.sig.when, w: p.sig.w, mv: p.sig.mv },
});
const starOf = (s) => s && { n: s.n, num: s.num, pos: s.pos, stats: s.stats, ovr: s.ovr, perk: s.perk, hair: s.hair, sig: s.sig };
const rulesOf = (m) => ({
  venue: m.venueKey, size: m.size, duration: m.duration, items: m.itemKeys, ending: m.ending, style: m.fightStyle, wide: m.wideZones,
  teams: m.teams.map((t) => [t.def.name, t.def.short, t.def.main, t.human]),
});
function agree(what) {
  const m = A().match;
  const g = B().match;
  same(cfgOf(host), cfgOf(guest), what + ': setup');
  same(rulesOf(m), rulesOf(g), what + ': the match');
  same(m.players.map(manOf), g.players.map(manOf), what + ': the eight players');
  same(host.FS.legendStars.map(starOf), guest.FS.legendStars.map(starOf), what + ': the two Legends');
}
const endOf = (m) => ({ score: m.score, winner: m.winner, stats: m.stats, pens: m.pens && m.pens.n, done: !!m.done });

// ---------------------------------------------------------------- a whole game
// From the setup screen to the result screen. Both have to say the same about all of it.
function game(what, o) {
  const m0 = A().match;
  if (o && o.again) {
    kit.frames(30, host, guest);
    kit.press(o.again, 'rematch');
    frames(10);
  } else kit.press(host, 'kick');
  frames(5);
  if (A().cfg.stars) {
    ok(A().state === 'draft' && B().state === 'draft', what + ': no draft on both (' + A().state + ', ' + B().state + ')');
    ok(kit.draft(both, o && o.choose), what + ': the draft never ended in a match (' + A().state + ', ' + B().state + ')');
    same(A().draft.squads, B().draft.squads, what + ': squads');
  }
  frames(8);
  if (A().state !== 'match' || B().state !== 'match' || A().match === m0) {
    ok(false, what + ': no new match on both (' + A().state + ', ' + B().state + ')');
    return false;
  }
  agree(what);
  const m = A().match;
  // A few seconds of play, with the guest running about.
  guest.FS.Input.p[0].x = 1;
  frames(90);
  guest.FS.Input.p[0].x = 0;
  m.score[o && o.side ? 1 : 0] += 1; // nobody is at the controls, so a goal is handed out
  kit.hurry(host, 0.5);
  ok(kit.play(both), what + ': never got to the result (' + A().state + ' ' + m.phase + ', ' + B().state + ')');
  frames(10);
  same(endOf(A().match), endOf(B().match), what + ': the result');
  ok(B().match.done, what + ': the guest does not know it is over');
  return true;
}

// ---------------------------------------------------------------- every draft, twice
const before = both.map((d) => JSON.stringify(d.saved));
const written = () =>
  both.forEach((d, i) => {
    const was = JSON.parse(before[i]);
    const keys = new Set(Object.keys(was).concat(Object.keys(d.saved)));
    // The host's setup screen remembers its switches. Nothing else may change.
    for (const k of keys) if (k !== 'fightSoccerTapFix' && k !== 'fightsoccer.setup') ok(was[k] === d.saved[k], 'the ' + d.device + ' wrote ' + k);
  });

if (link('the first match')) {
  set('end', 'end', 3); // a draw is a draw, so nobody has to take penalties
  for (let stars = 0; stars < 4; stars++) {
    set('stars', 'stars', stars);
    same(cfgOf(host), cfgOf(guest), KINDS[stars] + ': setup');
    const pick = (can, d, side) => can[(side * 3 + can.length) % can.length];
    game(KINDS[stars], { choose: pick });
    if (stars === 3) {
      const two = host.FS.legendStars.map((s) => s.n);
      same(two, ['Old Hand', 'New Kid'], 'the Legend each device brought');
      for (const s of host.FS.legendStars) ok(!!s && Object.values(s.stats).every((v) => v <= 99), 'a rating over 99');
    }
    // A rematch, asked for by the guest, then one by the host.
    game(KINDS[stars] + ', the guest asks again', { again: guest, choose: pick, side: 1 });
    game(KINDS[stars] + ', the host kicks off again', { again: host, choose: pick });
    if (stars === 3) {
      // The guest changes its Legend on the result screen: the rematch has the new one.
      guest.FS.Legends.store.cur = 1;
      frames(10);
      game('Legends draft, with the guest\'s other Legend', { again: host, choose: pick });
      same(host.FS.legendStars.map((s) => s.n), ['Old Hand', 'Big Plans'], 'the guest\'s new Legend');
      guest.FS.Legends.store.cur = 0;
    }
    // Back to the setup screen for the next draft: the host leaves and comes back.
    home(KINDS[stars]);
    if (stars < 3 && !link('after ' + KINDS[stars])) break;
    if (stars < 3) set('end', 'end', 3);
  }
}
written();
console.log('whole games: four drafts, rematches from both sides, ' + bytesOf('host', 's').length + ' snapshots, biggest ' + Math.max(0, ...bytesOf('host', 's').map((q) => q.bytes)) + ' bytes');

// ---------------------------------------------------------------- a third player
if (link('for a third player')) {
  const third = kit.device({ name: 'third', seed: 13 });
  kit.press(third, 'online');
  kit.press(third, 'join');
  kit.type(third, host.FS.Net.code);
  kit.frames(60, host, guest, third);
  ok(third.FS.Net.status !== 'connected' && /two players/.test(third.FS.Net.error), 'a third player was told "' + third.FS.Net.error + '"');
  ok(host.FS.Net.status === 'connected' && guest.FS.Net.status === 'connected', 'a third player broke the match');
  home('a third player');

  // ------------------------------------------------------------ different versions
  const bump = (file, from, to) => (f, t) => {
    if (f !== file) return t;
    if (!t.includes(from)) throw new Error('no ' + from + ' in ' + file);
    return t.replace(from, to);
  };
  // Another VERSION cannot even find the match: it is part of the code's name.
  const newer = kit.device({ name: 'newer', source: bump('js/net.js', 'const VERSION = 18;', 'const VERSION = 19;'), seed: 14 });
  kit.link(host, newer);
  kit.frames(30, host, newer);
  ok(newer.FS.Net.status === 'lost' && /No match found/.test(newer.FS.Net.error) && host.FS.Net.status === 'waiting', 'another VERSION: ' + newer.FS.Net.status + ' "' + newer.FS.Net.error + '"');
  host.FS.App.toTitle();
  newer.FS.App.toTitle();
  kit.frames(20, host, newer);
  // And should the two ever reach each other, the hello says so.
  kit.edit = (msg) => (msg.t === 'hello' ? Object.assign(msg, { v: 19 }) : msg);
  kit.link(host, guest);
  frames(30);
  for (const d of both) ok(d.FS.Net.status === 'lost' && d.FS.App.msg === OTHER_GAME, 'another v in hello: ' + d.device + ' is ' + d.FS.Net.status + ' "' + d.FS.App.msg + '"');
  home('another v in hello');
  const others = [
    ['another budget', bump('js/legends.js', 'L.BUDGET = 446', 'L.BUDGET = 447')],
    ['a changed star', bump('js/stars.js', 'price: 18,', 'price: 19,')],
  ];
  for (const [name, source] of others) {
    const odd = kit.device({ name: 'odd ' + name, source, seed: 14 });
    ok(odd.FS.Net.print() !== host.FS.Net.print(), name + ': the same print');
    kit.link(host, odd);
    kit.frames(30, host, odd);
    for (const d of [host, odd]) {
      ok(d.FS.Net.status === 'lost' && d.FS.Net.error === OTHER_GAME, name + ': ' + d.device + ' is ' + d.FS.Net.status + ' "' + d.FS.Net.error + '"');
      ok(d.FS.App.state === 'online' && d.FS.App.sub === 'msg' && d.FS.App.msg === OTHER_GAME, name + ': ' + d.device + ' does not say so');
      d.FS.App.toTitle();
    }
    kit.frames(20, host, odd);
  }
  // A game from before there was an r still plays.
  kit.edit = (msg) => (msg.t === 'hello' ? { t: 'hello', v: msg.v } : msg);
  if (link('an old game without r')) {
    set('stars', 'stars', 0);
    set('end', 'end', 3);
    game('an old game without r');
  }
  home('an old game without r');
}

// ---------------------------------------------------------------- what the host cannot make up
const spoil = [
  ['a street this game has not got', (msg) => (msg.c.venue = 99)],
  ['a crew that is a word', (msg) => (msg.c.t1 = 'constructor')],
  ['an ending this game has not got', (msg) => (msg.c.end = 40)],
  ['squads in a match of crews', (msg) => (msg.squads = [[0, 1, 2, 3], [4, 5, 6, 7]])],
  ['squads that are nonsense', (msg) => (msg.squads = 'x')],
];
for (const [name, change] of spoil) {
  if (!link(name)) continue;
  kit.edit = (msg) => {
    if (msg.t === 'start') change(msg);
    return msg;
  };
  kit.press(host, 'kick');
  frames(30);
  ok(kit.log.some((q) => q.from === 'guest' && q.msg.t === 'bye' && q.msg.why === 'rules'), name + ': the guest did not refuse');
  for (const d of both) ok(d.FS.Net.status === 'lost' && d.FS.App.msg === OTHER_GAME, name + ': ' + d.device + ' says ' + d.FS.Net.status + ' "' + d.FS.App.msg + '"');
  ok(B().match.net === undefined || B().state !== 'match', name + ': the guest started something else');
  kit.log.length = 0;
  home(name);
}

// ---------------------------------------------------------------- made-up messages
// Thrown straight into a connection. Nothing may get out of the game as an error, and the
// receiver either carries on or ends the match and says why.
const junk = [null, undefined, -1, 99, 1e308, 0.5, '', '3', 'constructor', '__proto__', true, [], [null], [[0, 0, 0, 0], [0, 0, 0, 0]], {}, { length: 4 }];
let thrown = 0;
function send(from, msg, what) {
  const to = from === host ? guest : host;
  if (to.FS.Net.status !== 'connected') return false;
  from.FS.Net.send(msg);
  try {
    frames(2);
    thrown++;
  } catch (e) {
    ok(false, what + ' ' + JSON.stringify(msg).slice(0, 120) + ' threw: ' + e.message);
  }
  if (to.FS.Net.status === 'connected') return true;
  ok(to.FS.Net.status === 'lost' && !!to.FS.App.msg, what + ': ended with no reason given');
  return false;
}
// Everything a sender might put where, one field at a time. again: gets back to where
// these are sent from, when a message ended the match.
function barrage(what, from, msgs, again) {
  let ended = 0;
  for (const msg of msgs) {
    if (send(from, msg, what)) continue;
    ended++;
    home(what);
    again();
  }
  return ended;
}
const each = (make) => junk.map(make);
const atSetup = () => {
  link('made-up messages');
  set('stars', 'stars', 3);
  set('end', 'end', 3);
};
const atDraft = () => {
  atSetup();
  kit.press(host, 'kick');
  frames(5);
};
const atMatch = () => {
  atSetup();
  set('stars', 'stars', 0);
  kit.press(host, 'kick');
  frames(8);
};

atSetup();
const mine = host.FS.App.cfg.t1;
const guestSends = [].concat(
  each((v) => ({ t: 'legend', c: v })),
  each((v) => ({ t: 'cfg', c: v })),
  each((v) => ({ t: 'draft', d: v })),
  each((v) => ({ t: 'start', c: v, squads: v })),
  each((v) => ({ t: 's', p: v })),
  [{ t: 'legend', c: 'A'.repeat(5000) }, { t: 'nothing' }, { t: 7 }, { t: 'start' }, { t: 'cfg' }, { t: 'draft' }, { t: 'full2' }],
  each((v) => ({ t: 'rematch', d: v })),
  each((v) => ({ t: 'dpick', i: v, n: v }))
);
barrage('from the guest, at the setup screen', guest, guestSends, atSetup);
ok(A().state === 'setup' && A().cfg.t1 === mine && A().cfg.stars === 3, 'the guest changed the host\'s setup');
// A rubbish Legend is never played: the fresh rookie comes instead.
kit.press(host, 'kick');
frames(5);
ok(host.FS.legendStars.every((s) => !!s && Object.values(s.stats).every((v) => v >= 60 && v <= 99)), 'a made-up Legend got onto the pitch');

// The draft, when it is the guest's turn and when it is the host's. The guest picks first.
home('before the draft');
atDraft();
until(() => A().draft.hold <= 0, 400);
const picks = (n) =>
  [].concat(
    each((v) => ({ t: 'dpick', i: v, n })),
    each((v) => ({ t: 'dpick', i: 0, n: v === n ? 77 : v })),
    [{ t: 'dpick', i: 100, n }, { t: 'dpick', i: 101, n }, { t: 'dpick', i: host.FS.STARS.length, n }]
  );
let turn = A().draft.turn;
ok(host.FS.Draft.side(A().draft) === 1, 'the guest does not pick first');
let squads = JSON.stringify(A().draft.squads);
// Whole numbers that are a real place, on the right turn, are real picks: the rest must change nothing.
const real = (msg) => Number.isInteger(msg.i) && msg.n === turn && host.FS.Draft.can(A().draft, msg.i);
barrage('from the guest, on its own turn', guest, picks(turn).filter((q) => !real(q)), atDraft);
ok(JSON.stringify(A().draft.squads) === squads && A().draft.turn === turn, 'a made-up pick got into the squads: ' + JSON.stringify(A().draft.squads));
const anyone = () => host.FS.STARS.map((s, i) => i).find((i) => host.FS.Draft.can(A().draft, i));
guest.FS.Net.send({ t: 'dpick', i: anyone(), n: turn });
frames(3);
ok(A().draft.turn === turn + 1, 'an honest pick from the guest did not count');
until(() => A().draft.hold <= 0, 200);
turn = A().draft.turn;
ok(host.FS.Draft.side(A().draft) === 0, 'the host does not pick second');
squads = JSON.stringify(A().draft.squads);
barrage('from the guest, on the host\'s turn', guest, picks(turn), atDraft);
ok(JSON.stringify(A().draft.squads) === squads && A().draft.turn === turn, 'the guest picked on the host\'s turn');
// And what the host can make up in a draft changes nothing on the guest.
const theirs = JSON.stringify(B().draft.squads);
barrage(
  'from the host, in a draft',
  host,
  [].concat(
    each((v) => ({ t: 'draft', d: v })),
    each((v) => ({ t: 'draft', d: { turn: 1, lg: 1, sq: v } })),
    each((v) => ({ t: 'draft', d: { turn: v, lg: 1, sq: [[v, v, v, v], [v, v, v, v]] } })),
    each((v) => ({ t: 'pick', d: v })),
    each((v) => ({ t: 'legend', c: v })),
    each((v) => ({ t: 'h', x: v, at: v, mv: v })),
    each((v) => ({ t: 'dpick', i: v, n: v }))
  ),
  atDraft
);
ok(B().state !== 'draft' || B().draft.squads.every((s) => s.every((v) => v === null || !!guest.FS.starAt(v))), 'the guest has a player nobody knows: ' + theirs);

home('before the match');
atMatch();
ok(A().state === 'match' && B().state === 'match', 'no match to send messages into');
let ended = barrage(
  'from the guest, in a match',
  guest,
  [].concat(
    each((v) => ({ t: 'i', d: v })),
    each((v) => ({ t: 'i', d: [v, v, v, v, v, v], a: v })),
    each((v) => ({ t: 'h', x: v, at: v, mv: v })),
    each((v) => ({ t: 'k', a: v })),
    each((v) => ({ t: 's', p: v })),
    each((v) => ({ t: 'start', c: v })),
    each((v) => ({ t: 'pick', d: v })),
    each((v) => ({ t: 'rematch', d: v }))
  ),
  atMatch
);
ok(A().state === 'match' && A().match.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.vx)), 'a made-up message broke the host\'s match');
ended += barrage(
  'from the host, in a match',
  host,
  [].concat(
    each((v) => ({ t: 's', n: 9, p: v })),
    each((v) => ({ t: 's', n: v, sc: v, p: [], b: v, mo: v, ch: v })),
    each((v) => ({ t: 'cfg', c: v })),
    each((v) => ({ t: 'start', c: v })),
    each((v) => ({ t: 'dpick', i: v }))
  ),
  atMatch
);
console.log('made-up messages: ' + thrown + ' thrown in, ' + ended + ' ended a match cleanly, none got out as an error');

// ---------------------------------------------------------------- nobody runs faster
home('before running');
atMatch();
const pushed = (d) => {
  guest.FS.Net.send({ t: 'i', d: [d[0], d[1], 16, 0, null, -1] });
  kit.frames(1, host); // the host alone, so the guest does not speak over it
  return [host.FS.Input.remote.mx, host.FS.Input.remote.my];
};
const fast = pushed([1, 1]);
ok(Math.hypot(...fast) <= 1.001, 'a guest sending 1, 1 runs ' + Math.hypot(...fast).toFixed(2) + ' times as fast');
same(pushed([-1, 1]).map((v) => Math.round(v * 100)), [-71, 71], '-1, 1 scaled back');
same(pushed([0.71, 0.71]), [0.71, 0.71], 'an honest diagonal is left as it was');
same(pushed([1, 0]), [1, 0], 'straight ahead is left as it was');
same(pushed([0, -1]), [0, -1], 'straight up is left as it was');

// ---------------------------------------------------------------- lost and found
// Each way of going, at each moment. says: what the one left behind reads.
const moments = { setup: atSetup, draft: atDraft, match: atMatch, result: () => (atMatch(), (A().match.score[0] += 1), kit.hurry(host, 0.5), kit.play(both), frames(10)) };
for (const [when, get] of Object.entries(moments)) {
  for (const [who, how, says] of [
    ['guest', 'leaves', /Your friend left/],
    ['host', 'leaves', /Your friend left/],
    ['guest', 'the line is cut', /dropped/],
  ]) {
    home(when);
    get();
    const d = who === 'host' ? host : guest;
    const other = who === 'host' ? guest : host;
    const what = who + ' ' + how + ' at the ' + when;
    ok(other.FS.Net.status === 'connected' && other.FS.App.state === when, what + ': never got there (' + other.FS.App.state + ')');
    if (how === 'leaves') d.FS.App.toTitle();
    else kit.cut(d);
    frames(40);
    ok(other.FS.Net.status === 'lost' && other.FS.App.state === 'online' && says.test(other.FS.App.msg || ''), what + ': the other one reads "' + other.FS.App.msg + '" (' + other.FS.App.state + ')');
    ok(other.FS.legendStars.every((s) => s === null) && other.FS.App.cfg.mode !== 2 && other.FS.Net.role === null, what + ': something was left over');
  }
}

// Silence: both wait, count down and carry on. Then silence for good.
home('silence');
atMatch();
frames(30);
const clock = A().match.clock;
kit.silence = true;
frames(90); // three seconds
ok(host.FS.Net.hold === 1 && guest.FS.Net.hold === 1, 'silence did not hold the match (' + host.FS.Net.hold + ', ' + guest.FS.Net.hold + ')');
const held = A().match.clock;
frames(90);
ok(A().match.clock === held && held > clock - 3, 'the clock ran on while held');
ok(host.FS.Net.left > 0 && host.FS.Net.left < 30, 'no word on how long it waits: ' + host.FS.Net.left);
kit.silence = false;
let counted = false;
ok(
  until(() => {
    counted = counted || (host.FS.Net.hold === 2 && guest.FS.Net.hold === 2);
    return host.FS.Net.hold === 0 && guest.FS.Net.hold === 0;
  }, 300),
  'the match never carried on'
);
ok(counted, 'no countdown on both before carrying on');
frames(60);
ok(A().match.clock < held, 'the clock did not start again');
kit.silence = true;
frames(30 * 33);
for (const d of both) ok(d.FS.Net.status === 'lost' && /[Ll]ost the connection|lost the connection/.test(d.FS.App.msg || ''), 'after half a minute of silence ' + d.device + ' reads "' + d.FS.App.msg + '"');
home('giving up');

written();
console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
