'use strict';
// Headless check of js/liveagree.js: two sessions with only text between them. Every pair of
// crews gets to the same match, rematches go on, and whatever crosses on the way, or is made
// up, leaves the two agreeing. docs/legends/play-live.md
//   node tools/liveagreecheck.js
const FS = require('./crewgame.js')({ only: true }).FS;
const lx = require('./livefixture.js')(FS);
const LA = FS.LiveAgree;
const copy = lx.copy;

// js/livematch.js's print. Where it is not written yet, one word for the whole setup.
if (!FS.LiveMatch.print) FS.LiveMatch.print = (setup) => LA.sum(JSON.stringify(setup));
const realPrint = FS.LiveMatch.print;
const realDecode = FS.CrewCode.decode;

let bad = 0;
let count = 0;
const ok = (yes, what, more) => {
  count++;
  if (yes) return;
  if (bad++ < 30) console.log('  FAIL ' + what + (more === undefined ? '' : ': ' + String(JSON.stringify(more)).slice(0, 300)));
};
const J = JSON.stringify;
const eq = (a, b, what) => ok(J(a) === J(b), what, [a, b]);

const other = (role) => (role === 'host' ? 'guest' : 'host');
const crew = (name) => lx.crew(name);
const codeOf = (c) => FS.CrewCode.encode({ v: 1, crew: c, format: 'trained', venue: FS.VENUE_ORDER[0], claim: null });

// ---------------------------------------------------------------- a table
function table(o) {
  o = o || {};
  const seen = { begins: { host: [], guest: [] }, overs: [], failHost: false, failGuest: false };
  const w = lx.wire({
    host: {
      begin: (setup) => {
        if (seen.failHost) return null;
        seen.begins.host.push(J(setup));
        setup.host.name = 'SCRIBBLED'; // a copy: nothing comes of this
        return [1, 2, 3, 4, 5, 6, 7, 8];
      },
    },
    guest: {
      begin: (setup, seeds) => {
        if (seen.failGuest) return false;
        seen.begins.guest.push(J(setup));
        return Array.isArray(seeds) && seeds.length === 8;
      },
      over: (body) => seen.overs.push(J(body)),
    },
  });
  w.seen = seen;
  w.h = () => w.host.state();
  w.g = () => w.guest.state();
  // The oldest message on its way to this side. Each direction keeps its order, as the line does.
  w.to = (role) => {
    const i = w.queue.findIndex((q) => q.to === role);
    if (i < 0) return false;
    w.queue.unshift(w.queue.splice(i, 1)[0]);
    return w.step();
  };
  w.sent = (role, t) => w.queue.filter((q) => q.to === role && JSON.parse(q.text).t === t).length;
  // Both crews on the table, everything delivered.
  w.sit = (a, b) => {
    w.host.bring(crew(a || 'barcelona'));
    w.guest.bring(crew(b || 'madrid'));
    w.run();
    return w;
  };
  w.both = () => {
    w.host.ready(true);
    w.guest.ready(true);
    w.run();
  };
  return w;
}

// What must hold once nothing is on its way.
function agreeing(w, what) {
  const h = w.h();
  const g = w.g();
  if (h.phase === 'closed' || g.phase === 'closed') return;
  ok(!w.queue.length, what + ': still messages on the way');
  ok(h.phase !== 'going' && g.phase !== 'going', what + ': stuck going', [h.phase, g.phase]);
  ok((h.phase === 'match') === (g.phase === 'match'), what + ': one in a match and one not', [h.phase, g.phase]);
  eq(w.seen.begins.host, w.seen.begins.guest, what + ': the matches begun');
  eq(h.matches, g.matches, what + ': matches played');
  for (const [a, b] of [[h, g], [g, h]]) {
    // bad tells one of the two at a time, the player's own crew first.
    const unusable = !!(a.bad && b.bad && a.them === null && (a.bad.who === 'them' ? true : b.bad.who === 'you'));
    ok(unusable || J(a.them) === J(b.you), what + ': ' + a.role + ' does not have the crew the other brought', [a.them && a.them.name, b.you && b.you.name]);
  }
  eq([h.ready.you, h.ready.them], [g.ready.them, g.ready.you], what + ': who is ready');
  ok((h.phase === 'agree') === (g.phase === 'agree'), what + ': one is at the lobby and one not', [h.phase, g.phase]);
  if (h.phase === 'agree' || h.phase === 'match') {
    eq([h.key, h.format, h.venue], [g.key, g.format, g.venue], what + ': the agreement');
    ok(h.key !== '', what + ': no key');
  }
  if (h.phase === 'agree') ok(h.may.ready && g.may.ready, what + ': somebody cannot press Ready', [h.may, g.may]);
}

