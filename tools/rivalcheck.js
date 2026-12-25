'use strict';
// Headless check of the rivalry in js/career.js: fourteen homes and your own, the
// record, heat, how the rival grows, challenges and stakes. FS.CareerRival is stood
// in for here, so this checks the engine's side of it only.
//   node tools/rivalcheck.js
const game = require('./headless.js');
const shape = require('./careershape.js');

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
function part(what, f) {
  try {
    f();
  } catch (e) {
    ok(what + ' threw', false, String(e.stack || e).split('\n').slice(0, 4).join(' | '));
  }
}
const J = JSON.stringify;
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const w = game();
const FS = w.FS;
const C = FS.Career;
const G = FS.CareerGrowth;
const Ch = FS.CareerChapters;
const KEY = C.KEY;

// ------------------------------------------------------------------ stand-ins
const R = FS.CareerRival;
function standIn() {
  Object.assign(R, {
    TAGS: { rout: { icon: '💥', text: 'A thrashing', you: true }, pens: { icon: '🎯', text: 'Penalties', you: false } },
    tags: (report, won, pens) => (pens ? ['pens', 'nothing'] : won ? ['rout'] : []),
    heatAfter: (heat, m) => Math.max(0, Math.min(100, heat + (m ? 15 : -3))),
    level: (heat) => ({ n: Math.min(4, Math.floor(heat / 20)), name: 'HEAT ' + Math.min(4, Math.floor(heat / 20)), icon: '🔥', text: 'Warm' }),
    // XP for a story match, and now and then a signing of their own.
    grow(rival, ev, random) {
      if (ev.story) for (const k of [rival.captain, rival.gk].concat(rival.out, rival.bench)) rival.people[k] = { xp: ((rival.people[k] || {}).xp || 0) + 30 };
      const free = ev.free.filter((id) => FS.STARS.find((s) => s.id === id).pos !== 'gk');
      if (random() < 0.3 && free.length) rival.bench.push(free[Math.floor(random() * free.length)]);
      return rival;
    },
    up: (rival, key, base) => {
      const xp = (rival.people[key === 'captain' ? rival.captain : key] || {}).xp || 0;
      const n = G.levelOf(xp).level - 1;
      return Array.from({ length: n }, (x, i) => ({ l: i + 2, id: base.pos === 'gk' ? 'ref' : 'spd' }));
    },
    talk: (when, ctx) => when + ' ' + ctx.meetings.length,
    challenge(ctx) {
      const kind = ['revenge', 'dare', 'stake'][ctx.seq % 3];
      return {
        id: kind + ctx.seq, kind, title: 'A ' + kind.toUpperCase(), text: 'Come on then.', reward: 'Something', star: null,
        fixture: { id: 'ch-' + kind, kind: 'challenge', title: 'A ' + kind.toUpperCase(), rules: { difficulty: 'normal' }, opponent: 'rival', talk: {} },
      };
    },
    profile: (ctx) => ({ moments: ctx.meetings.length ? [{ icon: '⚽', text: 'The first one', when: 'Rio' }] : [] }),
  });
}

