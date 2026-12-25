'use strict';
// Fight Soccer — Road to Legend: who gets on with whom. docs/legends/chemistry.md
// Pure functions on plain JSON: no storage, no drawing, no match, no randomness. The
// career's side of it (cards, line-ups, the rival) is js/careerchem.js, what a duo does
// on the pitch is js/chemmatch.js, and the screens are js/chemview.js.
(function () {
  const FS = window.FS;
  const C = (FS.Chemistry = {});

  // at: the bond it takes. The last one is as far as a bond goes.
  C.TIERS = [
    { n: 0, id: 'new', name: 'NEW FACES', icon: '👋', color: '#a9a6c4', at: 0, text: 'Still learning each other’s names.' },
    { n: 1, id: 'mates', name: 'CAGE MATES', icon: '🤝', color: '#19e6ff', at: 20, text: 'Ready for a signature duo.' },
    { n: 2, id: 'grime', name: 'PARTNERS IN GRIME', icon: '🔥', color: '#ffa23a', at: 65, text: 'Their duo hits harder.' },
    { n: 3, id: 'ride', name: 'RIDE OR DIE', icon: '💛', color: '#ffe600', at: 150, text: 'Their duo comes round sooner.' },
  ];
  C.MAX = C.TIERS[3].at;

  // What one match is worth to two people who played it together.
  C.POINTS = {
    played: 4, won: 3, comeback: 2, rival: 3,
    goal: 3, goals: 2, // each goal one made for the other, and how many count
    stop: 1, stops: 4, // saves, steals and blocks: what both of them did
    skill: 1, skills: 2, clean: 2, // clean: a pair with a keeper or a defender in it
    fight: 1, fights: 1,
    did: 6, // the most that all of what they did can add, whatever their jobs
  };

  // The signature duos. story: which count opens it, need: how many. keeper: one of the
  // two is a keeper (true), or neither (false). play: false when it is only for show.
  C.DUOS = {
    engines: {
      id: 'engines', name: 'TWIN ENGINES', icon: '⚡', color: '#ffe94a', keeper: false, play: true, story: 'g', need: 2,
      how: 'Make goals for each other', text: 'Pass and get it straight back: both take off.', counter: 'Cut out the return pass, or knock one of them down.',
    },
    magic: {
      id: 'magic', name: 'THE MAGICIANS', icon: '🎩', color: '#ff7ad9', keeper: false, play: true, story: 't', need: 5,
      how: 'Both beat somebody with a skill move', text: 'One skill move after the other fills the star meter.', counter: 'Win the ball before the second trick.',
    },
    wall: {
      id: 'wall', name: 'BRICK WALL', icon: '🧱', color: '#ff9d5c', keeper: true, play: true, story: 'd', need: 6,
      how: 'Saves at the back, tackles in front', text: 'A won ball in front readies the keeper for the next shot.', counter: 'Take your time: it fades. Specials go through it.',
    },
    force: {
      id: 'force', name: 'THE ENFORCERS', icon: '🥊', color: '#ff5a3c', keeper: false, play: true, story: 'f', need: 3,
      how: 'Win fights side by side', text: 'One wins a fight, the other gets a second wind.', counter: 'Do not swing back. The winner still gets a card.',
    },
    friends: {
      id: 'friends', name: 'CHILDHOOD FRIENDS', icon: '📸', color: '#6dfc9a', keeper: null, play: false, story: null, need: 0,
      how: 'Your captain and somebody from the first chapter', text: 'When one makes a goal for the other, the whole street gets the picture.', counter: '',
    },
  };
  C.SLOTS = 2; // duos that play in one crew at once, nobody in two of them

  // ---------------------------------------------------------------- pairs and tiers
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const ID = /^[a-z][a-z0-9]{0,15}$/; // a star id, or 'captain'
  const TOP = 9999; // as far as any count goes
  const PAIRS = 400; // kept in one crew's book
  const COUNTS = ['n', 'w', 'g', 't', 'd', 'f', 'u'];
  const starOf = (id) => FS.STARS.find((s) => s.id === id) || null; // the captain is none of them
  const keeper = (id) => !!starOf(id) && starOf(id).pos === 'gk';
  const known = (id) => id === 'captain' || !!starOf(id);

  C.key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  C.ids = (key) => String(key).split('|');
  C.tierOf = (x) => {
    let n = 0;
    while (n < 3 && x >= C.TIERS[n + 1].at) n++;
    return n;
  };
  C.kinds = (a, b) => (a === b || (keeper(a) && keeper(b)) ? [] : keeper(a) || keeper(b) ? ['wall'] : ['engines', 'magic', 'force']);
  C.opened = (rec, a, b) => (rec && C.tierOf(rec.x) >= 1 ? C.kinds(a, b).filter((id) => rec[C.DUOS[id].story] >= C.DUOS[id].need) : []);
  C.pick = (rec, a, b, id) => (C.opened(rec, a, b).includes(id) ? Object.assign({}, rec, { k: id }) : null);
  // The six pairs of a four, or of as many as there are.
  const pairsOf = (four) => {
    const out = [];
    for (let i = 0; i < four.length; i++) {
      for (let j = i + 1; j < four.length; j++) {
        if (four[i] === four[j] || (keeper(four[i]) && keeper(four[j]))) continue;
        const key = C.key(four[i], four[j]);
        out.push([key].concat(C.ids(key)));
      }
    }
    return out;
  };
  const blank = () => ({ x: 0, n: 0, w: 0, g: 0, t: 0, d: 0, f: 0, u: 0, k: null });
  const sorted = (book) => Object.keys(book).sort().reduce((o, k) => ((o[k] = Object.assign({}, book[k])), o), {});

  // ---------------------------------------------------------------- reading a save
  const fresh = () => ({ v: 1, last: '', lead: null, you: {}, them: {} });
  C.fresh = fresh;
  const whole = (v, hi) => (Number.isInteger(v) && v > 0 ? Math.min(v, hi) : 0);
  // Two different ids, in order, and not two keepers.
  function goodKey(key) {
    if (typeof key !== 'string') return false;
    const q = key.split('|');
    return q.length === 2 && ID.test(q[0]) && ID.test(q[1]) && q[0] < q[1] && !(keeper(q[0]) && keeper(q[1]));
  }
  function readRec(raw, key) {
    const [a, b] = C.ids(key);
    const r = blank();
    r.x = whole(raw.x, C.MAX);
    for (const k of COUNTS) r[k] = whole(raw[k], TOP);
    // Somebody from a newer game may have a job this one cannot tell.
    const fits = has(C.DUOS, raw.k) && C.DUOS[raw.k].play && (!known(a) || !known(b) || C.kinds(a, b).includes(raw.k));
    r.k = fits ? raw.k : null;
    return r;
  }
  function readBook(raw) {
    const got = {};
    if (!obj(raw)) return got;
    for (const key of Object.keys(raw)) {
      if (!goodKey(key) || !obj(raw[key])) continue;
      const r = readRec(raw[key], key);
      if (r.x || r.k || COUNTS.some((k) => r[k])) got[key] = r;
    }
    let keys = Object.keys(got);
    // Too many to keep: people this game knows go first, so no real history is lost.
    if (keys.length > PAIRS) {
      const rank = (key) => (C.ids(key).every(known) ? 0 : 1);
      keys = keys.sort().sort((a, b) => rank(a) - rank(b)).slice(0, PAIRS);
    }
    return keys.sort().reduce((o, k) => ((o[k] = got[k]), o), {});
  }
  // A career from before chemistry: whoever starts now has met before.
  function headStart(state) {
    const out = fresh();
    const s = obj(state) ? state : {};
    const t = obj(s.team) ? s.team : {};
    const people = obj(s.people) ? s.people : {};
    const four = [t.gk, 'captain'].concat(Array.isArray(t.out) ? t.out.slice(0, 2) : []).filter((id) => typeof id === 'string' && ID.test(id));
    const games = (id) => (has(people, id) && obj(people[id]) && obj(people[id].st) ? whole(people[id].st.games, TOP) : 0);
    for (const [key, a, b] of pairsOf(four)) {
      const x = Math.min(30, 2 * Math.min(games(a), games(b)));
      if (x) out.you[key] = Object.assign(blank(), { x });
    }
    out.you = sorted(out.you);
    return out;
  }
  C.read = function (raw, state) {
    if (raw === undefined || raw === null) return headStart(state);
    const o = obj(raw) ? raw : {};
    return {
      v: 1,
      last: typeof o.last === 'string' && /^[\w-]{0,32}$/.test(o.last) ? o.last : '',
      lead: goodKey(o.lead) ? o.lead : null,
      you: readBook(o.you),
      them: readBook(o.them),
    };
  };

  // ---------------------------------------------------------------- what a match does
  const up = (r, k, n) => (r[k] = Math.min(TOP, r[k] + n));
  // Somebody's line in the report, for one side.
  const lineOf = (report, side, id) =>
    (report && Array.isArray(report.players) && report.players.find((q) => q && q.team === side && q.key === id)) || null;
  const num = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
  const stopsOf = (q) => num(q.saves) + num(q.steals) + num(q.blocks);
  // What the two of them did together: the story it adds to, and its points.
  function deeds(report, side, a, b) {
    const p = lineOf(report, side, a);
    const q = lineOf(report, side, b);
    if (!p || !q) return null;
    const P = C.POINTS;
    const made = (Array.isArray(report.goals) ? report.goals : []).filter(
      (g) => g && g.team === side && !g.own && ((g.key === a && g.assist === b) || (g.key === b && g.assist === a))
    ).length;
    const gk = keeper(a) ? p : keeper(b) ? q : null;
    const front = gk === p ? q : p;
    const skills = Math.min(num(p.skills), num(q.skills));
    const fights = num(p.fights) + num(q.fights);
    const back = [p, q].some((r) => r.pos === 'gk' || r.pos === 'def');
    const clean = Array.isArray(report.score) && report.score[1 - side] === 0;
    let room = P.did;
    const parts = [
      ['Goals for each other', Math.min(made, P.goals) * P.goal],
      ['Stops', Math.min(stopsOf(p), stopsOf(q), P.stops) * P.stop],
      ['Skills', Math.min(skills, P.skills) * P.skill],
      ['A fight won', Math.min(fights, P.fights) * P.fight],
      ['Clean sheet', back && clean ? P.clean : 0],
    ].map(([text, n]) => {
      const got = Math.min(n, room);
      room -= got;
      return { text, n: got };
    });
    return {
      parts: parts.filter((r) => r.n),
      g: made,
      t: Math.min(skills, 3),
      d: gk ? Math.min(num(gk.saves), num(front.steals) + num(front.blocks), 3) : 0,
      f: Math.min(fights, 2),
    };
  }
  // Puts the points on a record, never past cap. keen: half as much again.
  // Returns the parts as they counted.
  function add(r, parts, keen, cap) {
    const sum = parts.reduce((n, q) => n + q.n, 0);
    if (keen && sum >= 2) parts = parts.concat({ text: 'Something to prove', n: Math.floor(sum / 2) });
    let room = Math.max(0, Math.min(C.MAX, cap) - r.x);
    const counted = [];
    for (const q of parts) {
      const n = Math.min(q.n, room);
      if (!n) continue;
      room -= n;
      r.x += n;
      counted.push({ text: q.text, n });
    }
    return counted;
  }
  // The first duo to open is the one they play. Returns the ones that are new.
  function opening(r, a, b, had) {
    const now = C.opened(r, a, b);
    const past = (id) => r[C.DUOS[id].story] - C.DUOS[id].need;
    const fresh = now.filter((id) => !had.includes(id)).sort((p, q) => past(q) - past(p)); // ties keep the table's order
    if (!now.includes(r.k)) r.k = fresh[0] || now[0] || r.k;
    return fresh;
  }
  // One match for every pair of a four. each(rec, key, a, b) counts it and says what
  // it was worth.
  function match(book, four, o, each) {
    const next = Object.assign({}, book);
    const gains = [];
    const news = [];
    for (const [key, a, b] of pairsOf(four)) {
      const r = Object.assign(blank(), has(book, key) ? book[key] : null);
      const before = { x: r.x, tier: C.tierOf(r.x) };
      const had = C.opened(r, a, b);
      const parts = add(r, each(r, key, a, b), o.keen === key, Number.isFinite(o.cap) ? Math.max(o.cap, before.x) : C.MAX);
      const tier = C.tierOf(r.x);
      if (tier > before.tier) news.push({ k: 'tier', key, tier, duo: null });
      for (const duo of opening(r, a, b, had)) news.push({ k: 'duo', key, tier, duo });
      next[key] = r;
      gains.push({ key, gained: r.x - before.x, parts, before, after: { x: r.x, tier } });
    }
    return { book: sorted(next), gains, news };
  }
  // ev: { report, side, won, rival, keen: the key that grows half as fast again }
  C.earn = function (book, four, ev) {
    const P = C.POINTS;
    const side = ev.side === 1 ? 1 : 0;
    const report = obj(ev.report) ? ev.report : null;
    // The report counts from the first side. led: the most the first side was ahead by.
    const behind = !!report && (side ? report.led : report.trailed) > 0;
    return match(book, four, ev, (r, key, a, b) => {
      const parts = [{ text: 'Played together', n: P.played }];
      up(r, 'n', 1);
      if (ev.won) {
        up(r, 'w', 1);
        parts.push({ text: 'Won it', n: P.won });
        if (behind) parts.push({ text: 'Came from behind', n: P.comeback });
        if (ev.rival) parts.push({ text: 'Beat your rival', n: P.rival });
      }
      const did = report && deeds(report, side, a, b);
      if (!did) return parts;
      for (const k of ['g', 't', 'd', 'f']) up(r, k, did[k]);
      return parts.concat(did.parts);
    });
  };
  // A match nobody watched, for the rival's crew: every second one is won, and each
  // pair gets one count of the story that suits them.
  // o: { story: { key: 'g' | 't' | 'd' | 'f' }, keen: key, cap: as far as this takes a bond }
  C.away = (book, four, o) =>
    match(book, four, o, (r, key) => {
      const parts = [{ text: 'Played together', n: C.POINTS.played }];
      if (r.n % 2) {
        up(r, 'w', 1);
        parts.push({ text: 'Won it', n: C.POINTS.won });
      }
      up(r, 'n', 1);
      if (has(o.story, key)) up(r, o.story[key], 1);
      return parts;
    });

  // ---------------------------------------------------------------- who plays
  // o: { lead: key | null, friends: [ids], down: every tier one lower }
  C.active = function (book, four, o) {
    o = o || {};
    const all = [];
    for (const [key, a, b] of pairsOf(four)) {
      if (!has(book, key)) continue;
      const r = book[key];
      all.push({ key, a, b, x: r.x, k: r.k, open: C.opened(r, a, b), tier: C.tierOf(r.x) - (o.down ? 1 : 0) });
    }
    all.sort((p, q) => (q.key === o.lead) - (p.key === o.lead) || q.x - p.x || (p.key < q.key ? -1 : 1));
    const out = [];
    const busy = [];
    for (const q of all) {
      if (out.length >= C.SLOTS || q.tier < 1 || !q.open.length || busy.includes(q.a) || busy.includes(q.b)) continue;
      busy.push(q.a, q.b);
      out.push({ id: q.open.includes(q.k) ? q.k : q.open[0], a: q.a, b: q.b, tier: q.tier, key: q.key });
    }
    const friends = Array.isArray(o.friends) ? o.friends : [];
    const old = all
      .filter((q) => q.tier >= 1 && ((q.a === 'captain' && friends.includes(q.b)) || (q.b === 'captain' && friends.includes(q.a))))
      .sort((p, q) => q.x - p.x || (p.key < q.key ? -1 : 1))[0];
    if (old) out.push({ id: 'friends', a: old.a, b: old.b, tier: old.tier, key: old.key });
    return out;
  };
})();