// ---------------------------------------------------------------- the small words
{
  eq([LA.PROTO, LA.FORMATS], [1, ['trained', 'level']], 'constants');
  eq([LA.sum(''), LA.sum('a'), LA.sum('foobar')], [0x811c9dc5, 0xe40c292c, 0xbf9cf968].map((n) => n.toString(36)), 'FNV-1a');
  eq([LA.hello(true), LA.hello(false), LA.hello()], [{ live: 1, want: 1 }, { live: 1, want: 0 }, { live: 1, want: 0 }], 'hello');
  const yes = LA.hello(true);
  const no = LA.hello(false);
  eq([LA.meets(yes, yes), LA.meets(yes, no), LA.meets(no, yes), LA.meets(no, no)], ['live', 'live', 'live', 'usual'], 'meets');
  eq([LA.meets(yes, { t: 'hello', v: 18 }), LA.meets(no, {}), LA.meets(no, { live: 2, want: 1 }), LA.meets(yes, { live: 2 }), LA.meets(yes, { live: 0 })], ['old', 'usual', 'new', 'new', 'old'], 'meets an older or newer game');
  for (const junk of [null, undefined, 3, 'x', [], { live: {} }, { live: '1', want: '1' }, { want: {} }]) {
    ok(['usual', 'old', 'new'].includes(LA.meets(yes, junk)), 'meets junk', junk);
    ok(['usual', 'old'].includes(LA.meets(no, junk)), 'meets junk, nobody asking', junk);
  }
}

// ---------------------------------------------------------------- every pair, and rematches
for (const [name, p] of Object.entries(lx.PAIRS)) {
  const w = table();
  eq([w.h().phase, w.g().phase], ['pick', 'pick'], name + ': to begin with');
  ok(w.host.bring(crew(p.host)), name + ': host brings');
  w.run();
  eq([w.h().phase, w.g().phase], ['wait', 'pick'], name + ': one crew');
  ok(!w.h().may.ready && !w.host.ready(true), name + ': ready with one crew');
  ok(w.guest.bring(crew(p.guest)), name + ': guest brings');
  w.run();
  agreeing(w, name);
  eq([w.h().cleared, w.g().cleared], ['', ''], name + ': nothing to say at first');
  const mixed = crew(p.host).rules !== crew(p.guest).rules;
  const trained = w.h().formats.find((f) => f.id === 'trained');
  eq(trained.off, FS.CrewMatch.formats(crew(p.host), crew(p.guest))[0].off, name + ': why trained is off');
  eq(!!trained.off, mixed, name + ': trained off only for Classic against Rookie');
  eq(w.g().formats, w.h().formats, name + ': formats');
  eq(w.h().format, mixed ? 'level' : 'trained', name + ': the format to begin with');
  if (mixed) ok(!w.host.set({ format: 'trained' }), name + ': trained set anyway');
  if (w.h().format !== p.format) ok(w.host.set({ format: p.format }), name + ': set the format');
  w.run();
  agreeing(w, name + ' set');

  let keys = new Set();
  for (let n = 1; n <= 4; n++) {
    ok(!keys.has(w.h().key), name + ': a key came back');
    keys.add(w.h().key);
    eq([w.h().ready, w.g().ready], [{ you: false, them: false }, { you: false, them: false }], name + ': nobody ready before match ' + n);
    // Either may be first.
    const [first, last] = n % 2 ? ['host', 'guest'] : ['guest', 'host'];
    ok(w[first].ready(true), name + ': first Ready');
    w.run();
    eq(w[last].state().ready, { you: false, them: true }, name + ': the other sees it');
    ok(w[last].ready(true), name + ': second Ready');
    w.run();
    eq([w.h().phase, w.g().phase, w.seen.begins.guest.length], ['match', 'match', n], name + ': match ' + n);
    agreeing(w, name + ' match ' + n);
    const setup = JSON.parse(w.seen.begins.guest[n - 1]);
    eq([setup.host.captain, setup.host.lv, setup.guest.captain, setup.guest.mv], [crew(p.host).captain, crew(p.host).lv, crew(p.guest).captain, crew(p.guest).mv], name + ': the crews that play');
    eq([setup.format, setup.venue], [p.format, w.h().venue], name + ': format and street');
    ok(!w.host.bring(crew('fresh')) && !w.guest.take() && !w.host.set({ venue: w.h().venues[1] }) && !w.guest.ready(true), name + ': changes during a match');
    ok(!w.guest.end({}), name + ': the guest ends it');
    const body = { score: [n, 0], winner: 0, pens: null, highlights: [], duos: [] };
    ok(w.host.end(body), name + ': end');
    w.run();
    eq(JSON.parse(w.seen.overs[n - 1]), body, name + ': the guest hears the result');
    eq([w.h().phase, w.g().phase, w.h().matches, w.g().matches], ['agree', 'agree', n, n], name + ': after match ' + n);
    eq([w.h().you.name, w.h().them.name], [crew(p.host).name, crew(p.guest).name], name + ': same crews');
    agreeing(w, name + ' after ' + n);
  }
  eq(w.refused, [], name + ': refused');
}

