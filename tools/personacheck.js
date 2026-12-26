'use strict';
// Headless check of Wave 3B, part A: js/persona.js, js/personaart.js, js/personafx.js and
// js/personapick.js.
// 1. Everybody has words for everything.  2. The words are fit for a child.  3. No line
// twice running, and the same request has the same answer.  4. Gestures.  5. The brief's
// reactions happen in a match.  6. Whole seeded matches play out the same with and without
// all of it.  7. The picker.
//   node tools/personacheck.js
const vm = require('vm');
const game = require('./headless.js');
const K = require('./w3kit.js');
const B = require('./w3bfixture.js');

let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 60) console.log('  FAIL ' + what);
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};

const errors = [];
const quiet = { log() {}, warn() {}, error: (...a) => errors.push(a.join(' ')) };
const w = game({ console: quiet });
const FS = w.FS;
const P = FS.Persona;

const star = (id) => FS.STARS.find((s) => s.id === id);
const captain = (voice, cel) => ({ id: 'legend', legend: true, n: 'Test', num: 9, skin: 1, hair: 'short', show: voice || cel ? { voice, cel } : undefined });
const VOICES = FS.Legends.VOICES;
const PEOPLE = FS.STARS.map((s) => [s.id, s]).concat(VOICES.map((v) => [v, captain(v)]), [['neutral', captain()]]);
const LONGEST = FS.STARS.map((s) => s.n).sort((a, b) => b.length - a.length)[0];
const dashes = /[‒-―]| -|- |--|-/;

// ---------------------------------------------------------------- 1 and 2: words
same(P.VOICES.map((v) => v.id), Array.from(VOICES), 'the six, in order');
ok(FS.STARS.length === 22, '22 stars');
function checkList(who, look, moment, move) {
  const q = P.pool(look, moment, move);
  ok(!!q && q.list.length >= 2, who + ' ' + moment + ' ' + (move || '') + ': two lines at least');
  if (!q) return;
  for (const [full, without] of q.list) {
    const needs = /\{(to|foe)\}/.test(full);
    ok(!needs || !!without, who + ': no line without the name for "' + full + '"');
    for (const line of [full.replace(/\{(to|foe)\}/g, LONGEST), without].filter(Boolean)) {
      // Too long with the longest name in: the other one is said instead.
      if (!without || line === without) ok(line.length <= P.MAX, who + ' ' + moment + ': too long, ' + line.length + ' "' + line + '"');
      ok(!FS.Words.bad(line.replace(LONGEST, 'Sam')), who + ': word "' + line + '"');
      ok(!dashes.test(line), who + ': a dash in "' + line + '"');
      ok(!/[{}~|*]/.test(line), who + ': a mark left in "' + line + '"');
    }
  }
}
for (const [who, look] of PEOPLE) for (const moment of P.MOMENTS) checkList(who, look, moment);
for (const move of P.MOVES) {
  const q = FS.MoveList.get(move);
  ok(!!q, 'no such move: ' + move);
  if (q) for (const moment of P.MOMENTS) if ((P.pool(star(q.star), moment, move) || {}).move) checkList(move, star(q.star), moment, move);
}
for (const [who, look] of PEOPLE) {
  for (const moment of P.MOMENTS) {
    for (const o of [undefined, {}, { to: LONGEST, foe: LONGEST }, { to: 'Becks', foe: 'Dibu', id: 'becks.corner' }]) {
      const c = P.cue(look, moment, 'n' + moment, o);
      ok(!!c && typeof c.line === 'string' && c.line.length > 0 && c.line.length <= P.MAX && !/[{}~]/.test(c.line), who + ' ' + moment + ': ' + (c && c.line));
      ok(!!c && (c.pose === 'cheer' || !!FS.PersonaArt.POSES[c.pose]) && P.STYLES.includes(c.style), who + ' ' + moment + ': pose and style');
    }
  }
}
section('22 stars, six voices and neutral have short, kind words for every moment');

// The brief's own reactions.
const brief = [
  ['becks', 'assist', 'becks.corner', 'I knew you’d be there!', 'point'],
  ['loco', 'save', 'loco.pinball', 'Good pass, wall!', 'tap'],
  ['chipi', 'special', 'chipi.triple', 'Which one of us scored?', 'bow'],
  ['oscar', 'special', 'oscar.zilla', 'Sorry! I forget how big I get.', 'sheepish'],
  ['tarzan', 'stop', undefined, 'Nobody touches my crew!', 'roar'],
  ['magic', 'special', 'magic.magic', 'A magician never explains.', 'tiphat'],
];
for (const [id, moment, move, line, pose] of brief) {
  const c = game({ console: quiet }).FS.Persona.cue(star(id), moment, 'any', { move });
  same([c.line, c.pose], [line, pose], 'the brief, ' + id);
}
section('the reactions of the brief, each tied to its own move');

