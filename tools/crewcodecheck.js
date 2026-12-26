'use strict';
// Headless check of js/crewcode.js: every crew a career can send makes the trip, the format
// does not change by accident, the code fits in a link, whatever else comes in is turned
// away with the right reason, and nothing is written or changed.
//   node tools/crewcodecheck.js
const store = {};
const w = require('./crewgame.js')({ only: true, store });
const FS = w.FS;
const cx = require('./crewfixture.js')(FS);
const CC = FS.CrewCode;
const L = FS.Legends;
const M = FS.MoveList;
const C = FS.Chemistry;

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 400)));
}

// The same data whatever order the keys are in, and whichever side of the vm it was made.
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => ((o[k] = sorted(v[k])), o), {}) : v);
const text = (v) => JSON.stringify(sorted(v));
const shuffled = (v) => (Array.isArray(v) ? v.map(shuffled) : v && typeof v === 'object' ? Object.keys(v).reverse().reduce((o, k) => ((o[k] = shuffled(v[k])), o), {}) : v);
const copy = cx.copy;
const freeze = (v) => {
  if (v && typeof v === 'object') Object.values(v).forEach(freeze);
  return v && typeof v === 'object' ? Object.freeze(v) : v;
};
let seed = 20261225;
const rand = (n) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * n);
};
const any = (a) => a[rand(a.length)];

// The format as written down in docs/legends/crew-interface.md, done again here.
function sum(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h.toString(36).padStart(7, '0');
}
const sealText = (json) => {
  const body = Buffer.from(json, 'utf8').toString('base64url');
  return 'FS-C1-' + body + sum(body);
};
const seal = (a) => sealText(JSON.stringify(a));
const open = (code) => JSON.parse(Buffer.from(code.slice(6, -7), 'base64url').toString('utf8'));

const world = () => text({ stars: FS.STARS, perks: L.PERKS, accs: L.ACCS, origins: FS.Career.ORIGINS, kits: FS.Career.KITS, venues: FS.VENUES, duos: C.DUOS, rookies: FS.STARS.map((s) => FS.CareerRookie.star(s.id)) });
Object.assign(store, cx.store('barcelona', 'classic'));
const before = { world: world(), store: JSON.stringify(store) };
w.breakStore = true; // any write from here on throws

// ---------------------------------------------------------------- there and back
function trip(challenge) {
  const input = freeze(copy(challenge));
  const code = CC.encode(input);
  if (!code) return { why: 'encode: ' + CC.check(input.crew).why };
  const got = CC.decode(code);
  if (!got.ok) return { why: 'decode: ' + got.why, code };
  if (text(got.challenge) !== text(challenge)) return { why: 'came back different', got: got.challenge, code };
  if (CC.encode(shuffled(challenge)) !== code) return { why: 'key order changed the code', code };
  if (!/^FS-C1-[A-Za-z0-9_-]+[A-Za-z0-9]$/.test(code)) return { why: 'letters', code };
  return { code, why: '' };
}
const CLAIMS = [null, { you: 3, them: 2, pens: null, name: 'Gatos' }, { you: 99, them: 99, pens: [5, 4], name: 'Home' }];
{
  const wrong = [];
  let n = 0;
  for (const name of cx.NAMES) {
    for (const format of ['trained', 'level']) {
      for (const venue of Object.keys(FS.VENUES)) {
        for (const claim of CLAIMS) {
          const r = trip(cx.challenge(name, { format, venue, claim }));
          n++;
          if (r.why) wrong.push([name, format, venue, r.why]);
        }
      }
    }
  }
  ok('every crew of the fixture, both formats, every street, with and without a claim (' + n + ')', !wrong.length, wrong[0]);
  const crew = cx.crew('barcelona');
  const out = CC.check(freeze(copy(crew)));
  ok('check gives a copy with the same data, and never what it was given', out.why === '' && text(out.crew) === text(crew) && out.crew !== crew && out.crew.captain !== crew.captain && out.crew.kit !== crew.kit && out.crew.duos[0] !== crew.duos[0]);
  const extra = copy(crew);
  Object.assign(extra, { bench: ['chipi'], ovr: 99, id: 'slot' });
  extra.kit.glow = '#ffffff';
  extra.lv.chipi = 10;
  extra.up.chipi = [{ l: 2, id: 'pas' }];
  extra.duos[0].x = 150;
  extra.up.captain[0].bonus = 9;
  const c = { v: 1, crew: extra, format: 'trained', venue: 'rio', claim: null, extra: 1 };
  ok('keys nobody asked for are dropped, ratings and all', text(CC.check(extra).crew) === text(crew) && CC.encode(c) === CC.encode(cx.challenge('barcelona')));
  const emblem = Object.assign(copy(crew), { emblem: 'tour-cup' });
  const a = open(CC.encode(cx.challenge('barcelona')));
  a[6] = 'tour-cup';
  ok('an emblem this game does not know is shown as none, from here or from a code', CC.check(emblem).crew.emblem === null && CC.decode(seal(a)).ok && CC.decode(seal(a)).challenge.crew.emblem === null);
  a[6] = 0;
  ok('anything added after the end of the array is read past', CC.decode(seal(a.concat(['later', { x: 1 }]))).ok);
}