// ---------------------------------------------------------------- what is shown and kept
{
  const mineCrew = crew('barcelona');
  const before = J(mineCrew);
  const w = table();
  w.host.bring(mineCrew);
  w.guest.bring(crew('madrid'));
  w.run();
  const s = w.h();
  s.you.name = 'X';
  s.them.out.length = 0;
  s.venues.length = 0;
  s.formats[0].off = 'no';
  s.ready.you = true;
  s.may.ready = false;
  eq([w.h().you.name, w.h().them.out.length, w.h().venues, w.h().formats[0].off, w.h().ready.you, w.h().may.ready], [JSON.parse(before).name, 2, FS.VENUE_ORDER, '', false, true], 'state is a copy');
  mineCrew.name = 'Later';
  eq(w.h().you.name, JSON.parse(before).name, 'the crew brought is kept, not the object');
  mineCrew.name = JSON.parse(before).name;
  w.both();
  eq(J(mineCrew), before, 'the crew given is never changed');
  eq(JSON.parse(w.seen.begins.guest[0]).host.name, JSON.parse(before).name, 'begin works on a copy');

  const t = table();
  for (const junk of [null, undefined, 3, 'crew', {}, [], Object.assign(crew('barcelona'), { gk: 'nobody' }), Object.assign(crew('fresh'), { rules: 'other' })]) ok(!t.host.bring(junk), 'brought junk', junk && junk.rules);
  eq([t.queue.length, t.h().phase, t.changes.host], [0, 'pick', 0], 'nothing sent for a crew that is refused');
  ok(!t.host.take() && !t.host.ready(true) && !t.host.ready(false) && !t.host.end({}), 'nothing to take, ready or end');
  t.host.bring(crew('barcelona'));
  const sent = t.queue.length;
  ok(t.host.bring(crew('barcelona')) && t.queue.length === sent, 'the same crew again sends nothing');
  eq(Object.keys(JSON.parse(t.queue[0].text)), ['t', 'code', 'game', 'formats'], 'only a code leaves');
  ok(t.host.take() && t.h().phase === 'pick' && t.h().you === null, 'taken back');
  t.run();
  eq([t.g().them, t.g().bad], [null, null], 'and gone on the other side');
}

// ---------------------------------------------------------------- settings
{
  const w = table().sit('barcelona', 'madrid');
  eq([w.h().venue, w.h().format, w.g().may.set, w.h().may.set], [FS.VENUE_ORDER[0], 'trained', false, true], 'the start');
  const key = w.h().key;
  ok(!w.guest.set({ venue: FS.VENUE_ORDER[1] }) && !w.guest.set({ format: 'level' }), 'the guest sets');
  for (const junk of [null, 'level', 5, {}, { venue: 'constructor' }, { venue: '__proto__' }, { venue: {} }, { venue: ['rio'] }, { format: 'best' }, { format: null }, { format: 'level', venue: 'moon' }, { venue: null }]) ok(!w.host.set(junk), 'set junk', junk);
  ok(w.host.set({ format: 'trained', venue: w.h().venue }) && !w.queue.length && w.h().key === key, 'the same again changes nothing');
  w.host.ready(true);
  w.run();
  w.host.set({ venue: FS.VENUE_ORDER[1] });
  w.run();
  eq([w.h().ready, w.g().ready, w.h().cleared, w.g().cleared], [{ you: false, them: false }, { you: false, them: false }, 'venue', 'venue'], 'a new street clears Ready');
  w.guest.ready(true);
  eq(w.g().cleared, '', 'pressed again');
  w.run();
  w.host.set({ format: 'level' });
  w.run();
  eq([w.g().ready.you, w.g().format, w.g().cleared, w.h().cleared], [false, 'level', 'format', 'format'], 'a new format clears Ready');
  w.host.set({ format: 'trained', venue: FS.VENUE_ORDER[0] });
  w.run();
  eq(w.h().key === key, false, 'back to the first settings is a new key');
  w.guest.bring(crew('fresh'));
  w.run();
  eq([w.h().cleared, w.g().cleared], ['them', 'you'], 'a new crew says whose');
  // Mixed rules: Level Field, and it stays there until the host says otherwise.
  w.guest.bring(crew('classic'));
  w.run();
  eq([w.h().format, w.g().format, !!w.g().formats[0].off], ['level', 'level', true], 'Classic against Rookie');
  w.guest.bring(crew('madrid'));
  w.run();
  eq([w.h().format, w.h().formats[0].off], ['level', ''], 'stays Level Field');
  ok(w.host.set({ format: 'trained' }), 'until the host changes it');
  w.run();
  agreeing(w, 'settings');
}
{
  // A game that does not know a format.
  const w = table();
  w.edit = (msg, to) => (to === 'host' && msg.t === 'crew' ? Object.assign(msg, { formats: ['level', 'golden'] }) : msg);
  w.sit('barcelona', 'madrid');
  eq([w.h().format, w.g().format], ['level', 'level'], 'the other game only knows Level Field');
  ok(!!w.h().formats[0].off && !w.host.set({ format: 'trained' }), 'and trained is off');
  eq(w.h().formats[1].off, '', 'level is not');
}

