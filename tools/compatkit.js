'use strict';
// Saves from every version of the game that somebody could have played, and what has to
// survive of them. For the compatibility checks. Not a check itself.
// docs/legends/wave-4b-compatibility.md
//   const K = require('./compatkit.js');
//   K.ERAS                       // the versions, oldest first: { id, commit, about }
//   K.names()                    // 'v1/cleared', 'v30/champion', ...
//   K.get('v30/champion')        // { era, about, store: { key: text } }: a fresh copy every time
//   K.device(store)              // the game of today on that storage: { w, FS, S, mem, open(slot) }
//   K.ledger(store)              // what a player owns, read from the bare text, no game code
//   K.lost(before, after)        // [what went missing or down], in words. [] is what we want
//   K.gained(before, after)      // [what is new or went up]: after a load alone, that is invented
// All of it is made up: tools/compatmake.js had the computer play it. Never use a real save.
const fs = require('fs');
const path = require('path');
const game = require('./headless.js');

const FILE = path.join(__dirname, 'compatsaves.json');
// The commits are the ones that were published, or landed on main between two that were.
const ERAS = [
  { id: 'legends', commit: 'd70ae2a', about: 'Legends, before there was a career or a copy of the saves' },
  { id: 'v1', commit: '296e970', about: 'the first career: version 1, Rio only, and the SAVES panel' },
  { id: 'v14', commit: '851a279', about: 'version 2: packs, the album, homes of your own, Buenos Aires' },
  { id: 'v30', commit: '11f5407', about: 'Paris, chemistry and the Passport. The last one before Rookie' },
  { id: 'w1', commit: 'cc96563', about: 'Rookie careers beside Classic. Before powers' },
  { id: 'w2', commit: 'c7421b6', about: 'switchable powers and the Power Album. Before Wave 3A' },
  { id: 'w3a', commit: '121ecb4', about: 'rival plans and the Legend Tour. Before Wave 3B' },
  { id: 'w3b', commit: '57b0275', about: 'nicknames and personalities. Before Challenge a Friend' },
  { id: 'crew', commit: 'f2f615a', about: 'Challenge a Friend. Before Venezuela' },
  { id: 'ven', commit: '9a3afaa', about: 'Venezuela' },
];
const KEYS = {
  legends: 'fightsoccer.legends', practice: 'fightsoccer.practice', setup: 'fightsoccer.setup', v1: 'fightsoccer.career.v1',
  classic: 'fightsoccer.career.v2', rookie: 'fightsoccer.career.rookie', aside: 'fightsoccer.career.rookie.before', slot: 'fightsoccer.career.slot',
  album: 'fightsoccer.collection.v1', powers: 'fightsoccer.powers.v1', titles: 'fightsoccer.titles.v1', before: 'fightsoccer.before-restore',
};

let all = null;
const read = () => all || (all = JSON.parse(fs.readFileSync(FILE, 'utf8')));
const names = (era) => Object.keys(read().saves).filter((n) => !era || n.startsWith(era + '/'));
function get(name) {
  const q = read().saves[name];
  if (!q) throw new Error('no save called ' + name);
  return { name, era: name.split('/')[0], about: q.about, store: Object.assign({}, q.store) };
}
const codes = () => JSON.parse(JSON.stringify(read().codes)); // [{ era, code, legend }]: share codes as that game wrote them

// The game on a storage. Everything written goes into the store that was handed in.
function device(store, o) {
  const w = game(Object.assign({ store }, o));
  const FS = w.FS;
  return {
    w, FS, S: FS.Save, mem: store,
    // The career in that place, loaded. how: what load said. c.how
    open(slot, random) {
      const c = FS.Career.create({ slot: slot || 'classic', storage: w.localStorage, random });
      c.how = c.load();
      return c;
    },
  };
}

// ---------------------------------------------------------------- what somebody owns
const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const parse = (t) => {
  try {
    const o = JSON.parse(t);
    return obj(o) ? o : null;
  } catch (e) {
    return null;
  }
};
const list = (a) => (Array.isArray(a) ? a : []);
const keys = (o) => (obj(o) ? Object.keys(o) : []);
const map = (o, f) => keys(o).reduce((q, k) => ((q[k] = f(o[k], k)), q), {});
const face = (l) => [l.n, l.num, l.pos, l.perk, JSON.stringify(l.look), JSON.stringify(l.stats), JSON.stringify(l.power)].join('|');
const ORDER = ['first', 'pickup', 'turbo', 'rematch', 'salsa'];

