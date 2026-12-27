'use strict';
// Fight Soccer — Bring Your Crew: two crews into cards, a friendly match and what happened in it.
// docs/legends/crew-interface.md
// Both sides may have the same stars and even the same captain. A match tells players apart by
// their place on the pitch, so each side is checked on its own (never with FS.squadsOk, which
// wants nobody twice) and all eight play with a copy of their own. Nothing here is ever saved.
(function () {
  const FS = window.FS;
  const C = (FS.CrewMatch = {});
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const word = (s, max) => typeof s === 'string' && s.trim() !== '' && Array.from(s).length <= max;
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const KIT = ['c1', 'c2', 'shorts', 'socks', 'gk'];
  // The same two street teams js/careermatch.js builds on: neither has stripes.
  const BASE = [0, 2];
  const NAME_MAX = 12;
  // From this many points between the two team ratings, a friendly As Trained is a walkover.
  // Measured with tools/crewbalance.js gaps: at 5 the stronger crew wins about two in three.
  const FAR = (C.FAR = 5);
  // Keeper shirts for when the two keepers would look the same.
  const GLOVES = ['#ff8a1f', '#6dfc9a', '#19e6ff', '#e83e8c', '#a3e635', '#ffffff'];

  const starOf = (id) => FS.STARS.find((s) => s.id === id) || null;
  const fourOf = (c) => [c.gk, 'captain', c.out[0], c.out[1]];
  const upOf = (c, k) => (has(c.up, k) ? c.up[k] : []);

  // ---------------------------------------------------------------- is it a crew at all?
  // The shape only. Whether the training could have happened is js/crewcode.js's question.
  function valid(c) {
    if (!obj(c) || c.v !== 1 || (c.rules !== 'rookie' && c.rules !== 'classic')) return false;
    const rookie = c.rules === 'rookie';
    if (!word(c.name, NAME_MAX) || !word(c.short, 3) || !word(c.full, 18)) return false;
    if (!obj(c.kit) || !KIT.every((k) => /^#[0-9a-f]{6}$/i.test(c.kit[k]))) return false;
    // A captain the creator would have to change is not a legal one.
    const l = FS.Legends.clean(c.captain);
    const captain = l && FS.Legends.bare(l);
    if (!captain || !same(captain, c.captain) || (rookie && !FS.Legends.isRookie(captain))) return false;
    const gk = starOf(c.gk);
    if (!gk || gk.pos !== 'gk') return false;
    if (!Array.isArray(c.out) || c.out.length !== 2 || c.out[0] === c.out[1]) return false;
    if (!c.out.every((id) => starOf(id) && starOf(id).pos !== 'gk')) return false;
    const four = fourOf(c);
    const ours = (k) => four.includes(k);
    if (!obj(c.lv) || !four.every((k) => has(c.lv, k) && int(c.lv[k], 1, 10))) return false;
    if (!obj(c.up) || !Object.keys(c.up).every((k) => ours(k) && picksOk(c.up[k], c.lv[k]))) return false;
    if (!obj(c.mv) || !Object.keys(c.mv).every((k) => rookie && ours(k) && FS.MoveList.fits(k, c.mv[k], c.lv[k]))) return false;
    return duosOk(c.duos, four);
  }
  // Same data, in whatever order the keys come.
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const k = Object.keys(a);
    return k.length === Object.keys(b).length && k.every((i) => has(b, i) && same(a[i], b[i]));
  }
  // One pick a level, none above the one reached. Level 0: two old passing sessions.
  function picksOk(list, level) {
    if (!Array.isArray(list) || list.length > 12) return false;
    const taken = new Set();
    let old = 0;
    return list.every((q) => {
      if (!obj(q) || typeof q.id !== 'string' || !int(q.l, 0, level) || q.l === 1) return false;
      if (!q.l) return ++old <= 2;
      return !taken.has(q.l) && !!taken.add(q.l);
    });
  }
  function duosOk(list, four) {
    if (!Array.isArray(list) || list.length > 3) return false;
    const taken = new Set();
    let play = 0;
    let show = 0;
    return list.every((q) => {
      if (!obj(q) || !has(FS.Chemistry.DUOS, q.id) || !int(q.tier, 1, 3)) return false;
      if (!four.includes(q.a) || !four.includes(q.b) || !(q.a < q.b)) return false;
      if (!FS.Chemistry.DUOS[q.id].play) return !show++ && (q.a === 'captain' || q.b === 'captain');
      if (++play > FS.Chemistry.SLOTS || taken.has(q.a) || taken.has(q.b) || !FS.Chemistry.kinds(q.a, q.b).includes(q.id)) return false;
      taken.add(q.a).add(q.b);
      return true;
    });
  }

  // ---------------------------------------------------------------- what they play as
  // Level Field: the same four as their Rookie starter selves. Always a new crew.
  function starter(c) {
    const lv = fourOf(c).reduce((o, k) => ((o[k] = 1), o), {});
    return Object.assign(copy(c), { rules: 'rookie', captain: FS.CareerRookie.captain(c.captain), lv, up: {}, mv: {}, duos: [] });
  }
  const sideOf = (c, format) => (format === 'level' ? starter(c) : copy(c));

  // One of the four as they walk out. legend: the captain's design as a star.
  // base: before training. q: after it, with the switched move.
  function grown(side, key, legend) {
    const rookie = side.rules === 'rookie';
    const G = FS.CareerGrowth.under(side.rules);
    const base = key === 'captain' ? legend : rookie ? FS.CareerRookie.star(key) : starOf(key);
    const picks = upOf(side, key);
    if (!rookie) return { base, move: null, q: picks.length ? G.grow(base, picks) : base };
    const move = has(side.mv, key) ? side.mv[key] : null;
    return { base, move, q: G.grow((move && FS.Moves.arm(base, move)) || base, picks, side.lv[key]) };
  }
  // Nothing on the pitch is shared with the other side, or with anybody after the match.
  const own = (q) => Object.assign({}, q, { stats: Object.assign({}, q.stats), perk: Object.assign({}, q.perk), sig: q.sig ? Object.assign({}, q.sig) : q.sig });

  // The emblem of his crew, on the shirt he wears here. Looks only.
  const sewn = (q, side) => {
    if (side.emblem && FS.CareerEmblem && FS.CareerEmblem.known(side.emblem)) q.emblem = side.emblem;
    return q;
  };

  // ---------------------------------------------------------------- cards
  function cardOf(side, key) {
    const captain = key === 'captain';
    const rookie = side.rules === 'rookie';
    const G = FS.CareerGrowth.under(side.rules);
    const { base, move, q } = grown(side, key, captain ? FS.Legends.star(FS.Legends.clean(side.captain)) : null);
    const level = side.lv[key];
    const xp = G.XP[level - 1];
    const at = G.levelOf(xp);
    const picks = upOf(side, key);
    const plain = { name: base.sig.name, tip: base.sig.tip, icon: captain ? side.captain.power.icon : '★' };
    const switched = !!move && FS.MoveList.get(move).slot > 1;
    const card = {
      key, id: captain ? 'custom' : key, n: base.n, num: base.num, pos: base.pos, legend: captain, star: sewn(own(q), side),
      ovr: q.ovr, stats: Object.assign({}, q.stats), base: { ovr: base.ovr, stats: Object.assign({}, base.stats) },
      special: { name: q.sig.name, tip: q.sig.tip || plain.tip, icon: (switched && q.sig.icon) || plain.icon },
      evo: q.evo || [], perk: base.perkT, traits: q.traits || [],
      level, xp, from: at.from, next: at.next, pending: 0,
    };
    if (rookie) {
      const R = FS.CareerRules;
      Object.assign(card, { rookie: true, cap: R.cap(level), rank: R.rank(level), unlock: R.next(level), retrain: picks.length > 0 });
      const m = FS.MoveList.get(move || FS.MoveList.first(key));
      if (m) {
        card.first = plain;
        card.move = { id: m.id, name: m.name, icon: m.icon, slot: m.slot, tip: m.tip, ready: false };
      }
    }
    if (!captain) card.rarity = FS.Collection.rarity(key);
    return card;
  }
  C.cards = (crew, format) => {
    if (!valid(crew)) return [];
    const side = sideOf(crew, format);
    return fourOf(side).map((k) => cardOf(side, k));
  };

  const nameIn = (crew, key) => (key === 'captain' ? crew.captain.n : starOf(key).n);

  C.team = (crew, format) => {
    if (!valid(crew)) return null;
    const side = sideOf(crew, format);
    const cards = fourOf(side).map((k) => cardOf(side, k));
    const duos = side.duos.map((q) => {
      const d = FS.Chemistry.DUOS[q.id];
      return { id: q.id, name: d.name, icon: d.icon, color: d.color, text: d.text, tier: q.tier, a: q.a, b: q.b, who: [nameIn(side, q.a), nameIn(side, q.b)] };
    });
    return {
      name: side.name, short: side.short, full: side.full, kit: Object.assign({}, side.kit), emblem: side.emblem || null, rules: crew.rules,
      captain: side.captain, cards,
      ovr: Math.round(cards.reduce((a, c) => a + c.ovr, 0) / cards.length),
      top: cards.reduce((a, c) => (c.ovr > a.ovr ? c : a)).key,
      duos,
    };
  };

  // ---------------------------------------------------------------- which way to play
  const MIXED = 'One career is Classic and one is Rookie.';
  C.formats = (you, them) => [
    { id: 'trained', name: 'AS TRAINED', text: 'Your levels, training, moves and duos come with you.', off: you && them && you.rules !== them.rules ? MIXED : '' },
    { id: 'level', name: 'LEVEL FIELD', text: 'Everybody starts as a level 1 rookie.', off: '' },
  ];
  C.suggest = (you, them) => {
    const mine = C.team(you, 'trained');
    const theirs = C.team(them, 'trained');
    if (!mine || !theirs) return { id: 'trained', why: 'See the team just as they trained it.' };
    if (you.rules !== them.rules) return { id: 'level', why: 'One career is Classic and one is Rookie, so everybody starts the same.' };
    const gap = mine.ovr - theirs.ovr;
    if (Math.abs(gap) >= FAR) return { id: 'level', why: (gap > 0 ? 'Your crew is' : 'Their crew is') + ' much stronger, so Level Field makes it a real match.' };
    return { id: 'trained', why: 'The two crews are close, so bring all your training.' };
  };

  C.changes = (crew) => {
    if (!valid(crew)) return [];
    const out = [];
    for (const key of fourOf(crew)) {
      const n = nameIn(crew, key);
      const add = (icon, text) => out.push({ key, n, icon, text });
      if (crew.rules === 'classic') add('🌱', 'Starts again as a rookie.');
      if (crew.lv[key] > 1) add('⬇️', 'Level ' + crew.lv[key] + ' goes back to level 1.');
      if (upOf(crew, key).length) add('🏋️', 'Training and traits stay home.');
      const move = has(crew.mv, key) ? FS.MoveList.get(crew.mv[key]) : null;
      if (move && move.slot > 1) add('🔁', move.name + ' stays home. The first special plays.');
      // A rookie captain on a switched or basic move has no whole power to lose.
      if (key === 'captain' && (crew.rules === 'classic' || !has(crew.mv, key))) {
        const w = FS.Legends.cleanPower(crew.captain.power);
        if (!same(w, FS.Legends.basic(w))) add(w.icon, w.name + ' plays as the small power.');
      }
    }
    for (const q of crew.duos) {
      const d = FS.Chemistry.DUOS[q.id];
      out.push({ key: q.a, n: nameIn(crew, q.a) + ' & ' + nameIn(crew, q.b), icon: d.icon, text: d.name + ' is switched off.' });
    }
    return out;
  };

  // ---------------------------------------------------------------- the match
  // Keeper, then the captain at the back if a defender, else up front, and defenders
  // furthest back around them: the line-up of js/careermatch.js.
  function squad(side, t) {
    const at = (id) => FS.STARS.findIndex((s) => s.id === id);
    const out = side.out.map(at).sort((a, b) => (FS.STARS[a].pos === 'def' ? 0 : 1) - (FS.STARS[b].pos === 'def' ? 0 : 1));
    out.splice(side.captain.pos === 'def' ? 0 : 1, 0, FS.LEGEND + t);
    return [at(side.gk)].concat(out);
  }

  function dress(m, side, t, numbers) {
    const def = m.teams[t].def;
    m.players
      .filter((p) => p.team === t)
      .forEach((p, s) => {
        const n = numbers[s];
        const key = n >= FS.LEGEND ? 'captain' : FS.STARS[n].id;
        const { move, q } = grown(side, key, n >= FS.LEGEND ? p.look : null);
        def.players[s] = p.look = sewn(own(q), side);
        p.perk = p.look.perk;
        p.sig = p.look.sig;
        if (side.rules === 'rookie') p.mv = { id: move || FS.MoveList.first(key), evo: p.look.evo.length ? p.look.evo[0].id : null };
      });
  }

  // The shirts of both: yours as it is, theirs another one when the two look alike. A keeper
  // changes when he could be taken for the other keeper, or for one of the other side's players.
  function dressed(sides) {
    const Ch = FS.CareerChapters;
    const [mine, theirs] = sides.map((q) => q.kit);
    const a = Object.assign({}, mine);
    const b = Object.assign({}, Ch.kit(theirs, mine));
    // An away shirt with your colour in it still looks like yours from far off: dark or
    // white bands and shorts, whichever stands out more.
    if (b.c1 !== theirs.c1 && Ch.apart(b.c2, a.c1) < 100) {
      const out = (c) => Math.min(Ch.apart(c, b.c1), Ch.apart(c, a.c1));
      b.c2 = b.shorts = out('#14141c') >= out('#ffffff') ? '#14141c' : '#ffffff';
    }
    const glove = (kit, others) => {
      const room = (c) => Math.min(...others.map((o) => Ch.apart(c, o)));
      if (room(kit.gk) < 100) kit.gk = GLOVES.reduce((x, y) => (room(y) > room(x) ? y : x));
    };
    if (Ch.apart(a.gk, b.c1) < 100) glove(a, [b.c1, a.c1]);
    if (Math.min(Ch.apart(b.gk, a.gk), Ch.apart(b.gk, a.c1)) < 100) glove(b, [a.gk, a.c1, b.c1]);
    return [a, b];
  }

  // Two crews with one name, or one shirt, must still be two sides. Gives back their names.
  function dressTeams(m, sides) {
    const mine = sides[0];
    const kits = dressed(sides);
    return m.teams.map((team, t) => {
      const side = sides[t];
      const twin = (field) => !!t && side[field].toUpperCase() === mine[field].toUpperCase();
      const second = (field, max) => (twin(field) ? Array.from(side[field]).slice(0, max - 2).join('').trim() + ' 2' : side[field]);
      const name = second('name', NAME_MAX);
      const short = twin('short') ? Array.from(side.short).slice(0, 2).join('') + '2' : side.short;
      const def = (team.def = Object.assign({}, team.def, { name: name.toUpperCase(), short, full: second('full', 18), stripes: false }));
      for (const k of KIT) def[k] = kits[t][k];
      return name;
    });
  }

  // Who holds which team: null is the computer.
  function people(h) {
    const ok = Array.isArray(h) && h.length === 2 && h.every((n) => n === null || n === 0 || n === 1) && (h[0] === null || h[0] !== h[1]);
    return ok ? h.slice() : [0, null];
  }

  C.start = function (o, prefs) {
    try {
      const q = obj(o) ? o : {};
      const format = q.format;
      if ((format !== 'trained' && format !== 'level') || !valid(q.you) || !valid(q.them)) return fail();
      if (format === 'trained' && q.you.rules !== q.them.rules) return fail();
      const sides = [sideOf(q.you, format), sideOf(q.them, format)];
      const squads = sides.map(squad);
      FS.Legends.enter(sides[0].captain, sides[1].captain);
      const set = obj(prefs) ? prefs : {};
      const style = FS.UI.FIGHTS[set.fight] || FS.UI.FIGHTS[0];
      const humans = people(set.humans);
      const m = new FS.Match({
        venue: has(FS.VENUES, q.venue) ? q.venue : 'rio',
        teams: BASE,
        humans,
        difficulty: 'normal',
        fightStyle: style.style,
        wideZones: style.wide,
        duration: 90,
        squads,
        items: [],
        replay: !!set.replay,
        ending: 'pens',
      });
      const names = dressTeams(m, sides);
      sides.forEach((side, t) => dress(m, side, t, squads[t]));
      m.crew = q.attempt || 'crew'; // no m.career: this is nobody's story
      m.crewNames = names;
      m.boss = '';
      m.counted = true; // so that no Workshop win comes of it
      FS.Tally.watch(m);
      if (sides[0].rules === 'rookie') FS.MoveTrack.watch(m);
      FS.ChemMatch.apply(m, { sides }); // after the tally: it listens to the same calls
      FS.Input.solo = humans.filter((n) => n !== null).length < 2;
      return m;
    } catch (e) {
      console.error(e);
      return fail();
    }
  };

  function fail() {
    C.end();
    return null;
  }

  // ---------------------------------------------------------------- afterwards
  // Only what the three reports say. The shootout is in none of them but its score.
  function highlights(m, r) {
    const found = [];
    const names = m.crewNames || m.teams.map((t) => t.def.name);
    const man = (t, key) => m.players.find((p) => p.team === t && (p.look.legend ? 'captain' : p.look.id) === key);
    // With the same name on both sides, say whose.
    const who = (t, key) => {
      const p = man(t, key);
      return m.players.some((o) => o.team !== t && o.name === p.name) ? names[t] + '’s ' + p.name : p.name;
    };
    const add = (rank, id, icon, title, text, team, key) => found.push({ rank, id, icon, title, text, team, key });
    const report = r.report;
    const w = r.winner;
    const lost = report.score[1 - w];
    if (r.pens) add(90, 'pens', '🥅', 'PENALTY DRAMA', names[w] + ' won it on penalties, ' + r.pens[w] + ' to ' + r.pens[1 - w] + '!', w, '');
    else {
      const goal = report.goals.filter((g) => g.team === w)[lost];
      // An own goal is nobody's glory.
      if (goal && !goal.own) add(100, 'winner', '⚽', report.late ? 'LATE WINNER' : 'WINNING GOAL', who(w, goal.key) + ' scored the goal that won it!', w, goal.key);
    }
    for (const q of report.players) {
      const t = q.team;
      if (q.goals >= 3) add(95, 'hattrick', '🎩', 'HAT TRICK', who(t, q.key) + ' scored ' + q.goals + ' goals!', t, q.key);
      else if (q.goals === 2) add(60, 'brace', '⚽', 'TWO GOALS', who(t, q.key) + ' scored two goals!', t, q.key);
      if (q.specialGoals) add(80, 'special', '★', 'SPECIAL GOAL', who(t, q.key) + ' scored with ' + man(t, q.key).sig.name + ' switched on!', t, q.key);
      if (q.pos === 'gk' && q.saves >= 3) add(70 + Math.min(15, q.saves), 'saves', '🧤', 'BIG SAVES', who(t, q.key) + ' made ' + q.saves + ' saves!', t, q.key);
      if (q.assists >= 2) add(50, 'assists', '🎁', 'GREAT PASSES', who(t, q.key) + ' set up ' + q.assists + ' goals!', t, q.key);
      if (q.steals + q.blocks >= 6) add(30, 'tackles', '🛡️', 'BALL WINNER', who(t, q.key) + ' won the ball ' + (q.steals + q.blocks) + ' times!', t, q.key);
      if (q.pos === 'gk' && !r.pens && t === w && !lost && q.saves) add(55, 'clean', '🔒', 'CLEAN SHEET', who(t, q.key) + ' let no goals in!', t, q.key);
    }
    for (const d of (r.chem && r.chem.duos) || []) {
      if (!d.fired) continue;
      const [a, b] = d.key.split('|');
      const pair = who(d.team, a) + ' and ' + who(d.team, b);
      const text = d.id === 'friends' ? pair + ' made a goal together!' : pair + ' set it off ' + (d.fired === 1 ? 'once!' : d.fired + ' times!');
      add(d.id === 'friends' ? 65 : 40 + Math.min(9, d.fired), 'duo-' + d.id, FS.Chemistry.DUOS[d.id].icon, FS.Chemistry.DUOS[d.id].name, text, d.team, a);
    }
    found.sort((a, b) => b.rank - a.rank);
    // A second line about one player only when there is nothing else to say.
    const first = found.filter((q, i) => !found.slice(0, i).some((o) => q.key && o.team === q.team && o.key === q.key));
    return first
      .concat(found.filter((q) => !first.includes(q)))
      .slice(0, 4)
      .map(({ rank, ...q }) => q);
  }

  C.result = function (m) {
    if (!m || !m.crew || !m.done || (m.winner !== 0 && m.winner !== 1)) return null;
    const r = { attempt: m.crew, score: m.score.slice(), pens: m.pens ? m.pens.n.slice() : null, winner: m.winner, report: FS.Tally.report(m), chem: FS.ChemMatch.report(m), moves: FS.MoveTrack.report(m) };
    r.highlights = highlights(m, r);
    return r;
  };

  C.end = function () {
    FS.Legends.enter(null, null);
  };
})();