// ---------------------------------------------------------------- races
{
  let w = table().sit();
  // The host changes the format while the guest's Ready is on its way.
  w.host.ready(true);
  w.run();
  w.guest.ready(true);
  w.host.set({ format: 'level' });
  w.run();
  eq([w.h().phase, w.g().phase, w.h().ready, w.g().ready], ['agree', 'agree', { you: false, them: false }, { you: false, them: false }], 'a Ready for the old format');
  agreeing(w, 'format against Ready');

  // The guest swaps its crew while crewgo is on its way.
  w = table().sit();
  w.guest.ready(true);
  w.run();
  w.host.ready(true);
  eq(w.h().phase, 'going', 'host going');
  ok(!w.host.bring(crew('fresh')) && !w.host.take() && !w.host.set({ venue: FS.VENUE_ORDER[1] }) && !w.host.ready(true), 'nothing changes while going');
  w.guest.bring(crew('fresh'));
  w.run();
  eq([w.h().phase, w.g().phase, w.seen.begins.host.length], ['agree', 'agree', 0], 'a crew swapped under crewgo');
  agreeing(w, 'swap against crewgo');

  // A crew taken back, by either side, while the other is going.
  for (const role of ['host', 'guest']) {
    w = table().sit();
    w[other(role)].ready(true);
    w.run();
    w[role].ready(true);
    w.run(1); // one step: the Ready or the crewgo
    if (w[role].state().may.bring) w[role].take();
    else if (w[other(role)].state().may.bring) w[other(role)].take();
    w.run();
    agreeing(w, 'take while going, ' + role);
  }

  // Both press at once, in every order of arrival.
  for (let mask = 0; mask < 32; mask++) {
    w = table().sit();
    w.host.ready(true);
    w.guest.ready(true);
    for (let i = 0; i < 10 && w.queue.length; i++) if (!w.to(mask & (1 << i % 5) ? 'host' : 'guest')) w.step();
    w.run();
    eq([w.h().phase, w.g().phase], ['match', 'match'], 'both at once ' + mask);
    agreeing(w, 'both at once ' + mask);
  }

  // A to B and back to A does not bring an old Ready to life.
  w = table().sit();
  w.host.ready(true);
  w.run();
  w.guest.ready(true); // on its way
  w.guest.bring(crew('fresh'));
  w.guest.bring(crew('madrid'));
  w.run();
  eq([w.h().ready, w.g().ready, w.seen.begins.host.length], [{ you: false, them: false }, { you: false, them: false }, 0], 'there and back');
  agreeing(w, 'there and back');
  w = table().sit();
  w.host.ready(true);
  w.run();
  const old = w.g().key;
  w.host.bring(crew('fresh'));
  w.host.bring(crew('barcelona'));
  w.guest.ready(true); // for the first agreement, with the changes still on their way
  w.run();
  ok(w.h().key !== old, 'the same crews again are a new key');
  eq(w.seen.begins.host.length, 0, 'and the Ready for the old one does not count');
  agreeing(w, 'host there and back');

  // A to B and back while an old crewcfg for A is still coming.
  w = table();
  w.host.bring(crew('barcelona'));
  w.guest.bring(crew('madrid'));
  w.to('guest');
  w.to('host'); // crewcfg for A now on its way
  w.guest.bring(crew('fresh'));
  w.guest.bring(crew('madrid'));
  w.to('guest');
  w.guest.ready(true);
  w.run();
  w.host.ready(true);
  w.run();
  agreeing(w, 'an old crewcfg that fits again');

  // The guest takes Ready back before the crewgo gets there: no match.
  w = table().sit();
  w.guest.ready(true);
  w.run();
  w.host.ready(true);
  ok(w.guest.ready(false), 'guest takes it back');
  w.run();
  eq([w.h().phase, w.g().phase, w.h().ready, w.seen.begins.host.length], ['agree', 'agree', { you: true, them: false }, 0], 'taken back before crewgo');
  agreeing(w, 'guest back before crewgo');
  w.guest.ready(true);
  w.run();
  eq([w.h().phase, w.g().phase], ['match', 'match'], 'and again');

  // The guest takes it back after answering: too late, and both play.
  for (const swap of [false, true]) {
    w = table().sit();
    w.host.ready(true);
    w.run();
    w.guest.ready(true);
    w.to('host'); // Ready: the host goes
    w.to('guest'); // crewgo: the guest answers
    eq(w.g().phase, 'going', 'guest going');
    ok(!w.guest.bring(crew('fresh')) && !w.guest.take(), 'guest changes nothing while going');
    ok(w.guest.ready(false), 'may take Ready back while going');
    eq(w.g().phase, 'agree', 'and is back');
    if (swap) ok(w.guest.bring(crew('fresh')), 'even swaps');
    w.run();
    eq([w.h().phase, w.g().phase], ['match', 'match'], 'too late: both play' + (swap ? ', crew swapped' : ''));
    agreeing(w, 'taken back too late');
    eq(JSON.parse(w.seen.begins.guest[0]).guest.name, crew('madrid').name, 'with the crew that was agreed');
    w.host.end({});
    w.run();
    agreeing(w, 'after that match');
    eq(w.h().them.name, crew(swap ? 'fresh' : 'madrid').name, 'the next one has what was brought last');
    w.both();
    eq([w.h().phase, w.g().phase], ['match', 'match'], 'and the rematch starts');
    eq(w.refused, [], 'nobody refused');
  }

  // The host takes Ready back after crewgo left.
  w = table().sit();
  w.guest.ready(true);
  w.run();
  w.host.ready(true);
  ok(w.host.ready(false) && w.h().phase === 'agree', 'host takes it back');
  w.run();
  eq([w.h().phase, w.g().phase, w.h().ready, w.g().ready], ['agree', 'agree', { you: false, them: true }, { you: true, them: false }], 'host back');
  agreeing(w, 'host back');

  // ... and presses again while the first answer is still coming, the guest having taken back.
  w = table().sit();
  w.guest.ready(true);
  w.run();
  w.host.ready(true);
  w.to('guest');
  w.to('guest'); // the guest has answered
  w.host.ready(false);
  w.host.ready(true);
  w.to('guest'); // off
  w.guest.ready(false);
  w.run();
  eq([w.h().phase, w.g().phase], ['match', 'match'], 'the first answer still starts it');
  agreeing(w, 'off and on again');
  eq(w.refused, [], 'and nobody refuses');

  // Leaving at any moment, after any number of messages.
  for (let n = 0; n < 8; n++) {
    for (const role of ['host', 'guest']) {
      for (const how of ['close', 'crewoff']) {
        w = table();
        w.host.bring(crew('barcelona'));
        w.guest.bring(crew('madrid'));
        w.run(n);
        w.host.ready(true);
        w.guest.ready(true);
        if (how === 'close') w[role].close();
        else {
          ok(w[other(role)].hear({ t: 'crewoff' }), 'crewoff is ours');
          w[role].close();
        }
        const length = w.queue.length;
        ok(!w[role].bring(crew('fresh')) && !w[role].take() && !w[role].ready(true) && !w[role].ready(false) && !w[role].set({ format: 'level' }) && !w[role].end({}), 'closed does nothing');
        eq(w.queue.length, length, 'closed sends nothing');
        const still = J(w[role].state());
        w.run();
        eq([w[role].state().phase, J(w[role].state())], ['closed', still], 'closed hears nothing');
        if (how === 'crewoff') eq(w[other(role)].state().phase, 'closed', 'crewoff closes');
        eq(w.refused, [], 'leaving refuses nobody');
      }
    }
  }
}

