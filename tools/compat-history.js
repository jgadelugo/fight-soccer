'use strict';
// Fight Soccer — Wave 4B, history: every save of every version (tools/compatkit.js) is
// loaded by today's game, played on, saved and read again. Nothing anybody owns may go
// down, and nothing may turn up that the old save does not prove.
//   node tools/compat-history.js             all of them, three at a time (about a minute)
//   node tools/compat-history.js v30/open    only these, and what was gained on loading
const vm = require('vm');
const fs = require('fs');
const { spawn } = require('child_process');
const K = require('./compatkit.js');
const mk = require('./compatmake.js');

const J = JSON.stringify;
const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const SLOTS = ['classic', 'rookie'];
const FIVE = ['first', 'pickup', 'turbo', 'rematch', 'salsa'];
const stored = (store, slot) => K.parse(store[K.KEYS[slot]]) || (slot === 'classic' ? K.parse(store[K.KEYS.v1]) : null);

// ---------------------------------------------------------------- version 1, today's way
// The same things under other names. What is wrong, in words.
function moved(old, s) {
  const out = [];
  const no = (what, yes) => yes || out.push('v1 ' + what);
  const squad = [s.team.gk].concat(s.team.out, s.team.bench);
  no('home', s.origin === old.origin);
  no('captain', s.captain.kind === old.captain.kind && (s.captain.kind === 'ready' ? s.captain.id === old.captain.id : s.captain.legend.n === old.captain.legend.n && J(s.captain.legend.stats) === J(old.captain.legend.stats)));
  no('captain made', !old.captainDone || s.captainDone);
  no('crew', [old.team.gk].concat(old.team.out, old.team.bench).every((id) => squad.includes(id)));
  // Levels were 40 and 80 XP apart, and the third one is at 100 now.
  for (const k of Object.keys(old.xp)) no('xp of ' + k, s.people[k] && s.people[k].xp >= (old.xp[k] < 80 ? old.xp[k] : old.xp[k] + 20));
  old.results.forEach((r, i) => {
    const f = ((s.chapters.rio || {}).fx || {})[FIVE[i]];
    no('match ' + FIVE[i], f && J(f.score) === J(r.score) && f.won === r.won && J(f.pens) === J(r.pens));
  });
  no('pack waiting', !old.offer || s.packs.some((p) => J(p.offer) === J(old.offer)));
  no('signing', !old.signing || (s.signing && s.signing.you === old.signing.you));
  no('Rio won', old.results.length < 5 || s.chapters.rio.cleared);
  return out;
}

// ---------------------------------------------------------------- is it proven?
// Whether the old save shows that this had happened.
function happened(s, what) {
  const sum = (k) => Object.values(s.people || {}).reduce((n, p) => n + ((p.st || {})[k] || 0), 0);
  const matches = Object.values(s.chapters || {}).flatMap((c) => Object.values(c.fx || {})).concat(s.meetings || []).filter((q) => q.score);
  const won = sum('wins') > 0 || matches.some((q) => q.won);
  const proof = {
    win: won,
    goal: won || sum('goals') > 0 || matches.some((q) => q.score[0] > 0),
    clean: sum('clean') > 0 || matches.some((q) => q.won && !q.score[1]),
    derby: (s.totals || {}).w > 0 || (s.meetings || []).some((q) => q.won),
    trophy: (s.badges || []).length > 0,
    boss: Object.values(s.chapters || {}).some((c) => c.cleared),
  };
  return !!proof[what];
}

