'use strict';
// Fight Soccer — Road to Legend: the career's rules. docs/legends/career-interface.md
// The only thing that awards progress. No drawing, no match and nothing about any
// one chapter in here. The save is js/careersave.js. FS.Ladder and FS.UI load after
// this file: only read them inside functions.
(function () {
  const FS = window.FS;
  const C = (FS.Career = {});
  const L = FS.Legends;
  const G = FS.CareerGrowth;
  const Save = FS.CareerSave;
  const Ch = FS.CareerChapters;
  const Col = FS.Collection;
  const Sc = FS.CareerScout;
  const Rv = () => FS.CareerRival || {};

  C.KEY = Save.KEY;

  // ---------------------------------------------------------------- who is who
  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  C.ORIGINS = {};
  C.PAIRS = {};
  C.CAPTAINS = { mareo: 'DJ Mareo', chancla: 'Tía Chancla', siesta: 'Profe Siesta', beto: 'Yeti Beto', iman: 'Don Imán', nonna: 'Nonna Cañón' };
  // Two crews that cannot stand each other. side: [id, name, kind, short, crew, kit, captain]
  function pair(a, b) {
    for (const [me, other] of [[a, b], [b, a]]) {
      const [id, name, kind, short, crew, colors, captain] = me;
      C.ORIGINS[id] = { id, name, kind, short, crew, kit: colors, rivalOrigin: other[0] };
      C.PAIRS[id] = [captain, other[6]];
    }
  }
  pair(
    ['barcelona', 'Barcelona', 'city', 'BCN', 'Rompeolas', kit('#12b5a6', '#fff3d6', '#0d3b4c', '#fff3d6', '#ff8a1f'), 'mareo'],
    ['madrid', 'Madrid', 'city', 'MAD', 'Gatos del Barrio', kit('#7a3ff2', '#ffd60a', '#22143f', '#ffd60a', '#6dfc9a'), 'chancla']
  );
  pair(
    ['brazil', 'Brazil', 'country', 'BRA', 'Faísca', kit('#ff7a1a', '#18181f', '#18181f', '#ff7a1a', '#19e6ff'), 'iman'],
    ['argentina', 'Argentina', 'country', 'ARG', 'La Yapa', kit('#e83e8c', '#ffffff', '#3a1030', '#ffffff', '#c7f000'), 'beto']
  );
  pair(
    ['portugal', 'Portugal', 'country', 'POR', 'Sete Ondas', kit('#0f8f6b', '#ffe3a3', '#08382b', '#ffe3a3', '#ff5d8f'), 'brisa'],
    ['spain', 'Spain', 'country', 'ESP', 'La Plazoleta', kit('#f4f1e8', '#2540b8', '#2540b8', '#f4f1e8', '#ff8a1f'), 'farol']
  );
  pair(
    ['mexico', 'Mexico', 'country', 'MEX', 'Los Tecolotes', kit('#5a2ea6', '#4ff0c0', '#1d0f38', '#4ff0c0', '#ffd60a'), 'cometa'],
    ['usa', 'USA', 'country', 'USA', 'Rooftop Rockets', kit('#c9d1de', '#e0482f', '#2b3245', '#e0482f', '#7dff6b'), 'mags']
  );
  pair(
    ['colombia', 'Colombia', 'country', 'COL', 'La Cuadra', kit('#f2c200', '#14532d', '#14532d', '#f2c200', '#e83e8c'), 'trueno'],
    ['venezuela', 'Venezuela', 'country', 'VEN', 'Los Turpiales', kit('#7c1f3f', '#ffb45e', '#2d0a18', '#ffb45e', '#38d9ff'), 'turpi']
  );
  pair(
    ['milan', 'Milan', 'city', 'MIL', 'Navigli Nove', kit('#111111', '#4cc9f0', '#111111', '#4cc9f0', '#f72585'), 'nebbia'],
    ['turin', 'Turin', 'city', 'TOR', 'Sotto i Portici', kit('#e9ecef', '#9d174d', '#9d174d', '#e9ecef', '#22c55e'), 'portico']
  );
  pair(
    ['london', 'London', 'city', 'LDN', 'Nutmeg Lane', kit('#1d4ed8', '#f97316', '#0b1d52', '#f97316', '#a3e635'), 'gaffer'],
    ['manchester', 'Manchester', 'city', 'MNC', 'Canal Rats', kit('#3f3f46', '#a3e635', '#18181b', '#a3e635', '#fb7185'), 'dynamo']
  );

  // The captains who are not street captains: made with the creator's parts.
  const LEGENDS = {};
  function captain(id, n, num, pos, build, perk, look, power) {
    const w = L.cleanPower(power);
    LEGENDS[id] = L.clean({ n, num, pos, look, stats: L.build(build, w), perk, power: w });
    C.CAPTAINS[id] = n;
  }
  const move = (act, fx, size, cost, name, shout, color, icon) => ({ act, fx, size, cost, name, shout, color, icon });
  captain('brisa', 'Capi Brisa', 7, 'fwd', 'striker', 'speed', { skin: 2, hair: 'long', hc: '#2b1a0e', acc: 'none' }, move('blast', 'push', 3, 'slow', 'SEA BREEZE', 'WHOOSH!', '#7fe9ff', '🌊'));
  captain('farol', 'Paco Farol', 5, 'def', 'bruiser', 'tough', { skin: 2, hair: 'short', hc: '#111111', stache: true }, move('throw', 'dizzy', 3, 'none', 'LAMPPOST', '¡LUZ!', '#ffe94a', '💡'));
  captain('cometa', 'Lupe Cometa', 11, 'fwd', 'engine', 'quick', { skin: 3, hair: 'pony', hc: '#111111' }, move('dash', 'knock', 2, 'none', 'COMET TAIL', '¡VOY!', '#c79bff', '☄️'));
  captain('mags', 'Big Mags', 4, 'def', 'bruiser', 'brawn', { skin: 4, hair: 'afro', hc: '#111111', acc: 'chain' }, move('grow', 'push', 2, 'slow', 'WATER TOWER', 'TIMBER!', '#ff6a1f', '🗼'));
  captain('trueno', 'Nico Trueno', 9, 'fwd', 'striker', 'power', { skin: 3, hair: 'curls', hc: '#2b1a0e' }, move('shot', 'knock', 2, 'tired', 'DRUM ROLL', '¡BUM!', '#ffe94a', '🥁'));
  captain('turpi', 'Maru Turpial', 6, 'def', 'engine', 'lungs', { skin: 3, hair: 'bun', hc: '#111111', acc: 'none' }, move('wave', 'dizzy', 2, 'dizzy', 'DAWN CHORUS', '¡PIO!', '#ffb45e', '🐦'));
  captain('nebbia', 'Sara Nebbia', 8, 'fwd', 'engine', 'sweet', { skin: 1, hair: 'mane', hc: '#d9b45a' }, move('wave', 'fool', 3, 'dizzy', 'THICK FOG', 'DOVE?', '#ffffff', '🌫️'));
  captain('portico', 'Bruno Arco', 3, 'def', 'bruiser', 'tough', { skin: 2, hair: 'bald', beard: '#2b1a0e' }, move('pull', 'push', 3, 'none', 'ARCHWAY', 'QUA!', '#ff4b4b', '🏛️'));
  captain('gaffer', 'Gaffer Jo', 10, 'fwd', 'engine', 'quick', { skin: 4, hair: 'cap', hc: '#111111' }, move('pull', 'fool', 3, 'none', 'NUTMEG', 'MEGS!', '#6dfc9a', '🥜'));
  captain('dynamo', 'Dee Dynamo', 2, 'def', 'striker', 'volley', { skin: 1, hair: 'mohawk', hc: '#d43b2a' }, move('blast', 'knock', 2, 'tired', 'LOCK GATES', 'SPLOSH!', '#7fe9ff', '🚣'));

  // Kits for a home of your own, each easy to tell from the others.
  C.KITS = [
    kit('#e23b3b', '#ffffff', '#8c1c1c', '#ffffff', '#ffd60a'),
    kit('#2563eb', '#ffffff', '#10275e', '#ffffff', '#ff8a1f'),
    kit('#16a34a', '#ffffff', '#0b4a22', '#ffffff', '#e83e8c'),
    kit('#facc15', '#18181f', '#18181f', '#facc15', '#19e6ff'),
    kit('#18181f', '#ffffff', '#18181f', '#ffffff', '#c7f000'),
    kit('#f4f4f5', '#3f3f46', '#d4d4d8', '#f4f4f5', '#7a3ff2'),
    kit('#7a3ff2', '#ffffff', '#32176b', '#ffffff', '#6dfc9a'),
    kit('#ff6fb5', '#12343b', '#12343b', '#ff6fb5', '#ffe94a'),
  ];
  // '' for nothing left, or a word the creator would not put on a screen.
  C.cleanName = (text, max) => L.text(text, max || 12, '');
  const CUSTOM_PAIR = ['mareo', 'chancla'];
  const FIELDS = [['name', 12, 'Home'], ['crew', 18, 'Home Crew'], ['rival', 12, 'Away'], ['rivalCrew', 18, 'Away Crew']];
  const kitIndex = (v, d) => (Number.isInteger(v) && v >= 0 && v < C.KITS.length ? v : d);
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  // A home of your own as asked for, or null when something about it is refused.
  C.custom = (o) => {
    if (!o || typeof o !== 'object') return null;
    const out = {};
    for (const [key, max] of FIELDS) out[key] = C.cleanName(o[key], max);
    out.kit = kitIndex(o.kit, -1);
    out.rivalKit = kitIndex(o.rivalKit, -1);
    const fine = FIELDS.every((f) => out[f[0]]) && out.kit >= 0 && out.rivalKit >= 0 && out.kit !== out.rivalKit && !same(out.name, out.rival) && !same(out.crew, out.rivalCrew);
    return fine ? out : null;
  };
  // The same from a save: whatever is wrong is replaced, so the career still plays.
  C.repair = (o) => {
    o = o && typeof o === 'object' ? o : {};
    const out = {};
    for (const [key, max, spare] of FIELDS) out[key] = C.cleanName(o[key], max) || spare;
    if (same(out.name, out.rival)) [out.name, out.rival] = ['Home', 'Away'];
    if (same(out.crew, out.rivalCrew)) [out.crew, out.rivalCrew] = ['Home Crew', 'Away Crew'];
    out.kit = kitIndex(o.kit, 0);
    out.rivalKit = kitIndex(o.rivalKit, 1);
    if (out.kit === out.rivalKit) out.rivalKit = (out.kit + 1) % C.KITS.length;
    return out;
  };
  // Your starting captain and your rival's, by where you are from. null: nowhere.
  C.pairOf = (origin) => (typeof origin === 'string' ? (Object.prototype.hasOwnProperty.call(C.PAIRS, origin) ? C.PAIRS[origin] : null) : origin ? CUSTOM_PAIR : null);
  C.START = { you: { gk: 'loco', out: ['tarzan', 'becks'] }, them: { gk: 'dibu', out: ['bala', 'rainha'] } };
  const EXTRA_XP = 30; // instead of a pack with nobody in it, and what a training pack gives
  const HEAD_START = 40;
  const SCOUT_XP = 2; // scouting matches between two story matches that still teach something

  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const star = (id) => FS.STARS.find((s) => s.id === id) || null;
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
  // A ready-made captain's Legend, always a copy. ch: a chapter that may have its own.
  C.ready = (id, ch) => {
    const raw = typeof id === 'string' && (Object.prototype.hasOwnProperty.call(LEGENDS, id) ? LEGENDS[id] : Ch.captain(ch, id));
    return raw ? L.clean(raw) : null;
  };

  // ---------------------------------------------------------------- cards
  const freshPerson = () => G.fresh({ k: 'start' });
  // A card from a star or a Legend's star, with his training on a copy.
  function card(base, person, key, id, legend, icon) {
    const p = person || freshPerson();
    const q = G.grow(base, p.picks);
    const at = G.levelOf(p.xp);
    return {
      key, id, n: base.n, num: base.num, pos: base.pos, legend, star: q,
      ovr: q.ovr, stats: Object.assign({}, q.stats), base: { ovr: base.ovr, stats: Object.assign({}, base.stats) },
      special: { name: q.sig.name, tip: q.sig.tip, icon }, evo: q.evo || [], perk: base.perkT, traits: q.traits || [],
      level: at.level, xp: p.xp, from: at.from, next: at.next, pending: G.pending(p),
    };
  }
  const rated = (c) => Object.assign(c, { rarity: Col.rarity(c.id) });
  const starCard = (id, person) => rated(card(star(id), person, id, id, false, '★'));
  // For the album: as good as he ever got, with nothing left to choose.
  C.albumCard = (id, level) => {
    const p = freshPerson();
    p.xp = G.XP[level - 1] || 0;
    return Object.assign(starCard(id, p), { pending: 0 });
  };
  const legendCard = (id, legend, person) => card(L.star(legend), person, 'captain', id, true, legend.power.icon);
  const readyCard = (id, ch, person) => legendCard(id, C.ready(id, ch), person);

  // Cards for saved Legends, for choosing a captain. Same order as the shelf.
  C.cards = (legends) =>
    (Array.isArray(legends) ? legends : [])
      .map((o) => L.clean(o))
      .filter(Boolean)
      .map((l) => legendCard('custom', l));

  C.origins = () =>
    Object.keys(C.PAIRS).map((id) => ({
      origin: originOf(id), rival: originOf(C.ORIGINS[id].rivalOrigin),
      captain: readyCard(C.PAIRS[id][0]), rivalCaptain: readyCard(C.PAIRS[id][1]),
    }));

  // How grown somebody must be to have this XP, with the first thing on offer picked
  // each time. For the other side, who have nobody to choose for them.
  function autoPicks(base, xp) {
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
  const captainLegend = (s) => (s.captain.kind === 'custom' ? L.clean(s.captain.legend) : C.ready(s.captain.id));
  const baseOf = (s, key) => (key === 'captain' ? L.star(captainLegend(s)) : star(key));
  const members = (s) => ['captain', s.team.gk].concat(s.team.out, s.team.bench);
  const playing = (s) => [s.team.gk, 'captain'].concat(s.team.out);
  const mine = (s, key) =>
    key === 'captain'
      ? legendCard(s.captain.kind === 'custom' ? 'custom' : s.captain.id, captainLegend(s), s.people.captain)
      : starCard(key, s.people[key]);
  const training = (s) => members(s).filter((k) => G.pending(s.people[k]) > 0);

  const squadOf = (s) => [s.team.gk].concat(s.team.out, s.team.bench);
  const rivalsOf = (s) => [s.rival.gk].concat(s.rival.out, s.rival.bench);
  // Everybody in neither crew.
  const freeStars = (s) => {
    const used = squadOf(s).concat(rivalsOf(s));
    return FS.STARS.filter((q) => !used.includes(q.id)).map((q) => q.id);
  };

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
    for (let i = 0; i < outs.length; i++) {
      for (let j = i + 1; j < outs.length; j++) {
        const [a, b] = [outs[i], outs[j]];
        const score = worth(a) + worth(b) + (mixed(a, b) ? MIX : 0) + TIMING * timings(a, b);
        if (!best || score > best.score) best = { a, b, score };
      }
    }
    const pick = [best.a.id, best.b.id];
    // Whoever is picked and already playing stays where he stands.
    const stay = s.team.out.map((id) => (pick.includes(id) ? id : null));
    const rest = pick.filter((id) => !stay.includes(id));
    const out = stay.map((id) => id || rest.shift());
    return { gk: gk.id, out, why: why(s, outs, [best.a, best.b], mixed, timings) };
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
  const chapters = () => Ch.list();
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
    return after === null || progress(s, after).cleared || has(s.chapters, ch.id);
  };
  // The next match of a told chapter, or null once they are all played.
  const nextFixture = (s, ch) => ch.fixtures.find((f) => !played(fxOf(s, ch.id, f.id))) || null;

  // ---------------------------------------------------------------- what they say
  // Meetings are matches against the rival. Scores are [you, them]; the rival tells
  // them their own way round.
  function smallTalk(meetings) {
    const last = meetings[meetings.length - 1];
    if (!last) return 'This cage is ours. Ask anybody.';
    const theirs = last.score[1] + '-' + last.score[0];
    if (last.pens) return last.won ? 'Penalties are a coin with shoes on.' : 'Penalties count. I checked. Twice.';
    if (Math.abs(last.score[0] - last.score[1]) >= 3) return last.won ? 'Nobody saw that. Promise me nobody saw that.' : theirs + '. That was not a match. That was a parade.';
    if (meetings.length > 1) {
      const wins = meetings.filter((r) => r.won).length;
      if (wins === meetings.length) return wins === 2 ? 'Two wins. Fine. You may have a tiny bit of talent.' : 'Again? Somebody check the ball. And the goals.';
      if (!wins) return meetings.length === 2 ? 'Two out of two. Shall I sign you an autograph?' : 'I am running out of places to put these wins.';
      return wins * 2 === meetings.length ? 'All square. Somebody has to break the tie, and it is me.' : 'You remember your wins. I remember mine.';
    }
    return last.won ? 'Enjoy it. I am already counting the days.' : theirs + '. I had it printed on a shirt.';
  }
  const record = (s) => ({ w: s.totals.w, l: s.totals.l }); // the totals: the list is capped
  const passedOn = (s) => (s.passed && star(s.passed) ? star(s.passed).n : null);
  function words(s, ch, fx) {
    const r = record(s);
    return { you: me(s).name, rival: them(s).name, signed: passedOn(s), won: r.w, lost: r.l, chapter: ch.id, tries: fx ? (fxOf(s, ch.id, fx.id) || {}).lost || 0 : 0 };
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
    return { captain: d.captain, short: d.short, kit: Object.assign({}, d.kit), gk, out: out.slice(0, 2), level: d.level || 1 };
  }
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
    const base = (k) => (k === 'captain' ? L.star(legend) : star(k));
    return { rival: false, name: fx.opponent.name || legend.n, short: o.short, full: legend.n + '’s crew', kit: Ch.kit(o.kit, me(s).kit), captain: o.captain, gk: o.gk, out: o.out, xp: () => xp, picks: (k) => autoPicks(base(k), xp) };
  }
  function foeCards(ch, o) {
    const person = (k) => {
      const p = freshPerson();
      p.xp = o.xp(k);
      p.picks = o.picks(k);
      return p;
    };
    const captain = readyCard(o.captain, ch, person('captain'));
    return [starCard(o.gk, person(o.gk)), captain].concat(o.out.map((id) => starCard(id, person(id))));
  }
  // Where one of theirs is kept: the captain under his own id.
  const theirKey = (rival, k) => (k === 'captain' ? rival.captain : k);
  const theirXp = (rival, k) => (rival.people[theirKey(rival, k)] || {}).xp || 0;
  // What they have trained, the way their crew trains.
  function theirPicks(rival, k) {
    const base = k === 'captain' ? L.star(C.ready(rival.captain)) : star(k);
    const up = ask('up', null, copy(rival), theirKey(rival, k), base);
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
  // Signs a star: onto the bench, with the Person he keeps for good.
  function recruit(s, id, how) {
    s.team.bench.push(id);
    s.people[id] = (has(s.people, id) && G.read(s.people[id]) && s.people[id]) || G.fresh(how);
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
    return { star: starCard(id, s.people[id]), title: m.title, text: m.text, tries, easy: tries >= Sc.EASY, state };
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
      return { id: i.id, n: i.order, name: i.name, place: i.place, venue: i.venue, own: i.own, state };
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
      retry, must: fx.must === true, scene, goals: goalsOf(s, ch, fx),
      opponent: { name: o.name, kit: Object.assign({}, o.kit), line: hello, captain: team[1], team },
    };
  }

  function packView(s, p) {
    const theme = p.theme && has(Sc.THEMES, p.theme) ? Sc.THEMES[p.theme] : null;
    return {
      id: p.id, kind: p.kind, name: packName(p.kind), must: p.must,
      text: theme ? theme.name : p.how ? 'Waiting for a place' : has(Sc.PACKS, p.kind) ? Sc.PACKS[p.kind].text : '',
      themes: p.offer ? null : p.themes.map((id) => Object.assign({}, has(Sc.THEMES, id) ? Sc.THEMES[id] : { id, name: id, icon: '❓', text: id })),
      offer: p.offer ? p.offer.map((id) => starCard(id, s.people[id])) : null,
    };
  }

  function view(s, album, looked) {
    const stage = stageOf(s);
    const ch = current(s);
    const info = Ch.info(ch);
    const own = Ch.runsItself(ch);
    const done = cleared(s);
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
      last: last ? result(last) : null, team: theirs, signed: passed ? starCard(s.passed) : null,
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
      const all = Object.keys(progress(s, ch.id).fx).map((k) => fxOf(s, ch.id, k));
      const best = [cap, gk].concat(out, bench).reduce((a, b) => (b.xp > a.xp ? b : a));
      summary = {
        record: record(s),
        played: all.reduce((n, f) => n + f.lost + (played(f) ? 1 : 0), 0),
        won: all.filter((f) => f.won).length,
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
      },
      chapters: chapterList(s),
      rival, fixtures,
      fixture: fixtureView(s, ch, stage, rival),
      team: { captain: cap, gk, out, bench, suggested: suggest(s), full: bench.length >= Save.BENCH },
      pack: p ? packView(s, p) : null,
      packs: s.packs.length,
      packList: s.packs.map((q) => ({ id: q.id, kind: q.kind, name: packName(q.kind), icon: has(Sc.PACKS, q.kind) ? Sc.PACKS[q.kind].icon : '🎁' })),
      album, scouting: s.target ? mission(s, s.target) : null,
      signing: g ? { you: card(g.you), rival: g.rival ? starCard(g.rival) : null, replaced: g.replaced ? starCard(g.replaced) : null } : null,
      captain: {
        unlocked: s.captainOpen, custom: s.captain.kind === 'custom',
        // Legends won along the way, on top of your own shelf.
        offers: (s.captains || []).map((c) => legendCard(c.id, L.clean(c.legend), s.people.captain)),
      },
      training: training(s), badges: s.badges.map((b) => ({ id: b.id, name: b.name, icon: b.icon })), summary,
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
    const r = fx.rules || {};
    const my = me(s);
    const mySide = {
      name: my.name, short: my.short, full: my.crew, kit: my.kit,
      captain: captainLegend(s), gk: s.team.gk, out: s.team.out.slice(), up: upFor(s, playing(s)),
    };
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
      sides: [mySide, { name: o.name, short: o.short, full: o.full, kit: Object.assign({}, o.kit), captain: legend, gk: o.gk, out: o.out.slice(), up }],
    };
  }

  // ---------------------------------------------------------------- after a match
  // What one match does to the four who played, rewards counted in.
  function gainsFrom(s, keys, before, parts, marks) {
    return keys.map((k, i) => {
      const xp = s.people[k].xp;
      const after = { level: G.levelOf(xp).level, xp };
      const was = before[i];
      const gained = xp - was.xp;
      const listed = parts[i].reduce((a, q) => a + q.n, 0);
      if (gained > listed) parts[i] = parts[i].concat({ text: 'Reward', n: gained - listed });
      return { card: mine(s, k), gained, parts: parts[i], before: was, after, up: after.level > was.level, marks: marks[i] };
    });
  }
  // Statistics and XP. Returns what gainsFrom needs once the rewards are in.
  function earn(s, keys, r, ev) {
    const report = r.report || null;
    const before = [];
    const parts = [];
    const marks = [];
    for (const k of keys) {
      const p = s.people[k];
      before.push({ level: G.levelOf(p.xp).level, xp: p.xp });
      const is = (q) => !!q && q.key === k && q.team === 0;
      const got = G.earn(p, Object.assign({
        tally: (report && report.players.find(is)) || null, pos: baseOf(s, k).pos, won: r.winner === 0,
        clean: r.score[1] === 0, potm: !!report && is(report.potm),
      }, ev));
      s.people[k] = Object.assign({}, p, got.person);
      parts.push(got.parts);
      marks.push(got.marks);
    }
    return { before, parts, marks };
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
      gains: gainsFrom(s, open.keys, got.before, got.parts, got.marks), goals: [], rewards, potm: potmOf(r, names), cleared: false,
      next: stageOf(s), training: training(s), scouting: { star: starCard(id, s.people[id]), met, signed, text }, rivalry: feud,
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
    const speaker = readyCard(o.rival ? s.rival.captain : o.captain, ch);
    const names = [{}, { captain: speaker.n }];
    for (const k of keys) names[0][k] = mine(s, k).n;
    for (const k of open.them) if (star(k)) names[1][k] = star(k).n;

    const prog = enter(s, ch.id);
    const f = fxOf(s, ch.id, fx.id) || (prog.fx[fx.id] = { plays: 0, lost: 0 });
    f.plays++;
    const got = earn(s, keys, r, { replay, chapter: ch.id, fixture: fx.id, title: fx.title, xp: !replay });
    const rewards = [];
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
      gains: gainsFrom(s, keys, got.before, got.parts, got.marks),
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
    const i = s.rival.out.indexOf(Save.weakest(s.rival.out));
    const replaced = s.rival.out[i];
    s.rival.out[i] = id;
    s.rival.bench.push(replaced);
    while (s.rival.bench.length > Save.THEIR_BENCH) s.rival.bench.splice(s.rival.bench.indexOf(Save.weakest(s.rival.bench)), 1);
    s.rival.people[id] = s.rival.people[id] || { xp: 0 };
    offTheTable(s, id);
    s.passed = id;
    theySigned(s, id, 'pack');
    return { id, replaced };
  }

  // ---------------------------------------------------------------- the rivalry
  // What FS.CareerRival says, or the fallback when it is missing or fails.
  function ask(name, fallback, ...args) {
    const f = Rv()[name];
    if (typeof f !== 'function') return fallback;
    try {
      const got = f.apply(Rv(), args);
      return got === undefined ? fallback : got;
    } catch (e) {
      console.error(e);
      return fallback;
    }
  }
  const text = (v) => typeof v === 'string' && v.trim() !== '';
  const HEAT = [['QUIET', '😐', 'Nothing personal. Yet.'], ['NEEDLE', '😏', 'Somebody said something.'], ['HEATED', '😤', 'Nobody shakes hands now.'], ['FEUD', '🔥', 'The whole street knows.'], ['WAR', '🌋', 'Hide the furniture.']];
  function heatLevel(heat) {
    const n = Math.min(4, Math.floor(heat / 20));
    const got = ask('level', null, heat);
    return got && Number.isInteger(got.n) && got.n >= 0 && got.n <= 4 && text(got.name) && text(got.icon) && text(got.text)
      ? { n: got.n, name: got.name, icon: got.icon, text: got.text }
      : { n, name: HEAT[n][0], icon: HEAT[n][1], text: HEAT[n][2] };
  }
  const tagOf = (id) => {
    const tags = Rv().TAGS;
    const t = tags && has(tags, id) ? tags[id] : null;
    return t && text(t.icon) && text(t.text) ? t : null;
  };
  const tagsOf = (ids) => ids.map(tagOf).filter(Boolean).map((t) => ({ icon: t.icon, text: t.text }));

  // What they know when they speak or think of a challenge. All copies.
  function rivalCtx(s) {
    const wanted = s.challenge && s.challenge.star;
    return copy({
      you: me(s).name, rival: them(s).name, captain: C.ready(s.rival.captain).n, meetings: s.meetings, last: s.meetings[s.meetings.length - 1] || null,
      heat: s.heat, signing: passedOn(s), tries: (wanted && s.stakeTries[wanted]) || 0, chapter: current(s).id, seq: s.seq, record: record(s), totals: s.totals,
      stakes: stakesOf(s), team: { captain: s.rival.captain, gk: s.rival.gk, out: s.rival.out, bench: s.rival.bench },
    });
  }
  // A line of theirs. when: 'hub' | 'hello' | 'won' | 'lost' | 'signed' | 'challenge'.
  function says(s, when) {
    const got = ask('talk', null, when, rivalCtx(s));
    return text(got) ? got : smallTalk(s.meetings);
  }

  // A meeting as the save keeps it. Its tags are filled in when it is counted.
  function meetingOf(s, r, keys, about) {
    const report = r.report || null;
    const sum = (list) => [0, 1].map((t) => (report && Array.isArray(report[list]) ? report[list].filter((q) => q && q.team === t && (list !== 'cards' || q.red)).length : 0));
    const best = report && report.potm;
    return Object.assign({}, about, {
      seq: s.seq, won: r.winner === 0, score: r.score.slice(), pens: r.pens ? r.pens.slice() : null, tags: [],
      hero: best && best.team === 0 && keys.includes(best.key) ? best.key : null, fights: sum('fights'), cards: sum('cards'), challenge: about.challenge || null,
    });
  }

  function theySigned(s, id, how) {
    s.rivalSigned = s.rivalSigned.filter((q) => q.id !== id).concat({ id, how, ch: current(s).id }).slice(-Save.SIGNINGS);
  }
  // Their turn to grow. What comes back is only taken if it is a crew that can play.
  // Returns a star they signed by themselves, or null.
  function grown(s, ev, random) {
    const was = rivalsOf(s);
    const got = ask('grow', null, copy(s.rival), ev, random);
    if (!obj(got) || !obj(got.people) || !Array.isArray(got.out)) return null;
    const next = Object.assign({}, s.rival, got, { bench: Array.isArray(got.bench) ? got.bench.slice() : [] });
    while (next.bench.length > Save.THEIR_BENCH && next.bench.every(star)) next.bench.splice(next.bench.indexOf(Save.weakest(next.bench)), 1);
    const all = [next.gk].concat(next.out, next.bench);
    const mine = squadOf(s);
    const fine = C.ready(next.captain) && isKeeper(next.gk) && next.out.length === 2 && next.out.every((id) => !!star(id) && !isKeeper(id)) &&
      all.every((id) => !!star(id) && !mine.includes(id)) && new Set(all).size === all.length && !all.includes(s.target) && !all.some((id) => wonAlready(s, id));
    if (!fine) return null;
    // Nobody of theirs forgets what he was.
    next.people = Object.assign({}, s.rival.people, next.people);
    for (const k of Object.keys(next.people)) if (!obj(next.people[k]) || !Number.isInteger(next.people[k].xp)) next.people[k] = { xp: (s.rival.people[k] || {}).xp || 0 };
    for (const id of [next.captain].concat(all)) next.people[id] = next.people[id] || { xp: 0 };
    s.rival = next;
    const fresh = all.filter((id) => !was.includes(id));
    for (const id of fresh) {
      offTheTable(s, id);
      theySigned(s, id, 'own');
    }
    return fresh[0] || null;
  }

  // ---- challenges
  const KINDS = ['revenge', 'dare', 'stake'];
  // Whom you may ask for: anybody of theirs they can do without.
  const spareFor = (s, id) => {
    const keeper = isKeeper(id);
    const bench = s.rival.bench.filter((k) => k !== id && isKeeper(k) === keeper);
    const free = freeStars(s).filter((k) => isKeeper(k) === keeper && k !== s.target && !wonAlready(s, k));
    if (bench.length) return bench.reduce((a, b) => (star(b).ovr > star(a).ovr ? b : a));
    return free.length ? Save.weakest(free) : null;
  };
  const stakesOf = (s) => rivalsOf(s).filter((id) => s.rival.bench.includes(id) || spareFor(s, id) !== null);
  function offerChallenge(s) {
    const got = ask('challenge', null, rivalCtx(s));
    if (!obj(got) || !KINDS.includes(got.kind) || !text(got.title) || !text(got.text) || !text(got.reward)) return null;
    const c = copy(got);
    c.id = text(c.id) ? c.id : c.kind;
    c.star = c.kind === 'stake' && stakesOf(s).includes(c.star) ? c.star : null;
    return c;
  }
  function challengeView(s) {
    const c = s.challenge;
    return c ? { kind: c.kind, title: c.title, text: c.text, reward: c.reward, star: c.star && rivalsOf(s).includes(c.star) ? theirCard(s, c.star) : null } : null;
  }

  // A replay moves nothing, but it is a match in between: after the story it is what
  // brings the next challenge.
  function between(s) {
    if (!s.challenge && s.totals.w + s.totals.l > 0) s.challenge = offerChallenge(s);
    return null;
  }

  // Everything between you and them that one match moves: once for each match, and
  // nothing for a replay. e: { r, chapter, keys, story, meeting, played: kind }.
  // Returns outcome.rivalry, or null when they were not part of it.
  function afterMatch(s, e, random) {
    const before = s.heat;
    const meeting = e.meeting || null;
    if (meeting) {
      const ids = ask('tags', [], e.r.report || null, meeting.won, meeting.pens);
      meeting.tags = (Array.isArray(ids) ? ids : []).filter(tagOf).slice(0, 6);
      Save.meet(s, meeting);
    }
    const heat = ask('heatAfter', s.heat, s.heat, meeting);
    if (Number.isFinite(heat)) s.heat = Math.round(Math.min(100, Math.max(0, heat)));
    const levels = e.keys.map((k) => G.levelOf(s.people[k].xp).level);
    const signed = grown(s, {
      story: !!e.story, meeting: !!meeting, chapter: e.chapter, yourLevel: Math.round(levels.reduce((a, b) => a + b, 0) / levels.length),
      free: freeStars(s).filter((id) => id !== s.target && !wonAlready(s, id)),
    }, random);
    for (const k of [s.rival.captain].concat(rivalsOf(s))) {
      const p = s.rival.people[k] || { xp: 0 };
      s.rival.people[k] = Object.assign({}, p, { picks: theirPicks(s.rival, k === s.rival.captain ? 'captain' : k) });
    }
    // A match between you settles an old score. A stake you have named stays.
    if (e.played || (meeting && s.challenge && !(s.challenge.kind === 'stake' && s.challenge.star))) s.challenge = null;
    if (s.challenge && s.challenge.star && !rivalsOf(s).includes(s.challenge.star)) s.challenge.star = null;
    // Never two challenges in a row: the one just played needs another match first.
    if (!s.challenge && !e.played) s.challenge = offerChallenge(s);
    if (!meeting && !signed) return null;
    return { before, after: s.heat, level: heatLevel(s.heat), tags: meeting ? tagsOf(meeting.tags) : [], signed: null, theirs: signed ? theirCard(s, signed) : null };
  }

  // The star you won leaves their crew, somebody takes the place, and you sign.
  function takeFromThem(s, id, how) {
    const spare = spareFor(s, id);
    if (!rivalsOf(s).includes(id) || (!s.rival.bench.includes(id) && !spare)) return false;
    if (s.rival.gk === id) s.rival.gk = spare;
    else if (s.rival.out.includes(id)) s.rival.out[s.rival.out.indexOf(id)] = spare;
    s.rival.bench = s.rival.bench.filter((k) => k !== id && k !== spare);
    if (spare) {
      offTheTable(s, spare);
      s.rival.people[spare] = s.rival.people[spare] || { xp: (s.rival.people[id] || {}).xp || 0 };
    }
    if (s.passed === id) s.passed = null;
    s.rivalSigned = s.rivalSigned.filter((q) => q.id !== id);
    join(s, id, how);
    return true;
  }

  // A challenge match, put onto s.
  function settleChallenge(s, open, r, random) {
    const ch = current(s);
    const c = s.challenge;
    const fx = open.fixture;
    const won = r.winner === 0;
    const pens = r.pens === undefined ? null : r.pens;
    const speaker = readyCard(s.rival.captain, ch);
    const names = [{}, { captain: speaker.n }];
    for (const k of open.keys) names[0][k] = mine(s, k).n;
    for (const k of open.them) if (star(k)) names[1][k] = star(k).n;
    const other = them(s);

    const teaches = s.scouted < SCOUT_XP;
    s.scouted++;
    const got = earn(s, open.keys, r, { replay: false, chapter: ch.id, fixture: fx.id, title: fx.title, xp: teaches });
    const rewards = [];
    let signed = null;
    if (c.kind === 'stake') {
      s.stakeTries[c.star] = (s.stakeTries[c.star] || 0) + 1;
      if (won && takeFromThem(s, c.star, { k: 'rival', ch: ch.id })) {
        signed = c.star;
        rewards.push({ icon: '🤝', name: star(signed).n, text: s.team.bench.includes(signed) ? 'Joined your crew' : 'Waiting for a place' });
      }
    } else if (won && c.kind === 'revenge') rewards.push(givePack(s, 'rivalry', {}, random));
    else if (won) {
      addXp(s, open.keys, EXTRA_XP);
      rewards.push({ icon: '⭐', name: '+' + EXTRA_XP + ' XP', text: 'For everyone who played' });
    }
    if (won) victory(s, random, rewards);
    const meeting = meetingOf(s, r, open.keys, { ch: ch.id, fx: fx.id, n: 1, title: fx.title, challenge: c.kind });
    const feud = afterMatch(s, { r, chapter: ch.id, keys: open.keys, meeting, played: c.kind }, random);
    if (signed) feud.signed = starCard(signed, s.people[signed]);
    const t = fx.talk || {};
    const ctx = words(s, ch, fx);
    return {
      attempt: open.id, chapter: ch.id, fixture: fx.id, n: 1, kind: 'challenge', title: fx.title, replay: false, won,
      score: r.score.slice(), pens: pens && pens.slice(),
      headline: (won ? me(s).name : other.name).toUpperCase() + ' WIN THE CHALLENGE', line: Ch.say(t[won ? 'won' : 'lost'], ctx) || says(s, won ? 'won' : 'lost'),
      opponent: { name: other.name, kit: Object.assign({}, other.kit), captain: speaker }, record: record(s),
      gains: gainsFrom(s, open.keys, got.before, got.parts, got.marks), goals: [], rewards, potm: potmOf(r, names), cleared: false,
      next: stageOf(s), training: training(s), scouting: null, rivalry: feud,
    };
  }

  // Everything the rivalry screen shows. The words may come from FS.CareerRival, the
  // numbers from the totals.
  function rivalryView(s) {
    const ch = current(s);
    const theirs = foeCards(ch, rivalSide(s.rival));
    const t = s.totals;
    const place = (id) => (Ch.get(id) ? Ch.info(Ch.get(id)).place : id || '—');
    const spot = (q) => (q ? { score: q.score.slice(), place: place(q.ch) } : null);
    const name = (k) => (k && has(s.people, k) && (k === 'captain' || star(k)) ? mine(s, k).n : '');
    const newest = s.meetings.slice().reverse();
    const matches = newest.map((m) => ({
      place: place(m.ch), title: m.title || 'A MEETING', won: m.won, score: m.score.slice(), pens: m.pens && m.pens.slice(), tags: tagsOf(m.tags || []), hero: name(m.hero),
    }));
    const told = ask('profile', null, rivalCtx(s));
    let moments = told && Array.isArray(told.moments) ? told.moments.filter((q) => obj(q) && text(q.icon) && text(q.text)).map((q) => ({ icon: q.icon, text: q.text, when: String(q.when || '') })) : null;
    if (!moments) moments = newest.flatMap((m) => tagsOf(m.tags || []).slice(0, 1).map((q) => ({ icon: q.icon, text: q.text, when: place(m.ch) })));
    const HOW = { pack: 'Took them after you said no', own: 'Signed them on their own' };
    return {
      origin: me(s), rival: them(s), captains: [mine(s, 'captain'), theirs[1]], heat: s.heat, level: heatLevel(s.heat), record: record(s),
      goals: t.goals.slice(), fights: t.fights.slice(), pens: Object.assign({}, t.pens), streak: Object.assign({}, t.streak), best: spot(t.best), worst: spot(t.worst),
      matches, moments, team: theirs, bench: s.rival.bench.map((id) => theirCard(s, id)),
      signings: s.rivalSigned.filter((q) => star(q.id) && rivalsOf(s).includes(q.id)).map((q) => ({ card: theirCard(s, q.id), text: HOW[q.how] || HOW.own })),
      challenge: challengeView(s), stakes: stakesOf(s).map((id) => theirCard(s, id)),
    };
  }

  // ---------------------------------------------------------------- chapters that run themselves
  // What such a chapter may know about the career: docs/legends/buenos-aires.md.
  function ctxFor(s, random, saved) {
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
        captain: captainLegend(s), name: captainLegend(s).n, gk: s.team.gk, out: s.team.out.slice(), bench: s.team.bench.slice(),
        boost: boost((k) => s.people[k], keys), owned: members(s).slice(1),
      },
      rival: {
        id: s.rival.captain, captain: C.ready(s.rival.captain), gk: s.rival.gk, out: s.rival.out.slice(),
        boost: boost((k) => s.rival.people[k], [s.rival.captain, s.rival.gk].concat(s.rival.out)), up,
        signings: s.rival.out.concat(s.rival.bench).filter((id) => !C.START.them.out.includes(id)),
      },
      meetings: s.meetings.map((m) => ({ chapter: m.ch, n: m.n, won: m.won, score: m.score.slice(), pens: m.pens && m.pens.slice() })),
      signing: s.signing ? { you: s.signing.you, rival: s.signing.rival } : null,
      saved, random,
    };
  }
  const runner = (s, id) => {
    const ch = Ch.get(id);
    return ch && Ch.runsItself(ch) && unlocked(s, ch) ? ch : null;
  };
  // Its own state, read again each time. null when it does not trust what is stored.
  function stateOf(s, ch) {
    const raw = progress(s, ch.id).state;
    return raw === null || raw === undefined ? ch.fresh() : ch.read(copy(raw));
  }
  // Each grant once in the career's life, by its key.
  function grant(s, ch, grants, keys) {
    const rewards = [];
    for (const g of grants || []) {
      if (!obj(g) || typeof g.key !== 'string' || s.claimed.includes(g.key)) continue;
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
      } else continue;
      s.claimed.push(g.key);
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

  // ---------------------------------------------------------------- one career
  const TOOK = 'Another tab saved newer progress. It is loaded now.';
  const DROPPED = 'This career moved on in another tab, so that match was not counted.';

  C.live = null; // the career the game itself is using
  // The newest progress there is, as text: from memory when it would not store.
  C.newest = () => {
    const mem = C.live && C.live.unsaved();
    if (mem) return mem;
    try {
      return window.localStorage.getItem(Save.KEY) || window.localStorage.getItem(Save.OLD);
    } catch (e) {
      return null;
    }
  };

  C.create = function (opts) {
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
    let box = Save.open(storage);
    const album = Col.open(storage); // kept over restores and new careers
    let loaded = false;
    let s = null; // the career, the same shape as the save
    let open = null; // the attempt being played
    let message = '';
    let ownRewards = [];
    let looked = null; // the pack picked in the list
    const c = { saved: true }; // false once a write has failed
    if (opts.storage === undefined) C.live = c;

    // Everybody in the crew goes in the album, with how far they have come.
    function collect() {
      if (!s) return;
      const crew = squadOf(s).map((id) => ({ id, level: G.levelOf((s.people[id] || {}).xp || 0).level }));
      album.add(s.id, crew, { origin: originId(s), chapters: Object.keys(s.chapters).filter((k) => s.chapters[k] && s.chapters[k].cleared) }, s.badges);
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
    function commit(next) {
      const how = box.write(next);
      if (how === 'newer') {
        look();
        return false;
      }
      s = next;
      c.saved = how === 'ok';
      collect();
      return true;
    }
    // Every choice: look first, try it on a copy, keep it only if it was written.
    // f returns what the caller gets, or null to refuse.
    function change(f) {
      if (!s || look()) return null;
      const next = copy(s);
      const got = f(next);
      return got !== null && commit(next) ? got : null;
    }

    c.load = function () {
      // After a failed write, memory is newer than what is stored.
      if (s && !c.saved) {
        look();
        return 'ok';
      }
      const r = box.load();
      if (r.unread) return s ? 'ok' : 'none';
      loaded = true;
      s = upToDate(r.s);
      album.load();
      collect();
      return r.how;
    };
    // After a restore: forget what is held and read the storage again.
    c.reread = () => {
      box = Save.open(storage);
      s = null;
      open = null;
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
        totals: Save.totals([]), heat: 0, challenge: null, stakeTries: {}, rivalSigned: [],
      };
      if (album.won('house')) givePack(next, 'champion', {}, random);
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
        return { you: mine(n, starId), rival: took.id ? starCard(took.id) : null, replaced: took.replaced ? starCard(took.replaced) : null };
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
    c.rivalry = () => (s ? rivalryView(s) : null);
    // Whom you want from them, while the challenge is for one of theirs. null: nobody.
    c.stake = (starId) =>
      !!change((n) => {
        const ch = n.challenge;
        if (!ch || ch.kind !== 'stake' || (starId !== null && !stakesOf(n).includes(starId))) return null;
        ch.star = starId;
        return true;
      });
    c.album = () => album.view();
    c.albumSeen = () => album.see();
    c.albumData = () => album.data();

    // null: stay. A Legend of your own, or the id of one won along the way.
    c.captain = (legend) =>
      !!change((n) => {
        if (!n.captainOpen) return null;
        if (legend !== null) {
          const won = typeof legend === 'string' && (n.captains || []).find((q) => q.id === legend);
          const l = L.clean(won ? won.legend : legend);
          if (!l) return null;
          n.captain = { kind: 'custom', legend: l };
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
      const n = copy(s);
      n.seq++;
      const got = plan(n, ch, fx, 'c' + n.seq, replay);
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
      const fx = Object.assign({ id: 'challenge-' + c.kind, title: c.title, rules: {}, talk: {} }, told, {
        kind: 'challenge', opponent: 'rival', down: c.kind === 'stake' && (n.stakeTries[c.star] || 0) >= Sc.EASY,
      });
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
      if (!commit(n)) return drop();
      open = null;
      return got;
    };

    c.quit = function (attemptId) {
      if (!open || open.id !== attemptId) return false;
      open = null;
      return true;
    };
    c.view = () => (s ? Object.assign({ saved: c.saved }, view(s, album.summary(), looked)) : null);

    c.profile = function (key) {
      if (!s || !has(s.people, key) || (key !== 'captain' && !star(key))) return null;
      const p = G.read(s.people[key]);
      if (!p) return null;
      const g = G.profile(p, baseOf(s, key));
      const active = playing(s).includes(key);
      const how = p.how || { k: 'start' };
      const ch = how.ch && Ch.get(how.ch);
      const where = ch ? Ch.info(ch).place : '';
      const told = {
        start: 'In your crew from the start', captain: 'Your captain', rival: 'Won from your rival',
        pack: 'Signed from a pack' + (where ? ' in ' + where : ''), mission: 'Joined you' + (where ? ' in ' + where : ''), gift: 'A gift to your crew',
      };
      return {
        card: mine(s, key), how: told[how.k] || told.start, since: where, active,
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
        return state ? ch.view(state, ctxFor(s, random, c.saved)) : null;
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
        const got = ch.plan(state, ctxFor(n, random, c.saved), attempt, o);
        if (!got) return null;
        got.attempt = attempt;
        const side = got.sides[0];
        const keys = [side.gk, 'captain'].concat(side.out).filter((k) => members(n).includes(k));
        side.up = upFor(n, keys);
        if (!commit(n)) return null;
        open = { id: attempt, career: s.id, own: ch.id, plan: copy(got), keys, mark: JSON.stringify(progress(s, ch.id).state) };
        return got;
      },
      finish(r, facts) {
        if (!fits(r) || !open.own) return null;
        look();
        if (!stillOpen() || JSON.stringify(progress(s, open.own).state) !== open.mark) return drop();
        const ch = Ch.get(open.own);
        const state = stateOf(s, ch);
        const done = state && ch.finish(state, ctxFor(s, random, c.saved), copy(open.plan), r, facts);
        if (!done) return null;
        const n = copy(s);
        const outcome = done.outcome || {};
        const replay = !!outcome.replay;
        const keys = open.keys;
        const got = earn(n, keys, r, { replay, chapter: ch.id, fixture: open.plan.fixture, title: open.plan.title, xp: !replay });
        // A match against your rival, when the chapter says it was one.
        const p = open.plan;
        const meeting = outcome.meeting && !replay
          ? meetingOf(n, r, keys, { ch: ch.id, fx: String(p.fixture), n: Number.isInteger(p.n) ? p.n : Number.isInteger(p.fixture) ? p.fixture : 1, title: typeof p.title === 'string' ? p.title : Ch.info(ch).name })
          : null;
        const rewards = grant(n, ch, done.grants, keys);
        if (!replay) {
          n.scouted = 0;
          if (r.winner === 0) victory(n, random, rewards);
        }
        keep(n, ch, done.state, random, rewards);
        const rivalry = replay ? between(n) : afterMatch(n, { r, chapter: ch.id, keys, story: true, meeting }, random);
        if (progress(n, ch.id).cleared && !progress(s, ch.id).cleared) cup(n, keys, ch.id);
        const gains = gainsFrom(n, keys, got.before, got.parts, got.marks);
        if (!commit(n)) return drop();
        open = null;
        return { outcome, gains, rewards, training: training(s), rivalry };
      },
      act(id, action) {
        ownRewards = [];
        return !!change((n) => {
          const ch = runner(n, id);
          const state = ch && stateOf(n, ch);
          const done = state && ch.act(state, ctxFor(n, random, c.saved), action);
          if (!done) return null;
          ownRewards = grant(n, ch, done.grants, playing(n));
          if (done.passed && done.passed.length) rivalSigns(n, done.passed);
          keep(n, ch, done.state, random, ownRewards);
          return true;
        });
      },
      // What the last act gave, a new power among it.
      rewards: () => ownRewards,
    };

    return c;
  };
})();