// ---------------------------------------------------------------- when it cannot be played
{
  let w = table().sit();
  w.seen.failHost = true;
  w.both();
  eq([w.h().phase, w.g().phase, w.h().trouble, w.g().trouble, w.h().cleared, w.g().cleared], ['agree', 'agree', 'match', 'match', 'match', 'match'], 'the host cannot build it');
  eq([w.h().ready, w.g().ready], [{ you: false, them: false }, { you: false, them: false }], 'nobody ready');
  agreeing(w, 'host begin fails');
  w.seen.failHost = false;
  w.host.ready(true);
  eq(w.h().trouble, '', 'trouble gone once pressed');
  w.both();
  eq([w.h().phase, w.g().phase], ['match', 'match'], 'the next try works');

  w = table().sit();
  w.seen.failGuest = true;
  w.both();
  eq([w.refused, w.g().phase], [['guest'], 'closed'], 'the guest cannot build it');

  // Two games that would put different players on the pitch.
  w = table();
  w.edit = (msg) => (msg.t === 'crewcfg' ? Object.assign(msg, { print: msg.print + 'x' }) : msg);
  w.sit();
  eq([w.refused, w.g().phase, w.g().ready.you], [['guest'], 'closed', false], 'another print');

  for (const print of [() => '', () => { throw new Error('no'); }, undefined]) {
    FS.LiveMatch.print = print;
    w = table();
    let threw = false;
    try {
      w.sit();
    } catch (e) {
      threw = true;
    }
    eq([threw, w.refused, w.h().phase], [false, ['host'], 'closed'], 'no print');
  }
  FS.LiveMatch.print = realPrint;

  // A crew the other device cannot use.
  for (const role of ['host', 'guest']) {
    w = table();
    const cannot = codeOf(crew('fresh'));
    FS.CrewCode.decode = (text) => (text === cannot && now === role ? { ok: false, why: 'new' } : realDecode(text));
    let now = '';
    const step = () => {
      now = w.queue.length ? w.queue[0].to : '';
      const more = w.step();
      now = '';
      return more;
    };
    w[role].bring(crew('barcelona'));
    w[other(role)].bring(crew('fresh'));
    for (let i = 0; i < 40 && step(); i++);
    eq([w[role].state().bad, w[other(role)].state().bad], [{ who: 'them', why: 'new' }, { who: 'you', why: 'new' }], 'unusable at the ' + role);
    eq([w.h().phase, w.g().phase, w[role].state().them], ['wait', 'wait', null], 'both wait');
    ok(!w.host.ready(true) && !w.guest.ready(true), 'no Ready');
    w[other(role)].bring(crew('madrid'));
    for (let i = 0; i < 40 && step(); i++);
    eq([w.h().bad, w.g().bad], [null, null], 'another crew clears it');
    w.both();
    eq([w.h().phase, w.g().phase], ['match', 'match'], 'and plays');
    FS.CrewCode.decode = realDecode;
  }
}

