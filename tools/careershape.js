'use strict';
// The shapes in docs/legends/career-interface.md, as code. Not a check itself.
//   const shape = require('./careershape.js');
//   shape.vm(v)       // [] or what is wrong with it, in words
// Whoever makes a value and whoever reads it both run it through here.
const is = {
  num: (v) => Number.isFinite(v),
  int: (v) => Number.isInteger(v),
  str: (v) => typeof v === 'string',
  word: (v) => typeof v === 'string' && v.trim() !== '',
  bool: (v) => typeof v === 'boolean',
  any: () => true,
};
const say = (bad, at, what) => (bad.push(at + ': ' + what), bad);
// A shape is a word above, a list of allowed values, an object, or a function that checks.
function look(v, s, at, bad) {
  if (typeof s === 'function') return s(v, at, bad);
  if (typeof s === 'string') return is[s](v) ? bad : say(bad, at, 'should be ' + s + ', is ' + JSON.stringify(v));
  if (Array.isArray(s)) return s.includes(v) ? bad : say(bad, at, 'should be one of ' + s + ', is ' + JSON.stringify(v));
  if (!v || typeof v !== 'object' || Array.isArray(v)) return say(bad, at, 'should be an object, is ' + JSON.stringify(v));
  for (const q of Object.keys(s)) {
    const k = q.replace('?', ''); // 'rarity?': may be left out
    if (k in v) look(v[k], s[q], at + '.' + k, bad);
    else if (k === q) say(bad, at + '.' + k, 'missing');
  }
  return bad;
}
const maybe = (s) => (v, at, bad) => (v === null ? bad : look(v, s, at, bad));
const list = (s, lo, hi) => (v, at, bad) => {
  if (!Array.isArray(v)) return say(bad, at, 'should be a list');
  if (v.length < (lo || 0) || v.length > (hi === undefined ? 99 : hi)) say(bad, at, 'has ' + v.length + ' in it');
  v.forEach((q, i) => look(q, s, at + '[' + i + ']', bad));
  return bad;
};
const pair = list('int', 2, 2);
const mark = { icon: 'word', text: 'word' };
const extra = { id: 'word', name: 'word', tip: 'word', icon: 'word' };
const kit = { c1: 'word', c2: 'word', shorts: 'word', socks: 'word', gk: 'word' };
const origin = { id: 'word', name: 'word', kind: ['city', 'country', 'custom'], short: 'word', crew: 'word', kit };
const stats = (v, at, bad) => (v && Object.values(v).every((n) => Number.isInteger(n) && n >= 0 && n <= 99) && [3, 5].includes(Object.keys(v).length) ? bad : say(bad, at, 'should be ratings up to 99'));
const RARITY = ['common', 'rising', 'star', 'elite', 'legend'];
const card = {
  key: 'word', id: 'word', n: 'word', num: 'num', pos: ['gk', 'def', 'fwd'], legend: 'bool', star: 'any', ovr: 'int', stats, base: { ovr: 'int', stats },
  special: { name: 'word', tip: 'word', icon: 'word' }, evo: list(extra, 0, 1), perk: 'word', traits: list(extra, 0, 3),
  level: (v, at, bad) => (Number.isInteger(v) && v >= 1 && v <= 10 ? bad : say(bad, at, 'should be 1 to 10')), xp: 'int', from: 'int', next: maybe('int'), pending: 'int', 'rarity?': RARITY,
};
const STAGES = ['match', 'pack', 'captain', 'cleared'];
const KINDS = ['rival', 'local', 'twist', 'derby', 'boss', 'cup', 'side', 'challenge'];
const goal = { id: 'word', text: 'word', got: 'bool', reward: 'str' };
const record = { w: 'int', l: 'int' };
const result = { won: 'bool', score: pair, pens: maybe(pair) };
const signing = { you: card, rival: maybe(card), replaced: maybe(card) };
const badge = { id: 'word', name: 'word', icon: 'word' };
const mission = { star: card, title: 'word', text: 'word', tries: 'int', easy: 'bool', state: ['open', 'on', 'done', 'rival', 'mine'] };
const theme = { id: 'word', name: 'word', icon: 'word', text: 'word' };
const reward = { id: 'word', at: 'int', icon: 'word', name: 'word', text: 'word', got: 'bool' };
const album = {
  got: 'int', of: 'int', stars: list({ id: 'word', card, rarity: RARITY, got: 'bool', times: 'int', frame: [0, 1, 2, 3], best: 'int', clue: 'word' }, 1), rewards: list(reward, 1), next: maybe(reward),
  cups: list({ id: 'word', name: 'word', icon: 'word', times: 'int' }), careers: 'int',
};
const level = { n: [0, 1, 2, 3, 4], name: 'word', icon: 'word', text: 'word' };
const streak = { you: 'bool', n: 'int' };
const challenge = { kind: ['revenge', 'dare', 'stake'], title: 'word', text: 'word', reward: 'word', star: maybe(card) };
const spot = { score: pair, place: 'word' };
const rivalry = {
  origin, rival: origin, captains: list(card, 2, 2), heat: 'int', level, record, goals: pair, fights: pair, pens: record, streak, best: maybe(spot), worst: maybe(spot),
  matches: list({ place: 'word', title: 'word', won: 'bool', score: pair, pens: maybe(pair), tags: list(mark), hero: 'str' }), moments: list({ icon: 'word', text: 'word', when: 'str' }),
  'past?': (v, at, bad) => look(v, rivalpast, at, bad), team: list(card, 4, 4), bench: list(card), signings: list({ card, text: 'word' }), challenge: maybe(challenge), stakes: list(card),
};
// Chemistry: docs/legends/chemistry.md.
const DUO = ['engines', 'magic', 'wall', 'force', 'friends'];
const share = (v, at, bad) => (Number.isFinite(v) && v >= 0 && v <= 1 ? bad : say(bad, at, 'should be 0 to 1'));
const tier = { n: [0, 1, 2, 3], name: 'word', icon: 'word', color: 'word', at: 'int', text: 'word' };
const lite = { id: DUO, name: 'word', icon: 'word', color: 'word', text: 'word', counter: 'str' };
const duo = Object.assign({ key: 'word', who: list(card, 2, 2), tier: [1, 2, 3] }, lite);
const bond = {
  key: 'word', who: list(card, 2, 2), x: 'int', tier, next: maybe({ name: 'word', at: 'int', left: 'int' }), along: share, games: 'int', wins: 'int', fired: 'int',
  story: list(Object.assign({ how: 'word', have: 'int', need: 'int', open: 'bool' }, lite), 1, 4), // the duos this pair could be
  duo: maybe(DUO), on: 'bool', tips: list('word', 1, 3), // duo: the one they play, once open. on: in the line-up now
};
const swaps = (v, at, bad) => {
  if (!v || typeof v !== 'object') return say(bad, at, 'should be an object');
  for (const b of Object.keys(v)) for (const s of Object.keys(v[b])) look(v[b][s], { gain: list(lite, 0, 3), lose: list(lite, 0, 3), bond: 'int' }, at + '.' + b + '.' + s, bad);
  return bad;
};
const chem = {
  tiers: list(tier, 4, 4), pairs: list(bond), duos: list(duo, 0, 3), lead: maybe('word'), swaps, // pairs: strongest first
  rival: { pairs: list(bond, 0, 6), duos: list(duo, 0, 2) },
};
const chemnews = { k: ['tier', 'duo'], pair: bond, tier, duo: maybe(lite) };
const reach = { x: 'int', tier: [0, 1, 2, 3] };
const chemdone = {
  gains: list({ key: 'word', who: list(card, 2, 2), gained: 'int', parts: list({ text: 'word', n: 'int' }), before: reach, after: reach }, 0, 6),
  news: list(chemnews), fired: list({ id: DUO, name: 'word', icon: 'word', n: 'int', you: 'bool' }),
};
const chempreview = { duos: list(duo, 0, 3), gain: list(lite, 0, 3), lose: list(lite, 0, 3), bond: 'int', pairs: list(bond, 6, 6) };
const stars = { got: 'int', max: 'int' };
// The match YOUR CUP offers again: by fx in a told chapter, by e and leg in one that runs itself.
const again = (v, at, bad) => (v && v.fx ? look(v, { label: 'word', fx: 'word' }, at, bad) : look(v, { label: 'word', e: 'word', leg: 'str' }, at, bad));
const vm = {
  saved: 'bool', origin, stage: STAGES,
  chapter: { id: 'word', n: 'int', name: 'word', place: 'word', venue: 'word', intro: 'str', cleared: 'bool', line: 'str', own: 'bool', done: 'int', of: 'int', next: 'str', stars: maybe(stars) },
  chapters: list({ id: 'word', n: 'int', name: 'word', place: 'word', venue: 'word', own: 'bool', state: ['now', 'done', 'open', 'locked'], done: 'int', of: 'int', stars: maybe(stars) }, 1),
  rival: { origin, captain: card, line: 'word', record, last: maybe(result), team: list(card, 4, 4), signed: maybe(card) },
  fixtures: list({ id: 'word', n: 'int', kind: KINDS, title: 'word', state: ['done', 'next', 'locked'], result: maybe(result), goals: { got: 'int', of: 'int' } }),
  // null in a chapter that runs itself, which has no matches to list.
  fixture: maybe({
    id: 'word', n: 'int', kind: KINDS, title: 'word', blurb: 'word', twist: 'str', retry: 'bool', must: 'bool', scene: maybe({ who: card, lines: list('word', 1, 4) }), goals: list(goal, 0, 3),
    opponent: { name: 'word', kit, line: 'word', captain: card, team: list(card, 4, 4) },
  }),
  team: { captain: card, gk: card, out: list(card, 2, 2), bench: list(card), suggested: { gk: 'word', out: list('word', 2, 2), why: 'word' }, 'full?': 'bool' },
  pack: maybe({ id: 'word', kind: 'word', name: 'word', must: 'bool', offer: maybe(list(card, 1, 3)), 'themes?': maybe(list(theme, 3, 3)), 'text?': 'str' }), packs: 'int',
  'packList?': list({ id: 'word', kind: 'word', name: 'word', icon: 'word' }), 'album?': { got: 'int', of: 'int', fresh: list('word') }, 'scouting?': maybe(mission),
  'rivalry?': { heat: 'int', level, streak, challenge: maybe(challenge) }, 'chem?': maybe(chem),
  signing: maybe(signing), captain: { unlocked: 'bool', custom: 'bool' }, training: list('word'), badges: list(badge),
  summary: maybe({ record, played: maybe('int'), won: maybe('int'), stars: maybe(stars), replay: maybe(again), favorite: card, team: list(card, 4, 4) }),
};
const at = { level: 'int', xp: 'int' };
const gain = { card, gained: 'int', parts: list({ text: 'word', n: 'int' }), before: at, after: at, up: 'bool', marks: list(mark), badges: list({ icon: 'word', name: 'word', text: 'word' }) };
const feud = { before: 'int', after: 'int', level, tags: list(mark), signed: maybe(card), 'theirs?': maybe(card) };
// What a match of a chapter that runs itself did for the career: the `report` screen. The chapter's own outcome is in it too.
const progress = { won: 'bool', replay: 'bool', gains: list(gain, 4, 4), rewards: list({ icon: 'word', name: 'word', text: 'str', 'power?': 'any' }), rivalry: maybe(feud), record, challenge: maybe(challenge), cleared: 'bool', 'chem?': maybe(chemdone), 'milestones?': (v, at, bad) => list(milestone, 0, 2)(v, at, bad) };
const outcome = {
  attempt: 'word', chapter: 'word', fixture: 'word', n: 'int', kind: KINDS, title: 'word', replay: 'bool', won: 'bool', score: pair, pens: maybe(pair), headline: 'word', line: 'word',
  opponent: { name: 'word', kit, captain: card }, record, gains: list(gain, 4, 4), goals: list(Object.assign({ fresh: 'bool' }, goal), 0, 3), rewards: list({ icon: 'word', name: 'word', text: 'str' }),
  potm: maybe({ name: 'word', you: 'bool' }), cleared: 'bool', next: STAGES, training: list('word'),
  'rivalry?': maybe(feud), 'milestones?': (v, at, bad) => list(milestone, 0, 2)(v, at, bad),
  'scouting?': maybe({ star: card, met: 'bool', signed: 'bool', text: 'word' }), 'chem?': maybe(chemdone),
};
const choice = { level: 'int', kind: ['stat', 'trait', 'evo', 'mastery'], title: 'word', left: 'int', options: list({ id: 'word', name: 'word', icon: 'word', text: 'str', was: maybe('int'), now: maybe('int'), off: 'bool' }, 2, 6) };
// ---- the Passport, docs/legends/career-passport.md. day: '4 DEC 2026', or '' when nobody wrote it down.
const who = { key: 'word', name: 'word' };
const match = {
  id: 'word', day: 'str', old: 'bool', chapter: 'word', place: 'str', title: 'word', kind: 'str', foe: 'str', rival: 'bool', replay: 'bool', won: 'bool', score: pair, pens: maybe(pair),
  cast: list(who, 0, 4), keeper: maybe(Object.assign({ saves: 'int' }, who)), goals: list(Object.assign({ assist: 'str' }, who), 0, 9), winner: maybe(who), theirs: 'str', best: maybe(who), tags: list(mark, 0, 4), lines: list('word', 0, 3),
};
const TONES = ['gold', 'rival', 'crew', 'city', 'plain'];
const moment = { id: 'word', icon: 'word', title: 'word', text: 'word', tone: TONES, day: 'str', place: 'str', keys: list('word', 0, 4), match: maybe(match), also: list(mark, 0, 3), old: 'bool', q: 'num', 'role?': 'str' };
const trophy = { id: 'word', icon: 'word', name: 'word', kind: ['title', 'cup', 'boss', 'trophy', 'feat'], text: 'str', how: 'str', chapter: 'str', place: 'str', day: 'str', old: 'bool', who: maybe(who), match: maybe(match) };
const title = { icon: 'word', label: 'word' };
// ---- nicknames, docs/legends/wave-3b-interface.md
const titles = {
  key: 'word', who: 'word', name: 'word', worn: maybe('word'),
  list: list({ id: 'word', name: 'word', icon: 'word', text: 'word', n: 'int', need: 'int', state: ['locked', 'open', 'on'], got: 'bool', can: 'bool', since: 'str' }, 0, 8),
};
const legacy = {
  here: 'bool', joined: { text: 'word', day: 'str', place: 'str', back: 'str' }, left: maybe({ text: 'word', day: 'str' }), titles: list(Object.assign({ text: 'word' }, title)),
  derby: maybe({ games: 'int', wins: 'int', goals: 'int' }), winners: 'int', bosses: 'int', moments: list(moment),
  bonds: list({ pair: 'word', key: 'word', name: 'word', tier: 'int', icon: 'word', title: 'word', duo: 'str', text: 'word', games: 'int' }, 0, 3), partly: 'bool',
};
const rivalpast = {
  timeline: list(moment, 0, 200), ruined: 'int', partly: 'bool', tormentor: maybe({ name: 'word', goals: 'int', winners: 'int', games: 'int' }),
  passed: list({ key: 'word', card, instead: 'str', day: 'str', now: ['theirs', 'yours', 'gone'], games: 'int', goals: 'int', winners: 'int', text: 'word' }),
};
const milestone = { id: 'word', icon: 'word', title: 'word', text: 'word', key: maybe('word') };
const passport = {
  'saved?': 'bool', origin, captain: card, rival: { origin, captain: card, record }, captains: list({ name: 'word', day: 'str' }, 1, 8), since: 'str', old: ['', 'v1', 'v2'], unknown: 'str', counted: 'int',
  totals: { games: 'int', wins: 'int', losses: 'int', goals: 'int', assists: 'int', saves: 'int', fights: 'int', clean: 'int', specials: 'int', hats: 'int' },
  blank: list(['games', 'wins', 'losses', 'clean', 'goals', 'assists', 'saves', 'fights', 'specials', 'hats'], 0, 10),
  highlights: list({ icon: 'word', label: 'word', value: 'word', text: 'word', match: maybe(match) }, 0, 6),
  stamps: list({ id: 'word', n: 'int', name: 'word', place: 'word', venue: 'word', state: ['won', 'visited', 'ahead'], now: 'bool', first: 'str', won: 'str', old: 'bool', done: 'int', of: 'int', stars: maybe(stars), trophies: list({ icon: 'word', name: 'word' }), match: maybe(match) }, 1),
  timeline: list(moment, 1, 200), trophies: list(trophy, 0, 99), records: list({ id: 'word', icon: 'word', label: 'word', key: 'word', name: 'word', n: 'int', here: 'bool', text: 'word' }),
  people: list({ key: 'word', name: 'word', card, here: 'bool', captain: 'bool', how: 'word', games: 'int', goals: 'int', assists: 'int', saves: 'int', cups: 'int', joined: 'str', left: 'str', titles: list(title), 'nick?': maybe({ icon: 'word', name: 'word' }) }, 1),
};
const profile = {
  card, how: 'word', since: 'str', active: 'bool', picks: list({ level: 'int', name: 'word', icon: 'word', text: 'str' }), st: list({ name: 'word', n: 'int' }), marks: list({ icon: 'word', text: 'word', when: 'str' }),
  badges: list({ icon: 'word', name: 'word', text: 'str' }), cups: list({ icon: 'word', name: 'word' }), 'legacy?': legacy,
};
const COUNTS = ['goals', 'assists', 'own', 'shots', 'saves', 'steals', 'blocks', 'fights', 'lost', 'skills', 'specials', 'specialGoals', 'green', 'greenGoals', 'chips', 'volleys', 'items', 'touches', 'yellow', 'red', 'hurt'];
const counts = COUNTS.reduce((o, k) => ((o[k] = 'int'), o), {});
const report = {
  v: [1], score: pair, pens: maybe(pair), won: 'bool', team: list(counts, 2, 2), players: list(Object.assign({ key: 'word', team: [0, 1], place: [0, 1, 2, 3], pos: ['gk', 'def', 'fwd'], legend: 'bool' }, counts), 8, 8),
  goals: list({ team: [0, 1], key: 'word', assist: maybe('word'), own: 'bool', clock: 'num', special: 'bool', green: 'bool', chip: 'bool', volley: 'bool', score: pair }),
  fights: list({ team: [0, 1], key: 'word', foe: 'word', clock: 'num' }), cards: list({ team: [0, 1], key: 'word', red: 'bool', clock: 'num' }),
  trailed: 'int', led: 'int', comeback: 'bool', late: 'bool', clean: 'bool', potm: { team: [0, 1], key: 'word' },
};
const all = { titles, chem, chemnews, chemdone, chempreview, bond, duo, passport, legacy, moment, trophy, match, milestone, rivalpast, rivalry, album, mission, card, vm, outcome, progress, gain, choice, profile, report, signing, origin };
for (const k of Object.keys(all)) module.exports[k] = (v) => look(v, all[k], k, []);
module.exports.COUNTS = COUNTS;