// ------------------------------------------------------------------- helpers
function device() {
  const d = { mem: {}, writes: 0, fail: Infinity };
  d.getItem = (k) => (Object.prototype.hasOwnProperty.call(d.mem, k) ? d.mem[k] : null);
  d.setItem = (k, v) => {
    if (++d.writes >= d.fail) throw new Error('full');
    d.mem[k] = String(v);
  };
  d.removeItem = (k) => delete d.mem[k];
  return d;
}
const tab = (d, seed) => {
  const c = C.create({ storage: d, random: seeded(seed === undefined ? 1 : seed) });
  c.load();
  return c;
};
const misshapen = [];
const shaped = (kind, v) => {
  if (v) for (const p of shape[kind](v)) if (misshapen.length < 8) misshapen.push(kind + ' ' + p);
  return v;
};
const res = (p, won, o) => Object.assign({ attempt: p.attempt, score: won ? [3, 1] : [1, 2], pens: null, winner: won ? 0 : 1, report: null }, o);
const play = (c, won, what, o) => {
  const p = c.begin(what);
  return p && shaped('outcome', c.finish(res(p, won, o)));
};
const look = (c) => {
  shaped('vm', c.view());
  shaped('rivalry', c.rivalry());
};
const saved = (d) => JSON.parse(d.mem[KEY]);
const crew = (s) => [s.team.gk].concat(s.team.out, s.team.bench);
const theirs = (s) => [s.rival.gk].concat(s.rival.out, s.rival.bench);
const apart = (s) => new Set(crew(s).concat(theirs(s))).size === crew(s).length + theirs(s).length && s.rival.bench.length <= 2 && s.team.bench.length <= 6;
// Past whatever is waiting: packs and the captain are not matches.
function clear(c) {
  for (let i = 0; i < 30 && c.view(); i++) {
    const v = c.view();
    if (v.stage === 'captain') c.captain(null);
    else if (v.stage === 'pack') {
      if (v.pack.offer) c.choose(v.pack.offer[0].id, v.pack.id, v.team.full ? v.team.bench[0].id : undefined);
      else c.theme(v.pack.id, v.pack.themes[0].id);
    } else return;
  }
}
const step = (c, won, what, o) => (clear(c), play(c, won, what, o));

