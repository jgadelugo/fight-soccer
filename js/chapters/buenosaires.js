'use strict';
// Fight Soccer — Road to Legend, Chapter 2: the eight events, the stars, the cup
// and what comes next. docs/legends/buenos-aires.md
// Pure functions on a small JSON state. Nothing is stored, drawn or awarded here:
// the career engine saves the state and applies the grants. Who people are and
// what they say is FS.BueCast, read only inside functions.
(function () {
  const FS = window.FS;
  const L = FS.Legends;

  // ---------------------------------------------------------------- the events
  const event = (e, title, icon, who, kind, o) => Object.assign({ e, title, icon, who, kind, difficulty: 'easy', duration: 90, items: null, rules: {}, fight: null, twist: '', reward: '' }, o);
  const star = (id, text) => ({ id, text });
  const EVENTS = [
    event('dirt', 'WELCOME TO THE DIRT', '🌪️', 'nina', 'local', {
      rules: { coach: true }, twist: 'The ball dies on dirt',
      stars: [star('win', 'Win the match'), star('slides', 'Win the ball with 2 slide tackles'), star('green', 'Score with a green shot')],
    }),
    event('enforcers', 'THE ENFORCERS', '🥊', 'perdon', 'local', {
      items: ['fist', 'shield', 'turbo'], rules: { temper: true }, twist: 'They hit first. Iron fists drop',
      stars: [star('win', 'Win the match'), star('beat', 'Win a fight against Don Perdón'), star('nored', 'No red card for your crew')],
    }),
    event('scout', 'TALENT SCOUT', '📱', 'tito', 'local', {
      twist: 'They field a player you can sign', reward: 'Sign a new player',
      stars: [star('win', 'Win the match'), star('special', 'Score with a special move'), star('tight', 'Let in one goal at most')],
    }),
    event('uninvited', 'THE UNINVITED', '😤', 'rival', 'rival', {
      difficulty: 'normal',
      stars: [star('win', 'Win the match'), star('nopunch', 'Win without throwing a punch'), star('first', 'Score the first goal')],
    }),
    event('short', 'SHORT-HANDED', '🟨', 'tarjeta', 'local', {
      rules: { short: { you: 20, them: 12 } }, twist: 'You start a player down',
      stars: [star('win', 'Win the match'), star('shortgoal', 'Score while a teammate is in the sin bin'), star('hold', 'Let nothing in while short-handed at the start')],
    }),
    // The semifinal; the final is FINAL on top of it.
    event('cup', 'NEIGHBORHOOD CUP', '🏆', 'primo', 'cup', {
      twist: 'Two matches, one dented cup', reward: 'THE DENTED CUP',
      stars: [star('win', 'Win the cup'), star('comeback', 'Win a match you were losing'), star('clean', 'Win a match without letting one in')],
    }),
    event('revenge', 'THE REVENGE MATCH', '🔥', 'rival', 'rival', {
      difficulty: 'normal', duration: 120, rules: { heat: true }, twist: 'Both star meters start half full', reward: 'THE FRONT PAGE',
      stars: [star('win', 'Win the match'), star('beat', 'Win a fight against their captain'), star('flair', 'Score a bicycle kick, a volley or a special')],
    }),
    event('moo', 'BIG MOO', '🐮', 'moo', 'boss', {
      difficulty: 'normal', items: ['turbo', 'shield', 'banana'], rules: { boss: { charge: 14, warn: 1.4, daze: 2.5, sulk: 15 } }, fight: 'moves',
      twist: 'BLOCK & DODGE. In the second half he sees red', reward: 'COWBELL and the city',
      stars: [star('win', 'Win the match'), star('wall', 'Make Big Moo charge into the wall'), star('beat', 'Win a fight against Big Moo')],
    }),
  ];
  const FINAL = { who: 'chispa', difficulty: 'normal', items: ['turbo', 'gol', 'banana'] };
  const IDS = EVENTS.map((q) => q.e);
  const MAX = 24;
  const SCOUT = 2; // where each of these sits in EVENTS
  const CUP = 5;
  const MOO = 7;
  const HELP_AFTER = 2; // losses before a wall comes down
  const HELP_MORE = 4; // and before Big Moo hardly charges at all
  // Rookie: Big Moo stays dizzy and sulks for longer, so there is time to hit back.
  const ROOKIE_MOO = { daze: 3.5, sulk: 22 };

  // Who may captain your crew, and the event that wins them over.
  const FRIENDS = { nina: 'dirt', perdon: 'enforcers', tito: 'scout', tarjeta: 'short', chispa: 'cup' };
  const SIGN = 'bue:scout:sign';
  const TROPHIES = [
    { key: 'bue:cup:trophy', id: 'bue-cup', name: 'THE DENTED CUP', icon: '🏆', text: 'Dropped twice. Once on purpose.' },
    { key: 'bue:revenge:page', id: 'bue-page', name: 'THE FRONT PAGE', icon: '📰', text: 'Your face, their faces, one headline.' },
    { key: 'bue:moo:title', id: 'bue-champions', name: 'CHAMPIONS OF BUENOS AIRES', icon: '🥇', text: 'The whole street says so. Loudly.' },
  ];
  const PAGE_XP = 30;
  const COWBELL = { act: 'wave', fx: 'dizzy', size: 2, cost: 'tired', name: 'COWBELL', shout: 'CLONG!', color: '#ffd60a', icon: '🔔', by: 'Big Moo' };
  const POWER = 'bue:moo:power';
  const KEYS = [SIGN, POWER].concat(TROPHIES.map((t) => t.key), Object.keys(FRIENDS).map((who) => 'bue:friend:' + who));
  const OTHERS = { name: 'Los Techistas', kit: { c1: '#8a8f98', c2: '#2b2f36', shorts: '#2b2f36', socks: '#8a8f98', gk: '#ff7a1a' } }; // the other semifinal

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
  const kit = (k) => Object.assign({}, k);
  // The shirt they really wear against yours, so the screens show the one on the pitch.
  const against = (k, ctx) => kit(FS.CareerChapters.kit(k, ctx.origin.kit));
  const found = (id) => (typeof id === 'string' && FS.STARS.find((s) => s.id === id)) || null;
  const isKeeper = (id) => !!found(id) && found(id).pos === 'gk';
  const isOut = (id) => !!found(id) && found(id).pos !== 'gk';
  const unique = (a) => new Set(a).size === a.length;

  // ---------------------------------------------------------------- the state
  const freshCup = () => ({ leg: 'semi', lost: 0, bye: false, won: false, semi: null, final: null });
  const fresh = () => ({ v: 1, at: 0, last: '', played: 0, events: {}, cup: freshCup(), meetings: [], offer: null, signed: null, target: null, mooLost: 0, claimed: [], seen: [] });
  const STATE = Object.keys(fresh());

  // A result with who won: its score must agree.
  const readR = (r) => (shaped(r, ['won', 'score', 'pens']) && decided(r.score, r.pens) && r.won === wonBy(r) ? record(r) : null);

  function readEvents(o) {
    if (!obj(o.events) || !Object.keys(o.events).every((k) => IDS.includes(k))) return null;
    const out = {};
    for (let i = 0; i < EVENTS.length; i++) {
      const e = IDS[i];
      if (!has(o.events, e)) {
        if (i < o.at) return null; // behind you but never played
        continue;
      }
      // Only the cup and Big Moo stay put after a match.
      if (i > o.at || (i === o.at && i !== CUP && i !== MOO)) return null;
      const q = o.events[e];
      if (!shaped(q, ['played', 'won', 'best', 'stars']) || !int(q.played, 1, 1e6) || !int(q.won, 0, q.played)) return null;
      if (!shaped(q.best, ['score', 'pens']) || !decided(q.best.score, q.best.pens) || wonBy(q.best) !== q.won > 0) return null;
      const s = q.stars;
      if (!Array.isArray(s) || s.length !== 3 || !s.every((b) => typeof b === 'boolean')) return null;
      if (e !== 'cup' && s[0] !== q.won > 0) return null;
      // These are only ever earned by winning.
      if (!q.won && EVENTS[i].stars.some((t, k) => s[k] && ['win', 'nopunch', 'comeback', 'clean'].includes(t.id))) return null;
      out[e] = { played: q.played, won: q.won, best: result(q.best), stars: s.slice() };
    }
    return out;
  }

  function readCup(o, events) {
    const c = o.cup;
    if (!shaped(c, ['leg', 'lost', 'bye', 'won', 'semi', 'final'])) return null;
    if (!['semi', 'final', 'over'].includes(c.leg) || !int(c.lost, 0, HELP_AFTER) || typeof c.bye !== 'boolean' || typeof c.won !== 'boolean') return null;
    const semi = c.semi === null ? null : readR(c.semi);
    const final = c.final === null ? null : readR(c.final);
    if ((c.semi !== null && (!semi || !semi.won)) || (c.final !== null && !final)) return null;
    if (c.bye !== (c.lost === HELP_AFTER) || (c.bye && semi)) return null;
    const q = events.cup;
    const through = c.bye || !!semi;
    const before = c.bye ? HELP_AFTER : c.lost + (semi ? 1 : 0); // matches it took to leave the semifinal
    const beaten = semi ? 1 : 0;
    if (o.at < CUP) {
      if (c.leg !== 'semi' || c.lost || through || c.won || final) return null;
    } else if (o.at === CUP) {
      if (c.won || final || c.leg !== (through ? 'final' : 'semi')) return null;
      if (before ? !q || q.played !== before || q.won !== beaten : !!q) return null;
    } else {
      if (c.leg !== 'over' || !through || !final || c.won !== final.won) return null;
      if (!q || q.played <= before || q.won < beaten + (c.won ? 1 : 0)) return null;
    }
    if (q && q.stars[0] !== c.won) return null;
    return { leg: c.leg, lost: c.lost, bye: c.bye, won: c.won, semi, final };
  }

  function readMeetings(o, events) {
    const due = [3, 6].filter((i) => o.at > i).map((i) => IDS[i]);
    if (!Array.isArray(o.meetings) || o.meetings.length !== due.length) return null;
    const out = [];
    for (let i = 0; i < due.length; i++) {
      const r = o.meetings[i];
      if (!shaped(r, ['e', 'won', 'score', 'pens']) || r.e !== due[i] || !decided(r.score, r.pens) || r.won !== wonBy(r)) return null;
      if (r.won && !events[r.e].won) return null;
      out.push(Object.assign({ e: r.e }, record(r)));
    }
    return out;
  }

  // The keys the state has earned. It holds exactly these, no more and no fewer.
  function earned(s) {
    const q = s.events;
    const keys = [];
    if (s.signed) keys.push(SIGN);
    if (s.cup.won) keys.push('bue:cup:trophy');
    if (q.revenge && q.revenge.won) keys.push('bue:revenge:page');
    if (s.at === EVENTS.length) keys.push(POWER, 'bue:moo:title');
    for (const who of Object.keys(FRIENDS)) if (q[FRIENDS[who]] && q[FRIENDS[who]].stars.every(Boolean)) keys.push('bue:friend:' + who);
    return keys;
  }

  // A good state back as a fresh object, or null.
  function read(o) {
    if (!shaped(o, STATE) || o.v !== 1 || !int(o.at, 0, EVENTS.length)) return null;
    if (typeof o.last !== 'string' || o.last.length > 60 || !int(o.played, 0, 1e9) || !int(o.mooLost, 0, 1e6)) return null;
    const events = readEvents(o);
    if (!events) return null;
    if (o.played !== Object.keys(events).reduce((a, e) => a + events[e].played, 0)) return null;
    const cup = readCup(o, events);
    const meetings = readMeetings(o, events);
    if (!cup || !meetings) return null;

    const moo = events.moo;
    if (o.at < MOO && o.mooLost) return null;
    if (o.at === MOO && (moo ? moo.won || moo.played !== o.mooLost : o.mooLost)) return null;
    if (o.at === EVENTS.length && (!moo.won || moo.played <= o.mooLost)) return null;

    if (o.target !== null && !isOut(o.target)) return null;
    if (o.signed !== null && (!isOut(o.signed) || o.at <= SCOUT)) return null;
    let offer = null;
    if (o.offer !== null) {
      const f = o.offer;
      const q = events.scout;
      // It waits right after the scout's match, so nothing has been replayed yet.
      if (o.at !== SCOUT + 1 || o.signed !== null || !shaped(f, ['cards', 'target', 'sharp']) || q.played !== 1) return null;
      if (!Array.isArray(f.cards) || !isOut(f.target) || typeof f.sharp !== 'boolean' || f.sharp !== q.stars[1]) return null;
      if (!int(f.cards.length, 1, f.sharp ? 2 : 1) || !f.cards.every(isOut) || !unique(f.cards)) return null;
      if (q.won ? f.cards[0] !== f.target : f.cards.includes(f.target)) return null;
      offer = { cards: f.cards.slice(), target: f.target, sharp: f.sharp };
    }
    if (!Array.isArray(o.seen) || o.seen.length > 40 || !unique(o.seen) || !o.seen.every(isMark)) return null;

    const s = { v: 1, at: o.at, last: o.last, played: o.played, events, cup, meetings, offer, signed: o.signed, target: o.target, mooLost: o.mooLost, claimed: [], seen: o.seen.slice() };
    const due = earned(s);
    if (!Array.isArray(o.claimed) || o.claimed.length !== due.length || !unique(o.claimed) || !o.claimed.every((k) => KEYS.includes(k) && due.includes(k))) return null;
    s.claimed = o.claimed.slice();
    return s;
  }
  const isMark = (w) => typeof w === 'string' && /^[a-z0-9:_-]{1,40}$/.test(w);

  // ---------------------------------------------------------------- the squads
  // Outfield stars nobody has, best first.
  function free(ctx) {
    const taken = list(ctx.you.owned).concat(ctx.you.gk, list(ctx.you.out), list(ctx.you.bench), list(ctx.rival.out));
    return list(FS.BueCast.free(ctx)).filter((id) => isOut(id) && !taken.includes(id));
  }
  // The scout's man: kept while nobody has him.
  function targetOf(s, ctx) {
    const pool = free(ctx);
    return pool.includes(s.target) ? s.target : pool[0] || null;
  }

  // The cards on the table. Somebody who has signed elsewhere since they were
  // dealt gives the place to the best one still free; the rest never change. Never the
  // scout's man in a lost match: he is on the table from the start, or not at all.
  function dealt(s, ctx) {
    const pool = free(ctx);
    const cards = s.offer.cards.filter((id) => pool.includes(id));
    const next = pool.filter((id) => !cards.includes(id) && id !== s.offer.target);
    return s.offer.cards.map((id) => (cards.includes(id) ? id : next.shift())).filter(Boolean);
  }

  // A keeper and two outfielders who can line up against your four, whatever
  // was asked for. Anybody who cannot is swapped out.
  function legal(ctx, gk, out) {
    const mine = [ctx.you.gk].concat(ctx.you.out);
    const keepers = FS.STARS.filter((s) => s.pos === 'gk' && s.id !== ctx.you.gk).map((s) => s.id);
    const owned = list(ctx.you.owned);
    const pick = [];
    const spare = list(out).concat(free(ctx), FS.STARS.map((s) => s.id));
    for (const id of spare) if (pick.length < 2 && isOut(id) && !mine.includes(id) && !pick.includes(id)) pick.push(id);
    return { gk: isKeeper(gk) && gk !== ctx.you.gk ? gk : keepers.find((id) => !owned.includes(id)) || keepers[0], out: pick };
  }

  // Everything about the other side of one match.
  function opponent(s, ctx, i, leg) {
    const who = leg === 'final' ? FINAL.who : EVENTS[i].who;
    if (who === 'rival') {
      const O = ctx.rivalOrigin;
      const t = legal(ctx, ctx.rival.gk, ctx.rival.out);
      return { who, name: O.name, short: O.short, full: O.crew, kit: kit(O.kit), captain: L.clean(ctx.rival.captain), gk: t.gk, out: t.out };
    }
    const p = FS.BueCast.PEOPLE[who];
    const want = i === SCOUT ? targetOf(s, ctx) : null;
    const asked = FS.BueCast.squad(who, { you: ctx.you, rival: ctx.rival, want: want || undefined });
    const t = legal(ctx, asked.gk, want ? [want].concat(asked.out.filter((id) => id !== want)) : asked.out);
    return { who, name: p.n, short: p.short, full: p.crew, kit: against(p.kit, ctx), captain: L.clean(FS.BueCast.legend(who)), gk: t.gk, out: t.out, want };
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

  function foeCard(s, ctx, i, leg) {
    const o = opponent(s, ctx, i, leg);
    const p = o.who === 'rival' ? { nick: 'YOUR RIVAL', bio: 'Followed you from Rio and calls it a coincidence.', style: 'Knows how you play. Wrote it down.' } : FS.BueCast.PEOPLE[o.who];
    const at = o.who === 'rival' ? 'rival' : { kind: EVENTS[i].kind, n: i + 1 };
    const star = starFace(ctx, at);
    const captain = legendFace(ctx, at, o.who, o.captain, p.nick);
    return { id: o.who, name: o.name, nick: p.nick, kit: o.kit, captain, team: [star(o.gk), captain].concat(o.out.map(star)), bio: p.bio, style: p.style };
  }

  // ---------------------------------------------------------------- what is said
  // Every match against the rival that counted, oldest first, side challenges among
  // them. The career keeps the list and the count: the state's own meetings only say
  // how this story went, and are never added to them.
  const meetingsOf = (ctx) => list(ctx.meetings).map((r) => record(r));
  const recordOf = (ctx) => ({ w: ctx.record.w, l: ctx.record.l });
  const nameOf = (id) => (found(id) ? found(id).n : '');
  const starsOf = (s) => ({ got: Object.keys(s.events).reduce((a, e) => a + s.events[e].stars.filter(Boolean).length, 0), max: MAX });
  const winsOf = (s) => Object.keys(s.events).reduce((a, e) => a + s.events[e].won, 0);
  // How often you have lost the match in front of you. A replay starts from nothing.
  const lossesAt = (s, i) => (i !== s.at ? 0 : i === CUP ? (s.cup.leg === 'semi' ? s.cup.lost : 0) : i === MOO ? s.mooLost : 0);
  const helpAt = (s, i) => {
    if (i === CUP && s.cup.bye && s.cup.leg === 'final') return 'The cousins fielded a fifth cousin. You go through.';
    if (i !== MOO || s.at !== MOO || s.mooLost < HELP_AFTER) return '';
    return s.mooLost >= HELP_MORE ? 'A second sock and a whole cake: Big Moo is half asleep' : 'Nina put a sock in his bell: Big Moo is easier now';
  };

  // Info for FS.BueCast. s: the state before the match being talked about.
  function info(s, ctx, i, o) {
    const all = meetingsOf(ctx);
    const rec = recordOf(ctx);
    const origin = ctx.origin;
    const g = ctx.signing || {};
    const lost = lossesAt(s, i);
    return Object.assign({
      leg: i === CUP ? (s.cup.leg === 'over' ? 'final' : s.cup.leg) : '',
      retry: lost > 0, lost, help: !!helpAt(s, i),
      won: null, score: null, pens: null, replay: i < s.at,
      you: origin.name, rival: ctx.rivalOrigin.name, captain: ctx.you.name || ctx.you.captain.n, rivalCaptain: ctx.rival.captain.n,
      home: origin.id === 'argentina' ? 'you' : ctx.rivalOrigin.id === 'argentina' ? 'rival' : '',
      first: all[0] || null, last: all[all.length - 1] || null, record: rec, count: rec.w + rec.l,
      signedYou: nameOf(g.you), signedRival: nameOf(g.rival), target: nameOf(targetOf(s, ctx)), stars: starsOf(s).got,
    }, o);
  }
  const scene = (e, when, about) => list(FS.BueCast.scene(e, when, about)).map((q) => ({ who: q.who, text: q.text }));
  const headline = (e, about) => {
    const n = FS.BueCast.news(e, about) || {};
    return { title: n.title || '', sub: n.sub || '' };
  };
  // The paper the morning after the last event, from the best of it. The cast only
  // writes up results, so the day you arrive has its own.
  function lastNews(s, ctx) {
    if (!s.at) return { title: 'CHAMPIONS OF RIO HIT TOWN', sub: 'Nina Polvo is already adding up the bus fare.' };
    const i = s.at - 1;
    const q = s.events[IDS[i]];
    return headline(IDS[i], info(s, ctx, i, { won: q.won > 0, score: q.best.score.slice(), pens: q.best.pens && q.best.pens.slice() }));
  }

  // ---------------------------------------------------------------- the screens
  function cupView(s, ctx) {
    const c = s.cup;
    const person = (who) => ({ name: FS.BueCast.PEOPLE[who].n, kit: against(FS.BueCast.PEOPLE[who].kit, ctx), you: false, known: true });
    const me = { name: ctx.origin.name, kit: kit(ctx.origin.kit), you: true, known: true };
    const unknown = { name: '?', kit: kit(FS.BueCast.PEOPLE.primo.kit), you: false, known: false };
    const r = (q) => q && { score: q.score.slice(), pens: q.pens && q.pens.slice(), won: q.won ? 0 : 1 };
    const started = !!s.events.cup;
    return {
      leg: c.leg, lost: c.lost, bye: c.bye, won: c.won,
      rounds: [
        { id: 'semi', a: me, b: person('primo'), r: r(c.semi) },
        { id: 'other', a: person('chispa'), b: { name: OTHERS.name, kit: kit(OTHERS.kit), you: false, known: true }, r: started ? { score: [3, 2], pens: null, won: 0 } : null },
        { id: 'final', a: c.leg === 'semi' ? unknown : Object.assign({}, me), b: started ? person(FINAL.who) : Object.assign({}, unknown), r: r(c.final) },
      ],
    };
  }

  function view(state, ctx) {
    const s = read(state);
    if (!s) return null;
    const cleared = s.at === EVENTS.length;
    const stage = s.offer ? 'offer' : cleared ? 'cleared' : 'match';
    const all = meetingsOf(ctx);
    const last = all[all.length - 1];
    const captain = () => legendFace(ctx, 'you', 'captain', ctx.you.captain, '');
    const you = captain();
    const events = EVENTS.map((q, i) => {
      const done = i < s.at;
      const got = s.events[q.e];
      const leg = q.e !== 'cup' ? '' : s.cup.leg === 'semi' ? 'semi' : 'final';
      const about = info(s, ctx, i);
      const next = i === s.at && stage === 'match';
      return {
        e: q.e, n: i + 1, title: q.title, icon: q.icon, state: done ? 'done' : next ? 'next' : 'locked',
        won: done && (q.e === 'cup' ? s.cup.won : got.won > 0), best: got ? result(got.best) : null,
        stars: q.stars.map((t, k) => ({ text: t.text, got: !!got && got.stars[k] })),
        foe: foeCard(s, ctx, i, leg), blurb: FS.BueCast.blurb(q.e, about), twist: q.twist, reward: q.reward,
        retry: next && lossesAt(s, i) > 0, help: next ? helpAt(s, i) : '', scene: scene(q.e, 'before', about), legs: q.e === 'cup' ? ['semi', 'final'] : null,
      };
    });
    // What the rival has to say: their lines from the next time you meet.
    const meet = s.at > 3 ? 6 : 3;
    const said = scene(IDS[meet], 'before', info(s, ctx, meet)).find((q) => q.who === 'rival');
    let champion = null;
    if (cleared) {
      const about = info(s, ctx, MOO, { won: true, lost: s.mooLost, score: s.events.moo.best.score.slice(), pens: s.events.moo.best.pens && s.events.moo.best.pens.slice() });
      champion = {
        news: headline('moo', about), lines: scene('moo', 'champion', about), played: s.played,
        won: winsOf(s), record: recordOf(ctx), stars: starsOf(s),
        mvp: s.signed ? starFace(ctx, 'you')(s.signed) : captain(),
      };
    }
    const offered = s.offer && scene('scout', 'offer', info(s, ctx, SCOUT, { won: s.events.scout.won > 0 }));
    return {
      id: 'bue', name: 'NO RULES', saved: ctx.saved !== false, stage, at: s.at,
      you: { origin: Object.assign({}, ctx.origin, { kit: kit(ctx.origin.kit) }), captain: you, team: [starFace(ctx, 'you')(ctx.you.gk), you].concat(ctx.you.out.map(starFace(ctx, 'you'))) },
      rival: {
        origin: Object.assign({}, ctx.rivalOrigin, { kit: kit(ctx.rivalOrigin.kit) }), captain: legendFace(ctx, 'rival', 'rival', ctx.rival.captain, 'YOUR RIVAL'),
        record: recordOf(ctx), last: last ? record(last) : null, line: said ? said.text : '',
      },
      events, stars: starsOf(s), cup: cupView(s, ctx),
      offer: s.offer ? { cards: dealt(s, ctx).map(starFace(ctx)), target: s.offer.target, sharp: s.offer.sharp, line: offered.length ? offered[0].text : '' } : null,
      trophies: TROPHIES.filter((t) => s.claimed.includes(t.key)).map((t) => ({ id: t.id, name: t.name, icon: t.icon, text: t.text })),
      news: lastNews(s, ctx), champion,
    };
  }

  // ---------------------------------------------------------------- a match
  // o: { e, leg }. Without it, or with the event in front of you, the next match.
  function plan(state, ctx, attempt, o) {
    const s = read(state);
    if (!s || s.offer || typeof attempt !== 'string' || !attempt) return null;
    const i = o && o.e !== undefined ? IDS.indexOf(o.e) : s.at;
    if (i < 0 || i >= EVENTS.length || i > s.at) return null;
    const q = EVENTS[i];
    const replay = i < s.at;
    let leg = '';
    if (i === CUP) {
      const asked = o && o.leg;
      if (asked && asked !== 'semi' && asked !== 'final') return null;
      if (!replay && asked && asked !== s.cup.leg) return null;
      leg = replay ? asked || 'final' : s.cup.leg;
    }
    const f = leg === 'final' ? FINAL : q;
    const other = opponent(s, ctx, i, leg);
    const me = ctx.origin;
    const out = {
      v: 2, attempt, chapter: 'bue', fixture: q.e + (leg && '-' + leg), n: i + 1, title: q.title, kind: q.kind, replay, venue: 'bue',
      // A sock in the bell: after two losses he is not so fierce, and after four he is half asleep.
      difficulty: i === MOO && !replay && s.mooLost >= HELP_AFTER ? (s.mooLost >= HELP_MORE ? 'beginner' : 'easy') : f.difficulty,
      duration: q.duration, items: f.items && f.items.slice(), ending: 'pens', fight: q.fight, start: null, // what is special about the start is put on by dress
      e: q.e, leg, foe: other.who,
      rules: JSON.parse(JSON.stringify(q.rules)),
      sides: [
        { name: me.name, short: me.short, full: me.crew, kit: kit(me.kit), captain: L.clean(ctx.you.captain), gk: ctx.you.gk, out: ctx.you.out.slice() },
        { name: other.name, short: other.short, full: other.full, kit: other.kit, captain: other.captain, gk: other.gk, out: other.out },
      ],
    };
    if (i === SCOUT) out.target = other.want;
    if (ctx.rookie && out.rules.boss) Object.assign(out.rules.boss, ROOKIE_MOO);
    // The rival's training comes with them. Yours is the engine's to add.
    if (other.who === 'rival' && ctx.rival.up) out.sides[1].up = JSON.parse(JSON.stringify(ctx.rival.up));
    return out;
  }

  function dress(m, p) {
    // Watching first, so the watcher sees what the rules do.
    if (FS.BueTrack) FS.BueTrack.watch(m, p);
    if (FS.BueRules) FS.BueRules.apply(m, p);
    return m;
  }
  const report = (m) => (FS.BueTrack ? FS.BueTrack.facts(m) : null);

  // ---------------------------------------------------------------- full time
  // Which of the event's three stars this match was good for.
  function judge(i, leg, won, facts) {
    const goals = list(facts.goals).filter(obj);
    const mine = goals.filter((g) => g.team === 0);
    const beat = list(facts.fights).some((f) => obj(f) && f.won && f.foe === 'captain');
    const test = {
      win: () => won && (i !== CUP || leg === 'final'),
      slides: () => facts.slides >= 2,
      green: () => mine.some((g) => g.green && !g.own),
      beat: () => beat,
      nored: () => facts.reds === 0,
      special: () => mine.some((g) => g.special && !g.own),
      tight: () => facts.conceded <= 1,
      nopunch: () => won && facts.punches === 0,
      first: () => goals.length > 0 && goals[0].team === 0,
      shortgoal: () => mine.some((g) => g.short),
      hold: () => !goals.some((g) => g.team === 1 && g.start),
      comeback: () => won && facts.trailed > 0,
      clean: () => won && facts.conceded === 0,
      flair: () => mine.some((g) => !g.own && (g.special || g.strike === 'volley' || g.strike === 'bicycle')),
      wall: () => facts.wall > 0,
    };
    return EVENTS[i].stars.map((t) => !!test[t.id]());
  }

  const better = (a, b) => {
    const rank = (r) => {
      const d = (r.pens || r.score)[0] - (r.pens || r.score)[1];
      return [d > 0 ? 1 : 0, r.score[0] - r.score[1], r.score[0]];
    };
    const x = rank(a);
    const y = rank(b);
    const k = x.findIndex((v, n) => v !== y[n]);
    return k >= 0 && x[k] > y[k];
  };

  // Hands out whatever the state has newly earned. Each key once in a career.
  function award(s) {
    const grants = [];
    const rewards = [];
    // The words for it go by the same key: the career shows what it really gave.
    const give = (grant, kind, name, icon, text) => {
      grants.push(grant);
      rewards.push({ key: grant.key, kind, name, icon, text });
    };
    for (const key of earned(s)) {
      if (s.claimed.includes(key)) continue;
      s.claimed.push(key);
      const t = TROPHIES.find((q) => q.key === key);
      if (t) {
        give({ key, kind: 'trophy', id: t.id, name: t.name, icon: t.icon, text: t.text }, 'trophy', t.name, t.icon, t.text);
        // Its own key, so nobody who skips repeated keys drops the XP.
        if (key === 'bue:revenge:page') give({ key: key + ':xp', kind: 'xp', who: 'captain', amount: PAGE_XP }, 'xp', '+' + PAGE_XP + ' XP', '⭐', 'For your captain');
      } else if (key === POWER) {
        const power = L.cleanPower(COWBELL);
        give({ key, kind: 'power', power }, 'power', power.name, power.icon, L.describe(power));
      } else if (key !== SIGN) {
        const id = key.slice('bue:friend:'.length);
        const legend = L.clean(FS.BueCast.legend(id));
        give({ key, kind: 'captain', id, legend }, 'captain', legend.n.toUpperCase(), FS.BueCast.PEOPLE[id].icon, 'Can captain your crew now');
      }
    }
    return { grants, rewards };
  }

  // What the scout puts on the table after their first match.
  function makeOffer(s, ctx, p, won, sharp) {
    const pool = free(ctx);
    const target = pool.includes(p.target) ? p.target : targetOf(s, ctx);
    s.target = target;
    if (!target) return;
    const others = pool.filter((id) => id !== target);
    const cards = won ? [target] : others.slice(0, 1);
    const extra = others.find((id) => !cards.includes(id));
    if (sharp && extra) cards.push(extra);
    if (cards.length) s.offer = { cards, target, sharp };
  }

  function finish(state, ctx, p, r, facts) {
    const s = read(state);
    if (!s || !obj(p) || p.chapter !== 'bue' || !obj(r) || !obj(facts)) return null;
    if (typeof r.attempt !== 'string' || r.attempt !== p.attempt || facts.attempt !== r.attempt || r.attempt === s.last || r.attempt.length > 60) return null;
    const pens = r.pens === undefined ? null : r.pens;
    if ((r.winner !== 0 && r.winner !== 1) || !decided(r.score, pens) || (pens || r.score)[r.winner] < (pens || r.score)[1 - r.winner]) return null;
    // The plan has to be one this state could still be waiting on.
    const i = IDS.indexOf(p.e);
    const replay = p.replay === true;
    if (i < 0 || s.offer || (replay ? i >= s.at : i !== s.at)) return null;
    const leg = i === CUP ? p.leg : '';
    if (i === CUP && (replay ? leg !== 'semi' && leg !== 'final' : leg !== s.cup.leg)) return null;

    const won = r.winner === 0;
    const match = { won, score: r.score.slice(), pens: pens && pens.slice() };
    const about = info(s, ctx, i, { leg, won, score: match.score.slice(), pens: match.pens && match.pens.slice(), replay });
    if (!won) about.lost++; // what is said afterwards counts this one
    const foe = foeCard(s, ctx, i, leg);
    const q = s.events[p.e] || { played: 0, won: 0, best: null, stars: [false, false, false] };
    const had = q.stars.slice();
    const now = judge(i, leg, won, facts);
    q.played++;
    if (won) q.won++;
    if (!q.best || better(match, q.best)) q.best = result(match);
    q.stars = had.map((v, k) => v || now[k]);
    s.events[p.e] = q;
    s.played++;
    s.last = r.attempt;

    const at = s.at;
    const stageWas = s.cup.leg;
    if (i === CUP) {
      const c = s.cup;
      if (replay) {
        // A first final that was lost can still be put right.
        if (leg === 'final' && won) {
          c.won = true;
          c.final = record(match);
        }
      } else if (leg === 'semi') {
        if (won) c.semi = record(match);
        else c.bye = ++c.lost >= HELP_AFTER;
        if (won || c.bye) c.leg = 'final';
      } else {
        c.final = record(match);
        c.won = won;
        c.leg = 'over';
        s.at++;
      }
      q.stars[0] = c.won;
    } else if (!replay) {
      if (i !== MOO || won) s.at++;
      else s.mooLost++;
    }
    if (!replay) {
      if (p.e === 'uninvited' || p.e === 'revenge') s.meetings.push(Object.assign({ e: p.e }, record(match)));
      if (i === SCOUT - 1) s.target = free(ctx)[0] || null;
      if (i === SCOUT) makeOffer(s, ctx, p, won, now[1]);
    }
    const { grants, rewards } = award(s);
    const outcome = {
      attempt: r.attempt, e: p.e, n: i + 1, leg, replay, won, score: match.score.slice(), pens: match.pens && match.pens.slice(),
      stars: EVENTS[i].stars.map((t, k) => ({ text: t.text, had: had[k], got: q.stars[k] })),
      news: headline(p.e, about), lines: scene(p.e, 'after', about), foe, rewards,
      meeting: !replay && (p.e === 'uninvited' || p.e === 'revenge'),
      cup: i === CUP ? cupView(s, ctx) : null,
      moved: s.at !== at || s.cup.leg !== stageWas,
      next: s.offer ? 'offer' : i === CUP ? 'bracket' : i === MOO && won && !replay ? 'champion' : 'map',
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
      // Once they have shown you their player, it stays that player.
      if (a.what === 'scout' && s.at === SCOUT) s.target = targetOf(s, ctx);
      return { state: s, grants: [], passed: [] };
    }
    if (!s.offer || (a.a !== 'sign' && a.a !== 'walk')) return null;
    const cards = dealt(s, ctx);
    if (a.a === 'sign' && !cards.includes(a.id)) return null;
    const grants = [];
    s.offer = null;
    if (a.a === 'sign') {
      s.signed = a.id;
      s.claimed.push(SIGN);
      grants.push({ key: SIGN, kind: 'recruit', star: a.id });
    }
    return { state: s, grants, passed: cards.filter((id) => id !== s.signed) };
  }

  FS.CareerChapters.add({
    id: 'bue', v: 1, n: 2, name: 'NO RULES', city: 'Buenos Aires', venue: 'bue', after: 'rio', next: 'par',
    ui: () => FS.BueView,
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
    // For the career's own screens: YOUR CUP, the road and the way in.
    summary: (state) => {
      const s = read(state);
      if (!s) return null;
      const next = EVENTS[s.at];
      return { played: s.played, won: winsOf(s), done: s.at, of: EVENTS.length, next: next ? next.title : '', finale: next ? null : { label: 'REPLAY BIG MOO', e: 'moo', leg: '' } };
    },
  });
})();