// ---------------------------------------------------------------- what somebody made up
let seed = 20261227;
const rand = (n) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * n);
};
const any = (a) => a[rand(a.length)];

{
  for (const b of lx.BAD) {
    for (const role of ['host', 'guest']) {
      const w = table();
      w[role].bring(crew('barcelona'));
      w.run();
      w.queue.length = 0;
      ok(w[role].hear({ t: 'crew', code: b.code, game: FS.CrewCode.GAME, formats: ['trained', 'level'] }), b.name + ': ours');
      const s = w[role].state();
      if (b.code === '') eq([s.them, s.bad], [null, null], b.name + ': taken back');
      else {
        eq([s.them, s.bad, s.phase], [null, { who: 'them', why: b.why }, 'wait'], b.name + ' at the ' + role);
        const back = w.queue.map((q) => JSON.parse(q.text)).filter((m) => m.t === 'crewbad');
        eq(back, [{ t: 'crewbad', why: b.why, sum: LA.sum(b.code) }], b.name + ': told');
      }
      ok(!w[role].ready(true), b.name + ': no Ready');
    }
  }
  const w = table();
  w.host.bring(crew('barcelona'));
  w.run();
  w.guest.hear({ t: 'crew', code: codeOf(crew('madrid')), game: FS.CrewCode.GAME + 1, formats: [] });
  eq(w.g().bad, { who: 'them', why: 'new' }, 'a newer game number');
}

