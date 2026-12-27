'use strict';
// Nothing earned goes missing, appears twice or appears unearned: whole careers through
// the real engine, checked after every step. docs/legends/wave-4b-compatibility.md
//   node tools/compat-progress.js                  everything below, a few at a time
//   node tools/compat-progress.js rookie brazil 3  one: rules, home, seed (about a minute)
//   node tools/compat-progress.js old 1            the careers of the old saves, played on: a sixth
const path = require('path');
const { spawn } = require('child_process');
const P = require('./compat-progress-kit.js');
const K = require('./compatkit.js');

const JOBS = [['rookie', 'brazil', 1], ['rookie', 'barcelona', 2], ['rookie', 'mine', 5], ['classic', 'argentina', 3], ['classic', 'madrid', 4], ['rookie', 'milan', 7]];
const AT_ONCE = 3;
const OLD_STEPS = 40; // how far each old career is played on
const SHARES = 6; // the old saves in so many runs, about a minute each
const STEPS = Number(process.env.STEPS) || 260;

if (process.argv.length < 3) {
  const ALL = JOBS.concat(Array.from({ length: SHARES }, (_, i) => ['old', i + 1]));
  let next = 0;
  let failed = 0;
  const one = async () => {
    while (next < ALL.length) {
      const job = ALL[next++].map(String);
      await new Promise((res) => {
        let out = '';
        const p = spawn(process.execPath, [__filename].concat(job), { stdio: ['ignore', 'pipe', 'pipe'] });
        p.stdout.on('data', (d) => (out += d));
        p.stderr.on('data', (d) => (out += d));
        p.on('close', (code) => {
          if (code) failed++;
          process.stdout.write('\n== ' + job.join(' ') + (code ? ' (FAILED)' : '') + '\n' + out);
          res();
        });
      });
    }
  };
  Promise.all(Array.from({ length: AT_ONCE }, one)).then(() => {
    console.log('\n' + (failed ? failed + ' career(s) failed' : 'all ' + ALL.length + ' runs kept everything'));
    process.exitCode = failed ? 1 : 0;
  });
  return;
}

const older = process.argv[2] === 'old';
let [slot, home, seed] = [process.argv[2], process.argv[3] || 'brazil', Number(process.argv[4]) || 1];
const share = older ? Number(process.argv[3]) || 0 : 0; // 0: all of them
const origin = home === 'mine' ? { custom: { name: 'Ñandú Fútbol Club', crew: 'Los Ñoquis', kit: 0, rival: 'Ürsinos 🐻', rivalCrew: 'Œuvre', rivalKit: 1 } } : home;

let bad = 0;
const found = new Map(); // what went wrong: [times, the first of them]
function ok(what, yes, more) {
  if (yes) return;
  bad++;
  if (!found.has(what)) found.set(what, [1, more]);
  else found.get(what)[0]++;
}
const J = JSON.stringify;
const list = (a) => a || [];
const keys = (o) => Object.keys(o || {});
const members = (s) => ['captain', s.team.gk].concat(s.team.out, s.team.bench);
const theirs = (s) => [s.rival.gk].concat(s.rival.out, s.rival.bench);
const unique = (a) => new Set(a).size === a.length;
const superset = (now, was) => was.every((k) => now.includes(k));

