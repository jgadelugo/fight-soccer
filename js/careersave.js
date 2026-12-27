'use strict';
// Fight Soccer — Road to Legend: the save's shape. Reading it, checking it, moving an
// old one over, and never writing over newer progress. docs/legends/career-interface.md
// No rules of play here. FS.Career and FS.Ladder load after this file: only read
// them inside functions.
(function () {
  const FS = window.FS;
  const G = FS.CareerGrowth;
  const Save = (FS.CareerSave = { KEY: 'fightsoccer.career.v2', OLD: 'fightsoccer.career.v1' });
  const Rules = FS.CareerRules;
  // A career of each kind has a place of its own, so neither can write over the other.
  // Classic keeps the one it always had. docs/legends/rookie-interface.md
  Save.ROOKIE = 'fightsoccer.career.rookie';
  Save.ASIDE = 'fightsoccer.career.rookie.before'; // a Rookie career that was replaced
  Save.SLOT = 'fightsoccer.career.slot'; // the one played last
  const PLACES = { [Rules.CLASSIC]: [Save.KEY, Save.OLD], [Rules.ROOKIE]: [Save.ROOKIE, null] };
  Save.keyOf = (slot) => PLACES[slot][0];

  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const word = (s) => typeof s === 'string' && s.trim() !== '';
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const count = (v) => (int(v, 0, 1e9) ? v : 0);
  const list = (v) => (Array.isArray(v) ? v : []);
  const pair = (a) => Array.isArray(a) && a.length === 2 && int(a[0], 0, 99) && int(a[1], 0, 99);
  // Scores that agree with who won. Penalties decide when there were any.
  const decided = (score, pens, winner) => {
    if (!pair(score) || (pens !== null && !pair(pens))) return false;
    const by = pens || score;
    return by[winner] > by[1 - winner];
  };
  const star = (id) => FS.STARS.find((s) => s.id === id) || null;
  const keeper = (id) => !!star(id) && star(id).pos === 'gk';
  const outfielder = (id) => !!star(id) && star(id).pos !== 'gk';
  const twice = (ids) => new Set(ids).size !== ids.length;

  Save.decided = decided;
  Save.MEETINGS = 60; // how many are kept in full; the totals keep them all
  Save.SIGNINGS = 12;
  // Every meeting with your rival, added up. Scores are [you, them].
  const noTotals = () => ({ w: 0, l: 0, goals: [0, 0], fights: [0, 0], pens: { w: 0, l: 0 }, best: null, worst: null, streak: { you: false, n: 0 } });
  function addUp(t, m) {
    const won = m.won;
    t[won ? 'w' : 'l']++;
    for (const i of [0, 1]) {
      t.goals[i] += m.score[i];
      t.fights[i] += Array.isArray(m.fights) ? count(m.fights[i]) : 0;
    }
    if (m.pens) t.pens[won ? 'w' : 'l']++;
    const spot = won ? 'best' : 'worst';
    const by = (q) => Math.abs(q[0] - q[1]);
    if (!t[spot] || by(m.score) > by(t[spot].score)) t[spot] = { score: m.score.slice(), ch: m.ch };
    t.streak = { you: won, n: t.streak.you === won ? t.streak.n + 1 : 1 };
  }
  Save.totals = (meetings) => meetings.reduce((t, m) => (addUp(t, m), t), noTotals());
  Save.meet = (s, m) => {
    addUp(s.totals, m);
    s.meetings = s.meetings.concat(m).slice(-Save.MEETINGS);
  };
  // Totals as stored, or counted again from the list when they cannot be right.
  function totalsOf(t, meetings) {
    const two = (a) => Array.isArray(a) && a.length === 2 && a.every((v) => int(v, 0, 1e9));
    const spot = (q) => q === null || (obj(q) && pair(q.score) && typeof q.ch === 'string');
    const sound = obj(t) && int(t.w, 0, 1e9) && int(t.l, 0, 1e9) && t.w + t.l >= meetings.length && two(t.goals) && two(t.fights) &&
      obj(t.pens) && int(t.pens.w, 0, 1e9) && int(t.pens.l, 0, 1e9) && spot(t.best) && spot(t.worst) && obj(t.streak) && typeof t.streak.you === 'boolean' && int(t.streak.n, 0, 1e9);
    return sound ? t : Save.totals(meetings);
  }
  Save.BENCH = 6; // your bench, keepers included
  Save.THEIR_BENCH = 2;
  // of: how to look somebody up, when it is not as js/stars.js has them.
  const weakest = (ids, of) => ids.reduce((a, b) => ((of || star)(b).ovr < (of || star)(a).ovr ? b : a));
  Save.weakest = weakest;
  // One key for one reward, so it is given once however it is reached.
  Save.rewardKey = (ch, fx, when, i) => [ch, fx, when, i].join(':');

  // ---------------------------------------------------------------- version 1
  const ORDER = ['first', 'pickup', 'turbo', 'rematch', 'salsa']; // the five matches version 1 knew

  // A version 1 save that can be played, or null. The same checks its own game made.
  function checkV1(o) {
    const C = FS.Career;
    if (!has(C.PAIRS, o.origin)) return null;
    const [mine, theirs] = C.PAIRS[o.origin];
    const res = o.results;
    if (!Array.isArray(res) || res.length > 5) return null;
    for (let i = 0; i < res.length; i++) {
      const r = res[i];
      if (!obj(r) || r.n !== i + 1 || typeof r.won !== 'boolean' || !decided(r.score, r.pens, r.won ? 0 : 1)) return null;
      if (i === 4 && !r.won) return null; // a lost final is not a result
    }
    const done = res.length;
    if (!int(o.finalLosses, 0, 1e6) || (o.finalLosses && done < 4) || !int(o.seq, done + o.finalLosses, 1e9)) return null;
    if (typeof o.captainDone !== 'boolean' || (o.captainDone && done < 4) || (!o.captainDone && (done > 4 || o.finalLosses))) return null;

    const c = o.captain;
    const ready = obj(c) && c.kind === 'ready' && c.id === mine;
    const custom = obj(c) && c.kind === 'custom' && o.captainDone && obj(c.legend) && typeof c.legend.n === 'string' && obj(c.legend.stats) && obj(c.legend.power);
    if (!ready && !custom) return null;

    const t = o.team;
    const v = o.rival;
    const g = o.signing;
    if (!obj(t) || !obj(v) || (g !== null && !obj(g))) return null;
    const outs = (a, n) => Array.isArray(a) && (n === undefined || a.length === n) && a.every(outfielder);
    if (!keeper(t.gk) || !keeper(v.gk) || !outs(t.out, 2) || !outs(t.bench) || !outs(v.out, 2) || v.captain !== theirs) return null;
    if (t.bench.length !== (g ? 1 : 0) || twice([t.gk, v.gk].concat(t.out, t.bench, v.out))) return null;
    const mineIds = t.out.concat(t.bench);
    if (g) {
      if (done < 1 || !mineIds.includes(g.you)) return null;
      if (g.rival === null ? g.replaced !== null : !v.out.includes(g.rival) || !outfielder(g.replaced) || v.out.includes(g.replaced) || mineIds.includes(g.replaced)) return null;
    }
    const free = FS.STARS.filter((s) => s.pos !== 'gk' && !mineIds.includes(s.id) && !v.out.includes(s.id)).map((s) => s.id);
    if (o.offer !== null) {
      if (done !== 1 || g || !outs(o.offer) || !int(o.offer.length, 1, 3) || twice(o.offer) || !o.offer.every((id) => free.includes(id))) return null;
    } else if (done && !g && free.length) return null; // a pack was owed and is gone
    const who = ['captain', t.gk].concat(mineIds);
    if (!obj(o.xp) || Object.keys(o.xp).length !== who.length || !who.every((k) => has(o.xp, k) && int(o.xp[k], 0, 1e6))) return null;
    return o;
  }

  // The same place in the same story, in the new shape. The id is the same every
  // time, so two tabs moving one career over still know it is one career.
  function fromV1(o) {
    if (!checkV1(o)) return null;
    const res = o.results;
    const done = res.length;
    const g = o.signing;
    const cleared = done === 5;
    const rio = FS.CareerChapters.get('rio');
    const badges = cleared ? list(rio && rio.rewards).filter((r) => r.k === 'badge').map((r) => ({ id: r.id, name: r.name, icon: r.icon })) : [];
    const people = {};
    for (const k of Object.keys(o.xp)) {
      const p = G.fromV1(o.xp[k]);
      p.how = g && g.you === k ? { k: 'pack', pack: 'scout', ch: 'rio', fx: 'first' } : { k: k === 'captain' ? 'captain' : 'start' };
      people[k] = p;
    }
    const fx = {};
    res.forEach((r, i) => (fx[ORDER[i]] = { plays: 1, won: r.won, score: r.score, pens: r.pens, lost: 0 }));
    if (o.finalLosses) {
      fx.salsa = Object.assign(fx.salsa || { plays: 0 }, { lost: o.finalLosses });
      fx.salsa.plays += o.finalLosses;
    }
    const claimed = [];
    if (done >= 1) claimed.push(Save.rewardKey('rio', 'first', 'done', 0));
    if (done >= 4) claimed.push(Save.rewardKey('rio', 'rematch', 'done', 0));
    if (cleared) badges.forEach((b, i) => claimed.push(Save.rewardKey('rio', 'chapter', 'cleared', i)));
    return {
      v: 2, id: 'v1-' + o.origin, rev: 0, seq: o.seq, origin: o.origin, captain: o.captain,
      captainOpen: done >= 4, captainDone: o.captainDone,
      team: o.team, people,
      rival: { captain: o.rival.captain, gk: o.rival.gk, out: o.rival.out, bench: g && g.replaced ? [g.replaced] : [], people: {} },
      chapter: 'rio', chapters: { rio: { fx, goals: [], cleared, state: null } },
      meetings: res.filter((r) => r.n === 1 || r.n === 4).map((r) => ({ ch: 'rio', fx: ORDER[r.n - 1], seq: r.n, won: r.won, score: r.score, pens: r.pens })),
      packs: o.offer ? [{ id: 'p1', kind: 'scout', offer: o.offer, must: true, ch: 'rio', fx: 'first' }] : [],
      claimed, signing: g, badges,
    };
  }

  // ---------------------------------------------------------------- version 2
  // A newer game's picks and marks wait in `later` for a game that knows them.
  function person(raw) {
    if (!obj(raw)) return null;
    try {
      const more = obj(raw.later) ? raw.later : {};
      // XP written as text or with a fraction is still his XP, and one that cannot be
      // read costs him only the number, not what else he has done.
      const xp = Number.isFinite(Number(raw.xp)) && raw.xp >= 0 ? Math.floor(Number(raw.xp)) : 0;
      const all = { picks: list(raw.picks).concat(list(more.picks)), marks: list(raw.marks).concat(list(more.marks)) };
      const p = G.read(Object.assign({}, raw, all, { xp }));
      if (!p) return null;
      const unknown = (k, q) => !G.read({ xp: 0, [k]: [q] })[k].length;
      const picks = all.picks.filter((q) => obj(q) && Number.isInteger(q.l) && word(q.id) && unknown('picks', q)).slice(0, Save.LATER);
      const marks = all.marks.filter((q) => obj(q) && word(q.k) && unknown('marks', q)).slice(0, Save.LATER);
      const out = Object.assign({}, raw, p); // what this game does not know is kept
      if (obj(raw.st)) out.st = Object.assign({}, raw.st, p.st);
      delete out.later;
      const rest = keep(more, { picks, marks });
      if (rest) out.later = rest;
      return out;
    } catch (e) {
      return null;
    }
  }
  // `was` with these lists, the empty ones gone, or null when nothing is left.
  function keep(was, lists) {
    const out = Object.assign({}, was);
    for (const k of Object.keys(lists)) {
      if (lists[k].length) out[k] = lists[k];
      else delete out[k];
    }
    return Object.keys(out).length ? out : null;
  }
  Save.LATER = 24; // the most of one kind that is set aside

  // How a ready captain behaves is kept beside his name, in a Rookie career only.
  function mannered(c, rookie) {
    for (const k of ['voice', 'cel']) if (has(c, k) && !(rookie && FS.Legends.VOICES.includes(c[k]))) delete c[k];
    return c;
  }
  function captainOf(c, mine, rookie) {
    if (c === undefined) return { kind: 'ready', id: mine };
    if (!obj(c)) return null;
    if (c.kind === 'ready') return FS.Career.ready(c.id) ? mannered(c, rookie) : null;
    if (c.kind !== 'custom' || !obj(c.legend) || typeof c.legend.n !== 'string' || !obj(c.legend.stats) || !obj(c.legend.power)) return null;
    const L = FS.Legends;
    const l = rookie ? L.toRookie(c.legend) : L.clean(c.legend);
    const legend = l && (rookie ? Object.assign(l, { lid: L.lidOf(l) }) : L.bare(l));
    return legend && Object.assign({}, c, { legend });
  }

  // One chapter's progress, made safe to read. Only for chapters this game has.
  function chapter(c) {
    const fx = obj(c.fx) ? c.fx : {};
    for (const k of Object.keys(fx)) {
      const f = fx[k];
      if (!obj(f)) {
        delete fx[k];
        continue;
      }
      f.plays = count(f.plays);
      f.lost = count(f.lost);
      if (f.score === undefined && f.won === undefined) continue;
      if (f.pens === undefined) f.pens = null;
      if (typeof f.won !== 'boolean' || !decided(f.score, f.pens, f.won ? 0 : 1)) {
        delete f.won;
        delete f.score;
        delete f.pens;
      }
    }
    c.fx = fx;
    c.goals = list(c.goals).filter(word);
    c.cleared = c.cleared === true;
    if (c.state === undefined) c.state = null;
    return c;
  }

  // How heated a career saved before there was heat must be by now.
  function warmth(meetings) {
    const R = FS.CareerRival;
    let heat = 0;
    try {
      if (R && R.heatAfter) for (const m of meetings) heat = R.heatAfter(heat, m);
    } catch (e) {
      console.error(e);
    }
    return Number.isFinite(heat) ? Math.round(Math.min(100, Math.max(0, heat))) : 0;
  }

  // Changes s, a fresh copy, into something that can be played. null when it cannot.
  function check(s) {
    const C = FS.Career;
    const rules = Rules.of(s);
    if (!rules) return null; // from a newer game: not ours to touch
    const rookie = rules === Rules.ROOKIE;
    const least = (ids) => weakest(ids, rookie ? FS.CareerRookie.star : star);
    // A home of your own that is damaged is repaired; an unknown name is not.
    if (s.origin && typeof s.origin === 'object') s.origin = C.repair(s.origin);
    else if (!has(C.PAIRS, s.origin)) return null;
    const [mine, theirs] = C.pairOf(s.origin);
    s.id = word(s.id) ? s.id : 'k0';
    s.rev = count(s.rev);
    s.seq = count(s.seq);
    s.captain = captainOf(s.captain, mine, rookie);
    const t = s.team;
    if (!s.captain || !obj(t) || !keeper(t.gk) || !Array.isArray(t.out) || t.out.length !== 2 || !t.out.every(outfielder)) return null;
    if (t.bench === undefined) t.bench = [];
    if (!Array.isArray(t.bench) || !t.bench.every((id) => !!star(id))) return null;
    const squad = [t.gk].concat(t.out, t.bench);

    if (s.rival === undefined) s.rival = { captain: theirs, gk: C.START.them.gk, out: C.START.them.out.slice() };
    const v = s.rival;
    if (!obj(v) || !keeper(v.gk) || !Array.isArray(v.out) || v.out.length !== 2 || !v.out.every(outfielder)) return null;
    if (twice(squad.concat(v.gk, v.out))) return null;
    if (!C.ready(v.captain)) v.captain = theirs;
    // What a newer game put here that this one cannot show is set aside in `later` (a card
    // in a pack's `more`) and comes back where a game knows it. A game that knows neither
    // carries both along as they are.
    const later = obj(s.later) ? s.later : {};
    const unknown = (id) => word(id) && !star(id);
    const theirBench = list(v.bench).concat(list(later.bench));
    v.bench = theirBench.filter((id, i, a) => outfielder(id) && a.indexOf(id) === i && !squad.includes(id) && !v.out.includes(id));
    const benchLater = theirBench.filter((id, i, a) => unknown(id) && a.indexOf(id) === i).slice(0, Save.LATER);
    // Their bench holds two: the weakest go free.
    while (v.bench.length > Save.THEIR_BENCH) v.bench.splice(v.bench.indexOf(least(v.bench)), 1);
    const theirPeople = obj(v.people) ? v.people : {};
    v.people = {};
    for (const id of [v.gk].concat(v.out, v.bench, Object.keys(theirPeople))) {
      if (id === '__proto__') continue;
      const p = has(theirPeople, id) && obj(theirPeople[id]) ? theirPeople[id] : {};
      v.people[id] = Object.assign({}, p, { xp: count(p.xp) });
      if (p.picks !== undefined) v.people[id].picks = list(p.picks).filter((q) => obj(q) && Number.isInteger(q.l) && typeof q.id === 'string');
    }
    if (v.captain !== '__proto__' && !v.people[v.captain]) v.people[v.captain] = { xp: 0 };

    // Everybody who was ever signed keeps his Person, on the pitch or not.
    const people = {};
    const raw = obj(s.people) ? s.people : {};
    // Somebody who is not even a record has nothing to keep, and would stop the screens.
    for (const k of Object.keys(raw)) if (k !== '__proto__' && obj(raw[k])) people[k] = person(raw[k]) || raw[k];
    for (const k of ['captain'].concat(squad)) people[k] = (has(people, k) && person(people[k])) || G.fresh({ k: k === 'captain' ? 'captain' : 'start' });
    s.people = people;

    s.chapter = word(s.chapter) ? s.chapter : 'rio';
    const chapters = obj(s.chapters) ? s.chapters : {};
    for (const k of Object.keys(chapters)) {
      if (!FS.CareerChapters.get(k)) continue; // from a newer game: left exactly as it is
      if (obj(chapters[k])) chapter(chapters[k]);
      else delete chapters[k];
    }
    s.chapters = chapters;

    s.meetings = list(s.meetings).filter((m) => obj(m) && typeof m.won === 'boolean' && decided(m.score, m.pens === undefined ? null : m.pens, m.won ? 0 : 1));
    for (const m of s.meetings) {
      if (m.pens === undefined) m.pens = null;
      m.ch = word(m.ch) ? m.ch : 'rio';
      m.tags = list(m.tags).filter(word);
      m.title = word(m.title) ? m.title : undefined;
      m.hero = word(m.hero) ? m.hero : null;
      if (m.habits !== undefined && !(rookie && FS.RivalTrack.sound(m.habits))) delete m.habits;
    }
    // Counted before the list is cut, so the record never shrinks.
    s.totals = totalsOf(s.totals, s.meetings);
    s.meetings = s.meetings.slice(-Save.MEETINGS);
    if (!int(s.heat, 0, 100)) s.heat = warmth(s.meetings);
    const theirs2 = [v.gk].concat(v.out, v.bench);
    const used = squad.concat(theirs2);
    const once = (id, i, a) => !!star(id) && a.indexOf(id) === i;
    const free = (id, i, a) => once(id, i, a) && !used.includes(id);
    const crew = (id, i, a) => once(id, i, a) && squad.includes(id);
    const packs = list(s.packs).concat(list(later.packs)).filter((p) => obj(p) && word(p.id));
    for (const p of packs) {
      const cards = list(p.offer).concat(list(p.more));
      const more = cards.filter((id, i, a) => unknown(id) && a.indexOf(id) === i).slice(0, Save.LATER);
      const dealt = Array.isArray(p.offer) || more.length > 0;
      // A newer kind of pack keeps its name while it has cards to open.
      if (!has(FS.CareerScout.PACKS, p.kind) && !(word(p.kind) && dealt)) p.kind = 'scout';
      p.must = p.must === true;
      p.offer = dealt ? cards.filter(p.kind === 'training' ? crew : free).slice(0, 3) : null;
      delete p.more;
      if (more.length) p.more = more;
      p.themes = Array.isArray(p.themes) && p.themes.length === 3 && p.themes.every(word) ? p.themes : null;
      p.theme = word(p.theme) ? p.theme : null;
    }
    // A pack still waiting for its theme has no cards yet. Any other needs some.
    const open = (p) => (p.offer ? p.offer.length > 0 : !!p.themes);
    s.packs = packs.filter(open);
    const packsLater = packs.filter((p) => !open(p) && p.more).slice(0, Save.LATER);
    s.packN = count(s.packN);
    s.wins = count(s.wins); // for the victory pack
    s.scouted = count(s.scouted); // scouting matches since the last story match
    s.target = !!star(s.target) && !used.includes(s.target) ? s.target : null;
    const tries = obj(s.tries) ? s.tries : {};
    s.tries = {};
    for (const k of Object.keys(tries)) if (k !== '__proto__' && count(tries[k])) s.tries[k] = tries[k];
    s.claimed = list(s.claimed).filter(word);
    s.captainDone = s.captainDone === true;
    s.captainOpen = s.captainOpen === true || s.captainDone;

    const g = s.signing;
    const sound = obj(g) && squad.includes(g.you) && !!star(g.you);
    if (sound) {
      g.rival = theirs2.includes(g.rival) ? g.rival : null;
      g.replaced = outfielder(g.replaced) ? g.replaced : null;
    }
    s.signing = sound ? g : null;
    // Who your rival last signed from under your nose.
    if (s.passed === undefined) s.passed = sound ? g.rival : null;
    s.passed = theirs2.includes(s.passed) ? s.passed : null;
    const theirStar = (id) => theirs2.includes(id);
    const signed = list(later.signed).concat(list(s.rivalSigned)).filter((q) => obj(q) && word(q.id) && word(q.how));
    const last = signed.filter((q, i) => signed.findIndex((x) => x.id === q.id) === i);
    s.rivalSigned = last.filter((q) => !!star(q.id)).slice(-Save.SIGNINGS);
    const rest = keep(later, { bench: benchLater, packs: packsLater, signed: last.filter((q) => !star(q.id)).slice(-Save.SIGNINGS) });
    if (rest) s.later = rest;
    else delete s.later;
    const tried = obj(s.stakeTries) ? s.stakeTries : {};
    s.stakeTries = {};
    for (const k of Object.keys(tried)) if (k !== '__proto__' && count(tried[k])) s.stakeTries[k] = tried[k];
    const q = s.challenge;
    const asks = obj(q) && ['revenge', 'dare', 'stake'].includes(q.kind) && word(q.id) && word(q.title) && word(q.text) && word(q.reward);
    if (asks) q.star = q.kind === 'stake' && theirStar(q.star) ? q.star : null;
    s.challenge = asks ? q : null;
    s.badges = list(s.badges).filter((b) => obj(b) && word(b.id) && word(b.name) && word(b.icon));
    s.past = FS.CareerHistory.read(s); // after everything it may have to be drawn from
    s.captains = list(s.captains).filter((c) => obj(c) && word(c.id) && FS.Legends.clean(c.legend));
    if (rookie) {
      FS.CareerTactic.read(s); // what your rival has planned
      FS.CareerEmblem.read(s);
      if (FS.CareerTitles) FS.CareerTitles.read(s); // nicknames, once the past is in order
    }
    s.chem = FS.Chemistry.read(s.chem, s); // who gets on with whom: docs/legends/chemistry.md
    return s;
  }

  // A state that can be played, as a fresh object, or null. Version 1 is moved over.
  Save.read = function (o) {
    if (!obj(o)) return null;
    try {
      const copy = JSON.parse(JSON.stringify(o));
      if (copy.v === 2) return check(copy);
      const moved = copy.v === 1 && fromV1(copy);
      return moved ? check(moved) : null;
    } catch (e) {
      return null;
    }
  };
  // The career in a text, when it is one of the kind that belongs in that place.
  const parse = (text, slot) => {
    try {
      const s = Save.read(JSON.parse(text));
      return s && Rules.of(s) === slot ? s : null;
    } catch (e) {
      return null;
    }
  };
  const some = (t) => t !== null && t !== undefined;
  // What a place holds, as text, or null. Version 1 only counts while there is no
  // version 2: an old tab may still write it.
  const both = (storage, slot) => PLACES[slot].map((key) => (storage && key ? storage.getItem(key) : null));
  const text = (two) => (some(two[0]) ? two[0] : some(two[1]) ? two[1] : null);
  Save.stored = (storage, slot) => text(both(storage, slot || Rules.CLASSIC));
  Save.parse = parse;

  // ---------------------------------------------------------------- the box
  // Where a text that must not be lost can go: base, or base.2 and so on. It never takes
  // the place of another text. null when there is no place left.
  Save.PLACES = 20;
  Save.spare = (storage, base, text) => {
    for (let i = 1; i <= Save.PLACES; i++) {
      const key = i > 1 ? base + '.' + i : base;
      const there = storage.getItem(key);
      if (there === null || there === undefined || there === text) return key;
    }
    return null;
  };
  // Keeps text this game cannot read, under key + '.bad'. false when it would not keep it.
  function keepBad(storage, key, t) {
    const at = Save.spare(storage, key + '.bad', t);
    if (!at) return false;
    storage.setItem(at, t);
    return storage.getItem(at) === t;
  }
  // Has a match of it ever come to an end? One that was only started has nothing to lose.
  // Not by rev or seq: a new career carries those on from the one before.
  Save.played = (s) => !!s && (Object.keys(s.chapters).length > 0 || s.meetings.length > 0 || Object.values(s.people).some((q) => q.xp > 40));

  // The only thing that touches storage. It remembers what it last saw there, so it
  // can tell when another tab (or a restore) has been at it since.
  Save.open = function (storage, slot) {
    slot = slot || Rules.CLASSIC;
    const KEY = Save.keyOf(slot);
    let seen = null; // [version 2 text, version 1 text] as last read or written
    let unwritten = null; // { id, rev, text } of progress that would not store
    const peek = () => both(storage, slot);

    // What somebody else has stored since, as { now, s }, or null. s is null when it
    // cannot be read here.
    function others() {
      let now;
      try {
        now = peek();
      } catch (e) {
        return null; // cannot read: nothing to compare
      }
      if (!seen || text(now) === text(seen) || text(now) === null) return null;
      return { now, s: parse(text(now), slot) };
    }
    // The other writer's state, or null. look: leave it to be found again.
    function newer(look) {
      const got = others();
      // Progress that would not store, and is further on than theirs, is not given up.
      if (!got || !got.s || (unwritten && got.s.id === unwritten.id && got.s.rev < unwritten.rev)) return null;
      if (!look) {
        seen = got.now;
        unwritten = null;
      }
      return got.s;
    }

    const readable = () => {
      try {
        peek();
        return !!storage;
      } catch (e) {
        return false;
      }
    };

    return {
      newer,
      // how: 'none' | 'ok' | 'broken'. unread: the storage would not say
      load() {
        let now;
        try {
          now = peek();
        } catch (e) {
          return { how: 'none', s: null, unread: true };
        }
        seen = now;
        unwritten = null;
        const t = text(now);
        if (t === null) return { how: 'none', s: null };
        const s = parse(t, slot);
        return { how: s ? 'ok' : 'broken', s };
      },
      write(s) {
        if (newer(true)) return 'newer';
        s.rev = count(s.rev) + 1;
        const failed = () => {
          unwritten = { id: s.id, rev: s.rev, text: JSON.stringify(s) };
          return 'failed';
        };
        const t = JSON.stringify(s);
        try {
          // Something this game cannot read was put there meanwhile, by a newer one
          // perhaps, or the storage will not say what it holds: that stays, and this
          // career goes on in memory.
          peek();
          const got = others();
          if (got && !got.s) return failed();
          storage.setItem(KEY, t); // no storage at all throws here too
          if (storage.getItem(KEY) !== t) return failed(); // some say yes and keep nothing
        } catch (e) {
          return failed();
        }
        seen = [t, seen && seen[1]];
        unwritten = null;
        return 'ok';
      },
      // Before a new career takes the place of this one. A Rookie one that was played is
      // kept beside it, as it was; one that was never played does not push a played one
      // out; one this game cannot read goes under .bad. false when it would not fit, and
      // then nothing may be replaced.
      putAside() {
        try {
          let was = text(peek());
          if (was === null) return true;
          let s = parse(was, slot);
          if (!s) return keepBad(storage, KEY, was);
          if (slot !== Rules.ROOKIE) return true;
          // Progress that would not store is further on than what is stored.
          if (unwritten && unwritten.id === s.id && s.rev < unwritten.rev) {
            was = unwritten.text;
            s = parse(was, slot) || s;
          }
          const old = storage.getItem(Save.ASIDE);
          if (old !== null && old !== was) {
            const q = parse(old, slot);
            if (!q) {
              if (!keepBad(storage, KEY, old)) return false;
            } else if (Save.played(q) && !Save.played(s)) return true;
          }
          storage.setItem(Save.ASIDE, was);
          return storage.getItem(Save.ASIDE) === was;
        } catch (e) {
          return !readable(); // what cannot be read is never written over: see write
        }
      },
    };
  };
})();