// Numbers may only go up, lists may only grow, texts stay. XP, the crew, prizes, stars,
// records, moves, nicknames, memories. raw: the career, version 1 or 2.
function career(raw) {
  if (!raw) return null;
  if (raw.v === 1) {
    const g = raw.signing;
    return {
      what: 'v1', home: raw.origin, captain: raw.captain.kind === 'custom' ? 'custom ' + face(raw.captain.legend) : raw.captain.id,
      crew: [raw.team.gk].concat(raw.team.out, raw.team.bench), people: {}, xp: Object.assign({}, raw.xp),
      won: raw.results.map((r) => ORDER[r.n - 1] + ' ' + r.score.join('-')), offers: raw.offer ? [raw.offer.join()] : [], signed: g ? [g.you] : [], cleared: raw.results.length === 5 ? ['rio'] : [],
    };
  }
  const p = raw.powers || {};
  return {
    what: 'v2', id: raw.id, rules: raw.rules || 'classic', home: typeof raw.origin === 'string' ? raw.origin : JSON.stringify(raw.origin),
    captain: raw.captain.kind === 'custom' ? 'custom ' + face(raw.captain.legend) : raw.captain.id,
    captainDone: raw.captainDone, crew: [raw.team.gk].concat(raw.team.out, raw.team.bench), chapter: raw.chapter, emblem: raw.emblem || '',
    manners: JSON.stringify([(raw.captain.legend || raw.captain).voice || '', (raw.captain.legend || raw.captain).cel || '']),
    xp: map(raw.people, (q) => q.xp),
    picks: map(raw.people, (q) => list(q.picks).map((k) => k.l + ':' + k.id)),
    people: map(raw.people, (q) => Object.assign({}, q.st)),
    marks: map(raw.people, (q) => list(q.marks).map((m) => [m.k, m.ch, m.fx].join(':'))), cups: map(raw.people, (q) => list(q.cups)),
    claimed: list(raw.claimed), badges: list(raw.badges).map((b) => b.id), captains: list(raw.captains).map((c) => c.id),
    cleared: keys(raw.chapters).filter((k) => raw.chapters[k].cleared), goals: keys(raw.chapters).flatMap((k) => list(raw.chapters[k].goals).map((g) => k + ':' + g)),
    won: keys(raw.chapters).flatMap((k) => keys(raw.chapters[k].fx).filter((f) => raw.chapters[k].fx[f].score).map((f) => k + ':' + f + ' ' + raw.chapters[k].fx[f].score.join('-'))),
    states: map(raw.chapters, (c) => (c.state ? JSON.stringify(c.state) : '')),
    record: { w: (raw.totals || {}).w || list(raw.meetings).filter((m) => m.won).length, l: (raw.totals || {}).l || list(raw.meetings).filter((m) => !m.won).length },
    wins: raw.wins || 0, packs: list(raw.packs).map((q) => [q.id, q.kind, list(q.offer).join('+'), q.theme || ''].join(':')), tries: Object.assign({}, raw.tries),
    rival: map((raw.rival || {}).people, (q) => q.xp), bonds: map((raw.chem || {}).you, (q) => q.x),
    equipped: map(p.eq, String), moves: keys(p.got), challenges: map(p.ch, (q) => (q.by ? 1000 : 0) + (q.n || 0)), used: map(p.use, (q) => q.uses || 0),
    nicknames: keys((raw.titles || {}).got).flatMap((w) => keys(raw.titles.got[w]).map((t) => w + ' ' + t)), worn: map((raw.titles || {}).on, String),
    memories: list((raw.past || {}).matches).filter((m) => !m.o).map((m) => 'n' + m.n), miles: list((raw.past || {}).miles).map((m) => m.id), deeds: list((raw.past || {}).deeds).map((m) => [m.k, m.who, m.id].join(':')),
  };
}
function ledger(store) {
  const at = (k) => parse(store[KEYS[k]]);
  const l = at('legends');
  const a = at('album');
  const p = at('powers');
  const t = at('titles');
  return {
    classic: career(at('classic') || at('v1')), rookie: career(at('rookie')), aside: career(at('aside')),
    shelf: l ? { legends: list(l.list).concat(list(l.spare)).map(face), powers: list(l.powers).map((w) => w.name + '|' + w.act + '|' + w.fx + '|' + w.size), beaten: list(l.beaten), accs: list(l.accs), best: l.best || 0, forge: l.forge ? 1 : 0 } : null,
    practice: (at('practice') || {}).best || 0,
    album: a ? { stars: map(a.stars, (q) => list(q.careers).length), best: map(a.stars, (q) => q.best), cups: map(a.cups, (q) => list(q.careers).length) } : null,
    powers: p ? JSON.parse(JSON.stringify(p)) : null,
    nicknames: t ? JSON.parse(JSON.stringify(t)) : null,
  };
}

// a against b, at every depth. up: also say what grew.
function compare(a, b, at, out, up) {
  if (a === undefined || a === null) {
    if (up && b !== undefined && b !== null && !(Array.isArray(b) && !b.length) && b !== 0 && b !== '' && b !== false && !(obj(b) && !keys(b).length)) out.push(at + ' is new: ' + JSON.stringify(b).slice(0, 90));
    return out;
  }
  if (b === undefined || b === null) {
    if (!up && !(obj(a) && !keys(a).length) && !(Array.isArray(a) && !a.length)) out.push(at + ' is gone: ' + JSON.stringify(a).slice(0, 90));
  } else if (Array.isArray(a)) {
    const rest = (up ? a : list(b)).slice();
    for (const q of up ? list(b) : a) {
      const i = rest.findIndex((x) => JSON.stringify(x) === JSON.stringify(q));
      if (i >= 0) rest.splice(i, 1);
      else out.push(at + (up ? ' has more: ' : ' lost ') + JSON.stringify(q).slice(0, 90));
    }
  } else if (obj(a)) for (const k of new Set(keys(a).concat(up ? keys(b) : []))) compare(a[k], b[k], at ? at + '.' + k : k, out, up);
  else if (typeof a === 'number') {
    if (up ? b > a : !(b >= a)) out.push(at + ': ' + a + ' became ' + b);
  } else if (a !== b && !up) out.push(at + ': ' + JSON.stringify(a).slice(0, 60) + ' became ' + JSON.stringify(b).slice(0, 60));
  return out;
}
// but: a RegExp, places not to look at.
const lost = (a, b, but) => compare(a, b, '', [], false).filter((t) => !but || !but.test(t));
const gained = (a, b, but) => compare(a, b, '', [], true).filter((t) => !but || !but.test(t));

module.exports = { FILE, ERAS, KEYS, read, names, get, codes, device, career, ledger, lost, gained, parse };