// Everything that may be new after only loading, each against the old save itself.
// before: the old store. after: the store once today's game has written it.
function unproven(before, after, FS) {
  const G = FS.CareerGrowth;
  const out = [];
  const a = K.ledger(before);
  const b = K.ledger(after);
  const star = (id) => FS.STARS.find((q) => q.id === id);
  for (const slot of ['classic', 'rookie', 'aside']) {
    const x = a[slot];
    const y = b[slot];
    if (!x) {
      if (y) out.push(slot + ' is new');
      continue;
    }
    const s = stored(after, slot === 'aside' ? 'aside' : slot);
    const old = stored(before, slot === 'aside' ? 'aside' : slot);
    if (x.what === 'v1') continue; // moved() speaks for it
    for (const t of K.gained(x, y)) {
      // Chemistry, from before it was kept: the four who start, by matches played together.
      let m = t.match(/^bonds\.(.+) is new: (\d+)$/);
      if (m) {
        const games = m[1].split('|').map((k) => (((old.people || {})[k] || {}).st || {}).games || 0);
        if (+m[2] <= Math.min(30, 2 * Math.min(...games))) continue;
      }
      // Firsts that had happened before they were told as news: never news again.
      m = t.match(/^miles has more: "(\w+)"$/);
      if (m && (s.past.miles || []).some((q) => q.id === m[1] && q.o === 1) && happened(old, m[1])) continue;
      // Moves: what their level opens.
      if (/^moves has more: /.test(t)) {
        const ids = Object.keys(((s.powers || {}).got) || {});
        const level = (id) => {
          const key = id.split('.')[0] === 'c' ? 'captain' : id.split('.')[0];
          return G.levelOf(((old.people || {})[key] || {}).xp || 0).level;
        };
        if (ids.every((id) => level(id) >= (id.endsWith('.evo') ? FS.MoveList.EVO_LEVEL : FS.MoveList.get(id).slot))) continue;
      }
      if (/^nicknames has more: /.test(t)) continue; // checked one by one below
      out.push(slot + ' ' + t);
    }
    // Nicknames, from before there were any: only from numbers the save holds.
    if (!old.titles && s && s.titles) {
      for (const who of Object.keys(s.titles.got)) {
        const key = who.startsWith('r:') || who.startsWith('l:') ? 'captain' : who;
        const p = (old.people || {})[key] || {};
        const st = p.st || {};
        const rw = ((((old.past || {}).people || {})[key]) || {}).rw || 0;
        const foils = Object.keys(((old.powers || {}).use) || {}).filter((id) => id.split('.')[0] === (key === 'captain' ? 'c' : key) && old.powers.use[id].foil).length;
        const proof = {
          goals: st.goals >= 50, street: st.fights >= 25, maestro: st.assists >= 100, clean: !!star(key) && star(key).pos === 'gk' && st.clean >= 20,
          rival: rw >= 5, immortal: ['rio', 'bue', 'par', 'tour'].every((c) => (p.cups || []).includes(c)), myth: foils >= (key === 'captain' ? 4 : 5),
        };
        for (const id of Object.keys(s.titles.got[who])) if (!proof[id]) out.push(slot + ' nickname ' + who + ' ' + id + ' is not proven');
      }
    }
  }
  // The albums only hold what a career here holds.
  const careers = ['classic', 'rookie', 'aside'].map((slot) => stored(after, slot)).filter(Boolean);
  const crews = careers.flatMap((s) => [s.team.gk].concat(s.team.out, s.team.bench));
  for (const id of Object.keys((b.album || {}).stars || {})) if (!((a.album || {}).stars || {})[id] && !crews.includes(id)) out.push('album: ' + id);
  for (const id of Object.keys((b.album || {}).cups || {})) if (!((a.album || {}).cups || {})[id] && !careers.some((s) => (s.badges || []).some((q) => q.id === id))) out.push('album cup: ' + id);
  for (const id of Object.keys((b.powers || {}).entries || {})) {
    const e = b.powers.entries[id];
    if (!((a.powers || {}).entries || {})[id] && e.got && !careers.some((s) => ((s.powers || {}).got || {})[id])) out.push('power album: ' + id);
  }
  for (const who of Object.keys((b.nicknames || {}).people || {})) {
    for (const t of Object.keys(b.nicknames.people[who])) if (!(((a.nicknames || {}).people || {})[who] || {})[t] && !careers.some((s) => (((s.titles || {}).got || {})[who] || {})[t])) out.push('nickname book: ' + who + ' ' + t);
  }
  for (const k of ['shelf', 'practice']) for (const t of K.gained(a[k], b[k])) out.push(k + ' ' + t);
  return out;
}

