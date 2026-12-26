'use strict';
// Fight Soccer — Road to Legend, Chapter 3: the eight events, the stars, the night
// of three shows, the atelier and what is earned. docs/legends/paris.md
// Pure functions on a small JSON state. Nothing is stored, drawn or awarded here:
// the career engine saves the state and applies the grants. Who people are, what
// they say and the flair tables are read only inside functions.
(function () {
  const FS = window.FS;
  const L = FS.Legends;

  // ---------------------------------------------------------------- the events
  const event = (e, station, title, icon, who, kind, o) => Object.assign({ e, station, title, icon, who, kind, difficulty: 'easy', duration: 90, items: null, rules: {}, twist: '', reward: '' }, o);
  const star = (id, text) => ({ id, text });
  const win = () => star('win', 'Win the match');
  const EVENTS = [
    event('train', 'FANTÔME', 'THE LAST TRAIN', '🚇', 'lulu', 'local', {
      rules: { coach: true }, twist: 'Style counts. Try things', reward: 'Choose your look',
      stars: [win(), star('chic', 'Reach CHIC'), star('merci', 'Give the crowd what it wants')],
    }),
    event('critic', 'PLACE DU BOF', 'EVERYBODY’S A CRITIC', '🧐', 'bof', 'local', {
      rules: { critic: true }, twist: 'He marks every goal out of ten',
      stars: [win(), star('trick', 'Score a trick goal'), star('eight', 'Get an 8 for a goal and watch him faint')],
    }),
    event('rush', 'CORRESPONDANCE', 'RUSH HOUR', '🛵', 'odile', 'local', {
      difficulty: 'normal', items: ['turbo', 'shield', 'banana'], rules: { rush: { every: 20, warn: 2, secs: 4.5 } }, twist: 'Every train makes them faster',
      stars: [win(), star('dodge', 'Beat a rushing courier with a skill move'), star('tight', 'Let in one goal at most')],
    }),
    event('roof', 'LES TOITS', 'LIGHTS OUT', '🔦', 'projo', 'local', {
      difficulty: 'normal', rules: { spot: { r: 125 } }, twist: 'One spotlight. Flair counts double in it',
      stars: [win(), star('lit', 'Score from inside the spotlight'), star('ovation', 'Earn an ovation')],
    }),
    event('guests', 'TAPIS ROUGE', 'THE GUEST LIST', '🎟️', 'rival', 'rival', {
      difficulty: 'normal', duration: 120, twist: 'The crowd remembers who won last time', reward: 'THE GUEST LIST',
      stars: [win(), star('outshine', 'Finish with more style than your rival'), star('range', 'Show seven different moves')],
    }),
    event('duo', 'DEUX PAR DEUX', 'TABLE FOR TWO', '🎭', 'dede', 'local', {
      rules: { duo: true }, twist: 'Three passes and somebody is IN TUNE',
      stars: [win(), star('made', 'Score two goals with an assist'), star('chain', 'Score within 5 seconds of three passes in a row')],
    }),
    // Three short shows. Who, and what is special, is in SHOWS.
    event('night', 'NUIT BLANCHE', 'THE SLEEPLESS NIGHT', '🌙', 'ourlet', 'cup', {
      duration: 60, twist: 'Three shows, three rules, one night', reward: 'A new power, and the atelier',
      stars: [star('win', 'Win two of the three shows'), star('sweep', 'Win all three shows'), star('encore', 'Score during an ovation')],
    }),
    event('pigeon', 'LA TOUR', 'LADY PIGEON', '🕊️', 'pigeon', 'boss', {
      difficulty: 'normal', duration: 120, items: ['gallina'], rules: { boss: { every: 13, warn: 1.8, r: 100, peck: 1.5, mob: 3, last: 30 } },
      twist: 'The flock lands where you stand', reward: 'CITY OF LIGHTS',
      stars: [win(), star('unpecked', 'Win over the flock: nobody of yours is pecked'), star('chicken', 'Score with the Chicken Ball')],
    }),
  ];
  const SHOWS = {
    chef: { title: 'BUTTERFINGERS', icon: '🧈', difficulty: 'easy', items: ['banana', 'playa', 'turbo'], rules: { butter: true }, rule: 'The pitch is buttered. Nobody can turn.' },
    mime: { title: 'THE FOURTH WALL', icon: '🤍', difficulty: 'easy', items: ['shield', 'gol'], rules: { wall: { every: 14, warn: 1.2, secs: 6 } }, rule: 'He builds a wall you cannot see. Chip it.' },
    ourlet: { title: 'FINAL FITTING', icon: '🪡', difficulty: 'normal', items: null, rules: { strict: true }, rule: 'Nothing twice. A repeated move is worth nothing.' },
  };
  const LEGS = ['chef', 'mime', 'ourlet'];
  const IDS = EVENTS.map((q) => q.e);
  const MAX = 24;
  const GUESTS = 4; // where each of these sits in EVENTS
  const NIGHT = 6;
  const PIGEON = 7;
  const HELP_AFTER = 2; // losses before Lulu or Gérard steps in
  const HELP_MORE = 4; // and before Gérard gives the flock the night off
  const GAIN = 1.4;
  const SLOW_WARN = 2.5; // the flock's warning once Gérard has talked
  // Rookie: the trains come less often, and after each one the couriers are out of breath.
  const ROOKIE_RUSH = { every: 22, warn: 2.4, secs: 3.5, tired: 6 };
  const STALE = [1, 0.5, 0.25, 0];
  const STRICT = [1, 0];
  const BOTH = ['roof', 'guests', 'ourlet', 'pigeon'];
  const APPLAUSE = 25;
  const FRONT = 5;
  const FRONT_MAX = 30;

  const LOOKS = [
    ['feet', 'THE MAGICIAN', '🎩', 'Skill moves are worth half as much again'],
    ['boot', 'THE THUNDER', '⚡', 'Shots, chips, volleys and specials are worth half as much again'],
    ['heart', 'THE MAESTRO', '🎼', 'Passes and assists are worth half as much again'],
  ];
  const LOOK_IDS = LOOKS.map((q) => q[0]);
  const CLOTHS = ['bell', 'own', 'rival'];

  // Who may captain your crew, and the event that wins them over.
  const FRIENDS = { lulu: 'train', bof: 'critic', odile: 'rush', projo: 'roof', dede: 'duo', ourlet: 'night' };
  const trophy = (key, id, name, icon, text) => ({ key, id, name, icon, text });
  const TROPHIES = [
    trophy('par:guests:pass', 'par-pass', 'THE GUEST LIST', '🎟️', 'Your name is on it. Spelled wrong, but on it.'),
    trophy('par:night:trophy', 'par-hanger', 'THE GOLDEN HANGER', '🏆', 'Two shows out of three. Holds one coat.'),
    trophy('par:pigeon:title', 'par-title', 'CITY OF LIGHTS', '🗼', 'They left them on for you.'),
    trophy('par:tower', 'par-tower', 'THE TOWER, LIT', '✨', 'All 24. You can see it from the ghost station.'),
  ];
  const PASS_XP = 30;
  const FAINT = 8; // the mark that Monsieur Bof cannot stand up to
  const FULL = 220; // style that fills a judge's eye
  const THREAD_KEY = 'par:night:thread';
  const SEWN_KEY = 'par:atelier:power';
  const KEYS = [THREAD_KEY, SEWN_KEY].concat(TROPHIES.map((t) => t.key), Object.keys(FRIENDS).map((who) => 'par:friend:' + who));

  // What a move is called when the flair tables are not there.
  const NAMES = {
    roulette: 'ROULETTE', rainbow: 'RAINBOW', elastico: 'ELASTICO', flip: 'FLIP', olay: 'OLÉ', green: 'GREEN SHOT', chip: 'CHIP', volley: 'VOLLEY',
    bicycle: 'BICYCLE KICK', special: 'SPECIAL', combo: 'THREE PASSES', duo: 'DUO', 'goal:assist': 'ASSISTED GOAL', 'goal:trick': 'TRICK GOAL',
    'goal:chip': 'CHIP GOAL', 'goal:volley': 'VOLLEY GOAL', 'goal:bicycle': 'BICYCLE GOAL', 'goal:special': 'SPECIAL GOAL',
  };
    const HELP_PIGEON = 'Gérard told Lulu where they will land. Worth the croissant';
  const HELP_MOST = 'Gérard threw a party last night. The whole flock is tired, and so is she';
  const HELP_COLD = 'Lulu turned the lights up. Flair comes easier until you win';

  // ---------------------------------------------------------------- small things
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  // Exactly these keys of its own, no more and no fewer.
  const shaped = (o, keys) => obj(o) && Object.keys(o).length === keys.length && keys.every((k) => has(o, k));
  const pair = (a) => Array.isArray(a) && a.length === 2 && int(a[0], 0, 99) && int(a[1], 0, 99);
  const decided = (score, pens) => pair(score) && (pens === null || pair(pens)) && (pens || score)[0] !== (pens || score)[1];
  const wonBy = (r) => (r.pens || r.score)[0] > (r.pens || r.score)[1];
  const result = (r) => ({ score: r.score.slice(), pens: r.pens && r.pens.slice() });
  const record = (r) => ({ won: r.won, score: r.score.slice(), pens: r.pens && r.pens.slice() });
  const list = (a) => (Array.isArray(a) ? a : []);
  const count = (v, hi) => (typeof v === 'number' && v > 0 ? Math.min(hi, Math.floor(v)) : 0);
  const kit = (k) => Object.assign({}, k);
  // The shirt they really wear against yours, so the screens show the one on the pitch.
  const against = (k, ctx) => kit(FS.CareerChapters.kit(k, ctx.origin.kit));
  const found = (id) => (typeof id === 'string' && FS.STARS.find((s) => s.id === id)) || null;
  const isKeeper = (id) => !!found(id) && found(id).pos === 'gk';
  const isOut = (id) => !!found(id) && found(id).pos !== 'gk';
  const unique = (a) => new Set(a).size === a.length;

  // ---------------------------------------------------------------- the state
  const freshNight = () => ({ chef: null, mime: null, ourlet: null });
  const freshStyle = () => ({ total: 0, best: 0, ovations: 0 });
  const fresh = () => ({ v: 1, at: 0, last: '', played: 0, events: {}, night: freshNight(), meetings: [], look: '', sewn: null, wear: false, lost: 0, cold: 0, style: freshStyle(), pairs: {}, claimed: [], seen: [] });
  const STATE = Object.keys(fresh());

  // Of the night, going by the best of each show.
  const showsWon = (night) => LEGS.filter((k) => night[k] && night[k].won).length;
  const showsPlayed = (night) => LEGS.filter((k) => night[k]).length;
  const nextShow = (night) => LEGS.find((k) => !night[k]) || '';

  const better = (a, b) => {
    const rank = (r) => [wonBy(r) ? 1 : 0, r.score[0] - r.score[1], r.score[0]];
    const x = rank(a);
    const y = rank(b);
    const k = x.findIndex((v, n) => v !== y[n]);
    return k >= 0 && x[k] > y[k];
  };

  // A result with who won: its score must agree.
  const readR = (r) => (shaped(r, ['won', 'score', 'pens']) && decided(r.score, r.pens) && r.won === wonBy(r) ? record(r) : null);

  function readNight(o) {
    if (!shaped(o.night, LEGS)) return null;
    const out = freshNight();
    for (const k of LEGS) {
      if (o.night[k] === null) continue;
      out[k] = readR(o.night[k]);
      if (!out[k]) return null;
    }
    // In order while the night is on, all of them behind it, none before it.
    const n = showsPlayed(out);
    if (!LEGS.every((k, i) => !!out[k] === i < n)) return null;
    if (o.at < NIGHT ? n !== 0 : o.at === NIGHT ? n === LEGS.length : n !== LEGS.length) return null;
    return out;
  }

  function readEvents(o, night) {
    if (!obj(o.events) || !Object.keys(o.events).every((k) => IDS.includes(k))) return null;
    const out = {};
    for (let i = 0; i < EVENTS.length; i++) {
      const e = IDS[i];
      // Behind you, or in the middle of it.
      const due = i < o.at || (i === o.at && ((i === NIGHT && showsPlayed(night) > 0) || (i === PIGEON && o.lost > 0)));
      if (has(o.events, e) !== due) return null;
      if (!due) continue;
      const q = o.events[e];
      if (!shaped(q, ['played', 'won', 'best', 'stars']) || !int(q.played, 1, 1e6) || !int(q.won, 0, q.played)) return null;
      if (!shaped(q.best, ['score', 'pens']) || !decided(q.best.score, q.best.pens) || wonBy(q.best) !== q.won > 0) return null;
      const s = q.stars;
      if (!Array.isArray(s) || s.length !== 3 || !s.every((b) => typeof b === 'boolean')) return null;
      if (i === NIGHT) {
        const shows = LEGS.map((k) => night[k]).filter(Boolean);
        const wins = showsWon(night);
        if (q.played < shows.length || q.won < wins || q.played - q.won < shows.length - wins) return null;
        if (s[0] !== wins >= 2 || s[1] !== (wins === LEGS.length)) return null;
        // The best of the night is the best of its shows.
        if (shows.some((r) => better(r, q.best)) || !shows.some((r) => !better(q.best, r))) return null;
      } else if (s[0] !== q.won > 0) return null;
      out[e] = { played: q.played, won: q.won, best: result(q.best), stars: s.slice() };
    }
    return out;
  }

  function readMeetings(o, events) {
    const due = o.at > GUESTS ? 1 : 0;
    if (!Array.isArray(o.meetings) || o.meetings.length !== due) return null;
    if (!due) return [];
    const r = o.meetings[0];
    if (!shaped(r, ['e', 'won', 'score', 'pens']) || r.e !== 'guests' || !decided(r.score, r.pens) || r.won !== wonBy(r)) return null;
    if (r.won && !events.guests.won) return null;
    return [Object.assign({ e: r.e }, record(r))];
  }

  const POWER_KEYS = ['act', 'fx', 'size', 'cost', 'name', 'shout', 'color', 'icon', 'by'];
  const isPower = (w) => shaped(w, POWER_KEYS) && POWER_KEYS.every((k) => (k === 'size' ? int(w[k], 1, 3) : typeof w[k] === 'string'));
  function readSewn(o) {
    const w = o.sewn;
    if (w === null) return null;
    if (o.at < NIGHT + 1 || !shaped(w, ['cloth', 'cut', 'power']) || !CLOTHS.includes(w.cloth) || !int(w.cut, 0, 2) || !isPower(w.power)) return undefined;
    // Through the forge's own rules again: if those change, the power does, not the save.
    return { cloth: w.cloth, cut: w.cut, power: L.cleanPower(w.power) };
  }

  function starsOf(s) {
    return { got: Object.keys(s.events).reduce((a, e) => a + s.events[e].stars.filter(Boolean).length, 0), max: MAX };
  }

  // The keys the state has earned. It holds exactly these, no more and no fewer.
  function earned(s) {
    const q = s.events;
    const keys = [];
    if (q.guests && q.guests.won) keys.push('par:guests:pass');
    if (s.at > NIGHT) keys.push(THREAD_KEY);
    if (s.at > NIGHT && showsWon(s.night) >= 2) keys.push('par:night:trophy');
    if (s.sewn) keys.push(SEWN_KEY);
    if (s.at === EVENTS.length) keys.push('par:pigeon:title');
    if (starsOf(s).got === MAX) keys.push('par:tower');
    for (const who of Object.keys(FRIENDS)) if (q[FRIENDS[who]] && q[FRIENDS[who]].stars.every(Boolean)) keys.push('par:friend:' + who);
    return keys;
  }

  const isMark = (w) => typeof w === 'string' && /^[a-z0-9:_-]{1,40}$/.test(w);

  // A good state back as a fresh object, or null.
  function read(o) {
    if (!shaped(o, STATE) || o.v !== 1 || !int(o.at, 0, EVENTS.length)) return null;
    if (typeof o.last !== 'string' || o.last.length > 60 || !int(o.played, 0, 1e9) || !int(o.lost, 0, 1e6) || !int(o.cold, 0, 99)) return null;
    const night = readNight(o);
    if (!night) return null;
    const events = readEvents(o, night);
    if (!events) return null;
    const played = Object.keys(events).reduce((a, e) => a + events[e].played, 0);
    if (o.played !== played) return null;
    const meetings = readMeetings(o, events);
    if (!meetings) return null;

    // Lady Pigeon: the only one who is lost to and waited for.
    const boss = events.pigeon;
    if (o.at < PIGEON && o.lost) return null;
    if (o.at === PIGEON && boss && (boss.won || boss.played !== o.lost)) return null;
    if (o.at === EVENTS.length && (!boss.won || boss.played - boss.won < o.lost)) return null;
    // Losses in a row: no more than were lost, and none once she is beaten.
    const beaten = Object.keys(events).reduce((a, e) => a + events[e].played - events[e].won, 0);
    if (o.cold > beaten || o.cold < Math.min(99, o.at === EVENTS.length ? 0 : o.lost) || (o.at === EVENTS.length && o.cold)) return null;

    if (o.look !== '' && (!LOOK_IDS.includes(o.look) || o.at < 1)) return null;
    const sewn = readSewn(o);
    if (sewn === undefined || typeof o.wear !== 'boolean' || (o.wear && !sewn)) return null;

    const y = o.style;
    if (!shaped(y, ['total', 'best', 'ovations']) || !int(y.total, 0, 1e9) || !int(y.best, 0, Math.min(1e6, y.total)) || !int(y.ovations, 0, 1e6)) return null;
    if (!played && (y.total || y.ovations)) return null;
    const pairs = FS.ParisChem.read(o.pairs);
    if (!pairs || (!played && Object.keys(pairs).length)) return null;
    if (!Array.isArray(o.seen) || o.seen.length > 40 || !unique(o.seen) || !o.seen.every(isMark)) return null;

    const s = {
      v: 1, at: o.at, last: o.last, played, events, night, meetings, look: o.look, sewn, wear: o.wear, lost: o.lost, cold: o.cold,
      style: { total: y.total, best: y.best, ovations: y.ovations }, pairs, claimed: [], seen: o.seen.slice(),
    };
    const due = earned(s);
    if (!Array.isArray(o.claimed) || o.claimed.length !== due.length || !unique(o.claimed) || !o.claimed.every((k) => KEYS.includes(k) && due.includes(k))) return null;
    s.claimed = o.claimed.slice();
    return s;
  }

  // ---------------------------------------------------------------- the squads
  // A keeper and two outfielders who can line up against your four, whatever
  // was asked for. Anybody who cannot is swapped out.
  function legal(ctx, gk, out) {
    const mine = [ctx.you.gk].concat(ctx.you.out);
    const keepers = FS.STARS.filter((s) => s.pos === 'gk' && s.id !== ctx.you.gk).map((s) => s.id);
    const owned = list(ctx.you.owned);
    const free = FS.STARS.filter((s) => !owned.includes(s.id)).map((s) => s.id);
    const pick = [];
    for (const id of list(out).concat(free, FS.STARS.map((s) => s.id))) if (pick.length < 2 && isOut(id) && !mine.includes(id) && !pick.includes(id)) pick.push(id);
    return { gk: isKeeper(gk) && gk !== ctx.you.gk ? gk : keepers.find((id) => !owned.includes(id)) || keepers[0], out: pick };
  }

  // Everything about the other side of one match.
  function opponent(ctx, who) {
    if (who === 'rival') {
      const O = ctx.rivalOrigin;
      const t = legal(ctx, ctx.rival.gk, ctx.rival.out);
      return { who, name: O.name, short: O.short, full: O.crew, kit: kit(O.kit), captain: L.clean(ctx.rival.captain), gk: t.gk, out: t.out };
    }
    const p = FS.ParisCast.PEOPLE[who];
    const asked = FS.ParisCast.squad(who, { you: ctx.you, rival: ctx.rival });
    const t = legal(ctx, asked.gk, asked.out);
    return { who, name: p.n, short: p.short, full: p.crew, kit: against(p.kit, ctx), captain: L.clean(FS.ParisCast.legend(who)), gk: t.gk, out: t.out };
  }

  // ---------------------------------------------------------------- cards
  function face(id, s, legend, icon, nick) {
    const copy = Object.assign({}, s, { stats: Object.assign({}, s.stats), perk: Object.assign({}, s.perk), sig: Object.assign({}, s.sig) });
    return { id, n: s.n, num: s.num, pos: s.pos, legend, star: copy, ovr: s.ovr, stats: Object.assign({}, s.stats), special: { name: s.sig.name, tip: s.sig.tip, icon }, perk: s.perkT, nick };
  }
  // cast: who plays how well in this career (ctx.cast), or null when the stars are as
  // js/stars.js has them. at: whose they are, 'you', 'rival' or the event they play in.
  const castOf = (ctx) => (ctx && ctx.cast) || null;
  const starFace = (ctx, at) => (id) => face(id, castOf(ctx) ? ctx.cast.star(id, at) : found(id), false, '★', '');
  const legendFace = (ctx, at, id, legend, nick) => {
    const l = L.clean(legend);
    return face(id, castOf(ctx) ? ctx.cast.legend(l, at) : L.star(l), true, l.power.icon, nick);
  };

  function foeCard(ctx, who, i) {
    const o = opponent(ctx, who);
    const p = who === 'rival' ? { nick: 'YOUR RIVAL', bio: 'Followed you from Buenos Aires and packed a better jacket.', style: 'Knows how you play. Wrote it down' } : FS.ParisCast.PEOPLE[who];
    const at = who === 'rival' ? 'rival' : { kind: EVENTS[i].kind, n: i + 1 };
    const star = starFace(ctx, at);
    const captain = legendFace(ctx, at, who, o.captain, p.nick);
    return { id: who, name: o.name, nick: p.nick, kit: o.kit, captain, team: [star(o.gk), captain].concat(o.out.map(star)), bio: p.bio, style: p.style };
  }

  // Your pair as cards, and as names.
  function duoOf(s, ctx) {
    const d = FS.ParisChem.best(ctx, s.pairs);
    if (!d) return null;
    const card = (id) => (id === 'captain' ? legendFace(ctx, 'you', 'captain', ctx.you.captain, '') : starFace(ctx, 'you')(id));
    return { a: card(d.a), b: card(d.b), name: d.name, bond: d.bond, n: d.n };
  }
  // The duo your rival brings, by name. star: the one you passed up is in it.
  function theirDuo(ctx) {
    const o = opponent(ctx, 'rival');
    const all = FS.ParisChem.theirs(ctx, ['captain', o.gk].concat(o.out));
    const left = ctx.signing && ctx.signing.rival;
    const d = all.find((q) => q.a === left || q.b === left) || all[0];
    if (!d) return null;
    // Whoever is not their captain first; the captain is the one talking.
    const [x, y] = d.a === 'captain' || d.b === left ? [d.b, d.a] : [d.a, d.b];
    return { a: nameOf(x), b: y === 'captain' ? '' : nameOf(y), name: d.name, counter: d.counter, star: x === left };
  }
  // A duo that plays with the ball has a way of its own to the third star.
  const starText = (t, ctx) => {
    const call = t.id === 'chain' && FS.ParisChem.call(ctx);
    return call ? t.text + ', or ' + call : t.text;
  };

  const pow = (w) => {
    const power = L.cleanPower(w);
    return { name: power.name, icon: power.icon, color: power.color, text: L.describe(power), shout: power.shout, power };
  };
  // What the thread can be sewn to, as things stand today.
  function clothsOf(ctx) {
    return [
      { id: 'bell', from: 'Big Moo', w: FS.ParisCast.BELL },
      { id: 'own', from: ctx.you.name || ctx.you.captain.n, w: ctx.you.captain.power },
      { id: 'rival', from: ctx.rival.captain.n, w: ctx.rival.captain.power },
    ];
  }
  const cutsOf = (cloth) => FS.Forge.fuse(cloth, FS.ParisCast.THREAD, 'Mme Ourlet');

  // Your captain as they go out tonight. A dearer power leaves less for the ratings,
  // as it does in the creator.
  const wearing = (ctx, power) => L.clean(Object.assign({}, L.clean(ctx.you.captain), { power }));
  const sum = (l) => L.STATS.reduce((a, k) => a + l.stats[k], 0);
  const drop = (ctx, power) => Math.max(0, sum(L.clean(ctx.you.captain)) - sum(wearing(ctx, power)));
  const cut = (ctx) => (w) => Object.assign(pow(w), { drop: drop(ctx, w) });

  function atelierView(s, ctx) {
    return {
      lines: scene('', s.sewn ? 'sewn' : 'atelier', info(s, ctx, NIGHT)),
      open: s.at > NIGHT,
      thread: pow(FS.ParisCast.THREAD),
      cloths: clothsOf(ctx).map((c) => ({ id: c.id, from: c.from, pow: pow(c.w), cuts: cutsOf(c.w).map(cut(ctx)) })),
      sewn: s.sewn ? cut(ctx)(s.sewn.power) : null,
      cloth: s.sewn ? s.sewn.cloth : '',
      wear: s.wear,
    };
  }

  function nightView(s, ctx) {
    const wins = showsWon(s.night);
    return {
      leg: nextShow(s.night), won: wins >= 2, over: showsPlayed(s.night) === LEGS.length, wins,
      shows: LEGS.map((id) => ({ id, title: SHOWS[id].title, icon: SHOWS[id].icon, foe: foeCard(ctx, id, NIGHT), rule: SHOWS[id].rule, r: s.night[id] && record(s.night[id]) })),
    };
  }

  // ---------------------------------------------------------------- what is said
  // A career that keeps the record itself (ctx.record, update 2.1) lists every meeting,
  // this chapter's too. Before that, ours come from the state.
  const meetingsOf = (s, ctx) => {
    const all = list(ctx.meetings).filter(Boolean);
    return (ctx.record ? all : all.filter((r) => r.chapter !== 'par').concat(s.meetings)).map(record);
  };
  const recordOf = (all, ctx) => (ctx.record ? { w: ctx.record.w, l: ctx.record.l } : { w: all.filter((r) => r.won).length, l: all.filter((r) => !r.won).length });
  const winsOf = (s) => Object.keys(s.events).reduce((a, e) => a + s.events[e].won, 0);
  const nameOf = (id) => (found(id) ? found(id).n : '');
  const friendsOf = (s) => s.claimed.filter((k) => k.startsWith('par:friend:')).length;
  // Lulu helps after two losses in a row, Gérard after two to Lady Pigeon.
  const helping = (s) => s.cold >= HELP_AFTER;
  const bribed = (s) => s.at === PIGEON && s.lost >= HELP_AFTER;
  const spoiled = (s) => bribed(s) && s.lost >= HELP_MORE; // and in the end nobody is kept from the finish

  // Info for FS.ParisCast. s: the state before the match being talked about.
  function info(s, ctx, i, o) {
    const all = meetingsOf(s, ctx);
    const rec = recordOf(all, ctx);
    const g = ctx.signing || {};
    const boss = i === PIGEON;
    const lost = boss ? s.lost : 0;
    const d = duoOf(s, ctx);
    const claimed = list(ctx.claimed);
    return Object.assign({
      leg: i === NIGHT ? nextShow(s.night) : '',
      retry: lost > 0 && s.at === PIGEON, lost, help: boss && bribed(s),
      won: null, score: null, pens: null, replay: i < s.at,
      you: ctx.origin.name, rival: ctx.rivalOrigin.name, captain: ctx.you.name || ctx.you.captain.n, rivalCaptain: ctx.rival.captain.n,
      home: '', cold: helping(s), friends: friendsOf(s), look: s.look, duo: d && { a: d.a.n, b: d.b.n, name: d.name, bond: d.bond, n: d.n },
      theirs: i === GUESTS ? theirDuo(ctx) : null, fired: null, foeFired: null,
      dented: claimed.includes('bue:cup:trophy'), nina: claimed.includes('bue:friend:nina'),
      first: all[0] || null, last: all[all.length - 1] || null, record: rec, count: rec.w + rec.l,
      signedYou: nameOf(g.you), signedRival: nameOf(g.rival), stars: starsOf(s).got,
      wins: showsWon(s.night), rank: 0, marks: null, best: 0, power: s.sewn ? s.sewn.power.name : '', wear: s.wear, style: s.style.total,
    }, o);
  }
  const scene = (e, when, about) => list(FS.ParisCast.scene(e, when, about)).map((q) => ({ who: q.who, text: q.text }));
  const headline = (e, about) => {
    const n = FS.ParisCast.news(e, about) || {};
    return { title: n.title || '', sub: n.sub || '' };
  };
  // The talk of the morning, from the best of the last event behind you.
  function lastNews(s, ctx) {
    if (!s.at) return headline('arrive', info(s, ctx, 0));
    const i = s.at - 1;
    const e = i === NIGHT ? 'ourlet' : IDS[i];
    const r = i === NIGHT ? s.night.ourlet : s.events[IDS[i]].best;
    return headline(e, info(s, ctx, i, { leg: i === NIGHT ? e : '', won: wonBy(r), score: r.score.slice(), pens: r.pens && r.pens.slice() }));
  }

  // ---------------------------------------------------------------- the screens
  function view(state, ctx) {
    const s = read(state);
    if (!s) return null;
    const cleared = s.at === EVENTS.length;
    const stage = cleared ? 'cleared' : 'match';
    const all = meetingsOf(s, ctx);
    const last = all[all.length - 1];
    const captain = () => legendFace(ctx, 'you', 'captain', ctx.you.captain, '');
    const you = captain();
    const night = nightView(s, ctx);
    // The show in front of you. Once it is over, the last one lost.
    const show = night.leg || LEGS.slice().reverse().find((k) => !s.night[k].won) || 'ourlet';
    const events = EVENTS.map((q, i) => {
      const done = i < s.at;
      const got = s.events[q.e];
      const who = i === NIGHT ? show : q.who;
      const about = info(s, ctx, i);
      const next = i === s.at;
      const friend = Object.keys(FRIENDS).find((k) => FRIENDS[k] === q.e);
      return {
        e: q.e, n: i + 1, station: q.station, title: q.title, icon: q.icon, state: done ? 'done' : next ? 'next' : 'locked',
        won: done && (i === NIGHT ? night.won : got.won > 0), best: got ? result(got.best) : null,
        stars: q.stars.map((t, k) => ({ text: starText(t, ctx), got: !!got && got.stars[k] })),
        foe: foeCard(ctx, who, i), blurb: FS.ParisCast.blurb(q.e, about), twist: q.twist, reward: q.reward, friend: friend ? FS.ParisCast.PEOPLE[friend].n : '',
        retry: next && i === PIGEON && s.lost > 0, help: !next ? '' : bribed(s) ? (spoiled(s) ? HELP_MOST : HELP_PIGEON) : helping(s) ? HELP_COLD : '',
        scene: scene(i === NIGHT ? who : q.e, 'before', about), legs: i === NIGHT ? LEGS.slice() : null,
      };
    });
    const said = scene('guests', 'before', info(s, ctx, GUESTS)).find((q) => q.who === 'rival');
    const stars = starsOf(s);
    const duo = duoOf(s, ctx);
    const style = Object.assign({}, s.style);
    let champion = null;
    if (cleared) {
      const best = s.events.pigeon.best;
      const about = info(s, ctx, PIGEON, { won: true, lost: s.lost, score: best.score.slice(), pens: best.pens && best.pens.slice() });
      champion = {
        news: headline('pigeon', about), lines: scene('pigeon', 'champion', about), played: s.played,
        won: winsOf(s), record: recordOf(all, ctx), stars: Object.assign({}, stars),
        mvp: captain(), style: Object.assign({}, style), duo: duoOf(s, ctx),
      };
    }
    return {
      id: 'par', name: 'UNDER THE LIGHTS', saved: ctx.saved !== false, stage, at: s.at,
      you: { origin: Object.assign({}, ctx.origin, { kit: kit(ctx.origin.kit) }), captain: you, team: [starFace(ctx, 'you')(ctx.you.gk), you].concat(ctx.you.out.map(starFace(ctx, 'you'))) },
      rival: {
        origin: Object.assign({}, ctx.rivalOrigin, { kit: kit(ctx.rivalOrigin.kit) }), captain: legendFace(ctx, 'rival', 'rival', ctx.rival.captain, 'YOUR RIVAL'),
        record: recordOf(all, ctx), last: last ? record(last) : null, line: said ? said.text : '', duo: theirDuo(ctx),
      },
      events, stars, lights: stars.got, cold: helping(s),
      look: { id: s.look, lines: scene('', 'look', info(s, ctx, 0)), choices: LOOKS.map(([id, name, icon, text]) => ({ id, name, icon, text, on: s.look === id })) },
      night, atelier: atelierView(s, ctx), duo, call: FS.ParisChem.call(ctx), style,
      trophies: TROPHIES.filter((t) => s.claimed.includes(t.key)).map((t) => ({ id: t.id, name: t.name, icon: t.icon, text: t.text })),
      news: lastNews(s, ctx), champion,
    };
  }

  // ---------------------------------------------------------------- a match
  // The flair rule of one match.
  function flair(s, ctx, i, leg, helped) {
    const what = leg || IDS[i];
    const start = [0, 0];
    if (i === GUESTS) {
      const all = meetingsOf(s, ctx);
      const last = all[all.length - 1];
      if (last) start[last.won ? 0 : 1] = APPLAUSE;
    }
    if (i === PIGEON) start[0] = Math.min(FRONT_MAX, FRONT * friendsOf(s));
    return {
      gain: helped ? GAIN : 1, start, both: BOTH.includes(what), look: s.look,
      wants: helped || i < 2 ? 1 : i <= GUESTS ? 2 : 3,
      stale: (leg === 'ourlet' ? STRICT : STALE).slice(),
      pairs: FS.ParisChem.pairs(ctx, s.pairs),
    };
  }

  // o: { e, leg }. Without it, or with the event in front of you, the next match.
  function plan(state, ctx, attempt, o) {
    const s = read(state);
    if (!s || typeof attempt !== 'string' || !attempt) return null;
    const i = o && o.e !== undefined ? IDS.indexOf(o.e) : s.at;
    if (i < 0 || i >= EVENTS.length || i > s.at) return null;
    const q = EVENTS[i];
    const replay = i < s.at;
    let leg = '';
    if (i === NIGHT) {
      const asked = o && o.leg;
      if (asked && !LEGS.includes(asked)) return null;
      if (!replay && asked && asked !== nextShow(s.night)) return null;
      leg = !replay ? nextShow(s.night) : asked || LEGS.find((k) => !s.night[k].won) || 'ourlet';
    }
    const f = leg ? SHOWS[leg] : q;
    const other = opponent(ctx, leg || q.who);
    const me = ctx.origin;
    const helped = !replay && helping(s);
    const slow = !replay && bribed(s);
    const rules = Object.assign({ flair: flair(s, ctx, i, leg, helped) }, JSON.parse(JSON.stringify(f.rules)));
    // Rookie: saves and clean tackles are flair, and new moves pay more. js/chapters/paris-flair.js
    if (ctx.rookie) rules.flair.rookie = true;
    if (ctx.rookie && rules.rush) Object.assign(rules.rush, ROOKIE_RUSH);
    if (slow) rules.boss.warn = SLOW_WARN;
    // The finale is the one place the sewn power is worn. Yours stays as it is.
    let captain = L.clean(ctx.you.captain);
    if (i === PIGEON && s.wear && s.sewn) captain = wearing(ctx, s.sewn.power);
    const out = {
      v: 2, attempt, chapter: 'par', fixture: q.e + (leg && '-' + leg), n: i + 1, title: leg ? f.title : q.title, kind: q.kind, replay, venue: 'par',
      difficulty: slow ? (spoiled(s) ? 'beginner' : 'easy') : f.difficulty, duration: q.duration, items: f.items && f.items.slice(), ending: 'pens', fight: null, start: null,
      e: q.e, leg, foe: other.who, rules,
      sides: [
        { name: me.name, short: me.short, full: me.crew, kit: kit(me.kit), captain, gk: ctx.you.gk, out: ctx.you.out.slice() },
        { name: other.name, short: other.short, full: other.full, kit: other.kit, captain: other.captain, gk: other.gk, out: other.out },
      ],
    };
    // The rival's training comes with them. Yours is the engine's to add.
    if (other.who === 'rival' && ctx.rival.up) out.sides[1].up = JSON.parse(JSON.stringify(ctx.rival.up));
    return out;
  }

  function dress(m, p) {
    // Watching first, so the watcher sees what the rules do.
    if (FS.ParisTrack) FS.ParisTrack.watch(m, p);
    if (FS.ParisRules) FS.ParisRules.apply(m, p);
    if (FS.ParisHud) m.paint = FS.ParisHud;
    return m;
  }
  const report = (m) => (FS.ParisTrack ? FS.ParisTrack.facts(m) : null);

  // ---------------------------------------------------------------- full time
  const mine = (facts) => list(facts.goals).filter((g) => obj(g) && g.team === 0 && !g.own);
  // Your moves by name, the goal itself aside.
  const movesOf = (facts) => list(facts.moves).filter((v) => obj(v) && typeof v.id === 'string' && v.id !== 'goal' && v.n > 0);
  const different = (facts) => new Set(movesOf(facts).map((v) => v.id)).size;
  const styleOf = (facts, t) => count(list(facts.style)[t], 1e6);

  // Which of the event's three stars this match was good for. night: the best of
  // each show, this match included.
  function judge(i, won, facts, night) {
    const goals = mine(facts);
    const test = {
      win: () => (i === NIGHT ? showsWon(night) >= 2 : won),
      chic: () => facts.rank >= 2,
      merci: () => facts.wants >= 1,
      trick: () => goals.some((g) => g.trick),
      eight: () => goals.some((g) => g.mark >= FAINT),
      dodge: () => facts.dodges > 0,
      tight: () => facts.conceded <= 1,
      lit: () => goals.some((g) => g.lit),
      ovation: () => facts.ovations > 0,
      outshine: () => styleOf(facts, 0) > styleOf(facts, 1),
      range: () => different(facts) >= 7,
      made: () => goals.filter((g) => g.assist).length >= 2,
      chain: () => goals.some((g) => g.chain),
      sweep: () => showsWon(night) === LEGS.length,
      encore: () => goals.some((g) => g.ovation),
      unpecked: () => facts.mobbed > 0 && facts.pecked === 0,
      chicken: () => goals.some((g) => g.chicken),
    };
    return EVENTS[i].stars.map((t) => !!test[t.id]());
  }

  const moveName = (id) => {
    const table = (FS.ParisFlair && FS.ParisFlair.MOVES) || {};
    return (has(table, id) && table[id].name) || (has(NAMES, id) ? NAMES[id] : id.toUpperCase());
  };
  // What the three judges and Lulu make of it. up: the best you have shown yet.
  function showOf(i, won, facts, before) {
    const style = styleOf(facts, 0);
    const x = Math.min(1, style / FULL);
    const best = mine(facts).reduce((a, g) => Math.max(a, count(g.mark, 10)), 0);
    const bof = best >= FAINT ? 8 : Math.min(7, Math.round(1 + 7 * x));
    const ourlet = Math.min(10, Math.round(2 + 5 * x + different(facts) / 2));
    const gerard = i === PIGEON ? (won ? 10 : 0) : Math.min(10, 2 * count(facts.wants, 10) + 3 * count(facts.ovations, 10) + 2);
    const moves = movesOf(facts)
      .sort((a, b) => count(b.pts, 1e6) - count(a.pts, 1e6))
      .slice(0, 3)
      .map((v) => ({ id: v.id, name: moveName(v.id), n: count(v.n, 999) }));
    return { marks: [bof, ourlet, gerard], moves, best, up: style > before };
  }

  // Hands out whatever the state has newly earned. Each key once in a career.
  function award(s) {
    const grants = [];
    const rewards = [];
    const give = (grant, kind, name, icon, text) => {
      grants.push(grant);
      rewards.push({ key: grant.key, kind, name, icon, text });
    };
    const givePower = (key, w) => {
      const power = L.cleanPower(w);
      give({ key, kind: 'power', power }, 'power', power.name, power.icon, L.describe(power));
    };
    for (const key of earned(s)) {
      if (s.claimed.includes(key)) continue;
      s.claimed.push(key);
      const t = TROPHIES.find((q) => q.key === key);
      if (t) {
        give({ key, kind: 'trophy', id: t.id, name: t.name, icon: t.icon, text: t.text }, 'trophy', t.name, t.icon, t.text);
        // Its own key, so nobody who skips repeated keys drops the XP.
        if (key === 'par:guests:pass') give({ key: key + ':xp', kind: 'xp', who: 'captain', amount: PASS_XP }, 'xp', '+' + PASS_XP + ' XP', '⭐', 'For your captain');
      } else if (key === THREAD_KEY) {
        givePower(key, FS.ParisCast.THREAD);
      } else if (key === SEWN_KEY) {
        givePower(key, s.sewn.power);
      } else {
        const id = key.slice('par:friend:'.length);
        const legend = L.clean(FS.ParisCast.legend(id));
        give({ key, kind: 'captain', id, legend }, 'captain', legend.n.toUpperCase(), FS.ParisCast.PEOPLE[id].icon, 'Can captain your crew now');
      }
    }
    return { grants, rewards };
  }

  function finish(state, ctx, p, r, facts) {
    const s = read(state);
    if (!s || !obj(p) || p.chapter !== 'par' || !obj(r) || !obj(facts)) return null;
    if (typeof r.attempt !== 'string' || r.attempt !== p.attempt || facts.attempt !== r.attempt || r.attempt === s.last || r.attempt.length > 60) return null;
    const pens = r.pens === undefined ? null : r.pens;
    if ((r.winner !== 0 && r.winner !== 1) || !decided(r.score, pens) || (pens || r.score)[r.winner] < (pens || r.score)[1 - r.winner]) return null;
    // The plan has to be one this state could still be waiting on.
    const i = IDS.indexOf(p.e);
    const replay = p.replay === true;
    if (i < 0 || (replay ? i >= s.at : i !== s.at)) return null;
    const leg = i === NIGHT ? p.leg : '';
    if (i === NIGHT && (replay ? !LEGS.includes(leg) : leg !== nextShow(s.night))) return null;

    const won = r.winner === 0;
    const match = { won, score: r.score.slice(), pens: pens && pens.slice() };
    const show = showOf(i, won, facts, s.style.best);
    const rank = count(facts.rank, 3);
    const style = [styleOf(facts, 0), styleOf(facts, 1)];
    const duos = FS.ParisChem.told(r);
    const about = info(s, ctx, i, { fired: duos.you, foeFired: duos.them, leg, won, score: match.score.slice(), pens: match.pens && match.pens.slice(), replay, rank, marks: show.marks.slice(), best: show.best });
    const foe = foeCard(ctx, leg || EVENTS[i].who, i);
    const at = s.at;
    const played = showsPlayed(s.night);

    const q = s.events[p.e] || { played: 0, won: 0, best: null, stars: [false, false, false] };
    const had = q.stars.slice();
    if (leg && (!s.night[leg] || better(match, s.night[leg]))) s.night[leg] = record(match);
    const now = judge(i, won, facts, s.night);
    q.played++;
    if (won) q.won++;
    if (!q.best || better(match, q.best)) q.best = result(match);
    q.stars = had.map((v, k) => v || now[k]);
    s.events[p.e] = q;
    s.played++;
    s.last = r.attempt;

    s.style.total = Math.min(1e9, s.style.total + style[0]);
    s.style.best = Math.max(s.style.best, style[0]);
    s.style.ovations = Math.min(1e6, s.style.ovations + count(facts.ovations, 99));
    s.pairs = FS.ParisChem.fold(s.pairs, r.report);

    if (!replay) {
      s.cold = won ? 0 : Math.min(99, s.cold + 1);
      if (i === NIGHT) {
        if (!nextShow(s.night)) s.at++;
      } else if (i === PIGEON) {
        if (won) s.at++;
        else s.lost++;
      } else s.at++;
      if (i === GUESTS) s.meetings.push(Object.assign({ e: 'guests' }, record(match)));
    }
    // Lady Pigeon's count is of this one too, in what is said afterwards.
    if (i === PIGEON && !won) about.lost = s.lost;
    about.friends = friendsOf(s);
    about.stars = starsOf(s).got;
    about.wins = showsWon(s.night);
    about.style = s.style.total;

    const { grants, rewards } = award(s);
    const next = i === NIGHT ? (!replay && s.at > NIGHT ? 'atelier' : 'night') : i === PIGEON && won && !replay ? 'champion' : i === 0 && !replay && !s.look ? 'look' : 'map';
    const outcome = {
      attempt: r.attempt, e: p.e, n: i + 1, leg, replay, won, score: match.score.slice(), pens: match.pens && match.pens.slice(),
      stars: EVENTS[i].stars.map((t, k) => ({ text: starText(t, ctx), had: had[k], got: q.stars[k] })),
      news: headline(leg || p.e, about), lines: scene(leg || p.e, 'after', about), foe, rewards,
      meeting: !replay && i === GUESTS,
      night: i === NIGHT ? nightView(s, ctx) : null,
      rank, style, show,
      moved: s.at !== at || showsPlayed(s.night) !== played,
      next,
    };
    return { state: s, outcome, grants };
  }

  // ---------------------------------------------------------------- between matches
  function act(state, ctx, a) {
    const s = read(state);
    if (!s || !obj(a)) return null;
    if (a.a === 'seen') {
      if (!isMark(a.what)) return null;
      if (!s.seen.includes(a.what)) {
        if (s.seen.length >= 40) s.seen.shift();
        s.seen.push(a.what);
      }
    } else if (a.a === 'dress') {
      if (s.at < 1 || !LOOK_IDS.includes(a.id)) return null;
      s.look = a.id;
    } else if (a.a === 'sew') {
      // Once, after the night.
      if (s.at <= NIGHT || s.sewn || !CLOTHS.includes(a.cloth) || !int(a.cut, 0, 2) || (a.wear !== undefined && typeof a.wear !== 'boolean')) return null;
      const cut = cutsOf(clothsOf(ctx).find((c) => c.id === a.cloth).w)[a.cut];
      const power = cut && L.cleanPower(L.cleanPower(cut));
      if (!power) return null;
      s.sewn = { cloth: a.cloth, cut: a.cut, power };
      s.wear = a.wear === true;
    } else if (a.a === 'wear') {
      if (!s.sewn || typeof a.on !== 'boolean') return null;
      s.wear = a.on;
    } else return null;
    return { state: s, grants: award(s).grants, passed: [] };
  }

  FS.CareerChapters.add({
    id: 'par', v: 1, n: 3, name: 'UNDER THE LIGHTS', city: 'Paris', venue: 'par', after: 'bue',
    ui: () => FS.ParisView,
    SCREENS: ['night', 'look', 'atelier'],
    ACTS: ['dress', 'sew', 'wear'],
    EVENTS,
    fresh,
    read,
    view,
    plan,
    dress,
    report,
    finish,
    act,
    stars: (state) => {
      const s = read(state);
      return s ? starsOf(s) : { got: 0, max: MAX };
    },
    cleared: (state) => {
      const s = read(state);
      return !!s && s.at === EVENTS.length;
    },
    // Somebody is being helped: nobody prepares anything against them. docs/legends/wave-3a-interface.md
    helping: (state) => {
      const s = read(state);
      return !!s && helping(s);
    },
    // Where the player stands, for the career's own screens.
    summary: (state) => {
      const s = read(state);
      const over = !!s && s.at === EVENTS.length;
      return {
        played: s ? s.played : 0, won: s ? winsOf(s) : 0, done: s ? s.at : 0, of: EVENTS.length,
        next: s && !over ? EVENTS[s.at].title : '', finale: over ? { label: 'REPLAY LADY PIGEON', e: 'pigeon', leg: '' } : null,
      };
    },
  });
})();
