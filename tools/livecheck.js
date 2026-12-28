'use strict';
// Headless check of Play Live from end to end: the whole game on two devices (tools/peerkit.js),
// each with a made-up career, through the real buttons, with only text passing between them and
// no internet. docs/legends/play-live.md
//   pairs    every pairing of tools/livefixture.js: meet, agree, play, result, rematch, result
//   changes  settings and crews that change after Ready, on a slow line too
//   crossing somebody changes their mind just as the match starts
//   made     made-up messages at every step
//   refused  bad codes, older and newer games, other ratings, no career
//   lines    leaving and a cut or silent line at every step, on both sides
//   usual    the ordinary online modes are what they were
//   node tools/livecheck.js [part ...]     all of them unless told. pairs takes names of pairings
//                                          too, crossing and made take host or guest
const kitOf = require('./peerkit.js');
const fixture = require('./livefixture.js');

let bad = 0;
let checks = 0;
const ok = (yes, what) => {
  checks++;
  if (!yes && bad++ < 30) console.log('  FAIL ' + what);
  return !!yes;
};
const json = (v) => JSON.stringify(v === undefined ? null : v);
const same = (a, b, what) => ok(json(a) === json(b), what + ': ' + json(a).slice(0, 220) + ' / ' + json(b).slice(0, 220));

const lx = fixture(require('./headless.js')().FS);
const TAPS = 'fightSoccerTapFix'; // how late this screen's taps are: the device's, not a career's
const MINE = ['crew', 'crewbad', 'crewcfg', 'crewready', 'crewgo', 'crewstart', 'crewend', 'crewoff'];

// ---------------------------------------------------------------- two devices
function two(hostHas, guestHas, o) {
  const kit = kitOf();
  const make = (name, has, seed, more) => {
    const d = kit.device(Object.assign({ name, seed, store: has.length ? lx.store(...has) : {} }, more));
    d.frames = (n) => kit.frames(n || 1, d);
    return d;
  };
  const host = make('host', [].concat(hostHas || []), 21, o && o.host);
  const guest = make('guest', [].concat(guestHas || []), 22, o && o.guest);
  const w = { kit, host, guest, both: [host, guest] };
  w.frames = (n) => kit.frames(n, host, guest);
  w.until = (yes, max) => kit.until(yes, max || 300, host, guest);
  return w;
}
const where = (d) => (d.FS.App.state === 'live' ? 'live/' + d.FS.LiveView.screen : d.FS.App.state === 'online' ? 'online/' + d.FS.App.sub : d.FS.App.state);
const at = (d, s, what) => ok(where(d) === s, what + ': ' + d.device + ' should be at ' + s + ', is at ' + where(d) + ' ' + d.FS.Net.error);
const state = (d) => d.FS.Live.peek().state;
const items = (d) => Array.from(d.FS.App.state === 'live' ? d.FS.LiveView.items() : d.FS.CareerView.items());
const has = (d, id) => items(d).some((q) => q.id === id && !q.off);
const point = (d, x, y) => {
  d.FS.App.tap(x, y);
  if (d.FS.App.state === 'live') d.FS.Live.click(x, y);
};
// Lets both screens settle, then taps the middle of one button.
function hit(w, d, id, what) {
  w.frames(24);
  const b = items(d).find((q) => q.id === id);
  if (!ok(b && !b.off, (what || '') + ': no ' + id + ' for ' + d.device + ' at ' + where(d) + ': ' + items(d).map((q) => q.id + (q.off ? '(off)' : '')).join(' '))) return;
  point(d, b.x + b.w / 2, b.y + b.h / 2);
}
// The one button of several names a screen may have for the same thing.
const kept = (d) => {
  const o = JSON.parse(json(d.saved));
  delete o[TAPS];
  return json(Object.keys(o).sort().map((k) => [k, o[k]]));
};