// ---------------------------------------------------------------- 3: rotation
{
  const rng = K.seeded(5);
  for (const [who, look] of PEOPLE) {
    let last = '';
    for (let i = 0; i < 150; i++) {
      const moment = P.MOMENTS[Math.floor(rng() * (i % 3 ? 4 : P.MOMENTS.length))];
      const c = P.cue(look, moment, 'r' + i, {});
      ok(c.line !== last, who + ': twice running "' + c.line + '"');
      same(P.cue(look, moment, 'r' + i, {}), c, who + ': the same request');
      last = c.line;
    }
  }
  const run = () => {
    const Q = game({ console: quiet }).FS.Persona;
    const out = [];
    for (const [, look] of PEOPLE) for (let i = 0; i < 12; i++) out.push(Q.cue(look, P.MOMENTS[i % 5], 'attempt' + i, { to: 'Becks' }).line);
    return out;
  };
  same(run(), run(), 'two pages, the same words');
  ok(new Set(run()).size > 100, 'the lines rotate');
}
section('no line twice running, and the same request has the same answer');

// ---------------------------------------------------------------- 4: gestures
function limbs(W, what) {
  const POSES = W.FS.PersonaArt.POSES;
  for (const id of Object.keys(POSES)) {
    for (const style of P.STYLES) {
      for (let i = 0; i < 40; i++) {
        const q = POSES[id]({ t: i * 0.137, seed: i % 3, style, look: {} });
        const all = [].concat(q.fa, q.fb, q.ha, q.hb, q.lean, q.bob);
        ok(all.length === 10 && all.every(Number.isFinite), what + ' ' + id + ': ' + JSON.stringify(q));
        ok(Math.abs(q.ha[0]) < 45 && Math.abs(q.hb[0]) < 45 && q.ha[1] > -105 && q.hb[1] > -105 && Math.abs(q.lean) < 0.8, what + ' ' + id + ': out of joint');
      }
    }
  }
  return Object.keys(POSES).length;
}
ok(limbs(w, 'pose') >= 12, 'twelve gestures at least');
{
  const calm = game({ console: quiet });
  calm.matchMedia = () => ({ matches: true, addEventListener() {} });
  limbs(calm, 'calm');
  for (const id of Object.keys(calm.FS.PersonaArt.POSES)) {
    same(calm.FS.PersonaArt.POSES[id]({ t: 0.2, style: 'wild' }), calm.FS.PersonaArt.POSES[id]({ t: 7.9, style: 'wild' }), id + ': one still picture');
  }
}
{
  const signs = FS.STARS.map((s) => P.of(s).sign);
  ok(new Set(signs).size === 22, 'a signature gesture for each star: ' + new Set(signs).size);
  for (const [who, look] of PEOPLE) {
    const me = P.of(look);
    ok([me.sign, me.cel].every((id) => id === 'cheer' || FS.PersonaArt.POSES[id]) && P.STYLES.includes(me.style) && !!me.name && !!me.text, who + ': of()');
  }
  for (const look of [null, undefined, {}, { id: 'nobody' }, captain('pirate'), captain('toString', '__proto__'), { legend: true, show: {} }, { id: 'constructor' }]) {
    const me = P.of(look);
    ok(!!me && me.id === 'neutral' && me.voice === null, 'neutral when nothing is known: ' + JSON.stringify(look));
    if (look) ok(!!P.cue(look, 'goal', 1), 'and still something to say');
  }
  ok(P.cue(null, 'goal', 1) === null && P.cue(star('becks'), 'nothing', 1) === null, 'no cue for nobody or nothing');
  same([P.of(captain('joker', 'warrior')).cel, P.of(captain('joker')).cel, P.of(captain(undefined, 'joker')).cel], ['roar', 'dance', 'dance'], 'celebrations by name');
}
section('gestures: finite limbs, a still one when asked, one signature for each star');

