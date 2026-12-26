'use strict';
// Fight Soccer — Road to Legend: the career's rules. docs/legends/career-interface.md
// The only thing that awards progress. No drawing, no match and nothing about any
// one chapter in here. The save is js/careersave.js. FS.Ladder and FS.UI load after
// this file: only read them inside functions. Who is who is js/careerorigins.js,
// and what moves between you and your rival is js/careerfeud.js.
//
// The same engine runs both kinds of career, one for each set of rules. A Classic one
// must stay exactly as it was, so whatever is different asks `rookie` first.
// docs/legends/rookie-interface.md
window.FS.CareerEngine = function (rules) {
  const FS = window.FS;
  const C = FS.Career; // started by js/careerorigins.js
  const E = { rules }; // what this engine gives out
  const L = FS.Legends;
  const Rules = FS.CareerRules;
  const K = FS.CareerRookie;
  const rookie = rules === Rules.ROOKIE;
  const G = FS.CareerGrowth.under(rules);
  const Save = FS.CareerSave;
  const Ch = FS.CareerChapters;
  const Col = FS.Collection;
  const Sc = FS.CareerScout;
  const H = FS.CareerHistory;
  const Rv = () => FS.CareerRival || {};

  const EXTRA_XP = 30; // instead of a pack with nobody in it, and what a training pack gives
  const HEAD_START = 40;
  const EVENTS_OF_OWN = 8; // how many events a chapter that runs itself has, when it does not say
  const BOSS_XP = 20; // Rookie: once in a career, for the first boss beaten
  const SCOUT_XP = 2; // scouting matches between two story matches that still teach something

  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const star = rookie ? K.star : (id) => FS.STARS.find((s) => s.id === id) || null;
  // A Legend's star as he plays here. boss: he keeps the whole of his power.
  const legendStar = rookie ? (legend, boss) => L.star(boss ? K.boss(legend) : K.captain(legend)) : (legend) => L.star(legend);
  const weakest = (ids) => Save.weakest(ids, star);
  const isKeeper = (id) => !!star(id) && star(id).pos === 'gk';
  const packName = (kind) => (has(Sc.PACKS, kind) ? Sc.PACKS[kind].name : 'PACK');
  const originOf = (id) => {
    const o = C.ORIGINS[id];
    return { id: o.id, name: o.name, kind: o.kind, short: o.short, crew: o.crew, kit: Object.assign({}, o.kit) };
  };
  const customSide = (name, crew, k) => ({ id: 'custom', name, kind: 'custom', short: Array.from(name.replace(/ /g, '')).slice(0, 3).join('').toUpperCase() || 'YOU', crew, kit: Object.assign({}, C.KITS[k]) });
  const originId = (s) => (typeof s.origin === 'string' ? s.origin : 'custom');
  const me = (s) => (typeof s.origin === 'string' ? originOf(s.origin) : customSide(s.origin.name, s.origin.crew, s.origin.kit));
  const them = (s) => (typeof s.origin === 'string' ? originOf(C.ORIGINS[s.origin].rivalOrigin) : customSide(s.origin.rival, s.origin.rivalCrew, s.origin.rivalKit));
  // ---------------------------------------------------------------- cards
  const freshPerson = () => G.fresh({ k: 'start' });
  // A card from a star or a Legend's star, with his training on a copy.
  function card(base, person, key, id, legend, icon) {
    const p = person || freshPerson();
    const at = G.levelOf(p.xp);
    const q = G.grow(base, p.picks, at.level);
    const more = rookie ? { rookie: true, cap: Rules.cap(at.level), rank: Rules.rank(at.level), unlock: Rules.next(at.level), retrain: p.picks.length > 0 } : null;
    return Object.assign({
      key, id, n: base.n, num: base.num, pos: base.pos, legend, star: q,
      ovr: q.ovr, stats: Object.assign({}, q.stats), base: { ovr: base.ovr, stats: Object.assign({}, base.stats) },
      special: { name: q.sig.name, tip: q.sig.tip, icon }, evo: q.evo || [], perk: base.perkT, traits: q.traits || [],
      level: at.level, xp: p.xp, from: at.from, next: at.next, pending: G.pending(p),
    }, more);
  }
  const rated = (c) => Object.assign(c, { rarity: Col.rarity(c.id) });
  const starCard = (id, person) => rated(card(star(id), person, id, id, false, '★'));
  // For the album: as good as he ever got, with nothing left to choose.
  E.albumCard = (id, level) => {
    const p = freshPerson();
    p.xp = G.XP[level - 1] || 0;
    return Object.assign(starCard(id, p), { pending: 0 });
  };
  const legendCard = (id, legend, person, boss) => card(legendStar(legend, boss), person, 'captain', id, true, legend.power.icon);
  const readyCard = (id, ch, person, boss) => legendCard(id, C.ready(id, ch), person, boss);

  // Cards for saved Legends, for choosing a captain. Same order as the shelf.
  // A rookie on the shelf plays a Classic career with the points everybody has there.
  const forHere = (o) => (rookie ? L.toRookie(o) : L.bare(L.full(o)));
  E.cards = (legends) =>
    (Array.isArray(legends) ? legends : [])
      .map(forHere)
      .filter(Boolean)
      .map((l) => legendCard('custom', l));

  E.origins = () =>
    Object.keys(C.PAIRS).map((id) => ({
      origin: originOf(id), rival: originOf(C.ORIGINS[id].rivalOrigin),
      captain: readyCard(C.PAIRS[id][0]), rivalCaptain: readyCard(C.PAIRS[id][1]),
    }));

  // How grown somebody must be to have this XP, with the first thing on offer picked
  // each time. For the other side, who have nobody to choose for them.
  function autoPicks(base, xp) {
    if (rookie) return K.picks(base, G.levelOf(xp).level);
    let p = freshPerson();
    p.xp = xp;
    for (let i = 0; i < G.MAX; i++) {
      const c = G.choice(p, base);
      const first = c && c.options.find((o) => !o.off);
      const next = first && G.pick(p, base, first.id);
      if (!next) break;
      p = next;
    }
    return p.picks;
  }

  // ---------------------------------------------------------------- my team
  const captainLegend = (s) => (s.captain.kind === 'custom' ? L.bare(L.clean(s.captain.legend)) : C.ready(s.captain.id));
  const baseOf = (s, key) => (key === 'captain' ? legendStar(captainLegend(s)) : star(key));
  const members = (s) => ['captain', s.team.gk].concat(s.team.out, s.team.bench);
  // The person in a place: a star is his id, a captain a ready one or a design of this device.
  // The place keeps its level when the captain changes, and nobody takes over his nicknames.
  const whoOf = (s, key) => (key !== 'captain' ? key : s.captain.kind === 'custom' ? 'l:' + ((s.captain.legend || {}).lid || '') : 'r:' + s.captain.id);
  const titles = rookie && FS.CareerTitles ? FS.CareerTitles({ has, obj, star, members, whoOf }) : null;
  // How your captain behaves: { voice, cel }, each only when it was chosen.
  function mannersOf(s) {
    const q = s.captain.kind === 'custom' ? s.captain.legend : s.captain;
    const out = {};
    for (const k of ['voice', 'cel']) if (L.VOICES.includes(q[k])) out[k] = q[k];
    return out;
  }
  // What a match and a card may show of somebody, and nothing they play by.
  function showOf(s, key) {
    const t = titles && titles.worn(s, key);
    return Object.assign(key === 'captain' ? mannersOf(s) : {}, t && { title: t.id });
  }
  // A design nobody has numbered yet gets its number here, worked out and not drawn by lot:
  // the career's dice must fall as they always did.
  function numbered(s) {
    const l = s.captain.kind === 'custom' && s.captain.legend;
    if (!l || l.lid) return;
    let h = 2166136261;
    for (const c of s.id + ':' + s.seq + ':' + JSON.stringify(l)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
    l.lid = 'k' + h.toString(36).padStart(7, '0');
  }
  const playing = (s) => [s.team.gk, 'captain'].concat(s.team.out);
  const plain = (s, key) =>
    key === 'captain'
      ? legendCard(s.captain.kind === 'custom' ? 'custom' : s.captain.id, captainLegend(s), s.people.captain)
      : starCard(key, s.people[key]);
  // In a Rookie career the card shows the special he has switched to. first: his own.
  function mine(s, key) {
    const c = plain(s, key);
    if (rookie && s.emblem) c.star.emblem = s.emblem; // sewn on everybody's shirt
    if (rookie) {
      c.who = whoOf(s, key);
      const t = titles && titles.worn(s, key);
      if (t) c.title = t;
      c.star.show = Object.assign(showOf(s, key), { level: c.level });
    }
    const m = moves && s.powers && moves.card(s, key, ctxOf());
    if (!m) return c;
    c.first = c.special;
    c.move = m;
    if (m.slot > 1) c.special = { name: m.id === 'c.full' ? c.special.name : m.name, tip: m.tip || c.special.tip, icon: m.icon };
    return c;
  }
  const training = (s) => members(s).filter((k) => G.pending(s.people[k]) > 0);

  const squadOf = (s) => [s.team.gk].concat(s.team.out, s.team.bench);
  const rivalsOf = (s) => [s.rival.gk].concat(s.rival.out, s.rival.bench);
  // Everybody in neither crew.
  const freeStars = (s) => {
    const used = squadOf(s).concat(rivalsOf(s));
    return FS.STARS.filter((q) => !used.includes(q.id)).map((q) => q.id);
  };

  // ---------------------------------------------------------------- switchable moves
  // js/careerpowers.js, for Rookie careers only. known: who is in the album, kept by create.
  let known = [];
  const ctxOf = () => ({ stars: known });
  const moves = rookie ? FS.CareerPowers({ has, obj, copy, G, star, members, playing, captainLegend, cardOf: plain, current: (s) => current(s) }) : null;

  // ---------------------------------------------------------------- the suggested four
  const MIX = 6; // somebody who defends and somebody who attacks, the captain counted
  const TIMING = 2; // for each special that works at a moment the others do not
  const practised = (p) => Math.min(8, p.xp / 10); // matches played together count
  function suggest(s) {
    const cap = mine(s, 'captain');
    const have = s.team.out.concat(s.team.bench);
    const keepers = [s.team.gk].concat(have.filter((id) => isKeeper(id)));
    const worth = (q) => q.ovr + practised({ xp: q.xp });
    const gk = keepers.map((id) => mine(s, id)).reduce((a, b) => (worth(b) > worth(a) ? b : a));
    const outs = have.filter((id) => !isKeeper(id)).map((id) => mine(s, id));
    const mixed = (a, b) => [cap, a, b].some((q) => q.pos === 'def') && [cap, a, b].some((q) => q.pos === 'fwd');
    const timings = (a, b) => new Set([cap, a, b].map((q) => q.star.sig.when)).size;
    let best = null;
    let plain = null; // the same without the bonds, to know when they decided it
    const bond = (a, b) => chem.worth(s, gk.id, [a.id, b.id]); // duos they would play with
    for (let i = 0; i < outs.length; i++) {
      for (let j = i + 1; j < outs.length; j++) {
        const [a, b] = [outs[i], outs[j]];
        const alone = worth(a) + worth(b) + (mixed(a, b) ? MIX : 0) + TIMING * timings(a, b);
        const score = alone + bond(a, b);
        if (!best || score > best.score) best = { a, b, score };
        if (!plain || alone > plain.score) plain = { a, b, score: alone };
      }
    }
    const decided = plain.a !== best.a || plain.b !== best.b;
    const pick = [best.a.id, best.b.id];
    // Whoever is picked and already playing stays where he stands.
    const stay = s.team.out.map((id) => (pick.includes(id) ? id : null));
    const rest = pick.filter((id) => !stay.includes(id));
    const out = stay.map((id) => id || rest.shift());
    return { gk: gk.id, out, why: (decided && chem.why(s, gk.id, pick)) || why(s, outs, [best.a, best.b], mixed, timings) };
  }
  // In a few words, the thing that decided it.
  function why(s, outs, pick, mixed, timings) {
    const rank = outs.slice().sort((a, b) => b.ovr - a.ovr);
    const sum = (a) => a[0].ovr + a[1].ovr;
    const top = rank.slice(0, 2);
    const names = pick[0].n + ' and ' + pick[1].n;
    const you = s.signing && outs.find((q) => q.id === s.signing.you);
    const waits = you && !pick.includes(you);
    if (sum(pick) >= sum(top)) return names + ': your strongest two.';
    if (mixed(pick[0], pick[1]) && !mixed(top[0], top[1])) return names + ': one to defend, one to attack.';
    if (timings(pick[0], pick[1]) > timings(top[0], top[1])) return names + ': specials for different moments.';
    return (waits ? you.n + ' waits. ' : '') + names + ' know the crew.';
  }

  // ---------------------------------------------------------------- the chapters
  const chapters = () => Ch.list(rules);
  // The one the save is in. A chapter this copy does not have shows the first one,
  // and the save keeps its own.
  const current = (s) => Ch.get(s.chapter) || chapters()[0];
  const progress = (s, id) => (has(s.chapters, id) && obj(s.chapters[id]) ? s.chapters[id] : { fx: {}, goals: [], cleared: false, state: null });
  const enter = (s, id) => (has(s.chapters, id) && obj(s.chapters[id]) ? s.chapters[id] : (s.chapters[id] = { fx: {}, goals: [], cleared: false, state: null }));
  const fxOf = (s, ch, id) => {
    const p = progress(s, ch);
    return has(p.fx, id) ? p.fx[id] : null;
  };
  const played = (f) => !!f && !!f.score; // it moved the story on
  const unlocked = (s, ch) => {
    const after = Ch.info(ch).after;
    if (!Ch.fits(ch, rules)) return false;
    return after === null || progress(s, after).cleared || has(s.chapters, ch.id);
  };
  // The next match of a told chapter, or null once they are all played.
  const nextFixture = (s, ch) => ch.fixtures.find((f) => !played(fxOf(s, ch.id, f.id))) || null;

  // The easier try at a match somebody keeps losing, or null when there is none to have.
  const coachOf = (s, ch, fx) => {
    const f = fxOf(s, ch.id, fx.id);
    return rookie && fx.must && obj(fx.coach) && !!f && !played(f) && f.lost >= fx.coach.after ? fx.coach : null;
  };

  const record = (s) => ({ w: s.totals.w, l: s.totals.l }); // the totals: the list is capped
  const passedOn = (s) => (s.passed && star(s.passed) ? star(s.passed).n : null);
  function words(s, ch, fx) {
    const r = record(s);
    return { you: me(s).name, rival: them(s).name, signed: passedOn(s), won: r.w, lost: r.l, chapter: ch.id, tries: fx ? (fxOf(s, ch.id, fx.id) || {}).lost || 0 : 0, rookie };
  }

  // How far a chapter of either kind has come, in one shape for every shared screen:
  // { played, won, done, of, next, stars, replay }. played and won count matches and are
  // null when a chapter that runs itself does not say. A chapter that throws costs its
  // own numbers, never the screen.
  function standing(s, ch) {
    if (!Ch.runsItself(ch)) {
      const all = Object.keys(progress(s, ch.id).fx).map((k) => fxOf(s, ch.id, k));
      const goals = ch.fixtures.flatMap((f) => (f.objectives || []).map((g) => f.id + ':' + g.id));
      const next = nextFixture(s, ch);
      const last = ch.fixtures[ch.fixtures.length - 1];
      return {
        played: all.reduce((n, f) => n + f.lost + (played(f) ? 1 : 0), 0), won: all.filter((f) => f.won).length,
        done: ch.fixtures.filter((f) => played(fxOf(s, ch.id, f.id))).length, of: ch.fixtures.length, next: next ? next.title : '',
        stars: goals.length ? { got: goals.filter((k) => progress(s, ch.id).goals.includes(k)).length, max: goals.length } : null,
        replay: next ? null : { label: 'REPLAY THE FINAL', fx: last.id },
      };
    }
    const out = { played: null, won: null, done: 0, of: 0, next: '', stars: null, replay: null };
    const n = (v) => Number.isInteger(v) && v >= 0;
    try {
      const state = stateOf(s, ch);
      if (!state) return out;
      const stars = ch.stars(copy(state));
      if (obj(stars) && n(stars.got) && n(stars.max) && stars.max > 0) out.stars = { got: stars.got, max: stars.max };
      const q = ch.summary ? ch.summary(copy(state)) : null;
      if (!obj(q)) return out;
      if (n(q.played) && n(q.won)) Object.assign(out, { played: q.played, won: q.won });
      if (n(q.done) && n(q.of)) Object.assign(out, { done: q.done, of: q.of });
      if (typeof q.next === 'string') out.next = q.next;
      if (obj(q.finale) && typeof q.finale.label === 'string') out.replay = { label: q.finale.label, e: q.finale.e, leg: q.finale.leg || '' };
    } catch (e) {
      console.error(e);
    }
    return out;
  }

  // ---------------------------------------------------------------- the other side
  // Nobody from either crew, the same every time. If the star list ever got too
  // short for that, the rival's players are not on this pitch and can fill in.
  function local(s, ch, fx) {
    const d = fx.opponent;
    const used = s.team.out.concat(s.team.bench, s.rival.out);
    const out = d.out.filter((id) => !!star(id) && !isKeeper(id) && !used.includes(id));
    const spare = FS.STARS.filter((q) => q.pos !== 'gk' && !used.includes(q.id)).map((q) => q.id);
    for (const id of spare.concat(s.rival.out)) if (!out.includes(id)) out.push(id);
    const ours = members(s);
    const keepers = [d.gk].concat(FS.STARS.filter((q) => q.pos === 'gk').map((q) => q.id)).filter((id) => star(id) && !ours.includes(id));
    const gk = keepers.find((id) => id !== s.rival.gk) || s.rival.gk;
    return { captain: d.captain, short: d.short, kit: Object.assign({}, d.kit), gk, out: out.slice(0, 2), level: rookie ? foeLevel(ch, fx.kind, ch.fixtures ? ch.fixtures.indexOf(fx) + 1 : 0) : d.level || 1 };
  }
  // How far along a crew met on the road is, in a Rookie career. n: which match of the
  // chapter it is, 0 for one that is not of the story.
  const foeLevel = (ch, kind, n) => {
    const own = Ch.runsItself(ch);
    const of = own ? (Array.isArray(ch.EVENTS) && ch.EVENTS.length) || EVENTS_OF_OWN : ch.fixtures.length;
    // A chapter off the road may say it itself, before anybody plays: 1 to 10.
    const said = own && typeof ch.level === 'function' ? ch.level({ kind, n }) : null;
    if (Number.isInteger(said) && said >= 1 && said <= G.MAX) return said;
    return K.foeLevel({ order: Ch.info(ch).order, kind, n: n > 0 ? n : Math.ceil(of / 2), of });
  };
  // Their captain, keeper and two, with what the match needs to know about them.
  function foe(s, ch, fx) {
    if (fx.opponent === 'rival') {
      const o = them(s);
      const theirs = fx.down ? levelDown(s.rival) : s.rival;
      const side = rivalSide(theirs);
      return Object.assign(side, { name: o.name, short: o.short, full: o.crew, kit: o.kit, gk: theirs.gk, out: theirs.out.slice() });
    }
    const o = local(s, ch, fx);
    const legend = C.ready(o.captain, ch);
    const xp = G.XP[Math.min(G.MAX, Math.max(1, o.level)) - 1];
    const boss = fx.kind === 'boss';
    const base = (k) => (k === 'captain' ? legendStar(legend, boss) : star(k));
    // Somebody you scout plays with the special the job is about.
    return { rival: false, boss, fixed: String(fx.id).startsWith('scout') ? FS.STARS.map((q) => q.id).filter((id) => fx.id === 'scout' + id) : [], level: o.level, name: fx.opponent.name || legend.n, short: o.short, full: legend.n + '’s crew', kit: Ch.kit(o.kit, me(s).kit), captain: o.captain, gk: o.gk, out: o.out, xp: () => xp, picks: (k) => autoPicks(base(k), xp) };
  }
  function foeCards(ch, o) {
    const person = (k) => {
      const p = freshPerson();
      p.xp = o.xp(k);
      p.picks = o.picks(k);
      return p;
    };
    const captain = readyCard(o.captain, ch, person('captain'), o.boss);
    return [starCard(o.gk, person(o.gk)), captain].concat(o.out.map((id) => starCard(id, person(id))));
  }
  // Where one of theirs is kept: the captain under his own id.
  const theirKey = (rival, k) => (k === 'captain' ? rival.captain : k);
  const theirXp = (rival, k) => (rival.people[theirKey(rival, k)] || {}).xp || 0;
  // What they have trained, the way their crew trains.
  function theirPicks(rival, k) {
    const base = k === 'captain' ? legendStar(C.ready(rival.captain)) : star(k);
    const up = ask('up', null, copy(rival), theirKey(rival, k), base, rules);
    if (Array.isArray(up)) return up.filter((q) => obj(q) && Number.isInteger(q.l) && typeof q.id === 'string');
    return autoPicks(base, theirXp(rival, k));
  }
  // The same crew one level down, for somebody who has tried three times.
  function levelDown(rival) {
    const n = copy(rival);
    for (const k of Object.keys(n.people)) {
      const level = G.levelOf(n.people[k].xp).level;
      n.people[k] = { xp: G.XP[Math.max(1, level - 1) - 1] };
    }
    return n;
  }
  const rivalSide = (rival) => ({ rival: true, captain: rival.captain, gk: rival.gk, out: rival.out, xp: (k) => theirXp(rival, k), picks: (k) => theirPicks(rival, k) });
  // One of theirs as he is now, for a card of his own.
  const theirCard = (s, id) => starCard(id, Object.assign(freshPerson(), { xp: theirXp(s.rival, id), picks: theirPicks(s.rival, id) }));

  // ---------------------------------------------------------------- rewards
  function rewardText(list) {
    return (list || [])
      .map((r) => (r.k === 'xp' ? '+' + r.n + ' XP' : r.k === 'badge' ? r.name : r.k === 'captain' ? 'Your own captain' : r.k === 'star' ? (star(r.id) || {}).n : packName(r.pack)))
      .filter(Boolean)
      .join(', ');
  }
  const addXp = (s, keys, n) => {
    for (const k of keys) s.people[k].xp += n;
  };
  // XP for the whole crew, where a pack would have had nobody in it.
  function comfort(s) {
    addXp(s, members(s), EXTRA_XP);
    return { icon: '⭐', name: '+' + EXTRA_XP + ' XP', text: 'Nobody left to offer: XP for the crew' };
  }
  // He is spoken for: out of your packs. A pack left with nobody pays in XP.
  function offTheTable(s, id, training) {
    s.packs = s.packs.filter((p) => {
      if (!p.offer || (p.kind === 'training') !== !!training || !p.offer.includes(id)) return true;
      p.offer = p.offer.filter((k) => k !== id);
      if (!p.offer.length) comfort(s);
      return p.offer.length > 0;
    });
  }
  // What somebody new to a crew begins with, by the XP of those who start.
  const startXp = (xps) => G.XP[K.recruitLevel(xps.map((xp) => G.levelOf(xp).level)) - 1];
  // Somebody as they are when they sign. In a Rookie career nobody new is left behind,
  // and nobody who comes back has lost a thing.
  function comer(s, id, how) {
    const p = (has(s.people, id) && G.read(s.people[id]) && s.people[id]) || G.fresh(how || { k: 'start' });
    return rookie ? Object.assign({}, p, { xp: Math.max(p.xp, startXp(playing(s).map((k) => s.people[k].xp))) }) : p;
  }
  // The card of somebody you could sign, as he would come.
  const comerCard = (s, id) => (rookie && !squadOf(s).includes(id) ? Object.assign(starCard(id, comer(s, id)), { pending: 0 }) : starCard(id, s.people[id]));
  // The card of somebody who went to the rival.
  const goneCard = (s, id) => (rookie ? theirCard(s, id) : starCard(id));
  // Signs a star: onto the bench, with the Person he keeps for good.
  function recruit(s, id, how) {
    s.team.bench.push(id);
    s.people[id] = comer(s, id, how);
    offTheTable(s, id);
    if (s.target === id) s.target = null;
  }
  function letGo(s, id) {
    s.team.bench = s.team.bench.filter((k) => k !== id);
    offTheTable(s, id, true);
    if (s.signing && s.signing.you === id) s.signing = null;
  }
  const newPack = (s, kind, o) => ({ id: 'k' + ++s.packN, kind, must: o.must === true, ch: o.ch || null, fx: o.fx || null, themes: null, theme: null, offer: null });
  // A star who is coming to you one way or another. With the bench full he waits as a
  // pack of one, so nothing is lost. true when he is on the bench already.
  function join(s, id, how) {
    if (s.team.bench.length < Save.BENCH) {
      recruit(s, id, how);
      return true;
    }
    offTheTable(s, id);
    if (s.target === id) s.target = null;
    s.packs.push(Object.assign(newPack(s, 'scout', how), { offer: [id], how }));
    return false;
  }
  function addBadge(s, b) {
    if (!s.badges.some((q) => q.id === b.id)) s.badges.push({ id: b.id, name: b.name, icon: b.icon });
  }

  // ---------------------------------------------------------------- packs
  const openStars = (s) => freeStars(s).filter((id) => !wonAlready(s, id));
  const packCtx = (s, free, o) => ({
    free, crew: squadOf(s), beaten: o.beaten || [], theme: o.theme || null, from: o.from || null, target: s.target,
  });
  // Three at the most, none twice, and only somebody who may be there.
  function offerFor(kind, ctx, random) {
    const may = kind === 'training' ? ctx.crew : ctx.free;
    if (!may.length) return [];
    return Sc.offer(kind, ctx, random).filter((id, i, a) => may.includes(id) && a.indexOf(id) === i).slice(0, 3);
  }
  // Puts a pack in the hub, drawn and ready. A scout pack is drawn in two steps: its
  // three themes now, its cards when one is picked. Returns what to show for it.
  function givePack(s, kind, o, random) {
    if (!has(Sc.PACKS, kind)) return null;
    const p = newPack(s, kind, o);
    const free = openStars(s);
    const ctx = packCtx(s, free, o);
    if (kind === 'scout' && free.length) p.themes = Sc.themes(ctx, random).slice(0, 3);
    else {
      p.offer = offerFor(kind, ctx, random);
      if (!p.offer.length) return comfort(s);
    }
    s.packs.push(p);
    return { icon: Sc.PACKS[kind].icon, name: Sc.PACKS[kind].name, text: 'Waiting for you' };
  }

  // One reward of a told chapter. Returns what to show for it, or null when this
  // copy does not know it: its key is left out, so it can be made good later.
  function give(s, r, at, random) {
    if (r.k === 'pack') return givePack(s, r.pack, { ch: at.ch, fx: at.fx, must: r.must, from: r.from, beaten: at.beaten }, random);
    if (r.k === 'xp') {
      addXp(s, at.keys, r.n);
      return { icon: '⭐', name: '+' + r.n + ' XP', text: 'For everyone who played' };
    }
    if (r.k === 'star') {
      const q = star(r.id);
      if (squadOf(s).concat(rivalsOf(s)).includes(r.id)) {
        addXp(s, at.keys, EXTRA_XP);
        return { icon: '⭐', name: '+' + EXTRA_XP + ' XP', text: 'For everyone who played' };
      }
      const now = join(s, r.id, { k: 'mission', ch: at.ch, fx: at.fx });
      return { icon: '🤝', name: q.n, text: now ? 'Joined your crew' : 'Waiting for a place' };
    }
    if (r.k === 'badge') {
      addBadge(s, r);
      return { icon: r.icon, name: r.name, text: 'New badge' };
    }
    s.captainOpen = true;
    return { icon: '🧢', name: 'YOUR CAPTAIN', text: 'Bring your own Legend, or stay' };
  }
  function giveAll(s, list, when, at, random, out) {
    (list || []).forEach((r, i) => {
      const key = Save.rewardKey(at.ch, at.fx || 'chapter', when, i);
      if (s.claimed.includes(key)) return;
      const shown = give(s, r, at, random);
      if (!shown) return;
      s.claimed.push(key);
      out.push(shown);
    });
  }
  // Winning a chapter, any chapter, is worth a champion's pack.
  function champion(s, ch, random, out) {
    if (Ch.info(Ch.get(ch)).side) return; // that one is not a championship
    const key = Save.rewardKey(ch, 'chapter', 'champion', 0);
    if (s.claimed.includes(key)) return;
    s.claimed.push(key);
    out.push(givePack(s, 'champion', { ch }, random));
  }
  // Packs the story has earned already, in a career saved before they were given.
  function catchUp(s, random) {
    const owed = (list, when, at) => {
      (list || []).forEach((r, i) => {
        const key = Save.rewardKey(at.ch, at.fx || 'chapter', when, i);
        if (r.k !== 'pack' || s.claimed.includes(key)) return;
        if (give(s, Object.assign({}, r, { must: false }), at, random)) s.claimed.push(key);
      });
    };
    for (const ch of chapters()) {
      if (!Ch.runsItself(ch)) {
        for (const fx of ch.fixtures) {
          const r = fxOf(s, ch.id, fx.id);
          if (!played(r)) continue;
          const beaten = fx.opponent === 'rival' ? s.rival.out : local(s, ch, fx).out;
          const at = { ch: ch.id, fx: fx.id, keys: playing(s), beaten };
          owed((fx.rewards || {}).done, 'done', at);
          if (r.won) owed((fx.rewards || {}).win, 'win', at);
        }
      }
      const won = Ch.runsItself(ch) ? progress(s, ch.id).cleared : !nextFixture(s, ch);
      if (!won) continue;
      owed(ch.rewards, 'cleared', { ch: ch.id, fx: null, keys: playing(s) });
      champion(s, ch.id, random, []);
    }
  }
  // The same numbers for the same career every time.
  function seeded(text) {
    let a = 0;
    for (let i = 0; i < text.length; i++) a = (Math.imul(a, 31) + text.charCodeAt(i)) | 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // A career as it was read, with anything it is still owed. Nothing is written for
  // this: it is drawn from the career itself, so it comes out the same until the
  // next choice saves it, and a reload cannot reroll it.
  function upToDate(read) {
    if (!read) return read;
    const n = copy(read);
    catchUp(n, seeded(n.id + ':' + n.packN));
    // A choice nobody could have made waits to be made again.
    if (rookie) for (const k of members(n)) n.people[k] = G.reconcile(n.people[k], baseOf(n, k));
    if (moves) moves.read(n);
    if (tactics) tactics.pin(n);
    return n;
  }

  // ---------------------------------------------------------------- scouting
  // Won already, and waiting for a place on the bench.
  const wonAlready = (s, id) => s.packs.some((p) => !!p.how && !!p.offer && p.offer.includes(id));
  function mission(s, id) {
    const m = Sc.mission(id);
    const tries = s.tries[id] || 0;
    const mineNow = squadOf(s).includes(id);
    const state = mineNow ? 'mine' : rivalsOf(s).includes(id) ? 'rival' : wonAlready(s, id) ? 'done' : s.target === id ? 'on' : 'open';
    return { star: comerCard(s, id), title: m.title, text: m.text, tries, easy: tries >= Sc.EASY, state };
  }

  // ---------------------------------------------------------------- where you are
  const waiting = (s) => s.packs.find((p) => p.must) || s.packs[0] || null;
  function cleared(s) {
    const ch = current(s);
    if (progress(s, ch.id).cleared) return true;
    return !Ch.runsItself(ch) && !nextFixture(s, ch);
  }
  // What has to happen next. A must pack and the captain come before any match.
  const stageOf = (s) => (s.packs.some((p) => p.must) ? 'pack' : s.captainOpen && !s.captainDone ? 'captain' : cleared(s) ? 'cleared' : 'match');

  // ---------------------------------------------------------------- the view
  const result = (r) => ({ won: r.won, score: r.score.slice(), pens: r.pens && r.pens.slice() });
  const goalsOf = (s, ch, fx) =>
    (fx.objectives || []).map((g) => ({ id: g.id, text: g.text, got: progress(s, ch.id).goals.includes(fx.id + ':' + g.id), reward: rewardText(g.rewards) }));

  function chapterList(s) {
    const now = current(s).id;
    return chapters().map((ch) => {
      const i = Ch.info(ch);
      const state = i.id === now ? 'now' : progress(s, i.id).cleared ? 'done' : unlocked(s, ch) ? 'open' : 'locked';
      const at = standing(s, ch);
      return { id: i.id, n: i.order, name: i.name, place: i.place, venue: i.venue, own: i.own, state, done: at.done, of: at.of, stars: at.stars };
    });
  }

  // The match on the hub. A chapter that runs itself shows its own map instead, so
  // it gets a stand-in here with nothing to play.
  function fixtureView(s, ch, stage, rival) {
    if (Ch.runsItself(ch)) {
      const i = Ch.info(ch);
      return {
        id: ch.id, n: 1, kind: 'local', title: i.name, blurb: i.place, twist: '', retry: false, must: false, scene: null, goals: [],
        opponent: { name: rival.origin.name, kit: Object.assign({}, rival.origin.kit), line: rival.line, captain: rival.captain, team: rival.team },
      };
    }
    const fx = nextFixture(s, ch) || ch.fixtures[ch.fixtures.length - 1];
    const ctx = words(s, ch, fx);
    const retry = stage !== 'cleared' && !!fx.must && ctx.tries > 0;
    const coach = retry ? coachOf(s, ch, fx) : null;
    const o = foe(s, ch, fx);
    const team = foeCards(ch, o);
    const t = fx.talk || {};
    let hello = o.rival && Rv().talk ? says(s, 'hello') : rival.line;
    if (!o.rival) hello = Ch.say((retry && t.again) || t.hello, ctx, ctx.tries) || 'Ready when you are.';
    const sc = fx.scene;
    let scene = null;
    if (sc) {
      const who = sc.who === 'rival' ? readyCard(s.rival.captain) : readyCard(sc.who, ch);
      scene = { who, lines: sc.lines.map((l) => Ch.say(l, ctx)).filter(Boolean) };
      if (!scene.lines.length) scene = null;
    }
    return {
      id: fx.id, n: ch.fixtures.indexOf(fx) + 1, kind: fx.kind, title: fx.title, blurb: Ch.say(fx.blurb, ctx) || fx.title, twist: fx.twist || '',
      retry, coach: coach && { hint: Ch.say(coach.hint, ctx) }, must: fx.must === true, scene, goals: goalsOf(s, ch, fx),
      opponent: { name: o.name, kit: Object.assign({}, o.kit), line: hello, captain: team[1], team },
    };
  }

  function packView(s, p) {
    const theme = p.theme && has(Sc.THEMES, p.theme) ? Sc.THEMES[p.theme] : null;
    return {
      id: p.id, kind: p.kind, name: packName(p.kind), must: p.must,
      text: theme ? theme.name : p.how ? 'Waiting for a place' : has(Sc.PACKS, p.kind) ? Sc.PACKS[p.kind].text : '',
      themes: p.offer ? null : p.themes.map((id) => Object.assign({}, has(Sc.THEMES, id) ? Sc.THEMES[id] : { id, name: id, icon: '❓', text: id })),
      offer: p.offer ? p.offer.map((id) => comerCard(s, id)) : null,
    };
  }

  function view(s, album, looked) {
    const stage = stageOf(s);
    const ch = current(s);
    const info = Ch.info(ch);
    const own = Ch.runsItself(ch);
    const done = cleared(s);
    const at = standing(s, ch);
    const g = s.signing;
    const passed = passedOn(s);
    const next = own ? null : nextFixture(s, ch);
    const ctx = words(s, ch, next);

    let line = says(s, 'hub');
    if (!Rv().talk && stage === 'match' && next && next.opponent === 'rival' && s.meetings.length && passed) line = 'You said no to ' + passed + '. ' + passed + ' has not forgotten.';
    if (done && !own) line = Ch.say(ch.done.line, ctx) || line;
    const theirs = foeCards(ch, rivalSide(s.rival));
    const last = s.meetings[s.meetings.length - 1];
    const rival = {
      origin: them(s), captain: theirs[1], line, record: record(s),
      last: last ? result(last) : null, team: theirs, signed: passed ? goneCard(s, s.passed) : null,
    };

    const fixtures = own
      ? []
      : ch.fixtures.map((f, i) => {
          const r = fxOf(s, ch.id, f.id);
          const goals = goalsOf(s, ch, f);
          return {
            id: f.id, n: i + 1, kind: f.kind, title: f.title,
            state: played(r) ? 'done' : f === next && stage === 'match' ? 'next' : 'locked',
            result: played(r) ? result(r) : null, goals: { got: goals.filter((q) => q.got).length, of: goals.length },
          };
        });

    const card = (k) => mine(s, k);
    const cap = card('captain');
    const gk = card(s.team.gk);
    const out = s.team.out.map(card);
    const bench = s.team.bench.map(card);

    let summary = null;
    if (stage === 'cleared') {
      const best = [cap, gk].concat(out, bench).reduce((a, b) => (b.xp > a.xp ? b : a));
      summary = {
        record: record(s), played: at.played, won: at.won, stars: at.stars, replay: at.replay,
        favorite: g ? card(g.you) : best, team: [gk, cap].concat(out),
      };
    }

    // A pack that has to be opened comes first, then the one being looked at.
    const p = s.packs.find((q) => q.must) || s.packs.find((q) => q.id === looked) || waiting(s);
    return {
      origin: me(s), stage,
      rivalry: { heat: s.heat, level: heatLevel(s.heat), streak: Object.assign({}, s.totals.streak), challenge: challengeView(s) },
      chapter: {
        id: ch.id, n: info.order, name: info.name, place: info.place, venue: info.venue,
        intro: own ? '' : Ch.say(ch.intro, ctx), cleared: done, line: done && !own ? Ch.say(ch.done.line, ctx) : '',
        own, done: at.done, of: at.of, next: at.next, stars: at.stars,
      },
      chapters: chapterList(s),
      rival, fixtures,
      fixture: fixtureView(s, ch, stage, rival),
      team: { captain: cap, gk, out, bench, suggested: suggest(s), full: bench.length >= Save.BENCH },
      pack: p ? packView(s, p) : null,
      packs: s.packs.length,
      packList: s.packs.map((q) => ({ id: q.id, kind: q.kind, name: packName(q.kind), icon: has(Sc.PACKS, q.kind) ? Sc.PACKS[q.kind].icon : '🎁' })),
      album, scouting: s.target ? mission(s, s.target) : null,
      signing: g ? { you: card(g.you), rival: g.rival ? goneCard(s, g.rival) : null, replaced: g.replaced ? goneCard(s, g.replaced) : null } : null,
      captain: {
        unlocked: s.captainOpen, custom: s.captain.kind === 'custom',
        // Legends won along the way, on top of your own shelf.
        offers: (s.captains || []).map((c) => legendCard(c.id, L.clean(c.legend), rookie ? G.reconcile(s.people.captain, legendStar(L.clean(c.legend))) : s.people.captain)),
      },
      training: training(s), badges: s.badges.map((b) => ({ id: b.id, name: b.name, icon: b.icon })), summary,
      tactic: tactics ? tactics.next(s, ch) : null,
    };
  }

  // ---------------------------------------------------------------- the plan
  // Training for each of these who has any.
  function upFor(s, keys) {
    const up = {};
    for (const k of keys) if (has(s.people, k) && s.people[k].picks && s.people[k].picks.length) up[k] = copy(s.people[k].picks);
    return up;
  }
  function plan(s, ch, fx, attempt, replay) {
    const o = foe(s, ch, fx);
    return dress(s, bare(s, ch, fx, attempt, replay, o), o);
  }
  // Before the rules of this career have had their say.
  function bare(s, ch, fx, attempt, replay, o) {
    const r = fx.rules || {};
    const my = me(s);
    const mySide = {
      name: my.name, short: my.short, full: my.crew, kit: my.kit,
      captain: captainLegend(s), gk: s.team.gk, out: s.team.out.slice(), up: upFor(s, playing(s)), duos: chem.yours(s),
    };
    if (rookie && s.emblem) mySide.emblem = s.emblem;
    const legend = C.ready(o.captain, ch);
    const up = {};
    for (const k of ['captain', o.gk].concat(o.out)) {
      const picks = o.picks(k);
      if (picks.length) up[k] = picks;
    }
    return {
      v: 2, attempt, chapter: ch.id, fixture: fx.id, n: Math.max(1, (ch.fixtures || []).indexOf(fx) + 1), kind: fx.kind, title: fx.title, replay,
      venue: r.venue || ch.venue, difficulty: r.difficulty || 'easy', duration: r.duration || 90, items: r.items ? r.items.slice() : null,
      ending: r.ending || 'pens', fight: r.fight || null, start: fx.start ? copy(fx.start) : null,
      sides: [mySide, { name: o.name, short: o.short, full: o.full, kit: Object.assign({}, o.kit), captain: legend, gk: o.gk, out: o.out.slice(), up, duos: o.rival ? chem.theirs(s, !!fx.down) : [] }],
    };
  }
  // Level and picks of everybody on one side, for a Rookie plan. The captain is 'captain'.
  const crewOf = (keys, xp, picks) => keys.reduce((o, k) => ((o[k] = { level: G.levelOf(xp(k)).level, picks: copy(picks(k)) }), o), {});
  // The same plan under the rules of this career. o: the other side, from foe or castOf.
  function dress(s, plan, o) {
    if (!rookie || !plan) return plan;
    const mySide = plan.sides[0];
    const you = crewOf(['captain', mySide.gk].concat(mySide.out), (k) => s.people[k].xp, (k) => s.people[k].picks);
    const mv = moves.yours(s, mySide, ctxOf());
    for (const k of Object.keys(mv)) you[k].mv = mv[k];
    mySide.show = {};
    for (const k of Object.keys(you)) mySide.show[k] = Object.assign(showOf(s, k), s.people[k].how && s.people[k].how.k === 'rival' && { former: true });
    const past = (s.past && s.past.people) || {};
    plan.sides[1].show = [plan.sides[1].gk].concat(plan.sides[1].out).reduce((a, k) => ((a[k] = o.rival && has(past, k) && past[k].l ? { former: true } : {}), a), {});
    const level = (k) => (o.rival ? G.levelOf(o.xp(k)).level : o.level);
    return K.dress(plan, {
      you, rival: o.rival ? crewOf(['captain', plan.sides[1].gk].concat(plan.sides[1].out), o.xp, o.picks) : null,
      level: o.level, boss: !!o.boss, mv: moves.theirs(plan.sides[1], plan.attempt, { boss: !!o.boss, fixed: o.fixed, level }),
    });
  }

  // ---------------------------------------------------------------- after a match
  // What one match does to the four who played, rewards counted in. got: from earn.
  function gainsFrom(s, keys, got) {
    const { before, parts, marks, badges } = got;
    return keys.map((k, i) => {
      const xp = s.people[k].xp;
      const after = { level: G.levelOf(xp).level, xp };
      const was = before[i];
      const gained = xp - was.xp;
      const listed = parts[i].reduce((a, q) => a + q.n, 0);
      if (gained > listed) parts[i] = parts[i].concat({ text: 'Reward', n: gained - listed });
      return { card: mine(s, k), gained, parts: parts[i], before: was, after, up: after.level > was.level, marks: marks[i], badges: badges[i] };
    });
  }
  // Statistics and XP. Returns what gainsFrom needs once the rewards are in.
  function earn(s, keys, r, ev) {
    const report = r.report || null;
    const before = [];
    const parts = [];
    const marks = [];
    const badges = [];
    for (const k of keys) {
      const p = s.people[k];
      const had = G.badges(p).map((b) => b.id);
      before.push({ level: G.levelOf(p.xp).level, xp: p.xp });
      const is = (q) => !!q && q.key === k && q.team === 0;
      const got = G.earn(p, Object.assign({
        tally: (report && report.players.find(is)) || null, pos: baseOf(s, k).pos, won: r.winner === 0,
        clean: r.score[1] === 0, potm: !!report && is(report.potm),
      }, ev));
      s.people[k] = Object.assign({}, p, got.person);
      parts.push(got.parts);
      marks.push(got.marks);
      badges.push(G.badges(s.people[k]).filter((b) => !had.includes(b.id)).map((b) => ({ icon: b.icon, name: b.name, text: b.text })));
    }
    return { before, parts, marks, badges };
  }
  // The first boss anybody beats in a Rookie career is worth something extra, once.
  function firstBoss(s, keys, out) {
    if (!rookie || s.claimed.includes('rookie:first:boss')) return;
    s.claimed.push('rookie:first:boss');
    addXp(s, keys, BOSS_XP);
    out.push({ icon: '👑', name: '+' + BOSS_XP + ' XP', text: 'Your first boss!' });
  }
  function cup(s, keys, ch) {
    for (const k of keys) {
      const p = s.people[k];
      p.cups = p.cups || [];
      if (!p.cups.includes(ch)) p.cups.push(ch);
    }
  }
  function potmOf(r, names) {
    const p = r.report && r.report.potm;
    if (!p || (p.team !== 0 && p.team !== 1)) return null;
    const n = names[p.team][p.key];
    return n ? { name: n, you: p.team === 0 } : null;
  }

  // Every third win that moves the story or the scouting on.
  function victory(s, random, out) {
    if (++s.wins % 3 === 0) out.push(givePack(s, 'victory', {}, random));
  }

  // A scouting match, put onto s: win it and do what they asked, and they sign.
  function settleScout(s, open, r, random) {
    const ch = current(s);
    const id = open.scout;
    const fx = open.fixture;
    const won = r.winner === 0;
    const pens = r.pens === undefined ? null : r.pens;
    const tries = s.tries[id] || 0;
    const legend = C.ready(open.captain, ch);
    const speaker = readyCard(open.captain, ch);
    const names = [{}, { captain: speaker.n }];
    for (const k of open.keys) names[0][k] = mine(s, k).n;
    for (const k of open.them) if (star(k)) names[1][k] = star(k).n;

    const teaches = s.scouted < SCOUT_XP;
    s.scouted++;
    const got = earn(s, open.keys, r, { replay: false, chapter: ch.id, fixture: fx.id, title: fx.title, xp: teaches });
    const met = won && (r.report ? !!Sc.met(id, r.report, tries) : tries >= Sc.EASY);
    s.tries[id] = tries + 1;
    const signed = met && join(s, id, { k: 'mission', ch: ch.id, fx: fx.id });
    const rewards = [];
    if (won) victory(s, random, rewards);
    const feud = afterMatch(s, { r, chapter: ch.id, keys: open.keys }, random);
    const n = star(id).n;
    const t = fx.talk || {};
    const text = signed ? n + ' joins your crew.' : met ? n + ' is in, as soon as you make room.' : won ? 'A win, but ' + n + ' wanted more.' : n + ' wants to see a win.';
    return {
      attempt: open.id, chapter: ch.id, fixture: fx.id, n: 1, kind: 'side', title: fx.title, replay: false, won,
      score: r.score.slice(), pens: pens && pens.slice(),
      headline: (t.heads || ['YOU WIN', 'THEY WIN'])[won ? 0 : 1], line: Ch.say(t[won ? 'won' : 'lost'], words(s, ch, fx)) || (won ? 'Well played.' : 'Come again.'),
      opponent: { name: fx.opponent.name || legend.n, kit: Object.assign({}, fx.opponent.kit), captain: speaker }, record: record(s),
      gains: gainsFrom(s, open.keys, got), goals: [], rewards, potm: potmOf(r, names), cleared: false,
      next: stageOf(s), training: training(s), scouting: { star: comerCard(s, id), met, signed, text }, rivalry: feud,
    };
  }

  // The match against a told fixture, put onto s.
  function settle(s, open, r, random) {
    const ch = Ch.get(open.ch);
    const fx = Ch.fixture(open.ch, open.fx);
    const won = r.winner === 0;
    const pens = r.pens === undefined ? null : r.pens;
    const replay = open.replay;
    const keys = open.keys;
    // Who spoke, before anything moves.
    const o = foe(s, ch, fx);
    const speaker = readyCard(o.rival ? s.rival.captain : o.captain, ch, null, o.boss);
    const names = [{}, { captain: speaker.n }];
    for (const k of keys) names[0][k] = mine(s, k).n;
    for (const k of open.them) if (star(k)) names[1][k] = star(k).n;

    const prog = enter(s, ch.id);
    const f = fxOf(s, ch.id, fx.id) || (prog.fx[fx.id] = { plays: 0, lost: 0 });
    f.plays++;
    const got = earn(s, keys, r, { replay, chapter: ch.id, fixture: fx.id, title: fx.title, xp: rookie || !replay });
    const rewards = [];
    if (!replay && won && fx.kind === 'boss') firstBoss(s, keys, rewards);
    const at = { ch: ch.id, fx: fx.id, keys, beaten: open.them.slice(1) };
    const moved = !replay && (won || !fx.must);
    if (!replay && !won && fx.must) f.lost++;
    if (moved) Object.assign(f, { won, score: r.score.slice(), pens: pens && pens.slice() });
    const meeting = !replay && o.rival ? meetingOf(s, r, keys, { ch: ch.id, fx: fx.id, n: ch.fixtures.indexOf(fx) + 1, title: fx.title }) : null;

    // Objectives, in the first match or any replay.
    const fresh = [];
    for (const g of fx.objectives || []) {
      const key = fx.id + ':' + g.id;
      if (!r.report || prog.goals.includes(key)) continue;
      let yes = false;
      try {
        yes = !!g.test(r.report);
      } catch (e) {
        console.error(e);
      }
      if (!yes) continue;
      prog.goals.push(key);
      fresh.push(g.id);
      giveAll(s, g.rewards, 'obj.' + g.id, at, random, rewards);
    }
    if (moved) {
      giveAll(s, (fx.rewards || {}).done, 'done', at, random, rewards);
      if (won) giveAll(s, (fx.rewards || {}).win, 'win', at, random, rewards);
      if (!prog.cleared && !nextFixture(s, ch)) {
        prog.cleared = true;
        cup(s, keys, ch.id);
        giveAll(s, ch.rewards, 'cleared', { ch: ch.id, fx: null, keys }, random, rewards);
        champion(s, ch.id, random, rewards);
      }
    }
    if (!replay) {
      s.scouted = 0;
      if (won) victory(s, random, rewards);
    }
    const feud = replay ? between(s) : afterMatch(s, { r, chapter: ch.id, keys, story: true, meeting }, random);

    const t = fx.talk || {};
    const ctx = words(s, ch, fx);
    const heads = t.heads || ['YOU WIN', 'THEY WIN'];
    let headline;
    if (replay) headline = won ? 'STILL YOURS' : o.name.toUpperCase() + ' GETS ONE BACK';
    else if (o.rival) headline = (won ? me(s).name : o.name).toUpperCase() + (s.totals.w + s.totals.l === 1 ? ' TAKE THE FIRST ONE' : ' WIN THE REMATCH');
    else headline = heads[won ? 0 : 1];
    const line = o.rival ? says(s, won ? 'won' : 'lost') : Ch.say(t[won ? 'won' : 'lost'], ctx, f.plays - 1) || (won ? 'Well played.' : 'Come again.');
    return {
      attempt: open.id, chapter: ch.id, fixture: fx.id, n: ch.fixtures.indexOf(fx) + 1, kind: fx.kind, title: fx.title, replay, won,
      score: r.score.slice(), pens: pens && pens.slice(), headline, line,
      opponent: { name: o.name, kit: Object.assign({}, o.kit), captain: speaker }, record: record(s),
      gains: gainsFrom(s, keys, got),
      goals: goalsOf(s, ch, fx).map((g) => Object.assign(g, { fresh: fresh.includes(g.id) })),
      rewards, potm: potmOf(r, names), cleared: moved && !nextFixture(s, ch), next: stageOf(s), training: training(s),
      scouting: null, rivalry: feud,
    };
  }

  // ---------------------------------------------------------------- the rival signs
  // The best of what was passed over, in place of their weakest outfielder. Their
  // bench holds two: the weakest of those goes free.
  function rivalSigns(s, ids) {
    const free = freeStars(s);
    const rest = ids.filter((k) => free.includes(k) && !isKeeper(k) && k !== s.target);
    if (!rest.length) return { id: null, replaced: null };
    const id = rest.reduce((a, b) => (star(b).ovr > star(a).ovr ? b : a));
    const i = s.rival.out.indexOf(weakest(s.rival.out));
    const begins = rookie ? startXp(['captain', s.rival.gk].concat(s.rival.out).map((k) => theirXp(s.rival, k))) : 0;
    const replaced = s.rival.out[i];
    s.rival.out[i] = id;
    s.rival.bench.push(replaced);
    while (s.rival.bench.length > Save.THEIR_BENCH) s.rival.bench.splice(s.rival.bench.indexOf(weakest(s.rival.bench)), 1);
    s.rival.people[id] = s.rival.people[id] || { xp: 0 };
    if (s.rival.people[id].xp < begins) s.rival.people[id] = Object.assign({}, s.rival.people[id], { xp: begins });
    offTheTable(s, id);
    s.passed = id;
    theySigned(s, id, 'pack');
    return { id, replaced };
  }

  // ---------------------------------------------------------------- the rivalry
  // What moves between you and them is js/careerfeud.js. It gets these helpers.
  const { ask, heatLevel, says, tagsOf, meetingOf, theySigned, stakesOf, challengeView, between, afterMatch, settleChallenge, rivalryView } = FS.CareerFeud({
    EXTRA_XP, SCOUT_XP, has, obj, copy, star, isKeeper, me, them, starCard, readyCard, mine, training, squadOf, rivalsOf, freeStars, current, record,
    passedOn, words, foeCards, theirPicks, rivalSide, theirCard, addXp, offTheTable, join, givePack, wonAlready, stageOf, gainsFrom, earn, potmOf,
    victory, weakest, rules,
  });

  // ---------------------------------------------------------------- chemistry
  // Who gets on with whom is js/careerchem.js, on both sides of the rivalry.
  const chem = FS.CareerChem({ copy, star, mine, theirCard, foeCards, rivalSide, current, squadOf, rivalsOf, playing });

  // ---------------------------------------------------------------- chapters that run themselves
  // What such a chapter may know about the career: docs/legends/buenos-aires.md.
  function ctxFor(s, random, saved, ch) {
    const boost = (people, keys) => keys.reduce((o, k, i) => ((o[i === 0 ? 'captain' : k] = G.levelOf((people(k) || {}).xp || 0).level - 1), o), {});
    const keys = ['captain', s.team.gk].concat(s.team.out);
    const up = {};
    for (const k of ['captain', s.rival.gk].concat(s.rival.out)) {
      const picks = theirPicks(s.rival, k);
      if (picks.length) up[k] = picks;
    }
    return {
      origin: me(s), rivalOrigin: them(s),
      you: {
        captain: capOf(captainLegend(s)), name: captainLegend(s).n, gk: s.team.gk, out: s.team.out.slice(), bench: s.team.bench.slice(),
        boost: boost((k) => s.people[k], keys), owned: members(s).slice(1),
      },
      rival: {
        id: s.rival.captain, captain: capOf(C.ready(s.rival.captain)), gk: s.rival.gk, out: s.rival.out.slice(),
        boost: boost((k) => s.rival.people[k], [s.rival.captain, s.rival.gk].concat(s.rival.out)), up,
        signings: s.rival.out.concat(s.rival.bench).filter((id) => !C.START.them.out.includes(id)),
      },
      // The one record there is: every meeting that counted, wherever and however it
      // was played. The list is capped, so what counts is `record`.
      record: record(s),
      meetings: s.meetings.map((m) => ({ chapter: m.ch, n: m.n, won: m.won, score: m.score.slice(), pens: m.pens && m.pens.slice(), challenge: m.challenge || null })),
      signing: s.signing ? { you: s.signing.you, rival: s.signing.rival } : null,
      claimed: s.claimed.slice(), // what the chapters have handed out so far, by key
      rookie, tactic: tactics && ch ? tactics.next(s, ch) : null, // Rookie: what your rival has planned for the derby ahead
      chem: chem.facts(s), saved, random, cast: rookie ? castOf(s, ch) : null,
    };
  }
  // Everybody as they really play, for a chapter that draws its own cards, or null when
  // the stars are as js/stars.js has them. at: 'you', 'rival', or { kind, n }: the crew met
  // in that event. Without it: somebody who is in nobody's crew.
  function castOf(s, ch) {
    const at = (ch || current(s));
    const level = (q) => foeLevel(at, q.kind, q.n);
    const grown = (base, p) => G.grow(base, p.picks, G.levelOf(p.xp).level);
    const who = (q, key, base, legend) => {
      if (q === 'you') return moves.worn(s, key, grown(base, s.people[key]), legend, ctxOf());
      if (q === 'rival') return grown(base, { xp: theirXp(s.rival, key), picks: theirPicks(s.rival, key) });
      if (!q) return grown(base, comer(s, key));
      return G.grow(base, K.picks(base, level(q)), level(q));
    };
    return {
      star: (id, q) => who(q === 'you' && !has(s.people, id) ? undefined : q, id, star(id)),
      legend: (legend, q) => who(q, 'captain', legendStar(legend, !!q && q.kind === 'boss'), legend),
      foe: (plan) => (plan.foe === 'rival' ? rivalSide(s.rival) : { rival: false, boss: plan.kind === 'boss', level: level(plan) }),
    };
  }
  const capOf = (legend) => (rookie ? K.captain(legend) : legend);
  const runner = (s, id) => {
    const ch = Ch.get(id);
    return ch && Ch.runsItself(ch) && unlocked(s, ch) ? ch : null;
  };
  // Its own state, read again each time. null when it does not trust what is stored.
  function stateOf(s, ch) {
    const raw = progress(s, ch.id).state;
    return raw === null || raw === undefined ? ch.fresh() : ch.read(copy(raw));
  }
  // Each grant once in the career's life, by its key. said: the chapter's own words for
  // them, [{ key, icon, name, text }]. Only what is really given is in the answer.
  function grant(s, ch, grants, keys, said, random) {
    const rewards = [];
    for (const g of grants || []) {
      if (!obj(g) || typeof g.key !== 'string' || s.claimed.includes(g.key)) continue;
      const n = rewards.length;
      if (g.kind === 'recruit' && star(g.star)) {
        const id = g.star;
        if (!squadOf(s).concat(s.rival.gk, s.rival.out).includes(id)) {
          s.rival.bench = s.rival.bench.filter((k) => k !== id);
          if (s.passed === id) s.passed = null;
          const now = join(s, id, { k: 'mission', ch: ch.id });
          rewards.push({ icon: '🤝', name: star(id).n, text: now ? 'Joined your crew' : 'Waiting for a place' });
        }
      } else if (g.kind === 'captain' && L.clean(g.legend)) {
        const legend = L.clean(g.legend);
        s.captains = (s.captains || []).filter((c) => c.id !== g.id).concat({ id: g.id, legend });
        s.captainOpen = true;
        rewards.push({ icon: '🧢', name: legend.n, text: 'Can captain your crew' });
      } else if (g.kind === 'power' && obj(g.power)) {
        const power = L.cleanPower(g.power);
        rewards.push({ icon: power.icon, name: power.name, text: 'New power in your forge', power });
      } else if (g.kind === 'trophy') {
        addBadge(s, g);
        rewards.push({ icon: g.icon, name: g.name, text: g.text || 'New badge' });
      } else if (g.kind === 'xp' && g.amount > 0) {
        const who = g.who === 'four' ? keys : [g.who].filter((k) => has(s.people, k));
        if (!who.length) continue;
        addXp(s, who, Math.floor(g.amount));
        rewards.push({ icon: '⭐', name: '+' + Math.floor(g.amount) + ' XP', text: g.who === 'four' ? 'For everyone who played' : '' });
      } else if (g.kind === 'pack' && has(Sc.PACKS, g.pack)) {
        const shown = givePack(s, g.pack, { ch: ch.id }, random);
        if (!shown) continue;
        rewards.push(shown);
      } else continue;
      s.claimed.push(g.key);
      const own = (Array.isArray(said) ? said : []).find((q) => obj(q) && q.key === g.key);
      if (own && rewards.length > n) for (const k of ['icon', 'name', 'text']) if (typeof own[k] === 'string' && own[k]) rewards[n][k] = own[k];
    }
    return rewards;
  }
  function keep(s, ch, state, random, rewards) {
    const prog = enter(s, ch.id);
    prog.state = copy(state);
    if (!ch.cleared(copy(state))) return;
    if (!prog.cleared) champion(s, ch.id, random, rewards);
    prog.cleared = true;
  }

  // ---------------------------------------------------------------- what they have planned
  // One answer of your rival's for each derby, in a Rookie career: js/careertactic.js.
  const tactics = rookie ? FS.CareerTactic({ has, obj, copy, G, star, isKeeper, current, standing, runsItself: Ch.runsItself, theirXp }) : null;

  // ---------------------------------------------------------------- the career told back
  // What js/careerhistory.js remembers, in words: the Passport, the profiles and the
  // rivalry's past. docs/legends/career-passport.md
  // A chapter's own words for its trophies, by id: any chapter whose view lists them.
  function trophyWords(s, ch) {
    const out = {};
    if (!Ch.runsItself(ch) || !has(s.chapters, ch.id)) return out;
    try {
      const state = stateOf(s, ch);
      const v = state && ch.view(state, ctxFor(s, () => 0.5, true, ch));
      for (const t of (v && v.trophies) || []) if (obj(t) && typeof t.id === 'string' && typeof t.text === 'string') out[t.id] = t.text;
    } catch (e) {
      console.error(e);
    }
    return out;
  }
  const story = FS.CareerStory({ has, obj, star, isKeeper, me, them, mine, starCard, theirCard, readyCard, squadOf, rivalsOf, standing, current, record, tagsOf, wordsOf: trophyWords });

  // ---------------------------------------------------------------- one career
  const TOOK = 'Another tab saved newer progress. It is loaded now.';
  const KEPT = 'This browser has no room to keep your old career safe, so nothing was changed.';
  const DROPPED = 'This career moved on in another tab, so that match was not counted.';

  E.create = function (opts) {
    opts = opts || {};
    let storage = opts.storage;
    if (storage === undefined) {
      try {
        storage = window.localStorage || null;
      } catch (e) {
        storage = null; // blocked: the career lasts until the page closes
      }
    }
    const random = opts.random || Math.random;
    let box = Save.open(storage, rules);
    const album = Col.open(storage); // kept over restores and new careers
    const book = moves && FS.PowerAlbum.open(storage); // and so is every move ever earned
    const names = titles && FS.TitleBook.open(storage); // and every nickname
    let loaded = false;
    let s = null; // the career, the same shape as the save
    let open = null; // the attempt being played
    let message = '';
    let ownRewards = [];
    let ownSigning = null; // who went where in the last act
    let looked = null; // the pack picked in the list
    let grown = []; // what training packs and prizes have made of somebody, until it is told
    const c = { saved: true, rules, rookie }; // saved: false once a write has failed
    if (opts.storage === undefined) C.started(c);

    // Everybody in the crew goes in the album, with how far they have come.
    function collect() {
      if (!s) return;
      if (book) book.add(s.id, s.powers);
      if (names) names.add(s.id, s.titles);
      const crew = squadOf(s).map((id) => ({ id, level: G.levelOf((s.people[id] || {}).xp || 0).level }));
      album.add(s.id, crew, { origin: originId(s), chapters: Object.keys(s.chapters).filter((k) => s.chapters[k] && s.chapters[k].cleared) }, s.badges);
    }
    // Who is in the album: a captain learns from them.
    function learn() {
      if (moves) known = FS.STARS.map((q) => q.id).filter((id) => album.has(id));
    }
    // What the match did for everybody's moves, put onto n before it is written.
    function settleMoves(n, r, match) {
      if (!moves) return null;
      match.at = { ch: match.ch, foe: String(match.foe || '') };
      return { news: moves.after(n, open.keys, r, match.at) };
    }
    // Takes what another tab has written since we last looked.
    function look() {
      const theirs = box.newer();
      if (!theirs) return false;
      s = upToDate(theirs);
      c.saved = true;
      message = TOOK;
      return true;
    }
    // Writes the next state and makes it the current one. false when another tab got there first.
    // match: what was played, when that is what moved it. It gets the milestones, match.news.
    function commit(next, match) {
      if (rookie) FS.CareerEmblem.first(next);
      if (moves) moves.sync(next, match ? match.at || null : moves.here(next));
      if (tactics) tactics.pin(next);
      let events = [];
      if (rookie) {
        numbered(next);
        if (titles) titles.sync(next);
        if (s && s.id === next.id) events = FS.CareerShow.diff(s, next, { G, members, whoOf });
      }
      remember(next, match, events);
      const how = box.write(next);
      if (how === 'newer') {
        look();
        return false;
      }
      s = next;
      if (match) match.events = events;
      else grown = grown.concat(events);
      c.saved = how === 'ok';
      collect();
      learn();
      return true;
    }
    // Every step of the career goes through here, so nothing else has to tell the history.
    // It must never cost anybody a match: whatever goes wrong in it is only written down.
    function remember(next, match, events) {
      if (!s || s.id !== next.id) return; // a new career begins with a past of its own
      try {
        const news = H.track(s, next, match, events);
        if (match) match.news = news;
      } catch (e) {
        console.error(e);
      }
    }
    // Who gets on with whom, in a game that keeps chemistry. docs/legends/chemistry.md
    const bonds = () => (c.chem && typeof c.chem.facts === 'function' ? c.chem.facts() : null);
    // The milestones of a match that has been saved.
    function told(match) {
      try {
        return match.news && match.news.length ? story.celebrate(s, match.news) : [];
      } catch (e) {
        console.error(e);
        return [];
      }
    }
    // What is worth showing of a match that has been saved. Looks only.
    function show(match) {
      if (!rookie) return null;
      try {
        return FS.CareerShow.tell(match.events || [], { s, card: (k) => mine(s, k), theirs: theirCard, match });
      } catch (e) {
        console.error(e);
        return null;
      }
    }
    // Every choice: look first, try it on a copy, keep it only if it was written.
    // f returns what the caller gets, or null to refuse.
    function change(f) {
      if (!s || look()) return null;
      const next = copy(s);
      const got = f(next);
      return got !== null && commit(next) ? got : null;
    }

    // peek: only looking. The album is brought up to date the next time.
    c.load = function (peek) {
      // After a failed write, memory is newer than what is stored.
      if (s && !c.saved) {
        look();
        return 'ok';
      }
      const r = box.load();
      if (r.unread) return s ? 'ok' : 'none';
      loaded = true;
      album.load();
      learn();
      s = upToDate(r.s);
      if (book) book.load();
      if (names) names.load();
      if (!peek) collect();
      return r.how;
    };
    // After a restore: forget what is held and read the storage again.
    c.reread = () => {
      box = Save.open(storage, rules);
      s = null;
      open = null;
      grown = [];
      c.saved = true;
      return c.load();
    };
    c.exists = () => !!s;
    c.sync = () => look();
    c.notice = () => {
      const t = message;
      message = '';
      return t;
    };
    c.unsaved = () => (s && !c.saved && !box.newer(true) ? JSON.stringify(s) : null);

    // Who may come along to a new career: anybody in the album but those who start
    // on one side or the other.
    const friendIds = () => {
      if (!album.won('friend')) return [];
      const taken = [C.START.you.gk, C.START.them.gk].concat(C.START.you.out, C.START.them.out);
      return FS.STARS.map((q) => q.id).filter((id) => !taken.includes(id) && album.has(id));
    };
    c.friends = () => friendIds().map((id) => starCard(id));

    // id: one of C.ORIGINS, or { custom: { name, crew, kit, rival, rivalCrew, rivalKit } }.
    c.start = function (id, friendId) {
      const home = has(C.PAIRS, id) ? id : obj(id) ? C.custom(id.custom) : null;
      if (!home) return false;
      if (!loaded) c.load();
      if (look()) return false;
      const friend = friendId === undefined || friendId === null ? null : friendId;
      if (friend && !friendIds().includes(friend)) return false;
      const [yours, theirs] = C.pairOf(home);
      const people = { captain: G.fresh({ k: 'captain' }) };
      for (const k of [C.START.you.gk].concat(C.START.you.out)) people[k] = freshPerson();
      const rivals = {};
      for (const k of [C.START.them.gk].concat(C.START.them.out)) rivals[k] = { xp: 0 };
      const first = chapters().find((ch) => Ch.info(ch).after === null) || chapters()[0];
      if (friend) people[friend] = G.fresh({ k: 'gift' });
      if (album.won('headstart')) for (const k of Object.keys(people)) people[k].xp = HEAD_START;
      open = null;
      const next = {
        v: 2, id: Math.floor(random() * 2176782336).toString(36), rev: s ? s.rev : 0, seq: s ? s.seq : 0, origin: home,
        captain: { kind: 'ready', id: yours }, captainOpen: false, captainDone: false,
        team: { gk: C.START.you.gk, out: C.START.you.out.slice(), bench: friend ? [friend] : [] }, people,
        rival: { captain: theirs, gk: C.START.them.gk, out: C.START.them.out.slice(), bench: [], people: rivals },
        chapter: first.id, chapters: {}, meetings: [], packs: [], claimed: [], signing: null, badges: [], captains: [],
        packN: 0, wins: 0, scouted: 0, target: null, tries: {}, passed: null,
        totals: Save.totals([]), heat: 0, challenge: null, stakeTries: {}, rivalSigned: [], chem: FS.Chemistry.fresh(),
      };
      if (rookie) next.rules = rules; // a Classic career never says
      if (moves) next.powers = moves.fresh();
      if (titles) next.titles = titles.fresh();
      next.past = H.fresh(next);
      if (album.won('house')) givePack(next, 'champion', {}, random);
      if (!box.putAside()) {
        message = KEPT;
        return false;
      }
      return commit(next);
    };

    // { gk, out: [id, id] }, or [a, b] for the two outfield places.
    c.lineup = (want) =>
      !!change((n) => {
        const out = Array.isArray(want) ? want : obj(want) && want.out;
        const gk = (obj(want) && !Array.isArray(want) && want.gk) || n.team.gk;
        const have = [n.team.gk].concat(n.team.out, n.team.bench);
        if (!Array.isArray(out) || out.length !== 2 || out[0] === out[1]) return null;
        if (!isKeeper(gk) || !have.includes(gk) || !out.every((k) => have.includes(k) && !isKeeper(k))) return null;
        n.team.bench = have.filter((k) => k !== gk && !out.includes(k));
        n.team.gk = gk;
        n.team.out = out.slice();
        return true;
      });

    const packOf = (n, packId) => (packId === undefined || packId === null ? waiting(n) : n.packs.find((q) => q.id === packId));
    // Picks which waiting pack the view shows. Nothing is saved.
    c.open = (packId) => {
      if (!s || !s.packs.some((q) => q.id === packId)) return false;
      looked = packId;
      return true;
    };
    // Draws the cards of a scout pack, from the theme picked.
    c.theme = (packId, themeId) =>
      !!change((n) => {
        const p = packOf(n, packId);
        if (!p || p.offer || !p.themes || !p.themes.includes(themeId)) return null;
        const free = openStars(n);
        let offer = offerFor(p.kind, packCtx(n, free, { theme: themeId }), random);
        if (!offer.length) offer = offerFor(p.kind, packCtx(n, free, {}), random);
        if (!offer.length) {
          n.packs = n.packs.filter((q) => q !== p);
          comfort(n);
          return true;
        }
        p.theme = themeId;
        p.offer = offer;
        return true;
      });

    // leaves: who goes when the bench is full. A training pack signs nobody: starId
    // is who trains.
    c.choose = (starId, packId, leaves) =>
      change((n) => {
        const p = packOf(n, packId);
        if (!p || !p.offer || !p.offer.includes(starId)) return null;
        if (p.kind === 'training') {
          const xp = album.won('reps') ? EXTRA_XP * 2 : EXTRA_XP;
          n.packs = n.packs.filter((q) => q !== p);
          addXp(n, [starId], xp);
          return { you: mine(n, starId), rival: null, replaced: null, training: xp };
        }
        if (n.team.bench.length >= Save.BENCH) {
          if (!n.team.bench.includes(leaves)) return null;
          letGo(n, leaves);
        }
        const rest = p.offer.filter((k) => k !== starId);
        n.packs = n.packs.filter((q) => q !== p);
        recruit(n, starId, p.how || { k: 'pack', pack: p.kind, ch: p.ch, fx: p.fx });
        const took = has(Sc.PACKS, p.kind) && Sc.PACKS[p.kind].rival ? rivalSigns(n, rest) : { id: null, replaced: null };
        n.signing = { you: starId, rival: took.id, replaced: took.replaced };
        return { you: mine(n, starId), rival: took.id ? goneCard(n, took.id) : null, replaced: took.replaced ? goneCard(n, took.replaced) : null };
      });

    c.drop = (starId) =>
      !!change((n) => {
        if (!n.team.bench.includes(starId)) return null;
        letGo(n, starId);
        return true;
      });

    // Whom you are scouting. null: nobody.
    c.target = (starId) =>
      !!change((n) => {
        if (starId !== null && (!star(starId) || squadOf(n).concat(rivalsOf(n)).includes(starId) || wonAlready(n, starId))) return null;
        n.target = starId;
        return true;
      });
    // Every star's mission, the one you are after first.
    c.missions = () => {
      if (!s) return [];
      const all = FS.STARS.map((q) => mission(s, q.id));
      return all.sort((a, b) => (b.state === 'on') - (a.state === 'on'));
    };
    // Heat, the record, what happened, their crew and what they want.
    c.rivalry = () => (s ? Object.assign(rivalryView(s), { past: story.rivalry(s) }) : null);
    // The whole journey: the Passport's view model.
    c.passport = () => (s ? Object.assign({ saved: c.saved }, story.passport(s)) : null);
    // Whom you want from them, while the challenge is for one of theirs. null: nobody.
    c.stake = (starId) =>
      !!change((n) => {
        const ch = n.challenge;
        if (!ch || ch.kind !== 'stake' || (starId !== null && !stakesOf(n).includes(starId))) return null;
        ch.star = starId;
        return true;
      });
    c.album = () => album.view(E.albumCard);
    // What may be sewn on the shirts: won once on this device, theirs in every Rookie
    // career after that. [{ id, name, text, worn }]. Empty in a Classic one.
    c.emblems = () => {
      if (!rookie || !s) return [];
      const cups = album.cups().concat(s.badges.map((b) => b.id));
      return FS.CareerEmblem.LIST.filter((q) => cups.includes(q.cup)).map((q) => ({ id: q.id, name: q.name, text: q.text, worn: s.emblem === q.id }));
    };
    // null: a plain shirt.
    c.wear = (id) =>
      !!change((n) => {
        if (!rookie || (id !== null && !c.emblems().some((q) => q.id === id))) return null;
        n.emblem = id;
        return true;
      });
    c.origins = E.origins;
    c.cards = E.cards;
    c.albumSeen = () => album.see();
    c.albumData = () => album.data();

    // null: stay. A Legend of your own, or the id of one won along the way.
    c.captain = (legend) =>
      !!change((n) => {
        if (!n.captainOpen) return null;
        if (legend !== null) {
          const won = typeof legend === 'string' && (n.captains || []).find((q) => q.id === legend);
          const l = forHere(won ? Object.assign({ lid: 'won-' + String(won.id).toLowerCase() }, won.legend) : legend);
          if (!l) return null;
          n.captain = { kind: 'custom', legend: l };
          // The place keeps its level. What does not suit the new one is chosen again.
          if (rookie) n.people.captain = G.reconcile(n.people.captain, baseOf(n, 'captain'));
        }
        n.captainDone = true;
        return true;
      });

    c.choice = (key) => (s && members(s).includes(key) ? G.choice(s.people[key], baseOf(s, key)) : null);
    c.train = (key, optionId) =>
      change((n) => {
        if (!members(n).includes(key)) return null;
        const p = G.pick(n.people[key], baseOf(n, key), optionId);
        if (!p) return null;
        n.people[key] = Object.assign({}, n.people[key], p);
        return mine(n, key);
      });

    // Every choice of one player's, to be made again. Free, between matches, in a
    // Rookie career: what comes out is worked out from the start each time.
    c.retrain = (key) =>
      change((n) => {
        if (!rookie || !members(n).includes(key) || !n.people[key].picks.length) return null;
        n.people[key] = G.retrain(n.people[key]);
        return mine(n, key);
      });

    c.travel = (id) =>
      !!change((n) => {
        const ch = Ch.get(id);
        if (!ch || !unlocked(n, ch)) return null;
        n.chapter = id;
        return true;
      });

    c.begin = function (what) {
      if (!s || look()) return null;
      const stage = stageOf(s);
      const ch = current(s);
      if (stage === 'pack' || stage === 'captain') return null;
      if (what && what.scout) return scout(ch);
      if (what && what.challenge) return challenge(ch);
      if (Ch.runsItself(ch)) return null;
      const next = nextFixture(s, ch);
      let fx = next || ch.fixtures[ch.fixtures.length - 1];
      if (what && what.fx !== undefined) {
        fx = Ch.fixture(ch.id, what.fx);
        if (!fx || (fx !== next && !played(fxOf(s, ch.id, fx.id)))) return null;
      }
      const replay = played(fxOf(s, ch.id, fx.id));
      const coach = what && what.coached ? coachOf(s, ch, fx) : null;
      if (what && what.coached && !coach) return null;
      const n = copy(s);
      n.seq++;
      const got = plan(n, ch, coach ? Object.assign({}, fx, { rules: Object.assign({}, fx.rules, coach.rules) }) : fx, 'c' + n.seq, replay);
      if (coach && got) got.coached = true;
      if (!commit(n)) return null;
      open = { id: got.attempt, career: s.id, ch: ch.id, fx: fx.id, replay, keys: playing(s), them: [got.sides[1].gk].concat(got.sides[1].out) };
      return got;
    };

    function scout(ch) {
      const id = s.target;
      if (!id || squadOf(s).concat(rivalsOf(s)).includes(id)) return null;
      const n = copy(s);
      n.seq++;
      const tries = n.tries[id] || 0;
      // Neither captain of the rivalry turns up for somebody else's crew.
      const fx = Sc.fixture(id, tries, [s.captain.id, s.rival.captain]);
      const got = plan(n, ch, fx, 'c' + n.seq, false);
      if (!commit(n)) return null;
      open = { id: got.attempt, career: s.id, scout: id, tries, fixture: fx, captain: fx.opponent.captain, keys: playing(s), them: [got.sides[1].gk].concat(got.sides[1].out) };
      return got;
    }

    function challenge(ch) {
      const c = s.challenge;
      if (!c || (c.kind === 'stake' && (!c.star || !stakesOf(s).includes(c.star)))) return null;
      const n = copy(s);
      n.seq++;
      const told = obj(c.fixture) ? c.fixture : {};
      // Whatever it says, the other side is your rival and their crew.
      const down = c.kind === 'stake' && (n.stakeTries[c.star] || 0) >= Sc.EASY;
      // Kinder to somebody who keeps losing to them: a star of theirs can always be had.
      const sore = s.meetings.length > 1 && s.meetings.slice(-2).every((m) => !m.won);
      const rules = Object.assign({}, told.rules, down || sore ? { difficulty: 'easy' } : null);
      const fx = Object.assign({ id: 'challenge-' + c.kind, title: c.title, talk: {} }, told, { kind: 'challenge', opponent: 'rival', down, rules });
      const got = plan(n, ch, fx, 'c' + n.seq, false);
      if (!commit(n)) return null;
      open = { id: got.attempt, career: s.id, challenge: c.id, star: c.star, fixture: fx, keys: playing(s), them: [got.sides[1].gk].concat(got.sides[1].out) };
      return got;
    }

    // A result that fits a match: who won, and a score that says so.
    const fits = (r) => obj(r) && !!open && r.attempt === open.id && (r.winner === 0 || r.winner === 1) && Save.decided(r.score, r.pens === undefined ? null : r.pens, r.winner);
    // Still the same career, and nobody has played this match since.
    const stillOpen = () => !!s && s.id === open.career && open.keys.every((k) => has(s.people, k));
    const drop = () => {
      open = null;
      message = DROPPED;
      return null;
    };

    c.finish = function (r) {
      if (!fits(r) || open.own) return null;
      look();
      // The newest progress takes the result, when this match still means the same there.
      const asked = () => !s.challenge || s.challenge.id !== open.challenge || s.challenge.star !== open.star;
      const moved = () => (open.challenge ? asked() : open.scout ? s.target !== open.scout || (s.tries[open.scout] || 0) !== open.tries : !open.replay && played(fxOf(s, open.ch, open.fx)));
      if (!stillOpen() || moved()) return drop();
      const n = copy(s);
      const got = open.challenge ? settleChallenge(n, open, r, random) : open.scout ? settleScout(n, open, r, random) : settle(n, open, r, random);
      got.chem = chem.finish(n, s, open, r, !!open.replay);
      const match = { attempt: open.id, r, keys: open.keys, replay: !!got.replay, ch: got.chapter, fx: got.fixture, title: got.title, kind: got.kind, foe: got.opponent.name, captain: got.opponent.captain.n };
      got.powers = settleMoves(n, r, match);
      if (titles) titles.count(n, open.keys, r, match);
      if (!commit(n, match)) return drop();
      open = null;
      c.chem.tell(got.chem);
      got.milestones = told(match);
      if (rookie) got.show = show(match);
      return got;
    };

    c.quit = function (attemptId) {
      if (!open || open.id !== attemptId) return false;
      open = null;
      return true;
    };
    c.view = () => (s ? Object.assign({ saved: c.saved, rules }, view(s, album.summary(), looked), { emblems: c.emblems(), chem: chem.view(s), powers: book ? book.summary() : null }) : null);

    // The switchable moves. null in a Classic career. docs/legends/powers-interface.md
    c.powers = (key) => (moves && s && members(s).includes(key) ? moves.view(s, key, ctxOf(), book.view()) : null);
    c.equip = (key, id) => (moves && change((n) => (members(n).includes(key) && moves.equip(n, key, id, ctxOf()) ? true : null)) ? c.powers(key) : null);
    c.powerAlbum = () => (book ? book.view() : null);
    c.powerSeen = () => !!book && book.see();
    c.powerData = () => (book ? book.data() : null);
    // Nicknames. null in a Classic career. docs/legends/wave-3b-interface.md
    c.titles = (key) => (titles && s && members(s).includes(key) ? titles.view(s, key, names) : null);
    c.title = (key, id) => (titles && change((n) => (members(n).includes(key) && titles.equip(n, key, id, names) ? true : null)) ? c.titles(key) : null);
    c.titleData = () => (names ? names.data() : null);
    // How the captain behaves: { voice, cel }, either of them null for none. Rookie only.
    c.manners = () => (rookie && s ? mannersOf(s) : null);
    c.behave = (want) =>
      !!change((n) => {
        if (!rookie || !obj(want)) return null;
        const q = n.captain.kind === 'custom' ? n.captain.legend : n.captain;
        for (const k of ['voice', 'cel']) {
          if (L.VOICES.includes(want[k])) q[k] = want[k];
          else if (want[k] === null) delete q[k];
        }
        return true;
      });
    // What grew without a match, told once: the same shape as show on a result, or null.
    c.grown = function () {
      const events = grown;
      grown = [];
      return events.length ? show({ events }) : null;
    };
    // A plan to try a move in practice, locked or not. Nothing is saved, nothing is open.
    c.tryMove = function (key, id) {
      if (!moves || !s || !members(s).includes(key)) return null;
      const n = copy(s);
      const ch = Ch.get('rio') || current(n);
      const fx = ch.fixtures[0];
      return moves.practice(n, key, id, bare(n, ch, fx, 'practice', false, foe(n, ch, fx)));
    };
    c.chem = chem.api(() => s, change); // docs/legends/chemistry.md

    c.profile = function (key) {
      if (!s || !has(s.people, key) || (key !== 'captain' && !star(key))) return null;
      const p = G.read(s.people[key]);
      if (!p) return null;
      const g = G.profile(p, baseOf(s, key));
      const active = playing(s).includes(key);
      const how = story.howText(s, key);
      return {
        card: mine(s, key), how: how.text, since: how.place, active, legacy: story.legacy(s, key, bonds()),
        picks: g.picks, st: g.st, marks: g.marks, badges: g.badges,
        cups: (p.cups || []).map((id) => {
          const won = Ch.get(id);
          return { icon: '🏆', name: won ? Ch.info(won).name : id };
        }),
      };
    };

    c.own = {
      view(id) {
        const ch = s && runner(s, id);
        const state = ch && stateOf(s, ch);
        return state ? ch.view(state, ctxFor(s, random, c.saved, ch)) : null;
      },
      begin(id, o) {
        if (!s || look()) return null;
        const ch = runner(s, id);
        const state = ch && stateOf(s, ch);
        const stage = stageOf(s);
        if (!state || stage === 'pack' || stage === 'captain') return null;
        const n = copy(s);
        n.seq++;
        const attempt = 'c' + n.seq;
        let got = ch.plan(state, ctxFor(n, random, c.saved, ch), attempt, o);
        if (!got) return null;
        got.attempt = attempt;
        const side = got.sides[0];
        const keys = [side.gk, 'captain'].concat(side.out).filter((k) => members(n).includes(k));
        side.up = upFor(n, keys);
        chem.dress(n, got);
        if (rookie && n.emblem) side.emblem = n.emblem;
        got = dress(n, got, rookie && castOf(n, ch).foe(got));
        if (tactics && got) tactics.dress(n, ch, got);
        if (!got || !commit(n)) return null;
        open = { id: attempt, career: s.id, own: ch.id, plan: copy(got), keys, mark: JSON.stringify(progress(s, ch.id).state) };
        return got;
      },
      finish(r, facts) {
        if (!fits(r) || !open.own) return null;
        look();
        if (!stillOpen() || JSON.stringify(progress(s, open.own).state) !== open.mark) return drop();
        const ch = Ch.get(open.own);
        const state = stateOf(s, ch);
        const done = state && ch.finish(state, ctxFor(s, random, c.saved, ch), copy(open.plan), r, facts);
        if (!done) return null;
        const n = copy(s);
        const outcome = done.outcome || {};
        const replay = !!outcome.replay;
        const keys = open.keys;
        const got = earn(n, keys, r, { replay, chapter: ch.id, fixture: open.plan.fixture, title: open.plan.title, xp: rookie || !replay });
        // A match against your rival, when the chapter says it was one.
        const p = open.plan;
        const meeting = outcome.meeting && !replay
          ? meetingOf(n, r, keys, { ch: ch.id, fx: String(p.fixture), n: Number.isInteger(p.n) ? p.n : Number.isInteger(p.fixture) ? p.fixture : 1, title: typeof p.title === 'string' ? p.title : Ch.info(ch).name, tactic: p.tactic ? p.tactic.id : undefined })
          : null;
        const rewards = grant(n, ch, done.grants, keys, outcome.rewards, random);
        if (!replay && r.winner === 0 && p.kind === 'boss') firstBoss(n, keys, rewards);
        if (!replay) {
          n.scouted = 0;
          if (r.winner === 0) victory(n, random, rewards);
        }
        keep(n, ch, done.state, random, rewards);
        const rivalry = replay ? between(n) : afterMatch(n, { r, chapter: ch.id, keys, story: true, meeting }, random);
        if (progress(n, ch.id).cleared && !progress(s, ch.id).cleared) cup(n, keys, ch.id);
        const gains = gainsFrom(n, keys, got);
        const dared = n.challenge && (!s.challenge || s.challenge.id !== n.challenge.id || s.challenge.kind !== n.challenge.kind);
        const first = progress(n, ch.id).cleared && !progress(s, ch.id).cleared;
        const bonds = chem.finish(n, s, open, r, replay);
        const other = p.sides[1];
        const match = { attempt: open.id, r, keys, replay, ch: ch.id, fx: String(p.fixture), title: typeof p.title === 'string' ? p.title : Ch.info(ch).name, kind: p.kind, foe: other.name, captain: other.captain && other.captain.n };
        const powers = settleMoves(n, r, match);
        if (titles) titles.count(n, keys, r, match);
        if (!commit(n, match)) return drop();
        open = null;
        c.chem.tell(bonds);
        return { milestones: told(match), powers, tactic: p.tactic || null, outcome, gains, rewards, training: training(s), rivalry, replay, record: record(s), challenge: dared ? challengeView(s) : null, cleared: first, chem: bonds, show: show(match) };
      },
      act(id, action) {
        ownRewards = [];
        ownSigning = null;
        return !!change((n) => {
          const ch = runner(n, id);
          const state = ch && stateOf(n, ch);
          const done = state && ch.act(state, ctxFor(n, random, c.saved, ch), action);
          if (!done) return null;
          ownRewards = grant(n, ch, done.grants, playing(n), null, random);
          const took = done.passed && done.passed.length ? rivalSigns(n, done.passed) : { id: null };
          if (took.id) {
            const you = (done.grants || []).find((g) => obj(g) && g.kind === 'recruit' && has(n.people, g.star));
            ownSigning = { you: you ? mine(n, you.star) : null, rival: goneCard(n, took.id), replaced: took.replaced ? goneCard(n, took.replaced) : null };
          }
          keep(n, ch, done.state, random, ownRewards);
          return true;
        });
      },
      // What your rival has prepared for an event of this chapter, or for the next one.
      tactic(id, e) {
        const ch = s && tactics && runner(s, id);
        if (!ch) return null;
        const i = (ch.EVENTS || []).findIndex((q) => q.e === e);
        return i < 0 ? tactics.next(s, ch) : tactics.view(s, ch, e, i < standing(s, ch).done);
      },
      // What the last act gave, a new power among it.
      rewards: () => ownRewards,
      // { you: Card | null, rival: Card, replaced } when your rival signed somebody the last act passed over.
      signing: () => ownSigning,
    };

    return c;
  };
  return E;
};

(function () {
  const FS = window.FS;
  const C = FS.Career;
  const Save = FS.CareerSave;
  const { CLASSIC, ROOKIE } = FS.CareerRules;
  C.START = { you: { gk: 'loco', out: ['tarzan', 'becks'] }, them: { gk: 'dibu', out: ['bala', 'rainha'] } };
  const engines = { [CLASSIC]: FS.CareerEngine(CLASSIC), [ROOKIE]: FS.CareerEngine(ROOKIE) };
  C.SLOTS = [CLASSIC, ROOKIE];
  C.KEY = Save.KEY;
  // The rules of a career are those of the place it is kept in. Without a slot: Classic.
  C.create = (opts) => engines[(opts && opts.slot) || CLASSIC].create(opts);
  for (const k of ['cards', 'origins', 'albumCard']) C[k] = engines[CLASSIC][k];

  C.lives = {}; // the careers the game itself is using, by slot
  C.live = null; // the one used last
  C.started = (c) => (C.lives[c.rules] = C.live = c);
  // The newest progress of a slot, as text: from memory when it would not store.
  C.newest = (slot) => {
    slot = slot || (C.live ? C.live.rules : CLASSIC);
    const live = C.lives[slot];
    const mem = live && live.unsaved();
    if (mem) return mem;
    try {
      return Save.stored(window.localStorage, slot);
    } catch (e) {
      return null;
    }
  };
})();