{
  const junk = () => any([undefined, null, true, false, 0, -1, 1, 1.5, 1e300, 9007199254740991, NaN, '', 'x', 'trained', 'level', 'rio', 'constructor', '__proto__', 'toString', 'a'.repeat(5000), [], [1], ['trained'], {}, { a: 1 }, { toString: 1 }, { length: 8 }]);
  const spoil = (o, keys) => {
    for (const k of keys) if (rand(3) === 0) delete o[k];
    return o;
  };
  // Every stage of an agreement, then messages that no well-behaved game sends.
  const STAGES = {
    pick: () => table(),
    wait: () => {
      const w = table();
      w.host.bring(crew('barcelona'));
      w.run();
      return w;
    },
    agree: () => table().sit(),
    ready: () => {
      const w = table().sit();
      w.host.ready(true);
      w.guest.ready(true);
      w.to('host');
      return w;
    },
    going: () => {
      const w = table().sit();
      w.host.ready(true);
      w.run();
      w.guest.ready(true);
      w.to('host');
      w.to('guest');
      return w;
    },
    match: () => {
      const w = table().sit();
      w.both();
      return w;
    },
  };
  const make = (w, role) => {
    const s = w[role].state();
    const key = any([s.key + 'x', junk(), 'zzz']);
    const n = any([0, -1, 1.5, '9', NaN, 1e300, null, {}]);
    const kind = any(['crew', 'crewbad', 'crewcfg', 'crewready', 'crewgo', 'crewend', 'other', 'wrongway', 'notours']);
    if (kind === 'crew') {
      const m = { t: 'crew', code: codeOf(crew('fresh')), game: FS.CrewCode.GAME, formats: ['level'] };
      const which = rand(3);
      if (which === 0) m.code = any([undefined, null, 3, {}, ['FS-C1-'], 'a'.repeat(30000)]);
      else if (which === 1) m.game = any([undefined, '1', 1.5, null, {}]);
      else m.formats = any([undefined, 'level', null, {}, 4, new Array(100).fill('level')]);
      return m;
    }
    if (kind === 'crewbad') return { t: 'crewbad', why: any(['rules', junk()]), sum: any([junk(), 'abc']) };
    if (kind === 'crewcfg') return spoil({ t: 'crewcfg', rev: n, format: junk(), venue: junk(), host: junk(), guest: junk(), print: junk() }, ['rev', 'format', 'venue']);
    if (kind === 'crewready') return spoil({ t: 'crewready', on: any([true, false, 1, 'yes']), key, why: any(['match', undefined]) }, ['on', 'key']);
    if (kind === 'crewgo') return spoil({ t: 'crewgo', key }, ['key']);
    if (kind === 'crewend') return { t: 'crewend', key, score: junk() };
    if (kind === 'other') return { t: any(['hello', 'start', 's', 'crewx', 'constructor', '__proto__', 'toString', '', 5, {}, null]), key: junk() };
    if (kind === 'wrongway') {
      // Well made, but only the other side may send it.
      if (role === 'host') return any([{ t: 'crewcfg', rev: 999, format: 'level', venue: 'rio', host: 'a', guest: 'b', print: 'p' }, { t: 'crewstart', key: s.key, seeds: [1, 2, 3, 4, 5, 6, 7, 8] }, { t: 'crewend', key: s.key }]);
      return { t: 'crewready', on: true, key: 'somebody' };
    }
    return any([null, undefined, 3, 'crewoff', [], true]);
  };
  let made = 0;
  for (const [stage, build] of Object.entries(STAGES)) {
    for (const role of ['host', 'guest']) {
      const w = build();
      for (let i = 0; i < 80; i++) {
        const msg = make(w, role);
        const before = J(w[role].state());
        const queued = w.queue.length;
        const changes = w.changes[role];
        let threw = '';
        try {
          w[role].hear(msg);
        } catch (e) {
          threw = e.stack;
        }
        made++;
        ok(!threw, stage + ' ' + role + ': threw', [msg, threw]);
        ok(J(w[role].state()) === before && w.queue.length === queued && w.changes[role] === changes && !w.refused.length, stage + ' ' + role + ': something happened', msg);
      }
      // And the two still get on as before.
      if (!w.queue.length && w.h().phase === 'pick') w.sit();
      w.run();
      if (w.h().phase === 'wait') w.sit();
      if (w.h().phase === 'agree') w.both();
      eq([w.h().phase, w.g().phase], ['match', 'match'], stage + ' ' + role + ': still plays');
    }
  }
  ok(made >= 600, 'made-up messages', made);
  for (const role of ['host', 'guest']) {
    const w = table();
    for (const msg of [null, 3, 'x', [], {}, { t: 'hello' }, { t: 'constructor' }, { t: ['crew'] }]) ok(w[role].hear(msg) === false, 'not ours', msg);
    for (const t of ['crew', 'crewbad', 'crewcfg', 'crewready', 'crewgo', 'crewstart', 'crewend']) ok(w[role].hear({ t }) === true, 'ours', t);
  }

  // A start that nobody agreed to.
  for (const msg of [{ t: 'crewstart', key: 'nobody', seeds: [1, 2, 3, 4, 5, 6, 7, 8] }, { t: 'crewstart' }, { t: 'crewstart', key: {} }, { t: 'crewstart', key: '' }]) {
    const w = table().sit();
    w.guest.hear(msg);
    eq([w.refused, w.g().phase, w.seen.begins.guest.length], [['guest'], 'closed', 0], 'a start out of nowhere');
  }
  for (const seeds of [undefined, null, [1], 'abcdefgh', [1, 2, 3, 4, 5, 6, 7, null], { length: 8 }]) {
    const w = table().sit();
    w.host.ready(true);
    w.run();
    w.guest.ready(true);
    w.edit = (msg) => (msg.t === 'crewstart' ? Object.assign(msg, { seeds }) : msg);
    w.run();
    eq([w.refused, w.seen.begins.guest.length], [['guest'], 0], 'bad seeds ' + J(seeds));
  }
  // A start for an agreement that the host has since replaced.
  {
    const w = table().sit();
    w.host.ready(true);
    w.run();
    w.guest.ready(true);
    w.to('host');
    w.to('guest'); // the guest has answered
    const key = w.g().key;
    w.queue.length = 0;
    w.host.ready(false);
    w.host.set({ venue: FS.VENUE_ORDER[1] });
    w.run();
    w.guest.hear({ t: 'crewstart', key, seeds: [1, 2, 3, 4, 5, 6, 7, 8] });
    eq([w.refused, w.seen.begins.guest.length], [['guest'], 0], 'a start for a replaced agreement');
  }
  // Said twice.
  const w = table();
  w.host.bring(crew('barcelona'));
  w.guest.bring(crew('madrid'));
  const twice = () => {
    while (w.queue.length) {
      const q = w.queue[0];
      w.step();
      w[q.to].hear(JSON.parse(q.text));
    }
  };
  twice();
  w.host.ready(true);
  twice();
  w.guest.ready(true);
  twice();
  eq([w.h().phase, w.g().phase, w.refused], ['match', 'match', []], 'everything twice');
  w.host.end({});
  twice();
  agreeing(w, 'everything twice');
}