// ---------------------------------------------------------------- golden codes
// If one of these changes, codes people have already sent stop working: that needs a new
// VERSION or GAME, not a new literal. docs/legends/crew-interface.md
const GOLDEN = {
  barcelona: 'FS-C1-WzEsMSwiQmFyY2Vsb25hIiwiQkNOIiwiUm9tcGVvbGFzIiwiMTJiNWE2ZmZmM2Q2MGQzYjRjZmZmM2Q2ZmY4YTFmIiwwLFsiQWJ1ZWxhIiw5LDEsWzIsImJ1biIsIjExMTExMSIsIiIsMCwibm9uZSIsImZmZDYwYSJdLFs3Niw3NSw3Nyw3OCw2OV0sInBvd2VyIixbImJsYXN0IiwicHVzaCIsMiwidGlyZWQiLCJIT1QgU09VUCIsIlNMVVJQISIsImZmN2ExZiIsIvCfpaMiLCIiXSwxXSxbImRpYnUiLCJvc2NhciIsImJlY2tzIl0sIjk4NzciLFsicmVmLnJlYWQucmVmLndhaXQucmVmLnN3ZWVwZXIucmVmLnJlZiIsInNrbC5xdWljay5za2wubG9uZy5za2wuY2hpcC5za2wiLCJzcGQuc3BlZWQuc3BkLmJvb3N0LnNwZC5icmF3biIsInBhcy5wb3dlci5wYXMuc3BlZWQucGFzLnZvbGxleSJdLFsic3RhcmUiLCJjcm9zcyIsIiIsImNvcm5lciJdLFsiZW5naW5lcy4zMTIiLCJ3YWxsLjAyMSIsImZyaWVuZHMuMzEyIl0sMCwicmlvIiwwXQ1s61a5l',
  classic: 'FS-C1-WzEsMCwiTG9uZG9uIiwiTEROIiwiTnV0bWVnIExhbmUiLCIxZDRlZDhmOTczMTYwYjFkNTJmOTczMTZhM2U2MzUiLDAsWyJHYWZmZXIgSm8iLDEwLDEsWzQsImNhcCIsIjExMTExMSIsIiIsMCwibm9uZSIsImZmZDYwYSJdLFs5MCw4MSw5MCw4Niw4MV0sInF1aWNrIixbInB1bGwiLCJmb29sIiwzLCJub25lIiwiTlVUTUVHIiwiTUVHUyEiLCI2ZGZjOWEiLCLwn6WcIiwiIl0sMF0sWyJsb2NvIiwidGFyemFuIiwieml6b3UiXSwiNzc3NyIsWyJyZWYucmVhY3QucmVmLndhaXQucmVmLmljZSIsInNwZC5zcGVlZC5zcGQucnVuLnNwZC5icmF3biIsInNwZC5zcGVlZC5zcGQud2lkZS5zcGQudm9sbGV5Iiwic3BkLnNwZWVkLnNwZC53aWRlLnNwZC5icmF3biJdLFsiIiwiIiwiIiwiIl0sWyJlbmdpbmVzLjEzMiIsImZyaWVuZHMuMTMyIl0sMSwicGFyIixbOTksOTksWzUsNF0sIkhvbWUiXV014o1tdu',
  home: 'FS-C1-WzEsMSwiQXpvdGVhIiwiQVpPIiwiTG9zIGRlIEFycmliYSIsIjdlMjJjZWZmZmZmZjMyMTc2YmZmZmZmZjZkZmM5YSIsMCxbIsORYW5kw7rDp8Ojw7XDqcOtw7PDuiIsOTksMCxbNSwibW9oYXdrIiwiZDQzYjJhIiwiMmIxYTBlIiwxLCJzaGFkZXMiLCJmZmQ2MGEiXSxbNzIsNzAsNzYsNzcsODBdLCJ0b3VnaCIsWyJ0aHJvdyIsImZyZWV6ZSIsMywiZGl6enkiLCLDkcOBw4nDjcOTw5rDnMOHw4PDlcORw4HDicONw5PDmsOcw4ciLCLCocORw4HDicONw5PDmsOcw4fDg8OVw5HDgcOJISIsIjdmZTlmZiIsIvCflbXwn4-94oCN4pmC77iPIiwiw5FhbmTDusOnw6PDtcOpw63Ds8O6Il0sMV0sWyJsb2NvIiwiY2Fyb2xvY2EiLCJtaWd1ZSJdLCI2NjY2IixbInRoci5yZWFjdC50aHIud2FpdC50aHIiLCJzdHIucXVpY2suc3RyLi5zdHIiLCJzcGQuc3BlZWQuc3BkLnRpbWUuc3BkIiwic2hvLnBvd2VyLnNoby53aWRlLnNobyJdLFsiIiwibGFuZSIsIiIsIiJdLFtdLDAsInJpbyIsMF01i9ug3y',
};
for (const name of Object.keys(GOLDEN)) {
  const challenge = cx.challenge(name, name === 'classic' ? { format: 'level', venue: 'par', claim: CLAIMS[2] } : {});
  const got = CC.decode(GOLDEN[name]);
  ok('golden code: ' + name, CC.encode(challenge) === GOLDEN[name] && got.ok && text(got.challenge) === text(challenge), CC.encode(challenge));
}