// What may only ever grow, over one step.
function grows(a, b, step, where) {
  const what = step.what.split(' ')[0];
  ok('a reward key was forgotten', superset(b.claimed, a.claimed), where);
  ok('a reward key is there twice', unique(b.claimed), where);
  for (const k of keys(a.people)) {
    const x = a.people[k];
    const y = b.people[k];
    ok('a person was forgotten', !!y, [where, k]);
    if (!y) continue;
    // A new captain's choices are judged again: the level and everything done stay.
    ok('XP went down', y.xp >= x.xp, [where, k, x.xp, y.xp]);
    for (const q of keys(x.st)) ok('a number on a player went down', (y.st || {})[q] >= x.st[q], [where, k, q]);
    ok('a trophy left a player', superset(list(y.cups), list(x.cups)), [where, k]);
    ok('a moment left a player', superset(list(y.marks).map((m) => m.k), list(x.marks).map((m) => m.k)), [where, k]);
    const mine = list(x.picks).map((q) => q.l + q.id);
    const now = list(y.picks).map((q) => q.l + q.id);
    const may = step.what === 'retrain' || what === 'retrain' || (k === 'captain' && what === 'captain');
    if (!may) ok('a training choice was lost', superset(now, mine), [where, k, mine, now]);
    ok('a level was trained twice', unique(list(y.picks).filter((q) => q.l).map((q) => q.l)), [where, k]);
  }
  ok('a badge was lost', superset(b.badges.map((q) => q.id), a.badges.map((q) => q.id)), where);
  ok('a badge is there twice', unique(b.badges.map((q) => q.id)), where);
  ok('a captain who was won is gone', superset(list(b.captains).map((q) => q.id), list(a.captains).map((q) => q.id)), where);
  ok('a captain who was won is there twice', unique(list(b.captains).map((q) => q.id)), where);
  for (const ch of keys(a.chapters)) {
    const x = a.chapters[ch];
    const y = b.chapters[ch];
    ok('a chapter was forgotten', !!y && (!x.cleared || y.cleared), [where, ch]);
    ok('a star of a match was lost', !!y && superset(y.goals, x.goals), [where, ch]);
    for (const f of keys(x.fx)) ok('a result was forgotten', !x.fx[f].score || (y && y.fx[f] && !!y.fx[f].score), [where, ch, f]);
  }
  ok('the record against the rival went down', b.totals.w >= a.totals.w && b.totals.l >= a.totals.l, where);
  for (const side of ['you', 'them']) {
    for (const k of keys(a.chem[side])) {
      const x = a.chem[side][k];
      const y = b.chem[side][k];
      ok('chemistry went down', !!y && ['x', 'n', 'w', 'g', 't', 'd', 'f', 'u'].every((q) => y[q] >= x[q]), [where, side, k, x, y]);
    }
  }
  if (a.powers) {
    ok('a move that was earned is gone', superset(keys(b.powers.got), keys(a.powers.got)), where);
    ok('a move that was seen is gone', superset(b.powers.seen, a.powers.seen), where);
    for (const k of keys(a.powers.use)) for (const q of ['uses', 'good', 'goals', 'assists', 'saves', 'wins', 'first', 'foil']) ok('a move forgot what it did', !a.powers.use[k][q] || (b.powers.use[k] && (q === 'first' || q === 'foil' ? !!b.powers.use[k][q] : b.powers.use[k][q] >= a.powers.use[k][q])), [where, k, q]);
    for (const k of keys(a.powers.ch)) ok('a mastery challenge went back', b.powers.ch[k] && b.powers.ch[k].n >= a.powers.ch[k].n && b.powers.ch[k].easy >= a.powers.ch[k].easy && (!a.powers.ch[k].by || b.powers.ch[k].by), [where, k]);
  }
  if (a.titles) for (const who of keys(a.titles.got)) ok('a nickname was lost', superset(keys(b.titles.got[who]), keys(a.titles.got[who])), [where, who]);
  const ids = list(b.past.miles).map((m) => m.id);
  ok('a first was told twice', unique(ids), where);
  const cups = keys(a.past.cups);
  ok('a trophy left the memories', superset(keys(b.past.cups), cups), where);
  ok('the story of a captain or a deed is there twice', unique(list(b.past.deeds).map((d) => [d.k, d.k === 'champ' ? '' : d.who, d.id].join(' '))), where);
}
// The three books over all careers. A card's numbers are kept by career: [uses, good, ...].
function booksGrow(a, b, where) {
  if (a.album) {
    const lost = K.lost(a.album, b.album);
    ok('the album lost something', !lost.length, [where, lost.slice(0, 3)]);
  }
  if (a.nicknames) {
    const lost = K.lost(a.nicknames, b.nicknames);
    ok('the nickname book lost something', !lost.length, [where, lost.slice(0, 3)]);
  }
  if (!a.powers) return;
  ok('a card was marked unseen', superset(list(b.powers.looked), list(a.powers.looked)), where);
  for (const [id, x] of Object.entries(a.powers.entries)) {
    const y = b.powers.entries[id];
    ok('the Power Album lost a card', !!y && ['got', 'first', 'foil'].every((k) => !x[k] || y[k]), [where, id]);
    for (const [who, row] of Object.entries(x.by || {})) ok('the Power Album forgot what a career did', !!y && !!y.by[who] && row.every((n, i) => y.by[who][i] >= n), [where, id, who]);
  }
}