// ---------------------------------------------------------------- at random
{
  const CREWS = ['barcelona', 'madrid', 'mirror', 'fresh', 'maxed', 'classic', 'classictwo'].map(crew);
  // One crew each that the other side cannot use.
  const CANNOT = { guest: codeOf(crew('home')), host: codeOf(crew('classictwo')) };
  const BRING = CREWS.concat([crew('home')]);
  let at = '';
  FS.CrewCode.decode = (text) => (at && text === CANNOT[at] ? { ok: false, why: 'rules' } : realDecode(text));
  // Decoding and printing the same few crews over and over says nothing new.
  const slow = FS.CrewCode.decode;
  const memo = new Map();
  FS.CrewCode.decode = (text) => {
    const k = at + ' ' + text;
    if (!memo.has(k)) memo.set(k, J(slow(text)));
    return JSON.parse(memo.get(k));
  };
  const prints = new Map();
  FS.LiveMatch.print = (setup) => {
    const k = J(setup);
    if (!prints.has(k)) prints.set(k, realPrint(setup));
    return prints.get(k);
  };

  const t0 = Date.now();
  let actions = 0;
  let matches = 0;
  const reached = {};
  for (let run = 0; run < 500 && bad < 30; run++) {
    seed = 1000 + run;
    const w = table();
    const what = 'random run ' + run;
    const patient = run % 2 === 0; // half the runs press Ready far more than anything else
    const deliver = (role) => {
      at = role;
      const more = w.to(role);
      at = '';
      return more;
    };
    const drain = () => {
      for (let i = 0; i < 200 && w.queue.length; i++) deliver(w.queue[0].to);
    };
    for (let step = 0; step < 120 && bad < 30; step++) {
      const role = any(['host', 'guest']);
      const s = w[role];
      const before = J(s.state());
      const changes = w.changes[role];
      const dice = rand(100);
      let did = 'deliver';
      let acted = role;
      if (dice < 46) {
        if (!deliver(role)) acted = '';
      } else if (dice < (patient ? 80 : 62)) {
        did = 'ready';
        const st = s.state();
        const on = rand(patient ? 6 : 3) > 0;
        const did2 = s.ready(on);
        ok(did2 === (st.phase === 'going' ? !on : st.phase === 'agree' && st.may.ready), what + ': ready answered ' + did2, [st.phase, on]);
      } else if (dice < (patient ? 85 : 76)) {
        did = 'bring';
        const st = s.state();
        ok(s.bring(any(BRING)) === st.may.bring, what + ': bring');
      } else if (dice < (patient ? 87 : 81)) {
        did = 'take';
        const st = s.state();
        ok(s.take() === (st.may.bring && !!st.you), what + ': take');
      } else if (dice < (patient ? 93 : 92)) {
        did = 'set';
        s.set(any([{ format: 'trained' }, { format: 'level' }, { venue: any(FS.VENUE_ORDER) }, { format: any(LA.FORMATS), venue: any(FS.VENUE_ORDER) }, { venue: 'constructor' }]));
      } else {
        did = 'end';
        acted = 'host';
        if (w.h().phase === 'match') w.host.end({ score: [step, 0] });
        else if (rand(5) === 0) w.seen.failHost = !w.seen.failHost;
      }
      actions++;
      if (acted === role) ok((J(s.state()) !== before) === (w.changes[role] > changes), what + ': changed() on ' + did);
      const h = w.h();
      const g = w.g();
      reached[h.phase + ' ' + g.phase] = 1;
      for (const st of [h, g]) {
        ok(!st.ready.you || st.phase === 'agree' || st.phase === 'going', what + ': ready while ' + st.phase);
        ok((st.phase !== 'going' && st.phase !== 'match') || st.key !== '', what + ': no key');
        ok(st.phase !== 'going' || st.ready.you || !st.ready.them, what + ': going without me');
      }
      const begun = w.seen.begins;
      ok(begun.guest.length <= begun.host.length && begun.guest.every((q, i) => q === begun.host[i]), what + ': two different matches after ' + did);
      ok(!w.refused.length, what + ': refused after ' + did);
      if (!w.queue.length) agreeing(w, what + ' step ' + step);
      else if (rand(20) === 0) {
        drain();
        agreeing(w, what + ' drained at ' + step);
      }
    }
    // Never stuck: from wherever it is, two good crews get to a match.
    w.seen.failHost = false;
    drain();
    if (w.h().phase === 'match') w.host.end({});
    drain();
    w.host.bring(CREWS[0]);
    w.guest.bring(CREWS[1]);
    drain();
    w.host.ready(true);
    w.guest.ready(true);
    drain();
    eq([w.h().phase, w.g().phase], ['match', 'match'], what + ': could not get to a match at the end');
    agreeing(w, what + ' at the end');
    matches += w.seen.begins.host.length;
  }
  FS.CrewCode.decode = realDecode;
  FS.LiveMatch.print = realPrint;
  ok(actions >= 5000, 'random actions', actions);
  ok(matches >= 300, 'random matches', matches);
  console.log('  random: ' + actions + ' actions, ' + matches + ' matches, phase pairs seen ' + Object.keys(reached).sort().join(', ') + ', ' + Math.round((Date.now() - t0) / 1000) + ' s');
}

if (bad) {
  console.log(bad + ' of ' + count + ' checks failed');
  process.exit(1);
}
console.log('OK liveagree: ' + count + ' checks');