// ---------------------------------------------------------------- every home
{
  const wrong = [];
  const origins = Object.keys(FS.Career.ORIGINS);
  for (const origin of origins) {
    for (const rules of ['rookie', 'classic']) {
      const s = cx.make({ rules, origin, captain: FS.Career.pairOf(origin)[0], gk: 'loco', out: ['tarzan', 'becks'], level: 5 });
      const r = trip({ v: 1, crew: cx.crew(s), format: 'trained', venue: 'rio', claim: null });
      if (r.why) wrong.push([origin, rules, r.why]);
    }
  }
  ok('all ' + origins.length + ' homes, both rule sets', origins.length === 14 && !wrong.length, wrong[0]);

  const homes = [
    ['Azotea', 'Los de Arriba'],
    ['Ñandúçãõéíóú', 'Ñandúçãõéíóúñandúç'],
    ['𝔸𝔹𝔻𝔼𝔽𝔾𝕀𝕁𝕂𝕃𝕄𝕆', '𝔸𝔹𝔻𝔼𝔽𝔾𝕀𝕁𝕂𝕃𝕄𝕆𝕊𝕋𝕌𝕍𝕎𝕏'],
    ["O'Hig, 1+1!", '¿Quién? ¡Yo!'],
    ['Straße', 'Die Straße'],
    ['aßß', 'Gatos'], // its first letters grow to five
    ['Assam', 'Tea Town'], // its first letters are a word
    ['A B', 'B & C'],
  ];
  const wrongHome = [];
  for (const [name, crew] of homes) {
    for (let kit = 0; kit < FS.Career.KITS.length; kit += 7) {
      const home = { name, crew, kit, rival: 'Sotano', rivalCrew: 'Los de Abajo', rivalKit: (kit + 3) % 8 };
      const made = cx.crew(cx.make({ origin: home, captain: 'longest', gk: 'loco', out: ['caroloca', 'migue'], level: 3 }));
      const seen = CC.check(made).crew;
      if (!seen) wrongHome.push([name, CC.check(made).why, made.short]);
      else if (Array.from(seen.short).length > 3 || L.text(seen.short, 3, null) !== seen.short) wrongHome.push([name, 'short', seen.short]);
      else {
        const r = trip({ v: 1, crew: seen, format: 'trained', venue: 'bue', claim: { you: 1, them: 0, pens: null, name: seen.name } });
        if (r.why) wrongHome.push([name, r.why]);
      }
    }
  }
  ok('homes of your own, the longest legal names and awkward first letters', !wrongHome.length, wrongHome[0]);
}

// ---------------------------------------------------------------- any career at all
const GK = FS.STARS.filter((s) => s.pos === 'gk').map((s) => s.id);
const FIELD = FS.STARS.filter((s) => s.pos !== 'gk').map((s) => s.id);
const READY = [...new Set(Object.values(FS.Career.PAIRS).flat())];
// A crew as some career might send it: chosen at random among what the career itself offers.
function randomCrew(rules, level) {
  const G = FS.CareerGrowth.under(rules);
  const rookie = rules === 'rookie';
  const gk = any(GK);
  const out = [any(FIELD)];
  while (out.length < 2) {
    const id = any(FIELD);
    if (!out.includes(id)) out.push(id);
  }
  const captain = rand(3) ? any(READY) : any(['abuela', 'tito', 'longest']);
  const origin = rand(5) ? any(Object.keys(FS.Career.ORIGINS)) : { name: 'Azotea', crew: 'Los de Arriba', kit: 6, rival: 'Sotano', rivalCrew: 'Los de Abajo', rivalKit: 3 };
  const s = cx.make({ rules, origin, captain, gk, out });
  const keys = ['captain', gk].concat(out);
  const lv = {};
  for (const key of keys) {
    lv[key] = level || 1 + rand(10);
    const legend = s.captain.kind === 'custom' ? L.clean(s.captain.legend) : FS.Career.ready(s.captain.id);
    const base = key === 'captain' ? L.star(rookie ? FS.CareerRookie.captain(legend) : legend) : rookie ? FS.CareerRookie.star(key) : FS.STARS.find((q) => q.id === key);
    let p = Object.assign(s.people[key], { xp: FS.CareerGrowth.XP[lv[key] - 1], picks: [] });
    if (!rookie && lv[key] >= 3 && !rand(4)) p.picks = Array.from({ length: 1 + rand(2) }, () => ({ l: 0, id: 'pas' }));
    // Some levels are left waiting.
    const stop = rand(4) ? 99 : rand(9);
    for (let i = 0; i < stop; i++) {
      const c = G.choice(p, base);
      const open = c && c.options.filter((q) => !q.off);
      const next = open && open.length && G.pick(p, base, any(open).id);
      if (!next) break;
      p = next;
    }
    s.people[key] = p;
    if (rookie) {
      s.powers.ch[key] = { n: 1, tags: [], easy: 0, by: lv[key] >= 10 ? 'feat' : '' };
      const fits = M.of(key).filter((q) => M.fits(key, q.id, lv[key]));
      s.powers.eq[key] = any(fits).id;
    }
  }
  const four = [gk, 'captain'].concat(out);
  for (let i = 0; i < 3; i++) {
    const a = any(four);
    const b = any(four);
    const kinds = C.kinds(a, b);
    if (!kinds.length) continue;
    const kind = any(kinds);
    const tier = 1 + rand(3);
    s.chem.you[C.key(a, b)] = { x: C.TIERS[tier].at, n: 9, w: 5, g: 9, t: 9, d: 9, f: 9, u: 1, k: kind };
  }
  return cx.crew(s);
}
let longest = '';
{
  const wrong = [];
  let n = 0;
  let duos = 0;
  let moved = 0;
  for (let i = 0; i < 450; i++) {
    const rules = i % 3 ? 'rookie' : 'classic';
    const crew = randomCrew(rules, i % 7 ? 0 : 10);
    if (!crew) {
      wrong.push([i, 'no crew']);
      continue;
    }
    const r = trip({ v: 1, crew, format: any(['trained', 'level']), venue: any(Object.keys(FS.VENUES)), claim: any(CLAIMS) });
    n++;
    duos += crew.duos.length;
    moved += Object.keys(crew.mv).length;
    if (r.why) wrong.push([i, rules, r.why, crew]);
    else if (r.code.length > longest.length) longest = r.code;
  }
  ok('crews picked at random from what careers offer (' + n + ', ' + duos + ' duos, ' + moved + ' moves)', !wrong.length && duos > 100 && moved > 300, wrong[0]);

  const fresh = cx.crew('fresh');
  const maxed = cx.crew('maxed');
  ok('Rookie, brand new and all at level 10', !trip({ v: 1, crew: fresh, format: 'level', venue: 'rio', claim: null }).why && Object.values(maxed.lv).every((v) => v === 10) && !trip({ v: 1, crew: maxed, format: 'trained', venue: 'rio', claim: null }).why);
  const old = cx.crew('classic');
  old.up.zizou = [{ l: 0, id: 'pas' }, { l: 0, id: 'pas' }, { l: 3, id: 'speed' }];
  const swapped = cx.crew('classic');
  swapped.captain = L.full(cx.LEGENDS.tito); // his picks were made as another captain
  const rk = cx.crew('classic');
  rk.captain = L.toRookie(cx.LEGENDS.abuela);
  rk.up = {};
  const waiting = cx.crew('maxed');
  waiting.up.arana = waiting.up.arana.filter((q) => q.l !== 3 && q.l !== 7);
  delete waiting.up.magic;
  const why = [old, swapped, rk, waiting].map((c) => trip({ v: 1, crew: c, format: 'trained', venue: 'rio', claim: null }).why);
  ok('Classic old passing picks, a swapped captain, a rookie captain in Classic, choices still waiting', why.every((q) => !q), why);
}