// ---------------------------------------------------------------- one device
const slotsOf = (store) => SLOTS.filter((slot) => stored(store, slot));
// A change that changes nothing, so the career is written as today's game keeps it.
const rewrite = (c) => {
  const t = c.view().team;
  return c.lineup({ gk: t.gk.id, out: t.out.map((q) => q.id) });
};
// What playing on may take off a list: cards are opened, matches move a chapter on, the
// bench lets somebody go, a count of tries starts again, a challenge is answered.
// Making the captain is done once: only the other way round would be a loss.
const SPENT = /^(classic|rookie|aside)\.(packs|states|chapter|crew|tries|equipped|worn)\b|captainDone: false became true/;
// K.lost takes a list apart item by item, so a counter that went up inside a Power Album
// row reads as one gone. Here the rows are compared number by number. The history keeps the
// newest 40 matches, each person twelve marks, and of the records (a hat-trick, saving
// everything) the first and the best, so those may turn over.
function went(was, now, after) {
  const out = K.lost(was, now, SPENT).filter((t) => {
    const slot = t.split('.')[0];
    const s = SLOTS.includes(slot) && stored(after, slot);
    if (s && /\.memories lost /.test(t)) return now[slot].memories.length + (s.past.matches || []).filter((m) => m.o).length < 40;
    const who = t.match(/\.marks\.([\w-]+) lost /);
    const kind = who && (t.match(/lost "(saves|hat):/) || [])[1];
    if (kind && now[slot].marks[who[1]].some((m) => m.startsWith(kind + ':'))) return false;
    if (s && who) return now[slot].marks[who[1]].length < 12;
    return !/^powers\.entries\..*\.by\./.test(t);
  });
  const entries = (was.powers || {}).entries || {};
  for (const id of Object.keys(entries)) {
    for (const [career, row] of Object.entries(entries[id].by || {})) {
      const next = ((((now.powers || {}).entries || {})[id] || {}).by || {})[career] || [];
      // A row may leave when twelve careers have more: the album keeps the biggest.
      if (row.some((v, i) => !(next[i] >= v)) && Object.keys(now.powers.entries[id].by || {}).length < 12) out.push('power album ' + id + ' ' + career + ': ' + J(row) + ' became ' + J(next));
    }
  }
  return out;
}
// Only a shelf that is there is saved: a device without one makes none here.
const keepShelf = (d, store) => store[K.KEYS.legends] !== undefined && d.FS.Legends.save();

function one(name) {
  const bad = [];
  const fail = (what, more) => bad.push(what + (more === undefined ? '' : ': ' + J(more).slice(0, 400)));
  const { store } = K.get(name);
  const first = Object.assign({}, store);
  const d = K.device(store);
  const math = vm.runInContext('Math', d.w);

  // 1. Loading writes nothing and reads every career.
  for (const slot of slotsOf(first)) {
    const c = d.open(slot);
    if (c.how !== 'ok') fail(slot + ' does not load', c.how);
  }
  keepShelf(d, store);
  if (J(Object.keys(first).map((k) => store[k] !== undefined)) !== J(Object.keys(first).map(() => true))) fail('a key went away on loading');
  if (Object.keys(store).some((k) => k.endsWith('.bad'))) fail('something was taken for damaged', Object.keys(store));
  if (bad.length) return { name, bad, gained: [] };

  // 2. Written once, with nothing done.
  for (const slot of slotsOf(first)) if (!rewrite(d.open(slot))) fail(slot + ' would not be written');
  for (const slot of slotsOf(first)) {
    const old = K.parse(first[K.KEYS.v1]);
    if (slot === 'classic' && old && !first[K.KEYS.classic]) bad.push(...moved(old, stored(store, slot)));
  }
  const a = K.ledger(first);
  const b = K.ledger(store);
  if (a.classic && a.classic.what === 'v1') delete a.classic;
  const lost = K.lost(a, b);
  if (lost.length) fail('lost on the first save', lost);
  const made = unproven(first, store, d.FS);
  if (made.length) fail('not proven by the old save', made);
  const gained = K.gained(K.ledger(first), b);

  // 3. Read again and again: the same, and nothing given twice.
  const again = (what) => {
    const was = K.ledger(store);
    for (let i = 0; i < 3; i++) {
      const next = K.device(store);
      for (const slot of slotsOf(store)) {
        const c = next.open(slot);
        if (c.how !== 'ok') return fail(what + ': ' + slot + ' does not load again', c.how);
        rewrite(c);
      }
      keepShelf(next, store);
    }
    const now = K.ledger(store);
    const diff = K.lost(was, now).concat(K.gained(was, now));
    if (diff.length) fail(what + ': reading again changed it', diff);
    for (const slot of slotsOf(store)) {
      const s = stored(store, slot);
      if (new Set(s.claimed).size !== s.claimed.length) fail(what + ': a reward claimed twice', s.claimed);
      if (new Set(s.packs.map((p) => p.id)).size !== s.packs.length) fail(what + ': a pack twice');
    }
  };
  again('before playing');

  // 4. Played on: what waits is opened and trained, two story matches and one beside it,
  // and the next city where one is open.
  for (const slot of slotsOf(first)) {
    const was = K.ledger(store);
    try {
      const g = { FS: d.FS, w: d.w, store, dice: (n) => (math.random = mk.seeded(n)) };
      math.random = mk.seeded(5);
      const p = mk.player(g, { name: name + ' ' + slot, slot: slot === 'rookie' ? 'rookie' : undefined, seed: 900 + name.length });
      p.chores();
      p.next();
      p.next();
      p.side(1);
      if (p.c.saved === false) fail(slot + ' was not saved');
    } catch (e) {
      fail(slot + ' could not go on', String((e && e.message) || e));
      continue;
    }
    const now = K.ledger(store);
    const gone = went(was, now, store);
    if (gone.length) fail(slot + ' lost while playing', gone);
    // Whoever left the crew is still somebody: XP and history stay.
    for (const id of was[slot].crew) if (!now[slot].xp.hasOwnProperty(id)) fail(slot + ' forgot ' + id);
  }
  again('after playing');

  // 5. Against the very first: the shelf, the books and every career's numbers.
  const last = K.ledger(store);
  if (a.classic === undefined) delete last.classic;
  const end = went(a, last, store);
  if (end.length) fail('lost by the end', end);
  return { name, bad, gained };
}

// ---------------------------------------------------------------- share codes
function codes() {
  const bad = [];
  const FS = K.device({}).FS;
  const L = FS.Legends;
  for (const q of K.codes()) {
    const got = L.fromCode(q.code);
    // Everything that game had of them is in today's, and the code is written the same.
    if (!got) bad.push(q.era + ' ' + q.legend.n + ' does not open');
    else if (!L.covers(L.bare(q.legend), L.bare(got))) bad.push(q.era + ' ' + q.legend.n + ' changed: ' + J(got));
    else if (q.legend.voice !== got.voice || q.legend.cel !== got.cel) bad.push(q.era + ' ' + q.legend.n + ' lost how he behaves');
    if (got && L.toCode(got) !== q.code) bad.push(q.era + ' ' + q.legend.n + ': the code is written differently');
  }
  return bad;
}
// A challenge code as the game of then wrote it, opened by today's.
function crewCodes() {
  const bad = [];
  const FS = K.device({}).FS;
  for (const [era, name] of [['crew', 'crew/both'], ['ven', 'ven/champion']]) {
    const dir = mk.checkout(K.ERAS.find((e) => e.id === era).commit);
    try {
      const g = mk.load(dir, K.get(name).store, 1);
      const list = g.FS.CrewCareer && g.FS.CrewCareer.list(g.w.localStorage).filter((q) => q.crew);
      if (!list || !list.length) bad.push(era + ' made no crew');
      for (const q of list || []) {
        const code = g.FS.CrewCode.encode({ v: 1, crew: q.crew, format: 'trained', venue: 'rio', claim: null });
        const got = code && FS.CrewCode.decode(code);
        if (!got || !got.ok) bad.push(era + ' ' + q.slot + ' code does not open: ' + J(got && got.why));
        else if (FS.CrewCode.encode(got.challenge) !== code) bad.push(era + ' ' + q.slot + ' code is read differently');
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  return bad;
}

// ---------------------------------------------------------------- running it
function report(what, bad) {
  if (bad.length) process.exitCode = 1;
  console.log((bad.length ? '  FAIL  ' : '  ok    ') + what + (bad.length ? '\n          ' + bad.join('\n          ') : ''));
}
const child = (names) => new Promise((done) => {
  const p = spawn(process.execPath, [__filename, '--child'].concat(names), { stdio: ['ignore', 'pipe', 'inherit'] });
  let out = '';
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', (t) => (out += t));
  p.on('close', (code) => done(code ? names.map((name) => ({ name, bad: ['its process failed: ' + out.slice(-500)] })) : JSON.parse(out)));
});

const args = process.argv.slice(2);
if (args[0] === '--child') {
  const log = console.log;
  console.log = () => {};
  const out = args.slice(1).map((name) => {
    try {
      return one(name);
    } catch (e) {
      return { name, bad: [String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')] };
    }
  });
  log(J(out));
} else if (args.length) {
  for (const q of args.map(one)) {
    report(q.name, q.bad);
    for (const g of q.gained) console.log('          gained ' + g);
  }
} else {
  const all = K.names();
  // Dealt out in turn, so that the long careers are not all in one hand.
  const hands = [0, 1, 2].map((i) => all.filter((n, k) => k % 3 === i));
  Promise.all(hands.map(child)).then((got) => {
    const by = new Map(got.flat().map((q) => [q.name, q]));
    for (const n of all) report(n, (by.get(n) || { bad: ['no answer'] }).bad);
    report(K.codes().length + ' share codes open to the same Legend', codes());
    report('challenge codes of the eras that had them open', crewCodes());
    console.log(process.exitCode ? '\nfailed' : '\nall ok');
  });
}