// Both open their career, which writes what it always writes, and go on from My Crew.
function careers(w) {
  for (const d of w.both) {
    if (!Object.keys(d.saved).length) continue;
    d.FS.Road.open();
    d.frames(12);
    d.FS.CareerView.on({ a: 'go', to: 'lineup' });
    d.frames(3);
  }
  w.before = w.both.map(kept);
}
const unchanged = (w, what) => w.both.forEach((d, i) => ok(kept(d) === w.before[i], what + ': something was written on the ' + d.device));
// From My Crew through PLAY LIVE and the 4 digits to the crews.
function meet(w, what) {
  for (const d of w.both) {
    hit(w, d, 'live', what);
    at(d, 'live/start', what);
  }
  hit(w, w.host, 'host', what);
  w.frames(5);
  ok(w.host.FS.Net.status === 'waiting', what + ': the host waits with a code');
  hit(w, w.guest, 'join', what);
  w.kit.type(w.guest, w.host.FS.Net.code);
  w.until(() => w.both.every((d) => d.FS.Live.on), 200);
  for (const d of w.both) at(d, 'live/pick', what + ', met');
  ok(!w.kit.log.some((q) => q.msg.t === 'crew'), what + ': a crew was sent before its owner said yes');
}
function bring(w, what) {
  for (const d of w.both) hit(w, d, 'bring', what);
  w.until(() => w.both.every((d) => where(d) === 'live/lobby'), 200);
  for (const d of w.both) at(d, 'live/lobby', what + ', both crews there');
  w.frames(6);
}
function format(w, id, what) {
  if (state(w.host).format !== id) hit(w, w.host, 'format:' + id, what);
  w.frames(20);
  for (const d of w.both) ok(state(d).format === id, what + ': format ' + state(d).format + ' on the ' + d.device);
}
const READY = ['ready', 'rematch'];
function ready(w, d, what) {
  hit(w, d, READY.find((id) => has(d, id)) || 'ready', what);
}
const playing = (w) => w.both.every((d) => d.FS.App.state === 'match');
function kickoff(w, what) {
  ready(w, w.guest, what);
  w.frames(10);
  ok(!playing(w) && w.both.every((d) => d.FS.App.state === 'live'), what + ': one Ready is not enough');
  ready(w, w.host, what);
  w.until(() => playing(w), 200);
  for (const d of w.both) at(d, 'match', what + ', kicked off');
  w.frames(6);
  return playing(w);
}

// ---------------------------------------------------------------- do they agree?
const man = (p) => ({ n: p.name, team: p.team, role: p.role, num: p.num, look: p.look, seed: p.seed, perk: p.perk, mv: p.mv, sig: p.sig });
const board = (m) => ({ score: m.score, winner: m.winner, pens: m.pens && m.pens.n, stats: m.stats, names: m.teams.map((t) => [t.def.name, t.def.short, t.def.c1, t.def.c2, t.def.gk]), duos: m.chem && m.chem.duos.map((d) => [d.team, d.id, d.key, d.tier, d.fired]) });
function agree(w, what) {
  const [m, g] = w.both.map((d) => d.FS.App.match);
  same(m.players.map(man), g.players.map(man), what + ': the eight players');
  same(board(m), board(g), what + ': the board');
  same([m.venueKey, m.duration, m.ending, m.fightStyle, m.itemKeys], [g.venueKey, g.duration, g.ending, g.fightStyle, g.itemKeys], what + ': the rules');
  ok(m.live && g.live && m.crew && g.crew && !m.career && !g.career && m.counted && g.counted, what + ': marked as a live friendly');
}
// Both walk about and press things, then the clock runs down. pens: level at the end.
function play(w, what, pens) {
  const m = w.host.FS.App.match;
  agree(w, what + ', kickoff');
  for (let i = 0; i < 12; i++) {
    for (const [n, d] of w.both.entries()) {
      for (const e of ['keydown', 'keyup']) d.fire(e, { code: ['KeyJ', 'KeyK', 'Space', 'KeyL'][(i + n) % 4], key: '', repeat: false, preventDefault() {} });
    }
    m.skipReplay();
    w.frames(12);
    if (m.done) break;
  }
  if (!m.done) agree(w, what + ', under way');
  w.until(() => {
    m.skipReplay();
    return m.done || (m.phase === 'play' && !m.fight && !m.magic);
  }, 900);
  if (!m.done) {
    m.score = pens ? [2, 2] : [2, 1];
    w.kit.hurry(w.host, 0.3);
  }
  // In a shootout both people have to shoot. These two only tap, which never goes in, so
  // after one kick each the computer takes the rest.
  let n = 0;
  w.until(() => {
    m.skipReplay();
    if (m.pens && m.pens.m[0].length && m.pens.m[1].length) for (const s of m.seats) m.setAway(s.i, true);
    if (pens && n++ % 12 === 0) for (const d of w.both) for (const e of ['keydown', 'keyup']) d.fire(e, { code: 'KeyJ', key: '', repeat: false, preventDefault() {} });
    return w.both.every((d) => where(d) === 'live/result');
  }, 30 * 240);
  for (const d of w.both) at(d, 'live/result', what + ', full time');
  w.frames(10);
  const [a, b] = w.both.map((d) => d.FS.Live.peek().st.last);
  if (!ok(a && b, what + ': a result on both')) return;
  same(a.score, b.score.slice().reverse(), what + ': the score from both sides');
  same(a.pens, b.pens && b.pens.slice().reverse(), what + ': penalties from both sides');
  ok(a.winner === 1 - b.winner, what + ': one winner');
  if (pens) ok(!!a.pens, what + ': it went to penalties');
  same(a.highlights.map((q) => [q.id, q.key, q.text, q.team]), b.highlights.map((q) => [q.id, q.key, q.text, 1 - q.team]), what + ': highlights');
  same(a.duos.map((q) => [q.id, q.n, q.team]), b.duos.map((q) => [q.id, q.n, 1 - q.team]), what + ': duos');
  ok(w.both.every((d) => d.FS.legendStars.every((s) => !s)), what + ': a captain stayed behind');
}