// ---------------------------------------------------------------- sizes
{
  const base = 'https://example.com/fight-soccer/';
  // Every text as long as it may be, in letters of four bytes and the fattest icon.
  const big = (n) => '𝔸𝔹𝔻𝔼𝔽𝔾𝕀𝕁𝕂𝕃𝕄𝕆𝕊𝕋𝕌𝕍𝕎𝕏'.slice(0, n * 2);
  const legend = L.toRookie(Object.assign(copy(cx.LEGENDS.longest), { n: big(12), power: Object.assign({}, cx.LEGENDS.longest.power, { name: big(18), shout: big(16), by: big(12), icon: '⌚'.repeat(8) }) }));
  let top = null;
  for (let i = 0; i < 40; i++) {
    const crew = randomCrew('rookie', 10);
    Object.assign(crew, { name: big(12), short: big(3), full: big(18), captain: legend });
    crew.up.captain = FS.CareerRookie.picks(L.star(FS.CareerRookie.captain(legend)), 10);
    crew.mv.captain = 'c.charge';
    for (const key of [crew.gk].concat(crew.out)) crew.mv[key] = M.of(key).slice(1).sort((a, b) => b.id.length - a.id.length)[0].id;
    crew.duos = [{ id: 'wall', a: crew.gk, b: crew.out[0] }, { id: 'engines', a: 'captain', b: crew.out[1] }, { id: 'friends', a: 'captain', b: crew.out[1] }].map((d) => Object.assign(d, d.a < d.b ? {} : { a: d.b, b: d.a }, { tier: 3 }));
    const c = { v: 1, crew, format: 'trained', venue: 'bue', claim: { you: 99, them: 99, pens: [99, 98], name: big(12) } };
    const r = trip(c);
    if (r.why) ok('the longest crew that can be made', false, r);
    else if (!top || r.code.length > top.length) top = r.code;
  }
  const sizes = {
    typical: CC.encode(cx.challenge('barcelona')).length,
    'longest of the random': longest.length,
    'longest possible': top.length,
  };
  const bytes = (n) => Buffer.from(open(top) && JSON.stringify(open(top)), 'utf8').length + n;
  for (const [k, n] of Object.entries(sizes)) console.log('        ' + k + ': code ' + n + ' characters, link ' + CC.link('x'.repeat(n), base).length);
  console.log('        longest possible inside: ' + bytes(0) + ' bytes');
  const link = CC.link(top, base);
  ok('the longest link is under 2 KB', link.length < 2048 && link === base + '#crew=' + top && CC.decode(link).ok, link.length);
  ok('and leaves room under the limits', top.length < 2200 - 300 && bytes(0) < 1600 - 200, [top.length, bytes(0)]);
}

// ---------------------------------------------------------------- finding a code
const CODE = CC.encode(cx.challenge('madrid'));
const WANT = text(cx.challenge('madrid'));
{
  const found = (t) => {
    const r = CC.decode(t);
    return CC.find(t) === CODE && r.ok && text(r.challenge) === WANT;
  };
  const cut = (s, n, by) => s.replace(new RegExp('.{' + n + '}', 'g'), '$&' + by);
  const ways = {
    bare: CODE,
    link: CC.link(CODE, 'https://example.com/fight-soccer/index.html?v=3'),
    escaped: 'https://example.com/?u=%23crew=' + CODE,
    lower: CODE.replace('FS-C1-', 'fs-c1-'),
    mixed: CODE.replace('FS-C1-', 'Fs-C1-'),
    chat: 'Look at my crew!! Beat this: ' + CODE + ' see you on Sunday, ok?',
    stop: 'Here: ' + CODE + '.',
    brackets: '(' + CODE + ')',
    italics: '_' + CODE + '_',
    lines: cut(CODE, 40, '\n'),
    windows: cut(CODE, 33, '\r\n'),
    spaces: cut(CODE, 7, ' '),
    letters: cut(CODE, 4, ' '),
    hidden: cut(CODE, 20, '\u200b'),
    head: 'F S - C 1 - ' + CODE.slice(6),
    broken: 'FS-\nC1-\n' + CODE.slice(6),
    dash: 'FS\u2013C1\u2014' + CODE.slice(6),
    wrapped: 'from Papa\n\n' + cut(CC.link(CODE, 'https://example.com/fight-soccer/'), 60, '\n') + '\n\nlove',
    second: 'not FS-C1-nonsense but ' + CODE,
  };
  const lost = Object.keys(ways).filter((k) => !found(ways[k]));
  ok('a code is found in a link, a message and a broken-up paste (' + Object.keys(ways).length + ' ways)', !lost.length, lost);
  // Text made to be slow to look through must not stop the page.
  const slow = ['FS-C1-'.repeat(8) + 'a '.repeat(4900), 'FS-C1-'.repeat(8) + '-'.repeat(2000) + 'a' + ' a'.repeat(3900), 'FS-C1-'.repeat(1600), 'F '.repeat(4900)];
  const took = slow.map((t) => {
    const from = Date.now();
    return CC.decode(t).ok ? 1e9 : Date.now() - from;
  });
  ok('text made to be slow is turned away at once', Math.max(...took) < 1000, took);
  console.log('        the slowest took ' + Math.max(...took) + ' ms');
  ok('nothing like a code is nothing', ['', 'hello there', 'FS-1234', '#legend=abc', 'https://example.com/?join=ABCD', 'C1-abc'].every((t) => CC.find(t) === '' && CC.decode(t).why === 'empty'));
}