// Nobody is in two places.
function once(s, where) {
  const waiting = s.packs.filter((p) => p.how).flatMap((p) => p.offer);
  ok('a star is in two places', unique(members(s).slice(1).concat(theirs(s), waiting)), [where, members(s), theirs(s), waiting]);
  ok('two packs share a number', unique(s.packs.map((p) => p.id)), where);
}
// What one finished match was worth is what arrived, and nobody else got anything.
function paid(a, b, step, where) {
  const gains = step.out.gains;
  const four = gains.map((g) => g.card.key);
  const comfort = (step.out.rewards || []).some((r) => r && r.text === 'Nobody left to offer: XP for the crew');
  for (const k of keys(b.people)) {
    const was = (a.people[k] || {}).xp;
    if (was === undefined) continue; // signed tonight
    const g = gains.find((q) => q.card.key === k);
    if (!comfort) ok('XP arrived that no match paid', b.people[k].xp - was === (g ? g.gained : 0), [where, k, b.people[k].xp - was, g && g.gained]);
    ok('a match was counted for the wrong player', (b.people[k].st || {}).games - (a.people[k].st || {}).games === (four.includes(k) ? 1 : 0), [where, k]);
  }
  if (step.out.replay) {
    ok('a replay moved the rivalry, the trophies or the chemistry', J([a.totals, a.badges, a.chem, a.wins, a.meetings]) === J([b.totals, b.badges, b.chem, b.wins, b.meetings]), where);
  }
}

// Every screen there is to read, read.
function look(run) {
  const c = run.c();
  const v = c.view();
  if (!v) return;
  c.passport();
  c.rivalry();
  c.missions();
  c.album();
  c.powerAlbum();
  c.powerData();
  c.albumData();
  c.titleData();
  c.emblems();
  c.friends();
  c.grown();
  c.chem.view();
  c.chem.news();
  for (const q of [v.team.captain, v.team.gk].concat(v.team.out, v.team.bench)) {
    c.profile(q.key);
    c.powers(q.key);
    c.titles(q.key);
    c.choice(q.key);
    const p = c.powers(q.key);
    if (p) c.tryMove(q.key, p.moves[p.moves.length - 1].id);
  }
  for (const ch of v.chapters) if (ch.own) c.own.view(ch.id);
  run.FS.CrewCareer.list(run.w.localStorage);
}

// The store opened afresh, and written again with nothing changed in it: the very same
// things must be there. Loading may neither lose nor make up anything.
function again(run, where) {
  const copy = Object.assign({}, run.store);
  const g = K.device(copy);
  const c = g.open(slot);
  ok('a reload could not read the career', c.how === 'ok', [where, c.how]);
  ok('opening it again changed storage', J(copy) === J(run.store), where);
  const v = c.view();
  const lineup = c.lineup({ gk: v.team.gk.id, out: v.team.out.map((q) => q.id) });
  ok('the same line-up could not be saved', lineup, where);
  const a = K.ledger(run.store);
  const b = K.ledger(copy);
  const lost = K.lost(a, b);
  const gained = K.gained(a, b);
  ok('a save after a reload lost something', !lost.length, [where, lost.slice(0, 4)]);
  ok('a save after a reload made something up', !gained.length, [where, gained.slice(0, 4)]);
}