// ---------------------------------------------------------------- 5: in a match
function counting() {
  const seenText = [];
  const base = w.document.createElement('canvas').getContext('2d');
  const ctx = new Proxy(function () {}, {
    get(t, k) {
      if (k === 'fillText') return (s) => seenText.push(s);
      if (k === 'measureText') return (s) => ({ width: String(s).length * 11 });
      return base[k];
    },
    set: () => true,
  });
  return { ctx, seenText };
}
const matchOf = () => {
  const o = B.open(B.start('quiet'));
  o.w.console = quiet;
  const plan = o.c.begin();
  const m = o.FS.CareerMatch.start(plan, { fight: 0 });
  return { m, FS: o.FS, plan };
};
function moment(before) {
  const { m, FS: F } = matchOf();
  const who = (id) => m.players.find((p) => p.team === 0 && (id === 'captain' ? p.look.legend : p.look.id === id));
  m.phase = 'play';
  m.time = 20;
  before(m, who);
  m.time = 21;
  F.PersonaFX.draw(counting().ctx, m, F.project);
  return F.PersonaFX.saying(m);
}
{
  let u = moment((m, who) => m.credit(who('tarzan'), 'steal'));
  same([u && u.key, u && u.line], ['tarzan', 'Nobody touches my crew!'], 'Tarzán stops an attack');
  u = moment((m, who) => {
    who('loco').mv = { id: 'loco.pinball' };
    m.credit(who('loco'), 'special');
    m.credit(who('becks'), 'touch', who('loco'));
  });
  same([u && u.key, u && u.line], ['loco', 'Good pass, wall!'], 'his crew gets the pinball');
  u = moment((m, who) => {
    who('becks').mv = { id: 'becks.corner' };
    m.credit(who('becks'), 'special');
    m.credit(who('becks'), 'touch');
    m.credit(who('tarzan'), 'shot', { from: who('becks') });
    m.score[0]++;
    m.credit(who('tarzan'), 'goal', { team: 0 });
  });
  same([u && u.key, u && u.line], ['becks', 'I knew you’d be there!'], 'Becks makes the goal');
  u = moment((m, who) => {
    const p = who('tarzan');
    p.mv = { id: 'magic.magic' };
    p.look = Object.assign({}, star('magic'));
    m.credit(p, 'special');
    m.mvNote(p, 'feat:magic');
  });
  same(u && u.line, 'A magician never explains.', 'the timing trick');
  u = moment((m, who) => {
    m.credit(who('becks'), 'steal');
    m.score[1]++;
    m.credit(m.players.find((p) => p.team === 1 && p.role !== 'gk'), 'goal', { team: 1 });
  });
  ok(!u || u.team === 1, 'nobody boasts while the other side celebrates');
}
{
  const { m, FS: F, plan } = matchOf();
  const { ctx, seenText } = counting();
  F.PersonaFX.entrance(ctx, m);
  ok(m.phase === 'kickoff' && m.first && seenText.length >= 4, 'four introduced at the first countdown');
  for (const p of m.players.filter((q) => q.team === 0)) ok(seenText.includes(p.name), 'his name: ' + p.name);
  F.PersonaFX.draw(ctx, m, F.project);
  ok(F.PersonaFX.saying(m) === null, 'no bubble during the countdown');
  for (const change of [() => (m.first = false), () => (m.phase = 'play'), () => ((m.phase = 'kickoff'), (m.first = true), (m.half = 2))]) {
    seenText.length = 0;
    change();
    F.PersonaFX.entrance(ctx, m);
    ok(!seenText.length, 'the entrance is for the first countdown only');
  }
  for (const p of m.players) {
    p.state = 'celebrate';
    same(F.PersonaFX.pose(p, m), F.Persona.of(p.look).cel, 'celebrates his own way');
  }
  // A match that is nobody's career stays as it was.
  const other = new F.Match({ venue: plan.venue, teams: [0, 2], humans: [0, null], difficulty: 'normal', duration: 60 });
  const credit = other.credit;
  F.PersonaFX.start(other, {});
  F.PersonaFX.draw(ctx, other, F.project);
  F.PersonaFX.entrance(ctx, other);
  ok(other.credit === credit && F.PersonaFX.pose(other.players[0], other) === null, 'a quick match is left alone');
  F.CareerMatch.end();
}
same(errors, [], 'nothing went wrong on the way');
section('in a match: the brief’s moments, the entrance, the celebrations, no quick matches');