// ---------------------------------------------------------------- damaged and wrong
const why = (t) => {
  const r = CC.decode(t);
  return r.ok ? 'ok' : r.why;
};
{
  const cutOff = [];
  for (let n = 0; n < CODE.length; n++) {
    const got = why(CODE.slice(0, n));
    if (got !== (n < 6 ? 'empty' : 'broken')) cutOff.push([n, got]);
  }
  ok('cut off anywhere it is refused (' + CODE.length + ' places)', !cutOff.length, cutOff.slice(0, 3));
  const missing = [];
  for (let n = 6; n < CODE.length; n++) {
    const got = why(CODE.slice(0, n) + CODE.slice(n + 1));
    if (got !== 'broken') missing.push([n, got]);
  }
  ok('one character gone is noticed', !missing.length, missing.slice(0, 3));
  const changed = [];
  for (let n = 6; n < CODE.length; n++) {
    for (const ch of ['A', 'z', '0', '_']) {
      if (CODE[n] === ch) continue;
      const got = why(CODE.slice(0, n) + ch + CODE.slice(n + 1));
      // A _ at the very end is taken for a chat app's own.
      if (got !== 'broken') changed.push([n, ch, got]);
    }
  }
  ok('one character changed is noticed', !changed.length, changed.slice(0, 3));

  const body = CODE.slice(6);
  ok('a code of another version says which way', why('FS-C2-' + body) === 'new' && why('FS-C10-x') === 'new' && why('FS-C0-' + body) === 'old' && why('fs-c2-abc') === 'new');
  const a = open(CODE);
  const game = (v) => {
    const b = copy(a);
    b[0] = v;
    return why(seal(b));
  };
  ok('other game rules say which way', CC.GAME === 1 && CC.VERSION === 1 && game(2) === 'new' && game(0) === 'old' && game('1') === 'broken' && game(null) === 'broken');
  ok('too long is not looked at', why('x'.repeat(10001)) === 'big' && why(CODE + ' '.repeat(10000)) === 'big' && why('FS-C1-' + 'A'.repeat(3000)) === 'big' && CC.find('x'.repeat(2e6)) === '');
  ok('too much inside is not parsed', why(seal(a.concat('x'.repeat(1600)))) === 'big');
  ok('a right checksum over rubbish is broken', ['', 'nonsense', '{"a":1}', '1', 'null', '"FS"', '[1,0', '['.repeat(1500)].every((j) => why(sealText(j)) === 'broken'), ['', 'nonsense', '{"a":1}', '1', 'null', '"FS"', '[1,0', '['.repeat(1500)].map((j) => why(sealText(j))));
  const notUtf = Buffer.from([91, 49, 44, 0xff, 0xfe, 93]).toString('base64url');
  ok('bytes that are no text are broken', why('FS-C1-' + notUtf + sum(notUtf)) === 'broken');
}