const order = [];
// Every step of a run, checked.
function watch(one, steps) {
  let prev = one.raw();
  let books = K.ledger(one.store);
  one.play({
    steps,
    after(step) {
      const where = one.steps + ' ' + step.what;
      const now = one.raw();
      grows(prev, now, step, where);
      once(now, where);
      const ledger = K.ledger(one.store);
      booksGrow(books, ledger, where);
      books = ledger;
      if (/^(train|retrain|equip|nickname|captain|lineup|travel|emblem|manners|scouting|stake|lead|theme)\b/.test(step.what)) {
        const earned = (s) => J([Object.keys(s.people).map((k) => [k, s.people[k].xp, s.people[k].st, s.people[k].cups]), s.claimed, s.badges, s.totals, s.chapters, s.wins]);
        ok('something was earned by a choice that pays nothing', earned(prev) === earned(now) || /^theme/.test(step.what), where);
      }
      if (step.result) {
        paid(prev, now, step, where);
        const held = J(one.store);
        ok('the same result counted twice', step.again() === null, where);
        one.reload();
        ok('the same result counted after a reload', step.again() === null, where);
        ok('a result handed in again changed storage', J(one.store) === held, where);
      } else if (step.abandoned) {
        const x = K.parse(step.begun);
        const y = now;
        for (const s of [x, y]) delete s.rev, delete s.seq;
        ok('an abandoned match changed the career', J(x) === J(y), [where, K.lost(x, y).slice(0, 4), K.gained(x, y).slice(0, 4)]);
      }
      if (one.steps % 11 === 0) {
        const held = J(one.store);
        look(one);
        // Looking may tidy rev, never what is there.
        ok('looking at the screens changed storage', J(one.store) === held, where);
        again(one, where);
      }
      prev = one.raw();
      for (const k of keys(prev.chapters)) if (prev.chapters[k].cleared && !order.includes(k)) order.push(k);
    },
  });
}

if (older) {
  // Every old save with a career in it, loaded by today's game and played on.
  let matches = 0;
  let careers = 0;
  let at = 0;
  for (const name of K.names()) {
    for (const rules of ['classic', 'rookie']) {
      const q = K.get(name);
      const has = q.store[K.KEYS[rules]] || (rules === 'classic' && q.store[K.KEYS.v1]);
      if (!has || (++at % SHARES !== share % SHARES && share)) continue;
      careers++;
      slot = rules;
      const run = P.career({ seed: at, slot, store: q.store });
      // A version 1 career is written in today's shape by the first thing done with it.
      const v = run.c().view();
      run.c().lineup({ gk: v.team.gk.id, out: v.team.out.map((x) => x.id) });
      const lost = K.lost(K.ledger(K.get(name).store), K.ledger(q.store), /^\w+\.(what|offers|signed|cleared|won)/);
      ok('loading an old save lost something', !lost.length, [name, rules, lost.slice(0, 4)]);
      watch(run, OLD_STEPS);
      again(run, name);
      matches += run.finishes;
    }
  }
  console.log('  ' + careers + ' old careers played on, ' + matches + ' matches counted');
} else {
  const one = P.career({ seed, slot, origin, store: {} }).start();
  watch(one, STEPS);
  // The same career, reloaded before every step.
  const two = P.career({ seed, slot, origin, reload: true, store: {} }).start();
  two.play({ steps: STEPS });
  // The order of the keys is nothing anybody earned.
  const canon = (t) => {
    const o = t === undefined ? null : K.parse(t);
    return o ? J(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v).sort().reduce((q, n) => ((q[n] = v[n]), q), {}) : v)) : t;
  };
  const differs = keys(Object.assign({}, one.store, two.store)).filter((k) => canon(one.store[k]) !== canon(two.store[k]));
  ok('a career reloaded before every step ended differently', !differs.length, differs.map((k) => [k, K.lost(K.parse(one.store[k]), K.parse(two.store[k])).slice(0, 3), K.gained(K.parse(one.store[k]), K.parse(two.store[k])).slice(0, 3)]));

  const s = one.raw();
  // So that none of this passes for want of anything to check.
  const got = keys((s.powers || {}).got).length;
  const named = Object.values((s.titles || {}).got || {}).reduce((n, o) => n + keys(o).length, 0);
  const foils = Object.values((s.powers || {}).use || {}).filter((u) => u.foil).length;
  if (slot === 'rookie') {
    ok('no move was earned, or no nickname, so nothing was checked', got && named, [got, named]);
    console.log('  earned: ' + got + ' moves, ' + foils + ' foils, ' + named + ' nicknames');
  }
  console.log('  ' + one.finishes + ' matches counted, won in order: ' + (order.join(' ') || 'nothing') + ', ' + s.claimed.length + ' rewards, ' + (members(s).length - 1) + ' in the crew; steps: ' + J(one.seen));
}
for (const [what, [n, more]] of found) console.log('  FAIL  ' + what + ' (' + n + '×): ' + J(more).slice(0, 600));
if (!bad) console.log('  ok    ' + (older ? 'every old career kept everything, once' : slot + ' ' + home + ' ' + seed + ': everything kept, once, through ' + STEPS + ' steps and a reload before each'));
process.exitCode = bad ? 1 : 0;