// ---------------------------------------------------------------- your own home
const HOME = { name: 'Sevilla', crew: 'Night Owls', kit: 2, rival: 'Cadiz', rivalCrew: 'Sardines', rivalKit: 5 };
part('a home of your own', () => {
  ok('eight kits, all different', C.KITS.length === 8 && new Set(C.KITS.map((k) => k.c1 + k.c2)).size === 8 && C.KITS.every((k) => ['c1', 'c2', 'shorts', 'socks', 'gk'].every((q) => /^#[0-9a-f]{6}$/.test(k[q]))));
  ok('names are cleaned, and a refused word is nothing', C.cleanName('  Sevi<lla>  ', 12) === 'Sevilla' && C.cleanName('A very long name indeed', 12).length <= 12 && C.cleanName('shit', 12) === '' && C.cleanName('', 12) === '' && C.cleanName(7, 12) === '' && C.cleanName(null) === '');
  const d = device();
  const c = tab(d);
  const no = [{ name: '' }, { crew: 'shit' }, { rival: 'sevilla' }, { rivalCrew: 'night owls' }, { kit: 5 }, { kit: 8 }, { rivalKit: -1 }, { kit: '2' }, { name: undefined }];
  ok('the same name or kit twice, or a bad one, is refused', no.every((o) => !c.start({ custom: Object.assign({}, HOME, o) })) && !c.start({}) && !c.start({ custom: null }) && d.mem[KEY] === undefined);
  ok('it starts', c.start({ custom: HOME }));
  const v = shaped('vm', tab(d).view());
  ok('both sides wear what was asked, after a reload', v.origin.id === 'custom' && v.origin.name === 'Sevilla' && v.origin.crew === 'Night Owls' && J(v.origin.kit) === J(C.KITS[2]) && v.rival.origin.name === 'Cadiz' && J(v.rival.origin.kit) === J(C.KITS[5]) && saved(d).origin.name === 'Sevilla');
  const p = c.begin();
  ok('and plays', p.sides[0].name === 'Sevilla' && p.sides[1].name === 'Cadiz' && !!c.finish(res(p, true)));
  ok('the album takes it as a home of your own', JSON.parse(d.mem[FS.Collection.KEY]).careers[saved(d).id].origin === 'custom');

  const junk = [undefined, null, 7, '', 'x', 'shit', [], {}, -1, 99, 'Cadiz', 'Sevilla', '__proto__'];
  const text = d.mem[KEY];
  const wrong = [];
  for (const key of Object.keys(HOME).concat('all')) {
    for (const value of junk) {
      const e = device();
      const o = JSON.parse(text);
      if (key === 'all') {
        if (!value || typeof value !== 'object') continue;
        o.origin = value;
      } else if (value === undefined) delete o.origin[key];
      else o.origin[key] = value;
      e.mem[KEY] = J(o);
      try {
        const q = tab(e);
        const got = q.view();
        clear(q);
        const plan = q.begin();
        if (!got || got.origin.name === got.rival.origin.name || J(got.origin.kit) === J(got.rival.origin.kit) || !plan || !q.finish(res(plan, true))) wrong.push([key, value]);
      } catch (x) {
        wrong.push([key, value, x.message]);
      }
    }
  }
  ok('a damaged home of your own is repaired and playable', !wrong.length, wrong.slice(0, 5));
});

// ------------------------------------------------------ without the rival's mind
part('without FS.CareerRival', () => {
  for (const k of Object.keys(R)) delete R[k];
  const d = device();
  const c = tab(d);
  c.start('portugal');
  const a = step(c, true);
  step(c, false);
  look(c);
  const v = c.rivalry();
  ok('the engine counts on its own: record, goals, streak', a.rivalry && v.record.w + v.record.l >= 1 && v.goals[0] === 3 && v.heat === 0 && v.level.n === 0 && v.challenge === null && v.matches.length === v.record.w + v.record.l && !misshapen.length, [v.record, misshapen]);
  standIn();
});

// ------------------------------------------------------- whom you passed up
part('the one you passed up keeps the shirt', () => {
  standIn();
  const plain = R.grow;
  // A rival who signs somebody better after every match, and benches whoever is new.
  R.grow = (rival, ev) => {
    const out = JSON.parse(JSON.stringify(rival));
    const id = ev.free.find((k) => FS.STARS.find((q) => q.id === k).pos !== 'gk');
    if (!id) return out;
    out.bench = [out.out[0], out.out[1]];
    out.out = [out.out[1], id];
    out.bench = out.bench.filter((k) => !out.out.includes(k));
    out.people[id] = { xp: 0 };
    return out;
  };
  let met = 0;
  for (const home of ['madrid', 'london', 'mexico', 'turin']) {
    const c = tab(device());
    c.start(home);
    let sig = null;
    for (let i = 0; i < 4; i++) {
      const p = c.begin();
      if (sig && p.sides[1].captain.n === c.view().rival.captain.n && p.sides[1].out.includes(sig)) met++;
      c.finish({ attempt: p.attempt, score: [2, 0], pens: null, winner: 0, report: null });
      if (c.view().stage === 'pack') {
        c.theme(null, c.view().pack.themes[0].id);
        const s = c.choose(c.view().pack.offer[0].id);
        sig = s.rival && s.rival.id;
      }
    }
    if (!sig) met++; // three keepers: they signed nobody
  }
  R.grow = plain;
  ok('they are in the derby whatever else the rival signs', met === 4, met);
});

// ------------------------------------------------------------ one match at a time
part('once per match', () => {
  standIn();
  const d = device();
  const c = tab(d);
  c.start('mexico');
  const p = c.begin();
  const out = shaped('outcome', c.finish(res(p, true)));
  ok('the first meeting moves heat and says what happened', out.rivalry.before === 0 && out.rivalry.after === 15 && J(out.rivalry.tags) === J([{ icon: '💥', text: 'A thrashing' }]) && out.rivalry.signed === null && saved(d).meetings[0].tags.join() === 'rout', out.rivalry);
  const text = d.mem[KEY];
  ok('a second finish does nothing', c.finish(res(p, true)) === null && c.finish(res(p, false)) === null && d.mem[KEY] === text);
  const e = tab(d, 9);
  look(c);
  ok('the same after a reload, and looking writes nothing', J(e.view()) === J(c.view()) && J(e.rivalry()) === J(c.rivalry()) && e.finish(res(p, true)) === null && d.mem[KEY] === text);
  const s = saved(d);
  ok('a challenge is offered after it, and their picks are kept', !!s.challenge && s.rival.people[s.rival.gk].xp === 30 && s.rival.people[s.rival.gk].picks.length === G.levelOf(30).level - 1);
  clear(c);
  const had = saved(d);
  const replay = c.begin({ fx: 'first' });
  const got = c.finish(res(replay, false));
  ok('a replay moves nothing between you', got.rivalry === null && J(saved(d).totals) === J(had.totals) && saved(d).heat === had.heat && J(saved(d).rival) === J(had.rival) && J(saved(d).challenge) === J(had.challenge));
});

// ------------------------------------------------------------------ challenges
// Plays story and challenges until a challenge of this kind is on the table.
function until(c, d, kind) {
  for (let i = 0; i < 40; i++) {
    clear(c);
    const q = saved(d).challenge;
    if (q && q.kind === kind) return q;
    if (q && q.kind !== 'stake') play(c, false, { challenge: true });
    else {
      const id = c.view().rivalry.challenge && c.rivalry().stakes[0];
      if (id) c.stake(id.id);
      if (q) play(c, false, { challenge: true });
    }
    play(c, true);
  }
  return null;
}
part('challenges', () => {
  standIn();
  const d = device();
  const c = tab(d, 4);
  c.start('colombia');
  ok('none before you have met', c.begin({ challenge: true }) === null && !c.stake('bala'));

  until(c, d, 'revenge');
  let had = saved(d);
  let p = c.begin({ challenge: true });
  ok('a challenge is against the rival’s own crew', p && p.kind === 'challenge' && p.sides[1].name === 'Venezuela' && p.sides[1].gk === had.rival.gk && J(p.sides[1].out) === J(had.rival.out));
  let out = shaped('outcome', c.finish(res(p, true)));
  ok('revenge won: a rivalry pack, a meeting, and no new one straight away', out.kind === 'challenge' && saved(d).packs.some((q) => q.kind === 'rivalry') && saved(d).totals.w === had.totals.w + 1 && saved(d).meetings.slice(-1)[0].challenge === 'revenge' && saved(d).challenge === null, [out.rewards, saved(d).challenge]);
  step(c, true);
  ok('another match, and they have a new one', !!saved(d).challenge);

  until(c, d, 'dare');
  had = saved(d);
  out = play(c, true, { challenge: true });
  ok('a dare won: 30 XP on top for the four', out.rewards.some((q) => q.name === '+30 XP') && out.gains.every((g) => g.gained >= 30), out.rewards);

  until(c, d, 'stake');
  const v = shaped('rivalry', c.rivalry());
  ok('a stake needs a name', c.begin({ challenge: true }) === null && v.challenge.star === null && v.stakes.length >= 3 && !c.stake('tarzan') && !c.stake('nobody') && !c.stake('__proto__'));
  const want = v.stakes.find((q) => q.pos !== 'gk').id;
  ok('naming one, and taking the name back', c.stake(want) && c.view().rivalry.challenge.star.id === want && c.stake(null) && c.view().rivalry.challenge.star === null && c.stake(want) && tab(d).view().rivalry.challenge.star.id === want);
  had = saved(d);
  out = play(c, false, { challenge: true });
  ok('losing costs nothing but the try', J(theirs(saved(d))).includes(want) && !crew(saved(d)).includes(want) && saved(d).stakeTries[want] === 1 && out.rivalry.signed === null && J(crew(saved(d))) === J(crew(had)));

  // Three tries, and they play a level down.
  const s = saved(d);
  for (const k of [s.rival.captain].concat(theirs(s))) s.rival.people[k] = { xp: G.XP[5] };
  s.challenge = { id: 'x', kind: 'stake', title: 'T', text: 'T', reward: 'R', star: s.rival.out[0], fixture: null };
  s.stakeTries = { [s.rival.out[0]]: 2 };
  const e = device();
  e.mem[KEY] = J(s);
  const full = tab(e).begin({ challenge: true });
  s.stakeTries[s.rival.out[0]] = 3;
  e.mem[KEY] = J(s);
  const easy = tab(e).begin({ challenge: true });
  ok('after three tries they are a level down', full.sides[1].up.captain.length === 5 && easy.sides[1].up.captain.length === 4, [full.sides[1].up, easy.sides[1].up]);

  // Every one of them, keepers too, can be had.
  let fine = true;
  const had2 = [];
  for (const id of theirs(saved(d))) {
    const f = device();
    f.mem[KEY] = d.mem[KEY];
    const q = tab(f);
    until(q, f, 'stake');
    const now = theirs(saved(f));
    const who = now.includes(id) ? id : now[0];
    if (!q.stake(who)) {
      fine = 'refused ' + who;
      break;
    }
    const got = play(q, true, { challenge: true });
    const t = saved(f);
    had2.push(who);
    const here = crew(t).includes(who) || t.packs.some((k) => k.offer && k.offer.includes(who));
    if (!got || !here || theirs(t).includes(who) || !apart(t) || !got.rivalry.signed || got.rivalry.signed.id !== who) fine = [who, got && got.rivalry];
  }
  ok('each of theirs can be won: ' + had2.join(' '), fine === true, fine);
});

// ------------------------------------------------------------------ a long feud
part('a long feud', () => {
  standIn();
  let problem = null;
  let longest = null;
  for (let seed = 0; seed < 12 && !problem; seed++) {
    const d = device();
    let c = tab(d, seed);
    c.start(Object.keys(C.ORIGINS)[seed % 14]);
    const r = seeded(seed + 100);
    let counted = 0;
    for (let i = 0; i < (seed ? 30 : 160) && !problem; i++) {
      clear(c);
      const q = saved(d).challenge;
      if (q && q.kind === 'stake' && !q.star) c.stake(c.rivalry().stakes[0].id);
      const out = q && r() < 0.9 ? play(c, r() < 0.5, { challenge: true }) : play(c, r() < 0.7);
      if (!out) problem = 'no match';
      const s = saved(d);
      if (!apart(s)) problem = 'somebody twice: ' + crew(s) + ' / ' + theirs(s);
      const total = s.totals.w + s.totals.l;
      if (total < counted || s.meetings.length > 60) problem = 'record ' + counted + ' to ' + total;
      counted = total;
      if (i % 7 === 0) {
        look(c);
        const next = tab(d, seed + i);
        if (J(next.view()) !== J(c.view()) || J(next.rivalry()) !== J(c.rivalry())) problem = 'differs after a reload';
        c = next;
      }
    }
    if (!seed) longest = c.rivalry();
  }
  ok('twelve careers: nobody in two crews, the record only grows, reloads agree', !problem, problem);
  ok('past sixty meetings the list is cut and the record is not', longest.record.w + longest.record.l > 60 && longest.matches.length === 60 && longest.goals[0] + longest.goals[1] > 100 && !!longest.best && !!longest.worst, [longest.record, longest.matches.length]);
  ok('they signed somebody, and it is told', longest.signings.length > 0 || longest.bench.length > 0);
});

// --------------------------------------------------------- a chapter of its own
const OWN = {
  id: 'own', v: 1, n: 8, name: 'OWN', city: 'Town', venue: 'par', after: 'rio', ui: () => ({}),
  fresh: () => ({ wins: 0, last: '' }),
  read: (r) => (r && Number.isInteger(r.wins) ? JSON.parse(J(r)) : null),
  view: (s, ctx) => ({ up: Object.keys(ctx.rival.up).length, meetings: ctx.meetings.length }),
  plan: (s, ctx, attempt) => ({
    v: 1, attempt, chapter: 'own', fixture: 3, title: 'THE REMATCH', kind: 'cup', replay: false, venue: 'par', difficulty: 'easy', duration: 90, items: null, ending: 'pens', fight: null, start: null,
    sides: [
      { name: ctx.origin.name, short: ctx.origin.short, full: ctx.origin.crew, kit: ctx.origin.kit, captain: ctx.you.captain, gk: ctx.you.gk, out: ctx.you.out },
      { name: 'Them', short: 'THM', full: 'Them', kit: ctx.rivalOrigin.kit, captain: ctx.rival.captain, gk: ctx.rival.gk, out: ctx.rival.out, up: ctx.rival.up },
    ],
  }),
  report: () => ({}),
  finish: (s, ctx, plan, result) => (s.last === result.attempt ? null : { state: { wins: s.wins + 1, last: result.attempt }, outcome: { replay: false, meeting: true }, grants: [] }),
  act: () => null,
  stars: () => ({ got: 0, max: 3 }),
  cleared: () => false,
};
part('across chapters', () => {
  standIn();
  if (!Ch.add(OWN)) return ok('the test chapter is accepted', false);
  const d = device();
  const c = tab(d, 2);
  c.start('london');
  for (let i = 0; i < 12 && c.view().chapters.find((q) => q.id === 'own').state === 'locked'; i++) step(c, true);
  clear(c);
  const was = saved(d);
  c.travel('own');
  ok('the rival comes along as they are', c.view().rival.origin.name === 'Manchester' && c.own.view('own').up > 0 && c.own.view('own').meetings === was.meetings.length);
  const p = c.own.begin('own');
  const got = c.own.finish(res(p, false), {});
  const s = saved(d);
  ok('a match the chapter calls a meeting is one', !!got.rivalry && s.totals.l === was.totals.l + 1 && s.meetings.slice(-1)[0].ch === 'own' && s.meetings.slice(-1)[0].n === 3 && s.meetings.slice(-1)[0].title === 'THE REMATCH' && s.rival.people[s.rival.gk].xp === was.rival.people[was.rival.gk].xp + 30);
  ok('once', c.own.finish(res(p, false), {}) === null && saved(d).totals.l === s.totals.l && c.rivalry().matches[0].title === 'THE REMATCH');
  c.travel('rio');
  ok('and back again, nothing forgotten', J(c.rivalry().record) === J({ w: s.totals.w, l: s.totals.l }) && J(tab(d).rivalry()) === J(c.rivalry()));
  Ch.drop('own');
});

// ----------------------------------------------------------------- old careers
part('old careers', () => {
  standIn();
  const d = device();
  const c = tab(d);
  c.start('brazil');
  step(c, true);
  step(c, false);
  const o = saved(d);
  for (const k of ['totals', 'heat', 'challenge', 'stakeTries', 'rivalSigned']) delete o[k];
  for (const m of o.meetings) for (const k of ['tags', 'title', 'hero', 'fights', 'cards', 'challenge', 'n']) delete m[k];
  d.mem[KEY] = J(o);
  const text = d.mem[KEY];
  const e = tab(d);
  const v = shaped('rivalry', e.rivalry());
  const n = o.meetings.length;
  ok('a career from before counts what it has', n > 0 && v.record.w + v.record.l === n && v.heat === 15 * n && d.mem[KEY] === text, [v.record, v.heat, n]);
  const one = device();
  one.mem[C.KEY.replace('v2', 'v1')] = '{"v":1,"origin":"brazil","seq":2,"captain":{"kind":"ready","id":"iman"},"captainDone":false,"team":{"gk":"loco","out":["diez","becks"],"bench":["tarzan"]},"rival":{"captain":"beto","gk":"dibu","out":["bala","oscar"]},"xp":{"captain":50,"loco":50,"tarzan":20,"becks":50,"diez":30},"results":[{"n":1,"won":false,"score":[1,2],"pens":null},{"n":2,"won":true,"score":[2,1],"pens":null}],"finalLosses":0,"offer":null,"signing":{"you":"diez","rival":"oscar","replaced":"rainha"}}';
  const q = tab(one);
  ok('a version 1 career too', q.rivalry().record.l === 1 && q.rivalry().record.w === 0 && q.rivalry().heat === 15 && !!shaped('vm', q.view()));
});

// -------------------------------------------------- two tabs, storage, nonsense
part('two tabs and failing storage', () => {
  standIn();
  const d = device();
  const a = tab(d, 1);
  a.start('milan');
  step(a, true);
  clear(a);
  until(a, d, 'dare');
  const b = tab(d, 2);
  const stale = b.begin({ challenge: true });
  a.sync();
  const done = play(a, true, { challenge: true });
  const text = d.mem[KEY];
  ok('a challenge another tab has played is not counted again', !!stale && !!done && b.finish(res(stale, true)) === null && d.mem[KEY] === text);

  const e = device();
  const c = tab(e, 3);
  c.start('turin');
  step(c, true);
  e.fail = e.writes + 1;
  const total = () => c.rivalry().record.w + c.rivalry().record.l;
  const was = total();
  const out = play(c, true, { challenge: true }) || step(c, true);
  ok('when nothing will store, the feud goes on in memory', !!out && !c.saved && total() >= was && JSON.parse(c.unsaved()).totals.w + JSON.parse(c.unsaved()).totals.l === total());
});
part('nonsense', () => {
  standIn();
  const d = device();
  const c = tab(d, 1);
  c.start('spain');
  step(c, true);
  const text = d.mem[KEY];
  const junk = [null, -1, 101, 'x', 'tarzan', '__proto__', true, [], {}, ['bala', 'bala'], { kind: 'stake' }];
  const wrong = [];
  for (const path of ['totals', 'totals.w', 'totals.streak', 'totals.best', 'heat', 'challenge', 'challenge.fixture', 'challenge.star', 'challenge.kind', 'stakeTries', 'rivalSigned', 'meetings', 'meetings.0.tags', 'meetings.0.hero', 'rival.people', 'rival.captain', 'rival.bench']) {
    for (const value of junk) {
      const o = JSON.parse(text);
      const keys = path.split('.');
      let at = o;
      for (const k of keys.slice(0, -1)) at = at && at[k];
      if (!at) continue;
      at[keys[keys.length - 1]] = value;
      const e = device();
      e.mem[KEY] = J(o);
      try {
        const q = tab(e);
        if (!q.view()) continue;
        q.rivalry();
        clear(q);
        const got = saved(e).challenge;
        if (got && got.kind === 'stake') q.stake(q.rivalry().stakes[0].id);
        play(q, true, { challenge: true });
        if (!step(q, true)) wrong.push([path, value, 'not playable']);
      } catch (x) {
        wrong.push([path, value, x.message]);
      }
    }
  }
  ok('a bent rivalry never throws', !wrong.length, wrong.slice(0, 5));
  const boom = () => {
    throw new Error('no');
  };
  const e = device();
  e.mem[KEY] = text;
  const q = tab(e);
  Object.assign(R, { tags: boom, heatAfter: boom, grow: boom, up: boom, talk: boom, challenge: boom, level: boom, profile: boom });
  const errors = w.console.error;
  w.console.error = () => {};
  const got = step(q, true);
  ok('a rival who throws is ignored', !!got && !!q.view() && !!q.rivalry());
  w.console.error = errors;
  standIn();
  R.grow = (rival) => Object.assign(rival, { out: ['tarzan', 'tarzan'], bench: ['tarzan', 'nobody'] });
  R.challenge = () => ({ kind: 'nonsense' });
  clear(q);
  const had = saved(e).rival;
  step(q, true);
  ok('a crew that cannot play is not taken, nor a challenge that is not one', J(saved(e).rival.out) === J(had.out) && apart(saved(e)));
});

ok('everything handed out has its shape', !misshapen.length, misshapen);
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