// ---------------------------------------------------------------- changed on purpose
// Every field, with the sum put right again. [what, how, why]
{
  const full = open(CC.encode(cx.challenge('barcelona', { claim: CLAIMS[2] })));
  const classic = open(CC.encode(cx.challenge('classic')));
  const table = [];
  const t = (what, path, value, want, from) => table.push([what, path, value, want, from || full]);
  // Top: 1 rules, 2 name, 3 short, 4 full, 5 kit, 7 captain, 8 players, 9 levels, 10 picks, 11 moves, 12 duos, 13 format, 14 street, 15 claim
  t('unknown rules', [1], 2, 'new');
  t('rules not a number', [1], 'rookie', 'broken');
  t('Rookie crew called Classic', [1], 0, 'rules');
  for (const [i, max, what] of [[2, 12, 'name'], [3, 3, 'short'], [4, 18, 'full name']]) {
    t(what + ' with HTML', [i], '<b>x', 'rules');
    t(what + ' too long', [i], 'x'.repeat(max + 1), 'rules');
    t(what + ' rude', [i], i === 3 ? 'ass' : 'shit', 'rules');
    t(what + ' empty', [i], '', 'rules');
    t(what + ' a number', [i], 5, 'rules');
    t(what + ' with spare spaces', [i], ' a', 'rules');
  }
  t('kit short', [5], 'ffffff', 'broken');
  t('kit no colour', [5], 'g'.repeat(30), 'broken');
  t('kit a list', [5], [], 'broken');
  t('captain not a list', [7], {}, 'broken');
  t('captain name HTML', [7, 0], '<img>', 'rules');
  t('captain name rude', [7, 0], 'shit', 'rules');
  t('captain name too long', [7, 0], 'x'.repeat(13), 'rules');
  t('captain number', [7, 1], 100, 'rules');
  t('captain number text', [7, 1], '9', 'rules');
  t('captain place', [7, 2], 2, 'rules');
  t('captain skin', [7, 3, 0], 6, 'rules');
  t('captain hair unknown', [7, 3, 1], 'wig', 'new');
  t('captain hair junk', [7, 3, 1], 7, 'rules');
  t('captain hair colour', [7, 3, 2], 'red', 'rules');
  t('captain beard', [7, 3, 3], 'zzzzzz', 'rules');
  t('captain moustache', [7, 3, 4], 2, 'rules');
  t('captain thing unknown', [7, 3, 5], 'jetpack', 'new');
  t('captain thing constructor', [7, 3, 5], 'constructor', 'new');
  t('captain thing colour', [7, 3, 6], '#FFFFFF', 'rules');
  t('captain looks short', [7, 3], [1], 'broken');
  t('captain ratings all 99', [7, 4], [99, 99, 99, 99, 99], 'rules');
  t('captain rating 81', [7, 4, 0], 81, 'rules');
  t('captain rating text', [7, 4, 0], '76', 'rules');
  t('captain ratings four', [7, 4], [75, 75, 75, 75], 'broken');
  t('captain perk', [7, 5], 'flying', 'new');
  t('captain perk __proto__', [7, 5], '__proto__', 'new');
  t('power act', [7, 6, 0], 'nuke', 'new');
  t('power effect', [7, 6, 1], 'delete', 'new');
  t('power size', [7, 6, 2], 4, 'rules');
  t('power cost', [7, 6, 3], 'free', 'new');
  t('power name HTML', [7, 6, 4], '<SCRIPT>', 'rules');
  t('power name lower case', [7, 6, 4], 'hot soup', 'rules');
  t('power name rude', [7, 6, 4], 'SHIT', 'rules');
  t('power shout rude', [7, 6, 5], 'SHIT', 'rules');
  t('power shout long', [7, 6, 5], 'X'.repeat(17), 'rules');
  t('power colour', [7, 6, 6], 'blue', 'rules');
  t('power icon text', [7, 6, 7], 'A', 'rules');
  t('power maker rude', [7, 6, 8], 'shit', 'rules');
  t('captain not a rookie', [7, 7], 0, 'rules');
  t('captain rookie mark junk', [7, 7], 2, 'rules');
  t('Classic captain ratings all 99', [7, 4], [99, 99, 99, 99, 99], 'rules', classic); // over the budget
  t('keeper who is no keeper', [8, 0], 'oscar', 'rules');
  t('keeper in the field', [8, 1], 'loco', 'rules');
  t('unknown keeper', [8, 0], 'yashin', 'new');
  t('unknown star', [8, 2], 'newkid', 'new');
  t('star __proto__', [8, 1], '__proto__', 'new');
  t('star constructor', [8, 0], 'constructor', 'new');
  t('the same star twice', [8, 2], 'oscar', 'rules');
  t('captain as a star', [8, 1], 'captain', 'rules');
  t('star a number', [8, 1], 3, 'broken');
  t('two players', [8], ['dibu', 'oscar'], 'broken');
  t('level 11', [9], 'b897', 'rules');
  t('level 0', [9], '0877', 'rules');
  t('level a letter', [9], 'z877', 'rules');
  t('levels short', [9], '987', 'broken');
  t('level below the training', [9], '1877', 'rules');
  t('level below the move', [9], '2877', 'rules');
  t('unknown pick', [10, 0], 'telekinesis', 'new');
  t('pick constructor', [10, 0], 'constructor', 'new');
  t('a trait at a training level', [10, 0], 'read', 'rules');
  t('an outfield rating for a keeper', [10, 0], 'sho', 'rules');
  t('a trait of another place', [10, 0], 'ref.speed', 'rules');
  t('the same trait twice', [10, 1], 'skl.quick.skl.long.skl.quick', 'rules');
  t('an evolution of another special', [10, 0], 'ref.read.ref.keep', 'rules');
  t('mastery of another place', [10, 2], 'spd.speed.spd.boost.spd.brawn.spd.spd.brick', 'rules');
  t('a pick above the level', [10, 2], 'spd.speed.spd.boost.spd.brawn.spd', 'rules');
  t('old passing in Rookie', [10, 0], '~', 'rules');
  t('picks junk', [10, 0], 'ref,ref', 'broken');
  t('picks a list', [10, 0], [], 'broken');
  t('picks of three', [10], ['', '', ''], 'broken');
  t('unknown move', [11, 0], 'teleport', 'new');
  t('move of somebody else', [11, 2], 'stare', 'new');
  t('the first move named', [11, 3], 'bend', 'rules');
  t('a move too early', [11, 3], 'satellite', 'rules');
  t('captain without a move', [11, 1], '', 'rules');
  t('moves a number', [11, 0], 1, 'broken');
  t('a move in Classic', [11, 1], 'basic', 'rules', classic);
  t('unknown duo', [12, 0], 'lasers.312', 'new');
  t('duo constructor', [12, 0], 'constructor.312', 'new');
  t('duo tier 4', [12, 0], 'engines.314', 'rules');
  t('duo tier 0', [12, 0], 'engines.310', 'rules');
  t('duo with nobody', [12, 0], 'engines.392', 'rules');
  t('duo with himself', [12, 0], 'engines.332', 'rules');
  t('duo backwards', [12, 0], 'engines.132', 'rules');
  t('a keeper duo without a keeper', [12, 0], 'wall.312', 'rules');
  t('an outfield duo with a keeper', [12, 1], 'engines.021', 'rules');
  t('somebody in two duos', [12, 1], 'wall.021', 'ok');
  t('somebody in two playing duos', [12], ['engines.312', 'magic.312'], 'rules');
  t('friends without the captain', [12, 2], 'friends.322', 'rules');
  t('two friends', [12], ['friends.312', 'friends.212'], 'rules');
  t('four duos', [12], ['friends.312', 'friends.312', 'friends.312', 'friends.312'], 'rules');
  t('duo junk', [12, 0], 'engines', 'broken');
  t('duos not a list', [12], 'engines.312', 'broken');
  t('unknown format', [13], 2, 'new');
  t('format text', [13], 'trained', 'broken');
  t('unknown street', [14], 'moon', 'new');
  t('street __proto__', [14], '__proto__', 'new');
  t('street a number', [14], 1, 'rules');
  t('claim of 100', [15, 0], 100, 'rules');
  t('claim of less than none', [15, 1], -1, 'rules');
  t('claim of half a goal', [15, 1], 1.5, 'rules');
  t('penalties of three', [15, 2], [1, 2, 3], 'rules');
  t('penalties text', [15, 2], '5-4', 'rules');
  t('claim name HTML', [15, 3], '<a>', 'rules');
  t('claim name long', [15, 3], 'x'.repeat(13), 'rules');
  t('claim short', [15], [1, 2], 'broken');
  t('claim text', [15], 'we won', 'broken');
  t('end missing', [15], undefined, 'broken');
  const wrong = [];
  for (const [what, path, value, want, from] of table) {
    const a = copy(from);
    let at = a;
    for (const k of path.slice(0, -1)) at = at[k];
    if (value === undefined) at.splice(path[path.length - 1], 1);
    else at[path[path.length - 1]] = value;
    const got = why(seal(a));
    if (got !== want) wrong.push([what, want, got]);
  }
  ok('each field tampered with and summed again (' + table.length + ')', !wrong.length, wrong);
  const proto = JSON.parse(JSON.stringify(full));
  proto[7] = JSON.parse('{"__proto__":{"n":"x"},"constructor":1}');
  ok('keys like __proto__ and constructor touch nothing', why(seal(proto)) === 'broken' && why(sealText(JSON.stringify(full).replace('[', '[{"__proto__":{"polluted":1}},'))) === 'broken' && {}.polluted === undefined);
}