// ---------------------------------------------------------------- 6: the same match either way
function career(seed, on) {
  const said = [];
  let calls = 0;
  let entrances = 0;
  const g = K.open({ seed, console: quiet });
  const dice = g.dice;
  g.dice = (n) => {
    dice(n);
    const M = vm.runInContext('Math', g.w);
    const real = M.random;
    M.random = () => (calls++, real());
  };
  g.dice(g.seed);
  const F = g.FS;
  if (!on) F.PersonaFX = { start() {}, pose: () => null, draw() {}, entrance() {} };
  const ctx = g.w.document.createElement('canvas').getContext('2d');
  const run = K.career(g, {
    style: 'combine',
    play: () => ({
      each: (m, i) => {
        if (i % 2) return;
        F.PersonaFX.draw(ctx, m, F.project);
        F.PersonaFX.entrance(ctx, m);
        for (const p of m.players) if (p.state === 'celebrate') F.PersonaFX.pose(p, m);
        const u = on && F.PersonaFX.saying(m);
        if (on && m.phase === 'kickoff' && m.first) entrances++;
        if (u && (!said.length || said[said.length - 1].at !== u.at)) said.push(Object.assign({ match: run.log.length }, u));
      },
    }),
  });
  for (let i = 0; i < 3; i++) run.next();
  return { log: run.log, save: g.store[F.CareerSave.ROOKIE], calls, said, entrances };
}
{
  let lines = 0;
  const groups = new Set();
  for (const seed of [3, 11]) {
    const off = career(seed, false);
    const on = career(seed, true);
    ok(off.log.length === 3 && off.calls > 1000, 'three matches played');
    same(on.log, off.log, 'seed ' + seed + ': the same matches');
    ok(on.save === off.save, 'seed ' + seed + ': the same save, to the letter');
    same(on.calls, off.calls, 'seed ' + seed + ': the same dice');
    ok(on.entrances > 0, 'the entrance was drawn');
    ok(on.said.length >= 6, 'seed ' + seed + ': they talk, ' + on.said.length);
    lines += on.said.length;
    for (let i = 1; i < on.said.length; i++) {
      const [a, b] = [on.said[i - 1], on.said[i]];
      if (a.match === b.match) ok(b.at - a.at >= F_TIMES().gap - 1e-9, 'bubbles ' + (b.at - a.at).toFixed(2) + 's apart');
      ok(a.key !== b.key || a.line !== b.line, 'twice running: ' + b.line);
    }
    for (const u of on.said) groups.add(u.key === 'captain' ? 'captain' : star(u.key).pos);
  }
  ok(groups.size === 4, 'keepers, defenders, forwards and the captain all get a word: ' + Array.from(groups));
  console.log('     ' + lines + ' bubbles in six matches');
}
function F_TIMES() {
  return FS.PersonaFX.TIMES;
}
same(errors, [], 'nothing went wrong on the way');
section('seeded Rookie matches: the same result, save and dice with and without it');

// A fault in it is told once and the match goes on.
{
  const before = errors.length;
  const { m, FS: F } = matchOf();
  F.Persona.of = () => {
    throw new Error('made up');
  };
  const { ctx } = counting();
  for (let i = 0; i < 5; i++) {
    F.PersonaFX.entrance(ctx, m);
    F.PersonaFX.pose(m.players[0], m);
    m.phase = 'play';
    m.time = 30 + i * 10;
    m.credit(m.players[1], 'steal');
    F.PersonaFX.draw(ctx, m, F.project);
    m.phase = 'kickoff';
  }
  ok(errors.length === before + 1, 'told once: ' + (errors.length - before));
  F.CareerMatch.end();
}
section('a fault is logged once and breaks nothing');

// ---------------------------------------------------------------- 7: the picker
{
  const area = { x: 214, y: 96, w: 852, h: 530 };
  const picked = [];
  const at = { voice: null, cel: null, look: FS.Legends.fresh().look, kit: FS.TEAMS[0], name: 'Test', t: 1, focus: '' };
  const items = FS.PersonaPick.items(area, at, (patch) => picked.push(patch));
  same(items.map((i) => i.id), VOICES.map((v) => 'voice:' + v).concat('voice:none', VOICES.map((v) => 'cel:' + v), 'cel:none'), 'the buttons');
  items.forEach((a, i) => {
    ok(a.w >= 56 && a.h >= 56 && !!a.label && typeof a.act === 'function' && typeof a.draw === 'function', a.id + ': a button');
    ok(a.x >= area.x && a.y >= area.y && a.x + a.w <= area.x + area.w && a.y + a.h <= area.y + area.h, a.id + ': inside the area');
    for (const b of items.slice(i + 1)) ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, a.id + ' over ' + b.id);
    a.act();
  });
  same(picked.slice(0, 8), VOICES.map((v) => ({ voice: v })).concat({ voice: null }, { cel: VOICES[0] }), 'what they set');
  same(picked[picked.length - 1], { cel: null }, 'none of its own');
  same(items.filter((i) => i.sel).map((i) => i.id), ['voice:none', 'cel:none'], 'NONE is chosen at the start');
  const chosen = FS.PersonaPick.items(area, Object.assign({}, at, { voice: 'joker', cel: 'iceman' }), () => {});
  same(chosen.filter((i) => i.sel).map((i) => i.id), ['voice:joker', 'cel:iceman'], 'what is chosen is marked');
  for (const focus of [''].concat(items.map((i) => i.id), 'back')) {
    const { ctx, seenText } = counting();
    FS.PersonaPick.draw(ctx, area, Object.assign({}, at, { focus }));
    for (const it of items) it.draw(ctx, it, it.id === focus);
    ok(seenText.includes('PERSONALITY'), 'drawn with focus on ' + focus);
  }
}
same(errors.length, 1, 'no other faults');
section('the picker: big buttons inside its area, NONE always there');

console.log(bad ? bad + ' FAILED' : 'all of it works');
process.exit(bad ? 1 : 0);
