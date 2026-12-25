'use strict';
// Fight Soccer — Road to Legend: the career's rules and its save. docs/legends/career-interface.md
// No drawing and no match here. The save holds ids only, so a change to the star
// list or to somebody's shelf never rewrites a career. FS.Ladder and FS.UI load
// after this file: only read them inside functions.
(function () {
  const FS = window.FS;
  const C = (FS.Career = {});
  const L = FS.Legends;

  C.KEY = 'fightsoccer.career.v1';
  const LEVELS = [0, 40, 80]; // XP where each level starts
  const PLAY = 20;
  const WIN = 10;
  const PER_LEVEL = 2; // passing or throwing gained at each level

  // ---------------------------------------------------------------- who is who
  const origin = (id, name, kind, short, crew, c1, c2, shorts, socks, gk, rivalOrigin) => ({ id, name, kind, short, crew, kit: { c1, c2, shorts, socks, gk }, rivalOrigin });
  C.ORIGINS = {
    barcelona: origin('barcelona', 'Barcelona', 'city', 'BCN', 'Rompeolas', '#12b5a6', '#fff3d6', '#0d3b4c', '#fff3d6', '#ff8a1f', 'madrid'),
    madrid: origin('madrid', 'Madrid', 'city', 'MAD', 'Gatos del Barrio', '#7a3ff2', '#ffd60a', '#22143f', '#ffd60a', '#6dfc9a', 'barcelona'),
    brazil: origin('brazil', 'Brazil', 'country', 'BRA', 'Faísca', '#ff7a1a', '#18181f', '#18181f', '#ff7a1a', '#19e6ff', 'argentina'),
    argentina: origin('argentina', 'Argentina', 'country', 'ARG', 'La Yapa', '#e83e8c', '#ffffff', '#3a1030', '#ffffff', '#c7f000', 'brazil'),
  };
  C.CAPTAINS = { mareo: 'DJ Mareo', chancla: 'Tía Chancla', siesta: 'Profe Siesta', beto: 'Yeti Beto', iman: 'Don Imán', nonna: 'Nonna Cañón' };
  const PAIRS = { barcelona: ['mareo', 'chancla'], madrid: ['chancla', 'mareo'], brazil: ['iman', 'beto'], argentina: ['beto', 'iman'] };
  const START = { you: { gk: 'loco', out: ['tarzan', 'becks'] }, them: { gk: 'dibu', out: ['bala', 'rainha'] } };

  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const star = (id) => FS.STARS.find((s) => s.id === id) || null;
  const outfield = () => FS.STARS.filter((s) => s.pos !== 'gk').map((s) => s.id);
  const originOf = (id) => {
    const o = C.ORIGINS[id];
    return { id: o.id, name: o.name, kind: o.kind, short: o.short, crew: o.crew, kit: Object.assign({}, o.kit) };
  };
  // A ready-made captain's Legend, always a copy.
  function ready(id) {
    const raw = id === 'salsa' ? FS.Ladder.BOSSES.find((b) => b.id === 'salsa').legend : Array.from(FS.Rivals).find((r) => r.n === C.CAPTAINS[id]);
    return L.clean(raw);
  }

  // ---------------------------------------------------------------- the matches
  const KINDS = ['rival', 'local', 'twist', 'derby', 'boss'];
  const TITLES = ['FIRST MEETING', 'THE PICKUP GAME', 'TURBO STREET', 'THE REMATCH', 'CAPT. SALSA'];
  const TWISTS = ['', '', 'Only TURBO drops', '', 'Only FUEGO and TURBO drop'];
  const ITEMS = [null, null, ['turbo'], null, ['fuego', 'turbo']];
  const LOCALS = {
    2: { captain: 'siesta', short: 'SIE', gk: 'arana', prefer: ['capitano', 'diez', 'zizou'], kit: { c1: '#3d6fd6', c2: '#e9f1ff', shorts: '#1c2f5e', socks: '#e9f1ff', gk: '#ffb703' } },
    3: { captain: 'nonna', short: 'NON', gk: 'arana', prefer: ['caroloca', 'zizou', 'kyky'], kit: { c1: '#c8102e', c2: '#fff8e7', shorts: '#fff8e7', socks: '#c8102e', gk: '#3ddc97' } },
    5: { captain: 'salsa', short: 'SAL', gk: 'arana', prefer: ['juancho', 'kyky', 'rei'], kit: { c1: '#d43b2a', c2: '#ffd60a', shorts: '#18181f', socks: '#d43b2a', gk: '#ffb703' } },
  };
  function blurb(n, rivalName, signed) {
    return [
      'Rio, one cage, two crews. ' + rivalName + ' got here first.',
      'Profe Siesta runs the morning game. Bring your new signing.',
      'Nonna’s rules: only TURBO drops.',
      rivalName + ' again, and this time they have ' + (signed || 'a score to settle') + '.',
      'The king of the neighbourhood. Beat him and Rio is yours.',
    ][n - 1];
  }

  // ---------------------------------------------------------------- what they say
  // won, lost: what the local says after you won or lost. head: the headline for each.
  const LOCAL_TALK = {
    2: { hello: 'Shoes on? Good. Let us play.', won: 'Not bad. Class dismissed.', lost: 'Homework: losing less. Due tomorrow.', head: ['CLASS DISMISSED', 'SCHOOL IS IN SESSION'] },
    3: { hello: 'Eat first. Then we play. Fast!', won: 'So quick! Sit, you earned a meatball.', lost: 'Too slow! Go home, eat, come back faster.', head: ['NONNA IS IMPRESSED', 'NONNA WINS THE DASH'] },
    5: { won: 'Too hot for me! Rio is yours.', lost: 'Ha! Extra spicy. Come back thirsty.', head: ['RIO IS YOURS', 'SALSA STAYS ON TOP'] },
  };
  const SALSA_AGAIN = 'Back already? I saved you some sauce.';

  // What the rival says, from the last meeting. `meetings` is matches 1 and 4 so far.
  // Scores are [you, them]; the rival tells them their own way round.
  function talk(meetings) {
    const last = meetings[meetings.length - 1];
    if (!last) return 'This cage is ours. Ask anybody.';
    const theirs = last.score[1] + '-' + last.score[0];
    if (last.pens) return last.won ? 'Penalties are a coin with shoes on.' : 'Penalties count. I checked. Twice.';
    if (Math.abs(last.score[0] - last.score[1]) >= 3) return last.won ? 'Nobody saw that. Promise me nobody saw that.' : theirs + '. That was not a match. That was a parade.';
    if (meetings.length > 1) {
      const wins = meetings.filter((r) => r.won).length;
      if (wins === meetings.length) return 'Two wins. Fine. You may have a tiny bit of talent.';
      if (!wins) return 'Two out of two. Shall I sign you an autograph?';
      return 'One each. Somebody has to break the tie, and it is me.';
    }
    return last.won ? 'Enjoy it. I am already counting the days.' : theirs + '. I had it printed on a shirt.';
  }

  // ---------------------------------------------------------------- levels and cards
  C.levelOf = function (xp) {
    const level = xp >= LEVELS[2] ? 3 : xp >= LEVELS[1] ? 2 : 1;
    return { level, next: level === 3 ? null : LEVELS[level] };
  };
  // A card from a star or a Legend's star, with his level's boost on a copy.
  function make(s, xp, extra) {
    const gk = s.pos === 'gk';
    const g = C.levelOf(xp);
    const plus = (g.level - 1) * PER_LEVEL;
    const stats = Object.assign({}, s.stats);
    const k = gk ? 'thr' : 'pas';
    stats[k] = Math.min(FS.Legends.HIGH, stats[k] + plus);
    const rated = { pos: s.pos, stats, perk: {} }; // rating writes into perk, so never the real one
    FS.rateStar(rated);
    return {
      key: extra.key, id: extra.id, n: s.n, num: s.num, pos: s.pos, legend: extra.legend, star: s,
      ovr: rated.ovr, stats, special: { name: s.sig.name, tip: s.sig.tip, icon: extra.icon }, perk: s.perkT,
      level: g.level, xp, from: LEVELS[g.level - 1], next: g.next,
      boost: { stat: gk ? 'THROWING' : 'PASSING', plus },
    };
  }
  const starCard = (id, xp) => make(star(id), xp || 0, { key: id, id, legend: false, icon: '★' });
  const legendCard = (id, legend, xp) => make(L.star(legend), xp || 0, { key: 'captain', id, legend: true, icon: legend.power.icon });
  const readyCard = (id, xp) => legendCard(id, ready(id), xp);

  // Cards for saved Legends, for choosing a captain. Same order as the shelf.
  C.cards = (legends) =>
    (Array.isArray(legends) ? legends : [])
      .map((o) => L.clean(o))
      .filter(Boolean)
      .map((l) => legendCard('custom', l, 0));

  C.origins = () =>
    Object.keys(PAIRS).map((id) => ({
      origin: originOf(id), rival: originOf(C.ORIGINS[id].rivalOrigin),
      captain: readyCard(PAIRS[id][0]), rivalCaptain: readyCard(PAIRS[id][1]),
    }));

  // ---------------------------------------------------------------- reading the save
  // The save:
  //   { v, origin, seq, captain: { kind: 'ready', id } | { kind: 'custom', legend }, captainDone,
  //     team: { gk, out, bench }, rival: { captain, gk, out }, xp: { captain, starId... },
  //     results: [{ n, won, score, pens }], finalLosses, offer, signing }
  // The open attempt is not in it: one left open when the page closed is dropped.
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const pair = (a) => Array.isArray(a) && a.length === 2 && int(a[0], 0, 99) && int(a[1], 0, 99);
  // Scores that agree with who won. Penalties decide when there were any.
  const decided = (score, pens, winner) => {
    if (!pair(score) || (pens !== null && !pair(pens))) return false;
    const by = pens || score;
    return by[winner] > by[1 - winner];
  };
  const taken = (s) => s.team.out.concat(s.team.bench, s.rival.out);
  const freeOut = (s) => outfield().filter((id) => !taken(s).includes(id));

  // A good save back as a fresh object, or null.
  function read(o) {
    if (!obj(o) || o.v !== 1 || !has(PAIRS, o.origin)) return null;
    const [mine, theirs] = PAIRS[o.origin];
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
    let captain = null;
    if (obj(c) && c.kind === 'ready' && c.id === mine) captain = { kind: 'ready', id: mine };
    else if (obj(c) && c.kind === 'custom' && o.captainDone && obj(c.legend) && typeof c.legend.n === 'string' && obj(c.legend.stats) && obj(c.legend.power)) {
      captain = { kind: 'custom', legend: L.clean(c.legend) };
    }
    if (!captain) return null;

    const t = o.team;
    const v = o.rival;
    const g = o.signing;
    if (!obj(t) || !obj(v) || (g !== null && !obj(g))) return null;
    const ids = outfield();
    const outs = (a, n) => Array.isArray(a) && (n === undefined || a.length === n) && a.every((id) => ids.includes(id));
    const keeper = (id) => !!star(id) && star(id).pos === 'gk';
    if (!keeper(t.gk) || !keeper(v.gk) || !outs(t.out, 2) || !outs(t.bench) || !outs(v.out, 2) || v.captain !== theirs) return null;
    if (t.bench.length !== (g ? 1 : 0)) return null;
    const all = [t.gk, v.gk].concat(t.out, t.bench, v.out);
    if (new Set(all).size !== all.length) return null;

    const mineIds = t.out.concat(t.bench);
    if (g) {
      if (done < 1 || !mineIds.includes(g.you)) return null;
      if (g.rival === null ? g.replaced !== null : !v.out.includes(g.rival) || !outs([g.replaced]) || v.out.includes(g.replaced) || mineIds.includes(g.replaced)) return null;
    }
    const s = {
      v: 1, origin: o.origin, seq: o.seq, captain, captainDone: o.captainDone,
      team: { gk: t.gk, out: t.out.slice(), bench: t.bench.slice() },
      rival: { captain: theirs, gk: v.gk, out: v.out.slice() },
      xp: {}, results: res.map((r) => ({ n: r.n, won: r.won, score: r.score.slice(), pens: r.pens && r.pens.slice() })),
      finalLosses: o.finalLosses, offer: null,
      signing: g ? { you: g.you, rival: g.rival, replaced: g.replaced } : null,
    };
    if (o.offer !== null) {
      const free = freeOut(s);
      if (done !== 1 || g || !outs(o.offer) || !int(o.offer.length, 1, 3) || new Set(o.offer).size !== o.offer.length || !o.offer.every((id) => free.includes(id))) return null;
      s.offer = o.offer.slice();
    } else if (done && !g && freeOut(s).length) return null; // a pack was owed and is gone
    const who = ['captain', t.gk].concat(mineIds);
    if (!obj(o.xp) || Object.keys(o.xp).length !== who.length) return null;
    for (const k of who) {
      if (!has(o.xp, k) || !int(o.xp[k], 0, 1e6)) return null;
      s.xp[k] = o.xp[k];
    }
    return s;
  }

  // ---------------------------------------------------------------- the rules
  const stageOf = (s) => (s.offer ? 'signing' : s.results.length === 5 ? 'cleared' : s.results.length === 4 && !s.captainDone ? 'captain' : 'match');
  const meetingsOf = (s) => s.results.filter((r) => r.n === 1 || r.n === 4);
  const recordOf = (s) => {
    const m = meetingsOf(s);
    return { w: m.filter((r) => r.won).length, l: m.filter((r) => !r.won).length };
  };
  const captainCard = (s) => (s.captain.kind === 'custom' ? legendCard('custom', s.captain.legend, s.xp.captain) : readyCard(s.captain.id, s.xp.captain));
  // Recent signing in, then the best of the rest, each staying where he stands now.
  function suggest(s) {
    const have = s.team.out.concat(s.team.bench);
    const rank = have.slice().sort((a, b) => starCard(b, s.xp[b]).ovr - starCard(a, s.xp[a]).ovr || s.xp[b] - s.xp[a]);
    const you = s.signing && s.signing.you;
    const pick = (you ? [you].concat(rank.filter((id) => id !== you)) : rank).slice(0, 2);
    const out = s.team.out.map((id) => (pick.includes(id) ? id : null));
    const rest = pick.filter((id) => !out.includes(id));
    return out.map((id) => id || rest.shift());
  }
  function field(s, out) {
    const have = s.team.out.concat(s.team.bench);
    s.team.out = out.slice();
    s.team.bench = have.filter((id) => !out.includes(id));
  }
  // The other side of matches 2, 3 and 5: nobody from either crew, the same every
  // time. If the star list ever got too short for that, the rival's players are
  // not on the pitch in these matches, so they can fill in.
  function local(s, n) {
    const d = LOCALS[n];
    const used = taken(s);
    const out = d.prefer.filter((id) => !!star(id) && !used.includes(id));
    for (const id of freeOut(s).concat(s.rival.out)) if (!out.includes(id)) out.push(id);
    const keepers = [d.gk].concat(FS.STARS.filter((q) => q.pos === 'gk').map((q) => q.id)).filter((id) => star(id) && id !== s.team.gk);
    const gk = keepers.find((id) => id !== s.rival.gk) || s.rival.gk;
    return { captain: d.captain, short: d.short, kit: Object.assign({}, d.kit), gk, out: out.slice(0, 2) };
  }
  const four = (gk, cap, out) => [starCard(gk), cap].concat(out.map((id) => starCard(id)));

  function view(s) {
    const stage = stageOf(s);
    const done = s.results.length;
    const n = Math.min(5, done + 1);
    const me = originOf(s.origin);
    const them = originOf(C.ORIGINS[s.origin].rivalOrigin);
    const g = s.signing;
    const meetings = meetingsOf(s);
    const last = meetings[meetings.length - 1];
    const passed = g && g.rival ? star(g.rival).n : null;
    let line = talk(meetings);
    if (stage === 'match' && n === 4 && passed) line = 'You passed on ' + passed + '. ' + passed + ' has not forgotten.';
    if (stage === 'cleared') line = 'King of Rio? Fine. Next time, on our streets.';
    const rivalTeam = () => four(s.rival.gk, readyCard(s.rival.captain), s.rival.out);
    const result = (r) => ({ won: r.won, score: r.score.slice(), pens: r.pens && r.pens.slice() });
    const retry = stage !== 'cleared' && n === 5 && s.finalLosses > 0;
    let opponent;
    if (LOCALS[n]) {
      const o = local(s, n);
      const cap = readyCard(o.captain);
      const hello = n === 5 ? (retry ? SALSA_AGAIN : FS.Ladder.BOSSES.find((b) => b.id === 'salsa').taunt) : LOCAL_TALK[n].hello;
      opponent = { name: cap.n, kit: Object.assign({}, o.kit), line: hello, captain: cap, team: four(o.gk, cap, o.out) };
    } else {
      opponent = { name: them.name, kit: Object.assign({}, them.kit), line, captain: readyCard(s.rival.captain), team: rivalTeam() };
    }
    const card = (id) => starCard(id, s.xp[id]);
    const cap = captainCard(s);
    const gk = card(s.team.gk);
    let summary = null;
    if (stage === 'cleared') {
      const best = [cap, gk].concat(s.team.out.concat(s.team.bench).map(card)).reduce((a, b) => (b.xp > a.xp ? b : a));
      summary = {
        record: recordOf(s), played: done + s.finalLosses, won: s.results.filter((r) => r.won).length,
        favorite: g ? card(g.you) : best, team: [gk, cap].concat(s.team.out.map(card)),
      };
    }
    return {
      origin: me, stage,
      rival: {
        origin: them, captain: readyCard(s.rival.captain), line, record: recordOf(s),
        last: last ? Object.assign({ n: last.n }, result(last)) : null, team: rivalTeam(), signed: passed ? starCard(g.rival) : null,
      },
      fixtures: KINDS.map((kind, i) => ({
        n: i + 1, kind, title: TITLES[i], state: i < done ? 'done' : i === done && stage === 'match' ? 'next' : 'locked',
        result: i < done ? result(s.results[i]) : null,
      })),
      fixture: { n, kind: KINDS[n - 1], title: TITLES[n - 1], blurb: blurb(n, them.name, passed), twist: TWISTS[n - 1], retry, opponent },
      team: { captain: cap, gk, out: s.team.out.map(card), bench: s.team.bench.map(card), suggested: suggest(s) },
      offer: s.offer ? s.offer.map((id) => starCard(id)) : null,
      signing: g ? { you: card(g.you), rival: g.rival ? starCard(g.rival) : null, replaced: g.replaced ? starCard(g.replaced) : null } : null,
      captain: { unlocked: done >= 4, custom: s.captain.kind === 'custom' },
      summary,
    };
  }

  function plan(s, attempt) {
    const n = attempt.fixture;
    const me = originOf(s.origin);
    const them = originOf(C.ORIGINS[s.origin].rivalOrigin);
    const boost = {};
    for (const k of ['captain', s.team.gk].concat(s.team.out)) boost[k] = (C.levelOf(s.xp[k]).level - 1) * PER_LEVEL;
    const mine = {
      name: me.name, short: me.short, full: me.crew, kit: me.kit,
      captain: s.captain.kind === 'custom' ? L.clean(s.captain.legend) : ready(s.captain.id), gk: s.team.gk, out: s.team.out.slice(), boost,
    };
    let other;
    if (LOCALS[n]) {
      const o = local(s, n);
      const legend = ready(o.captain);
      other = { name: legend.n, short: o.short, full: legend.n + '’s crew', kit: o.kit, captain: legend, gk: o.gk, out: o.out, boost: {} };
    } else {
      other = { name: them.name, short: them.short, full: them.crew, kit: them.kit, captain: ready(s.rival.captain), gk: s.rival.gk, out: s.rival.out.slice(), boost: {} };
    }
    return {
      v: 1, attempt: attempt.id, fixture: n, kind: KINDS[n - 1], replay: attempt.replay, venue: 'rio', difficulty: n > 3 ? 'normal' : 'easy',
      duration: 90, items: ITEMS[n - 1] && ITEMS[n - 1].slice(), ending: 'pens', sides: [mine, other],
    };
  }

  // ---------------------------------------------------------------- one career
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
    let s = null; // the career, the same shape as the save
    let open = null; // the attempt being played: { id, fixture, replay }
    const c = { saved: true }; // false once a write has failed

    function write() {
      try {
        storage.setItem(C.KEY, JSON.stringify(s));
        c.saved = true;
      } catch (e) {
        c.saved = false;
      }
    }
    // Up to three of the free outfield stars, each as likely as the others.
    function draw() {
      const pool = freeOut(s);
      const picks = [];
      while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.min(pool.length - 1, Math.floor(random() * pool.length)), 1)[0]);
      return picks.length ? picks : null;
    }

    c.load = function () {
      // After a failed write, memory is newer than what is stored.
      if (s && !c.saved) return 'ok';
      let text;
      try {
        text = storage ? storage.getItem(C.KEY) : null;
      } catch (e) {
        return s ? 'ok' : 'none';
      }
      open = null;
      s = null;
      if (text === null || text === undefined) return 'none';
      try {
        s = read(JSON.parse(text));
      } catch (e) {
        s = null;
      }
      return s ? 'ok' : 'broken';
    };
    c.exists = () => !!s;

    c.start = function (id) {
      if (!has(PAIRS, id)) return false;
      const [mine, theirs] = PAIRS[id];
      const xp = { captain: 0 };
      for (const k of [START.you.gk].concat(START.you.out)) xp[k] = 0;
      s = {
        v: 1, origin: id, seq: s ? s.seq : 0, captain: { kind: 'ready', id: mine }, captainDone: false,
        team: { gk: START.you.gk, out: START.you.out.slice(), bench: [] },
        rival: { captain: theirs, gk: START.them.gk, out: START.them.out.slice() },
        xp, results: [], finalLosses: 0, offer: null, signing: null,
      };
      open = null;
      write();
      return true;
    };

    c.lineup = function (out) {
      if (!s || !Array.isArray(out) || out.length !== 2 || out[0] === out[1]) return false;
      const have = s.team.out.concat(s.team.bench);
      if (!out.every((id) => have.includes(id))) return false;
      field(s, out);
      write();
      return true;
    };

    c.choose = function (id) {
      if (!s || !s.offer || !s.offer.includes(id)) return null;
      // The rival takes the best of what is left, for their weakest outfielder.
      const rest = s.offer.filter((k) => k !== id);
      const theirs = rest.length ? rest.reduce((a, b) => (star(b).ovr > star(a).ovr ? b : a)) : null;
      let replaced = null;
      if (theirs) {
        const i = star(s.rival.out[1]).ovr < star(s.rival.out[0]).ovr ? 1 : 0;
        replaced = s.rival.out[i];
        s.rival.out[i] = theirs;
      }
      s.offer = null;
      s.signing = { you: id, rival: theirs, replaced };
      s.team.bench.push(id);
      s.xp[id] = 0;
      field(s, suggest(s));
      write();
      return { you: starCard(id), rival: theirs ? starCard(theirs) : null, replaced: replaced ? starCard(replaced) : null };
    };

    c.captain = function (legend) {
      if (!s || s.results.length < 4) return false;
      if (legend !== null) {
        const l = L.clean(legend);
        if (!l) return false;
        s.captain = { kind: 'custom', legend: l };
      }
      s.captainDone = true;
      write();
      return true;
    };

    c.begin = function () {
      if (!s) return null;
      const stage = stageOf(s);
      if (stage === 'signing' || stage === 'captain') return null;
      const replay = stage === 'cleared';
      s.seq++;
      open = { id: 'c' + s.seq, fixture: replay ? 5 : s.results.length + 1, replay };
      write();
      return plan(s, open);
    };

    c.finish = function (r) {
      if (!s || !open || !obj(r) || r.attempt !== open.id || (r.winner !== 0 && r.winner !== 1)) return null;
      const pens = r.pens === undefined ? null : r.pens;
      if (!decided(r.score, pens, r.winner)) return null;
      const { id, fixture: n, replay } = open;
      open = null;
      const won = r.winner === 0;
      // Who spoke and who played, before anything moves.
      const talking = LOCALS[n] ? LOCAL_TALK[n] : null;
      const speaker = readyCard(talking ? LOCALS[n].captain : s.rival.captain);
      const gains = [s.team.gk, 'captain'].concat(s.team.out).map((k) => {
        const before = { level: C.levelOf(s.xp[k]).level, xp: s.xp[k] };
        const gained = replay ? 0 : PLAY + (won ? WIN : 0);
        s.xp[k] += gained;
        const after = { level: C.levelOf(s.xp[k]).level, xp: s.xp[k] };
        return { card: k === 'captain' ? captainCard(s) : starCard(k, s.xp[k]), gained, before, after, up: after.level > before.level };
      });
      if (!replay) {
        if (n === 5 && !won) s.finalLosses++;
        else s.results.push({ n, won, score: r.score.slice(), pens: pens && pens.slice() });
        if (n === 1) s.offer = draw();
        write();
      }
      const them = originOf(C.ORIGINS[s.origin].rivalOrigin);
      let headline;
      if (replay) headline = won ? 'STILL THE CHAMPIONS' : 'SALSA GETS ONE BACK';
      else if (talking) headline = talking.head[won ? 0 : 1];
      else headline = (won ? C.ORIGINS[s.origin].name : them.name).toUpperCase() + (n === 1 ? ' TAKE THE FIRST ONE' : ' WIN THE REMATCH');
      return {
        attempt: id, fixture: n, kind: KINDS[n - 1], replay, won, score: r.score.slice(), pens: pens && pens.slice(),
        line: talking ? talking[won ? 'won' : 'lost'] : talk(meetingsOf(s)), headline,
        opponent: { name: talking ? speaker.n : them.name, kit: Object.assign({}, (LOCALS[n] || them).kit), captain: speaker }, record: recordOf(s), gains, next: stageOf(s),
      };
    };

    c.quit = function (attemptId) {
      if (!open || open.id !== attemptId) return false;
      open = null;
      return true;
    };
    c.view = () => (s ? Object.assign({ saved: c.saved }, view(s)) : null);
    return c;
  };
})();