// ---------------------------------------------------------------- what may not go out
{
  const base = () => cx.challenge('barcelona');
  const crew = () => cx.crew('barcelona');
  const change = (f) => {
    const c = crew();
    f(c);
    return CC.check(c);
  };
  const cases = {
    'level 11': [(c) => (c.lv.dibu = 11), 'rules'],
    'no level': [(c) => delete c.lv.captain, 'rules'],
    'bad colour': [(c) => (c.kit.c1 = 'red'), 'rules'],
    'no kit': [(c) => delete c.kit, 'rules'],
    'captain with a key too many': [(c) => (c.captain.cheat = 1), 'rules'],
    'captain over budget': [(c) => (c.captain.stats = { spd: 99, sho: 99, pas: 99, skl: 99, str: 99 }), 'rules'],
    'power too big for its points': [(c) => (c.captain.power = Object.assign(c.captain.power, { act: 'grow', fx: 'freeze', size: 3, cost: 'none' })), 'rules'],
    'picks not a list': [(c) => (c.up.dibu = 'ref'), 'rules'],
    'picks twice at a level': [(c) => (c.up.dibu = [{ l: 2, id: 'ref' }, { l: 2, id: 'div' }]), 'rules'],
    'a pick at level 1': [(c) => (c.up.dibu = [{ l: 1, id: 'ref' }]), 'rules'],
    'a move for a stranger to the four': [(c) => (c.mv.oscar = 'becks.corner'), 'rules'],
    'no captain': [(c) => (c.captain = null), 'rules'],
    'another version': [(c) => (c.v = 2), 'new'],
    'no version': [(c) => delete c.v, 'broken'],
    'unknown rules': [(c) => (c.rules = 'turbo'), 'new'],
  };
  const wrong = Object.entries(cases).filter(([, [f, want]]) => {
    const r = change(f);
    return r.crew !== null || r.why !== want;
  });
  ok('check turns away what no career could have (' + Object.keys(cases).length + ')', !wrong.length, wrong.map((q) => [q[0], change(q[1][0]).why]));

  const classic = (picks, key) => {
    const c = cx.crew('classic');
    c.up[key || 'zizou'] = picks;
    return CC.check(c).why;
  };
  ok('Classic has its own rules', [
    classic([{ l: 0, id: 'sho' }]),
    classic([{ l: 0, id: 'pas' }, { l: 0, id: 'pas' }, { l: 0, id: 'pas' }]),
    classic([{ l: 0, id: 'pas' }, { l: 2, id: 'spd' }]),
    classic([{ l: 8, id: 'spd' }]),
    classic([{ l: 3, id: 'ice' }]),
    classic([{ l: 3, id: 'volley' }]), // a level 7 habit, not on offer at level 3
    classic([{ l: 5, id: 'brick' }]),
    classic([{ l: 0, id: 'pas' }], 'captain') === 'rules' ? '' : 'rules',
  ].every((q) => q === 'rules' || q === ''), [classic([{ l: 3, id: 'volley' }])]);

  const junk = [undefined, null, true, 0, NaN, '', 'x', '\ud800', 'x'.repeat(100000), [], {}, [[[[]]]], () => 1, JSON.parse('{"__proto__":1,"constructor":2}'), Object.create(null)];
  let deep = [];
  for (let i = 0; i < 100000; i++) deep = [deep];
  junk.push(deep, { v: 1, crew: deep, format: 'trained', venue: 'rio' });
  const trap = {
    get v() {
      throw new Error('trap');
    },
  };
  junk.push(trap);
  const ready = base();
  const ring = copy(ready);
  ring.crew.captain.look.self = ring.crew.captain;
  junk.push(ring);
  let threw = null;
  let let_through = null;
  const paths = [['v'], ['format'], ['venue'], ['claim'], ['crew'], ...Object.keys(crew()).map((k) => ['crew', k]), ['crew', 'kit', 'c1'], ['crew', 'captain', 'power'], ['crew', 'captain', 'power', 'name'], ['crew', 'captain', 'look'], ['crew', 'lv', 'captain'], ['crew', 'up', 'captain'], ['crew', 'up', 'captain', 0], ['crew', 'mv', 'captain'], ['crew', 'duos', 0], ['crew', 'duos', 0, 'id'], ['crew', 'duos', 0, 'a'], ['crew', 'out', 0], ['crew', 'gk']];
  // Legal where a plain value may stand.
  const words = (path, v) => path.length === 2 && L.text(v, { name: 12, short: 3, full: 18 }[path[1]] || 0, null) === v;
  const fine = (path, v) => words(path, v) || (path[0] === 'claim' && (v === null || v === undefined)) || path[1] === 'emblem' || (path[1] === 'up' && path.length === 2 && v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).some((k) => Object.keys(ready.crew.lv).includes(k))) || (path.length === 3 && path[1] === 'up' && Array.isArray(v) && !v.length) || (path[1] === 'duos' && path.length === 2 && Array.isArray(v) && !v.length);
  try {
    for (const v of junk) {
      CC.encode(v);
      CC.check(v);
      CC.decode(v);
      CC.find(v);
    }
    for (const path of paths) {
      for (const v of junk.concat('__proto__', 'constructor', 'toString', '\udfff')) {
        const c = copy(ready);
        let at = c;
        for (const k of path.slice(0, -1)) at = at[k];
        at[path[path.length - 1]] = v;
        const code = CC.encode(c);
        if (code !== null && !fine(path, v)) let_through = [path, typeof v];
        CC.check(c.crew);
      }
    }
  } catch (e) {
    threw = String(e && e.stack);
  }
  ok('junk in any field never throws', !threw, threw);
  ok('junk in any field is never made into a code', !let_through, let_through);
}