const words = process.argv.slice(2);
const SIDES = ['host', 'guest'].filter((q) => !words.some((o) => o === 'host' || o === 'guest') || words.includes(q));

const PARTS = {
  pairs(only) {
    const names = Object.keys(lx.PAIRS).filter((n) => !only.length || only.includes(n));
    names.forEach((name, i) => {
      const p = lx.PAIRS[name];
      const w = two(p.host, p.guest);
      careers(w);
      meet(w, name);
      bring(w, name);
      format(w, p.format, name);
      const mixed = state(w.host).you.rules !== state(w.host).them.rules;
      ok(!!state(w.host).formats.find((q) => q.id === 'trained').off === mixed, name + ': As Trained is ' + (mixed ? 'off' : 'on'));
      ok(!items(w.guest).some((q) => /^(format|venue):/.test(q.id) && !q.off), name + ': the guest cannot pick the settings');
      hit(w, w.host, 'venue:' + ['rio', 'bue', 'par'][i % 3], name);
      w.frames(10);
      const crews = w.both.map((d) => json([state(d).you, state(d).them]));
      if (kickoff(w, name)) {
        play(w, name, i % 4 === 1);
        const key = w.both.map((d) => state(d).key);
        same(key[0], key[1], name + ': the next key');
        ok(w.both.every((d) => !state(d).ready.you && !state(d).ready.them), name + ': nobody is ready for the rematch yet');
        same(w.both.map((d) => json([state(d).you, state(d).them])), crews, name + ': the crews after a match');
        const was = w.host.FS.App.match;
        if (kickoff(w, name + ', rematch')) {
          ok(w.host.FS.App.match !== was, name + ': a new match');
          play(w, name + ', rematch');
          same(w.both.map((d) => json([state(d).you, state(d).them])), crews, name + ': the crews after a rematch');
        }
      }
      unchanged(w, name);
      // Only what the contract names went over the line.
      const KNOWN = ['hello', 'k', 's', 'i', 'h', 'bye', 'pause', 'away'].concat(MINE);
      same([...new Set(w.kit.log.map((q) => q.msg.t))].filter((t) => !KNOWN.includes(t)), [], name + ': messages');
      const codes = w.kit.log.filter((q) => q.msg.t === 'crew');
      ok(codes.length === 2 && codes.every((q) => Object.keys(q.msg).sort().join() === 'code,formats,game,t' && q.bytes < 2400), name + ': each sent its own code once, and nothing with it');
      ok(w.both.every((d) => !(d.saved && Object.values(d.saved).some((v) => String(v).length > 200 && w.kit.log.some((q) => json(q.msg).includes(String(v).slice(20, 180)))))), name + ': a piece of a save went over the line');
      hit(w, w.guest, 'done', name);
      w.frames(12);
      ok(w.guest.FS.App.state === 'career' && !w.guest.FS.Net.role, name + ': DONE leads back to My Crew, is at ' + where(w.guest));
      at(w.host, 'live/result', name + ', after the friend went');
      ok(w.host.FS.Live.peek().st.gone && !has(w.host, 'rematch'), name + ': the score stays, a rematch is off');
      hit(w, w.host, 'done', name);
      unchanged(w, name + ', at the end');
    });
  },

  changes() {
    for (const delay of [0, 90]) {
      const w = two('barcelona', ['madrid', 'classic']);
      const t = 'changes at ' + delay + ' ms';
      careers(w);
      meet(w, t);
      w.kit.delay = delay;
      bring(w, t);
      const none = (what) => {
        w.frames(20);
        for (const d of w.both) ok(d.FS.App.state === 'live' && !state(d).ready.you && !state(d).ready.them, t + ': ' + what + ' clears both Readys on the ' + d.device + ': ' + json(state(d).ready));
      };
      ready(w, w.guest, t);
      w.frames(15);
      ok(state(w.host).ready.them && state(w.guest).ready.you, t + ': the host sees the Ready');
      hit(w, w.host, 'venue:par', t);
      none('another street');
      ready(w, w.host, t);
      w.frames(15);
      hit(w, w.host, 'format:level', t);
      none('another way to play');
      hit(w, w.host, 'venue:rio', t);
      none('the first street again');
      ready(w, w.guest, t);
      w.frames(15);
      // And back again: the Ready of a moment ago does not count twice.
      hit(w, w.host, 'venue:bue', t);
      hit(w, w.host, 'venue:rio', t);
      none('there and back');
      // Taking the crew back takes the other one's Ready away.
      ready(w, w.host, t);
      w.frames(15);
      hit(w, w.guest, 'repick', t);
      w.frames(15);
      at(w.guest, 'live/pick', t + ', crew taken back');
      at(w.host, 'live/pick', t + ', the friend picks again');
      const other = items(w.guest).find((q) => q.id === 'slot:classic');
      ok(other, t + ': two careers to choose from');
      hit(w, w.guest, 'slot:classic', t);
      hit(w, w.guest, 'bring', t);
      w.until(() => w.both.every((d) => where(d) === 'live/lobby'), 200);
      w.frames(20);
      ok(w.both.every((d) => state(d).format === 'level' && state(d).formats.find((q) => q.id === 'trained').off), t + ': a Classic crew against a Rookie one is Level Field');
      none('another crew');
      // Both press while a change is under way: one match, or none, but never two.
      for (let i = 0; i < 6; i++) {
        w.frames(24);
        const g = items(w.guest).find((q) => q.id === 'ready');
        if (!state(w.guest).ready.you) point(w.guest, g.x + g.w / 2, g.y + g.h / 2);
        w.frames(i);
        if (state(w.host).may.set) w.host.FS.LiveView.on({ a: 'venue', id: ['par', 'bue'][i % 2] });
        w.frames(30);
        ok(!playing(w), t + ': a change under way stopped the start');
      }
      w.frames(20);
      const key = w.both.map((d) => state(d).key);
      same(key[0], key[1], t + ': one key in the end');
      if (kickoff(w, t)) play(w, t);
      // After a match: the friend is on the result while the host changes the street.
      ready(w, w.guest, t);
      w.frames(12);
      hit(w, w.host, 'change', t);
      hit(w, w.host, 'venue:par', t);
      w.frames(20);
      at(w.guest, 'live/lobby', t + ', something changed after the match');
      ok(!state(w.guest).ready.you, t + ': the rematch is asked again');
      unchanged(w, t);
    }
  },

  // Both ready, and then somebody would rather do something else, at every moment there is.
  crossing() {
    const seen = {};
    for (const who of SIDES) {
      for (const id of ['usual', 'repick', 'leave', 'ready']) {
        for (let wait = 0; wait < 22; wait++) {
          const w = two('barcelona', 'madrid');
          const t = who + ' presses ' + id + ' ' + wait + ' frames after both were ready';
          careers(w);
          meet(w, t);
          bring(w, t);
          w.kit.delay = 90;
          ready(w, w.guest, t);
          w.frames(20);
          ready(w, w.host, t);
          w.frames(wait);
          const d = w[who];
          const pressed = d.FS.App.state === 'live' && has(d, id);
          if (pressed) d.FS.LiveView.on(id === 'ready' ? { a: 'ready', on: false } : { a: id });
          w.frames(45);
          const [a, b] = w.both.map(where);
          const both = a + ' + ' + b;
          seen[id + ': ' + both] = 1;
          const fine = playing(w) || a === b || (id === 'leave' && w.both.some((q) => where(q) === 'live/trouble')) || (id === 'repick' && [a, b].every((s) => /^live/.test(s)));
          ok(fine, t + ': ' + both);
          ok(!pressed || id !== 'usual' || (a === 'setup' && b === 'setup'), t + ': both at the ordinary setup: ' + both);
          unchanged(w, t);
          if (a !== 'match' && b !== 'match') ok(w.both.every((q) => q.FS.legendStars.every((s) => !s)), t + ': a captain stayed behind');
        }
      }
    }
    console.log('  ' + Object.keys(seen).sort().join('\n  '));
  },

  // Anything at all may arrive, from a friend with a changed game: never an exception, never a
  // match nobody agreed to, and never something written. js/liveagree.js has its own check.
  made() {
    // One side at a time takes under a minute: livecheck made host
    const junk = [null, undefined, -1, 99, 1e308, 0.5, '', '3', 'constructor', '__proto__', true, [], [null], {}, { length: 4 }, 'A'.repeat(9000)];
    const all = [].concat(...junk.map((v) => [
      { t: 'crew', code: v, game: v, formats: v }, { t: 'crewbad', why: v, sum: v }, { t: 'crewcfg', rev: v, format: v, venue: v, host: v, guest: v, print: v },
      { t: 'crewready', on: v, key: v }, { t: 'crewgo', key: v }, { t: 'crewstart', key: v, seeds: v }, { t: 'crewend', key: v, score: v, highlights: v, duos: v, winner: v },
      { t: 'cfg', c: v, l: v }, { t: 'start', c: v, l: v, seeds: v, squads: v }, { t: 'draft', d: v, l: v }, { t: 'dpick', i: v, n: v }, { t: 'pick', d: v }, { t: 'legend', c: v }, { t: 'rematch', d: v },
      { t: 's', n: v, p: v, b: v, mo: v, ch: v }, { t: 'h', x: v, at: v, mv: v }, { t: 'i', d: v }, { t: 'hello', v, r: v, live: v, want: v },
    ]));
    const STEPS = { pick: () => {}, lobby: (w, t) => bring(w, t), match: (w, t) => (bring(w, t), kickoff(w, t)), result: (w, t) => (bring(w, t), kickoff(w, t), play(w, t)) };
    let ended = 0;
    for (const step of Object.keys(STEPS)) {
      for (const from of SIDES) {
        const t = 'made up by the ' + from + ' at ' + step;
        let w = null;
        const again = () => {
          w = two('barcelona', 'madrid');
          careers(w);
          meet(w, t);
          STEPS[step](w, t);
        };
        again();
        const to = () => (from === 'host' ? w.guest : w.host);
        for (const msg of all) {
          w[from].FS.Net.send(msg);
          try {
            w.frames(2);
          } catch (e) {
            ok(false, t + ': ' + json(msg).slice(0, 120) + ' threw: ' + e.message);
            again();
            continue;
          }
          const d = to();
          if (step !== 'match') ok(d.FS.App.state === 'live', t + ': ' + json(msg).slice(0, 120) + ' led to ' + where(d));
          if (d.FS.Net.status !== 'connected' || !d.FS.Live.on) {
            ok(where(d) === 'live/trouble' || (where(d) === 'live/result' && d.FS.Live.peek().st.gone), t + ': ' + json(msg).slice(0, 120) + ' ended without words at ' + where(d));
            unchanged(w, t);
            ended++;
            again();
          }
        }
        unchanged(w, t);
      }
    }
    console.log('  ' + ended + ' ended it with words');
  },

  refused() {
    // A code that must not get in. The other side hears why, and a good one still can.
    for (const b of lx.BAD.filter((q) => q.name !== 'nothing')) {
      const w = two('barcelona', 'madrid');
      const t = 'bad code, ' + b.name;
      careers(w);
      meet(w, t);
      w.kit.edit = (msg, from) => (msg.t === 'crew' && from === 'guest' ? Object.assign(msg, { code: b.code }) : msg);
      hit(w, w.host, 'bring', t);
      hit(w, w.guest, 'bring', t);
      w.frames(20);
      at(w.host, 'live/pick', t);
      same(state(w.host).bad, { who: 'them', why: b.why }, t + ': the host says whose and why');
      ok(!has(w.host, 'ready') && !has(w.guest, 'ready'), t + ': nobody can be ready');
      w.kit.edit = null;
      for (const d of w.both) ok(d.FS.App.state === 'live', t + ': still talking');
      unchanged(w, t);
    }
    // Honest crews of a game with newer crew rules: each reads whose game has to be reloaded.
    {
      const newer = (f, text) => (f === 'js/crewcode.js' ? text.replace(/GAME( ?[:=] ?)1\b/, 'GAME$12') : text);
      const w = two('barcelona', 'madrid', { guest: { source: newer } });
      const t = 'newer crew rules';
      ok(w.guest.FS.CrewCode.GAME === w.host.FS.CrewCode.GAME + 1, t + ': the made-up difference is one');
      careers(w);
      meet(w, t);
      for (const d of w.both) hit(w, d, 'bring', t);
      w.frames(30);
      for (const d of w.both) at(d, 'live/pick', t);
      same(w.both.map((d) => state(d).bad), [{ who: 'you', why: 'old' }, { who: 'you', why: 'new' }], t + ': each about their own crew');
      hit(w, w.guest, 'usual', t);
      w.frames(12);
      for (const d of w.both) at(d, 'setup', t + ', the usual way instead');
      unchanged(w, t);
    }
    // Games that cannot: an older one, a newer one. The friend sees the ordinary setup.
    for (const [kind, edit] of [['old', (m) => (delete m.live, delete m.want, m)], ['new', (m) => Object.assign(m, { live: 2 })]]) {
      for (const who of ['host', 'guest']) {
        const w = two('barcelona', 'madrid');
        const t = 'a friend with ' + kind + ' game, wanted by the ' + who;
        const me = w[who];
        const other = me === w.host ? w.guest : w.host;
        careers(w);
        w.kit.edit = (msg, from) => (msg.t === 'hello' ? (from === other.device ? edit(msg) : (delete msg.live, delete msg.want, msg)) : msg);
        hit(w, me, 'live', t);
        hit(w, me, who === 'host' ? 'host' : 'join', t);
        other.FS.App.toTitle();
        w.kit.press(other, 'online');
        w.kit.press(other, who === 'host' ? 'join' : 'host');
        w.frames(5);
        w.kit.type(w.guest, w.host.FS.Net.code);
        w.frames(20);
        at(me, 'live/trouble', t);
        ok(me.FS.LiveView.screen === 'trouble' && other.FS.App.state === 'setup', t + ': the friend is at the ordinary setup, is at ' + where(other));
        hit(w, me, 'usual', t);
        w.frames(10);
        ok(me.FS.App.state === 'setup' && me.FS.Net.status === 'connected', t + ': and we can join them there');
        w.kit.press(w.host, 'kick');
        w.frames(10);
        ok(playing(w) && !w.host.FS.App.match.live && !w.host.FS.App.match.crew, t + ': the ordinary match starts');
        unchanged(w, t);
      }
    }
    // The same number, but another idea of what a player is worth: found out before anybody is ready.
    {
      const off = (f, text) => (f === 'js/careergrowth.js' ? text.replace(/(mul: \{ \w+: 1\.)0/g, '$11') : text); // traits worth more than here
      const w = two('barcelona', 'madrid', { guest: { source: off } });
      const t = 'other ratings';
      careers(w);
      meet(w, t);
      for (const d of w.both) hit(w, d, 'bring', t);
      w.until(() => w.both.every((d) => where(d) === 'live/trouble'), 200);
      const perks = (d) => json(d.FS.CrewMatch.start({ you: lx.crew('barcelona'), them: lx.crew('madrid'), format: 'trained', venue: 'rio', attempt: 'x' }, { humans: [0, 1] }).players.map((p) => p.perk));
      const differ = perks(w.host) !== perks(w.guest);
      for (const d of w.both) d.FS.CrewMatch.end();
      ok(differ, t + ': the made-up difference is one');
      for (const d of w.both) {
        at(d, 'live/trouble', t);
        ok(/different versions/.test(d.FS.Net.error), t + ': the ' + d.device + ' reads that the versions differ');
      }
    }
    // No career here: said, nothing made, and the usual way is still open to both.
    {
      const w = two('barcelona', []);
      const t = 'no career';
      careers(w);
      hit(w, w.host, 'live', t);
      hit(w, w.host, 'host', t);
      w.frames(5);
      w.kit.press(w.guest, 'online');
      w.kit.press(w.guest, 'join');
      w.kit.type(w.guest, w.host.FS.Net.code);
      w.frames(20);
      for (const d of w.both) at(d, 'live/pick', t);
      ok(!has(w.guest, 'bring'), t + ': nothing to bring');
      hit(w, w.guest, 'usual', t);
      w.frames(12);
      for (const d of w.both) ok(d.FS.App.state === 'setup' && d.FS.Net.status === 'connected' && !d.FS.Live.on, t + ': both at the ordinary setup, ' + d.device + ' is at ' + where(d));
      w.kit.press(w.host, 'kick');
      w.frames(10);
      ok(playing(w) && !w.host.FS.App.match.live, t + ': and can play');
      unchanged(w, t);
      const alone = two([], []);
      alone.host.FS.Live.open(null, 'title');
      alone.frames(3);
      at(alone.host, 'live/trouble', t + ', from the title');
      same(Object.keys(alone.host.saved), [], t + ': no career was made');
    }
  },

  lines() {
    // Every step, whoever it happens to.
    const STEPS = {
      pick: () => {},
      wait: (w, t) => hit(w, w.host, 'bring', t),
      lobby: (w, t) => bring(w, t),
      ready: (w, t) => (bring(w, t), ready(w, w.host, t), w.frames(10)),
      match: (w, t) => (bring(w, t), kickoff(w, t)),
    };
    const ENDS = {
      leaves: { kind: 'left', on: (w, d, t) => (d.FS.App.state === 'match' ? (d.FS.App.quitMatch(), 0) : hit(w, d, 'leave', t)) },
      cut: { kind: 'lost', on: (w, d) => w.kit.cut(d) },
    };
    for (const step of Object.keys(STEPS)) {
      for (const [how, end] of Object.entries(ENDS)) {
        for (const who of ['host', 'guest']) {
          const w = two('barcelona', 'madrid');
          const t = who + ' ' + how + ' at ' + step;
          careers(w);
          meet(w, t);
          STEPS[step](w, t);
          const other = who === 'host' ? w.guest : w.host;
          end.on(w, w[who], t);
          w.frames(30);
          at(other, 'live/trouble', t);
          ok(other.FS.Net.why === end.kind, t + ': the other one reads why: ' + other.FS.Net.why);
          if (how === 'leaves') at(w[who], 'live/start', t);
          else {
            // The one whose line it was hears nothing more, and gives up after a while.
            w.frames(30 * 33);
            at(w[who], 'live/trouble', t);
          }
          for (const d of w.both) {
            ok(!d.FS.Live.on && d.FS.Net.role === null && !d.FS.Input.remote && d.FS.App.cfg.mode !== 2, t + ': nothing is left of it on the ' + d.device);
            ok(d.FS.legendStars.every((s) => !s), t + ': a captain stayed behind');
          }
          unchanged(w, t);
          // And again, from where they are now.
          hit(w, other, 'again', t);
          at(other, 'live/start', t + ', again');
        }
      }
    }
    // Silence: both are told, the match waits, then it is over without a result.
    for (const step of ['lobby', 'match']) {
      const w = two('barcelona', 'madrid');
      const t = 'silence at ' + step;
      careers(w);
      meet(w, t);
      STEPS[step](w, t);
      w.kit.silence = true;
      w.frames(30 * 4);
      for (const d of w.both) {
        ok(d.FS.Net.stalled, t + ': the ' + d.device + ' waits');
        if (step === 'lobby') ok(d.FS.Live.peek().st.signal === 'quiet', t + ': and says so');
      }
      const clock = w.host.FS.App.match.clock;
      w.frames(30);
      if (step === 'match') ok(w.host.FS.App.match.clock === clock, t + ': the clock stands still');
      w.kit.silence = false;
      w.frames(30 * 5);
      ok(w.both.every((d) => !d.FS.Net.stalled && d.FS.App.state === (step === 'lobby' ? 'live' : 'match')), t + ': it goes on when they are back');
      w.kit.silence = true;
      w.frames(30 * 33);
      for (const d of w.both) at(d, 'live/trouble', t + ', given up');
      unchanged(w, t);
    }
    // Cancelling before anybody came, a wrong code, BACK from both screens.
    {
      const w = two('barcelona', 'madrid');
      const t = 'cancelling';
      careers(w);
      hit(w, w.host, 'live', t);
      hit(w, w.host, 'host', t);
      w.frames(5);
      const code = w.host.FS.Net.code;
      w.kit.press(w.host, 'back');
      w.frames(12);
      at(w.host, 'live/start', t);
      hit(w, w.guest, 'live', t);
      hit(w, w.guest, 'join', t);
      w.kit.type(w.guest, code);
      w.frames(20);
      ok(where(w.guest) === 'online/join' && /No match found/.test(w.guest.FS.Net.error), t + ': the code of somebody who left is told');
      hit(w, w.host, 'host', t);
      w.frames(5);
      w.kit.type(w.guest, w.host.FS.Net.code);
      w.frames(20);
      for (const d of w.both) at(d, 'live/pick', t + ', then the right code');
      hit(w, w.host, 'leave', t);
      hit(w, w.host, 'back', t);
      w.frames(6);
      ok(w.host.FS.App.state === 'career' && w.host.FS.CareerView.screen === 'lineup', t + ': BACK leads to My Crew');
      unchanged(w, t);
    }
  },

  usual() {
    const w = two('barcelona', 'madrid');
    careers(w);
    for (const d of w.both) d.FS.App.toTitle();
    ok(w.kit.link(w.host, w.guest), 'usual: HOST and JOIN lead to the setup screen on both');
    ok(w.both.every((d) => !d.FS.Live.on), 'usual: no Play Live');
    ok(!w.kit.log.some((q) => MINE.includes(q.msg.t)), 'usual: none of its messages');
    w.kit.press(w.host, 'kick');
    w.frames(12);
    ok(playing(w) && !w.host.FS.App.match.live && !w.guest.FS.App.match.crew, 'usual: the ordinary match');
    // Somebody sends a crew message into it: nothing happens.
    for (const t of MINE) w.guest.FS.Net.send({ t, on: true, key: 'x', code: lx.code('madrid'), rev: 1, seeds: [1, 2, 3, 4, 5, 6, 7, 8] });
    w.frames(12);
    ok(playing(w) && w.both.every((d) => !d.FS.Live.on), 'usual: crew messages mean nothing here');
    unchanged(w, 'usual');
    // Joined the usual way, but the host came with a crew: both go to the crews.
    const v = two('barcelona', 'madrid');
    careers(v);
    hit(v, v.host, 'live', 'link');
    hit(v, v.host, 'host', 'link'); v.frames(5);
    v.guest.FS.App.toTitle();
    v.kit.press(v.guest, 'online');
    v.kit.press(v.guest, 'join');
    v.kit.type(v.guest, v.host.FS.Net.code);
    v.frames(20);
    for (const d of v.both) at(d, 'live/pick', 'a friend who joined the usual way');
    // And by the host's link, on a device that has never opened anything else.
    const h = two('barcelona', []);
    careers(h);
    hit(h, h.host, 'live', 'link');
    hit(h, h.host, 'host', 'link');
    h.frames(5);
    const by = h.kit.device({ name: 'by link', seed: 5, store: lx.store('madrid'), search: '?join=' + h.host.FS.Net.code });
    h.kit.frames(40, h.host, by);
    for (const d of [h.host, by]) at(d, 'live/pick', 'a friend who came by the link');
    ok(state(by).role === 'guest' && by.FS.Live.peek().st.you.name === lx.crew('madrid').name, 'the crew of the one who came by the link is there to bring');
    // The friend's first words are there before the host hears that the line is open. The host
    // alone came with a crew, so each must still learn it from the other. And the usual way.
    const l = two('barcelona', 'madrid');
    l.kit.late = 200;
    careers(l);
    hit(l, l.host, 'live', 'late');
    hit(l, l.host, 'host', 'late');
    l.frames(5);
    l.guest.FS.App.toTitle();
    l.kit.press(l.guest, 'online');
    l.kit.press(l.guest, 'join');
    l.kit.type(l.guest, l.host.FS.Net.code);
    l.frames(30);
    for (const d of l.both) at(d, 'live/pick', 'a line that opens late');
    for (const d of l.both) d.FS.App.toTitle();
    l.frames(10);
    l.kit.press(l.host, 'online');
    l.kit.press(l.host, 'host');
    l.frames(5);
    l.kit.press(l.guest, 'online');
    l.kit.press(l.guest, 'join');
    l.kit.type(l.guest, l.host.FS.Net.code);
    l.frames(30);
    for (const d of l.both) at(d, 'setup', 'a line that opens late, the usual way');
    // On the family server's page it is not offered.
    const { FS } = v.guest;
    ok(FS.Live.offered(), 'usual: offered on the ordinary page');
    v.guest.document.body.dataset.room = '1';
    ok(!FS.Live.offered() && FS.Live.hello() === null, 'usual: not offered in the family room');
  },
};

const parts = Object.keys(PARTS).filter((p) => !words.some((q) => PARTS[q]) || words.includes(p));
for (const p of parts) {
  const t0 = Date.now();
  PARTS[p](words.filter((q) => lx.PAIRS[q]));
  console.log(p + ': ' + Math.round((Date.now() - t0) / 1000) + 's');
}
console.log(bad ? bad + ' of ' + checks + ' failed' : 'OK: ' + checks + ' checks');
process.exitCode = bad ? 1 : 0;