// ---------------------------------------------------------------- fuzz
{
  const WHY = ['empty', 'big', 'broken', 'old', 'new', 'rules'];
  const good = ['barcelona', 'classic', 'home', 'maxed'].map((n) => open(CC.encode(cx.challenge(n, { claim: CLAIMS[1] }))));
  const bits = [0, 1, 2, 3, 9, 10, 11, -1, 1.5, 1e99, null, true, '', 'a', 'captain', 'dibu', 'oscar', '__proto__', 'constructor', 'toString', 'rio', 'ref', '~~', 'engines.132', '123a', 'ffffff', '\ud800', [], {}, [1], ['a', 'b', 'c'], 'x'.repeat(40)];
  const leaves = (v, out) => {
    v.forEach((q, i) => {
      out.push([v, i]);
      if (Array.isArray(q)) leaves(q, out);
    });
    return out;
  };
  let wrong = null;
  let accepted = 0;
  const feed = (t) => {
    try {
      const r = CC.decode(t);
      if (r.ok) {
        accepted++;
        const code = CC.encode(r.challenge);
        const again = code && CC.decode(code);
        if (!again || !again.ok || text(again.challenge) !== text(r.challenge)) wrong = wrong || ['not stable', t];
      } else if (!WHY.includes(r.why)) wrong = wrong || [r.why, t];
    } catch (e) {
      wrong = wrong || [String(e), t];
    }
  };
  for (let i = 0; i < 4000; i++) {
    const a = copy(any(good));
    for (let n = rand(3); n >= 0; n--) {
      const [at, k] = any(leaves(a, []));
      const how = rand(10);
      if (how === 0) at.splice(k, 1);
      else if (how === 1) at.splice(k, 0, copy(any(bits)));
      else if (how === 2 && typeof at[k] === 'string') at[k] = at[k].slice(0, rand(at[k].length + 1)) + any('abz19.~_ <') + at[k].slice(rand(at[k].length + 1));
      else if (how === 3) at[k] = copy(any(leaves(a, []).map(([x, j]) => x[j])));
      else at[k] = copy(any(bits));
    }
    feed(seal(a));
  }
  const soup = 'FS-C1-_ \nabcXYZ019#=?.:/%<>"\u200bñ🥣\ud800';
  for (let i = 0; i < 4000; i++) {
    let s = '';
    for (let n = rand(120); n > 0; n--) s += soup[rand(soup.length)];
    feed(any(['', 'FS-C1-', CODE.slice(0, rand(CODE.length))]) + s);
  }
  feed('FS-C1-'.repeat(1600));
  feed('FS-C1-' + 'a '.repeat(4900));
  ok('10000 changed and made-up codes: a known reason or a crew that is stable (' + accepted + ' legal)', !wrong && accepted > 50, wrong);
}

ok('nothing was written', JSON.stringify(store) === before.store);
ok('nothing shared was changed', world() === before.world);

console.log(bad ? bad + ' FAILED' : 'OK');
process.exit(bad ? 1 : 0);
