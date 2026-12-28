'use strict';
// Fight Soccer — Road to Legend: the Legend Tour, five optional matches after Paris
// in a Rookie career. docs/legends/legend-tour.md
// Pure functions on a small JSON state. Nothing is stored, drawn or awarded here:
// the career engine saves the state and applies the grants. Who is at each stop is
// FS.TourCast and how they play is FS.TourRules, both read only inside functions.
(function () {
  const FS = window.FS;
  const L = FS.Legends;

  // ---------------------------------------------------------------- the stops
  // e and the grant keys never change. who: an id of FS.TourCast.PEOPLE, or 'rival'.
  const star = (id, text) => ({ id, text });
  const event = (e, title, who, kind, venue, level, o) => Object.assign({ e, title, who, kind, venue, level, difficulty: 'normal', duration: 90, items: null, rules: {}, twist: '', bonus: '', keys: [], stars: [] }, o);
  const EVENTS = [
    event('rio', 'RETURN TO RIO', 'salsa', 'local', 'rio', 8, {
      items: ['turbo', 'fuego'], rules: { wall: true }, twist: 'Only TURBO and FUEGO drop', keys: ['tour:rio:keepsake'],
      bonus: 'THE RIO BOTTLE CAP, a keepsake for your shelf',
      stars: [star('win', 'Win the match'), star('pass', 'Score a goal from a pass'), star('tight', 'Let in one goal at most')],
    }),
    event('kings', 'STREET KINGS', 'kilo', 'local', 'bue', 8, {
      items: ['fist', 'shield', 'turbo'], rules: { pairs: true }, twist: 'They hit first. Iron fists drop', keys: ['tour:kings:training'],
      bonus: 'A TRAINING PACK for your crew',
      stars: [star('win', 'Win the match'), star('nopunch', 'Win without throwing a punch'), star('nored', 'No red card for your crew')],
    }),
    event('encore', 'PARIS ENCORE', 'ourlet', 'local', 'par', 9, {
      twist: 'A crowd meter for both crews', keys: ['tour:encore:xp'],
      bonus: '+50 XP for your four',
      stars: [star('win', 'Win the match'), star('ovation', 'Get the crowd on its feet twice'), star('pass', 'Score a goal from a pass')],
    }),
    event('revenge', 'RIVAL’S REVENGE', 'rival', 'rival', 'rio', 9, {
      twist: 'Your rival has been practicing', keys: ['tour:revenge:xp'],
      bonus: '+60 XP for your four',
      stars: [star('win', 'Win the match'), star('first', 'Score the first goal'), star('two', 'Win by two goals or more')],
    }),
    event('final', 'THE LEGEND FINAL', 'coco', 'boss', 'par', 10, {
      items: ['turbo', 'gol', 'shield'], rules: { push: true }, twist: 'This one you have to win', keys: ['tour:final:trophy', 'tour:final:xp'],
      bonus: '+80 XP, THE TOUR CUP and the Legend Tour emblem',
      stars: [star('win', 'Win the match'), star('counter', 'Score right after winning the ball'), star('clean', 'Let nothing in')],
    }),
  ];
  const IDS = EVENTS.map((q) => q.e);
  const LAST = EVENTS.length - 1;
  const MAX = EVENTS.length * 3;
  const HELP_AFTER = 2; // losses of the final in a row
  const HELP_MORE = 4; // and before they can hardly run
  const OTHER = 9; // how far along anybody is who is not one of the five
  const TROPHIES = [
    { key: 'tour:rio:keepsake', id: 'tour-rio', name: 'THE RIO BOTTLE CAP', icon: '🎖️', text: 'From where it all began. Still sticky.' },
    { key: 'tour:final:trophy', id: 'tour-cup', name: 'THE TOUR CUP', icon: '🏆', text: 'Five stops, one very big cup.' },
  ];
  const XP = { 'tour:encore:xp': 50, 'tour:revenge:xp': 60, 'tour:final:xp': 80 };

  // ---------------------------------------------------------------- small things
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const shaped = (o, keys) => obj(o) && Object.keys(o).length === keys.length && keys.every((k) => has(o, k));
  const pair = (a) => Array.isArray(a) && a.length === 2 && int(a[0], 0, 99) && int(a[1], 0, 99);
  const decided = (score, pens) => pair(score) && (pens === null || pair(pens)) && (pens || score)[0] !== (pens || score)[1];
  const wonBy = (r) => (r.pens || r.score)[0] > (r.pens || r.score)[1];
  const result = (r) => ({ score: r.score.slice(), pens: r.pens && r.pens.slice() });
  const list = (a) => (Array.isArray(a) ? a : []);
  const kit = (k) => Object.assign({}, k);
  const against = (k, ctx) => kit(FS.CareerChapters.kit(k, ctx.origin.kit));
  const found = (id) => FS.STARS.find((s) => s.id === id) || null;
  const copy = (o) => JSON.parse(JSON.stringify(o));

  // ---------------------------------------------------------------- the state
  // at: stops behind you. finalLost: the final lost in a row, 0 once it is won.
  const fresh = () => ({ v: 1, at: 0, last: '', played: 0, finalLost: 0, events: {} });
  const STATE = Object.keys(fresh());

  function readEvents(o) {
    if (!obj(o.events) || !Object.keys(o.events).every((k) => IDS.includes(k))) return null;
    const out = {};
    for (let i = 0; i < EVENTS.length; i++) {
      const e = IDS[i];
      if (!has(o.events, e)) {
        if (i < o.at) return null; // behind you but never played
        continue;
      }
      // Only the final stays put after a match.
      if (i > o.at || (i === o.at && i !== LAST)) return null;
      const q = o.events[e];
      if (!shaped(q, ['played', 'won', 'best', 'stars']) || !int(q.played, 1, 1e6) || !int(q.won, 0, q.played)) return null;
      if (!shaped(q.best, ['score', 'pens']) || !decided(q.best.score, q.best.pens) || wonBy(q.best) !== q.won > 0) return null;
      const s = q.stars;
      if (!Array.isArray(s) || s.length !== 3 || !s.every((b) => typeof b === 'boolean') || s[0] !== q.won > 0) return null;
      // These are only ever earned by winning.
      if (!q.won && EVENTS[i].stars.some((t, k) => s[k] && ['nopunch', 'two'].includes(t.id))) return null;
      out[e] = { played: q.played, won: q.won, best: result(q.best), stars: s.slice() };
    }
    return out;
  }
  // A good state back as a fresh object, or null.
  function read(o) {
    try {
      if (!shaped(o, STATE) || o.v !== 1 || !int(o.at, 0, EVENTS.length)) return null;
      if (typeof o.last !== 'string' || o.last.length > 60 || !int(o.played, 0, 1e9) || !int(o.finalLost, 0, 1e6)) return null;
      const events = readEvents(o);
      if (!events || o.played !== Object.keys(events).reduce((a, e) => a + events[e].played, 0)) return null;
      const f = events.final;
      if (o.at < LAST && o.finalLost) return null;
      if (o.at === LAST && (f ? f.won || f.played !== o.finalLost : o.finalLost)) return null;
      if (o.at === EVENTS.length && (o.finalLost || !f.won)) return null;
      return { v: 1, at: o.at, last: o.last, played: o.played, finalLost: o.finalLost, events };
    } catch (e) {
      return null;
    }
  }

  // Finished for good: its bonus is earned. The final has to have been won.
  const done = (s, i) => (i === LAST ? !!s.events.final && s.events.final.won > 0 : i < s.at);
  const starsOf = (s) => ({ got: Object.keys(s.events).reduce((a, e) => a + s.events[e].stars.filter(Boolean).length, 0), max: MAX });
  const winsOf = (s) => Object.keys(s.events).reduce((a, e) => a + s.events[e].won, 0);
  // Only for the match in front of you, and only the final.
  const helping = (s) => s.at === LAST && s.finalLost >= HELP_AFTER;
  const HELP = 'Coco feels sorry for you: they play easier, and your star meter starts half full.';
  const HELP_MOST = 'Coco fed them a huge lunch: they can hardly run, and your star meter starts half full.';

  // ---------------------------------------------------------------- the other side
  function opponent(ctx, i) {
    const who = EVENTS[i].who;
    if (who === 'rival') {
      const O = ctx.rivalOrigin;
      const t = FS.TourCast.legal(ctx, ctx.rival.gk, ctx.rival.out);
      return { who, name: O.name, short: O.short, full: O.crew, kit: kit(O.kit), captain: L.clean(ctx.rival.captain), gk: t.gk, out: t.out, nick: 'YOUR RIVAL' };
    }
    const p = FS.TourCast.PEOPLE[who];
    const t = FS.TourCast.squad(who, ctx);
    return { who, name: p.n, short: p.short, full: p.crew, kit: against(p.kit, ctx), captain: FS.TourCast.legend(who), gk: t.gk, out: t.out, nick: p.nick };
  }

  // ---------------------------------------------------------------- cards
  function face(id, s, legend, icon) {
    const q = Object.assign({}, s, { stats: Object.assign({}, s.stats), perk: Object.assign({}, s.perk), sig: Object.assign({}, s.sig) });
    return { id, n: s.n, num: s.num, pos: s.pos, legend, star: q, ovr: s.ovr, stats: Object.assign({}, s.stats), special: { name: s.sig.name, tip: s.sig.tip, icon }, perk: s.perkT };
  }
  // at: whose they are, 'you', 'rival' or { kind, n }: the event they play in.
  const starFace = (ctx, at) => (id) => face(id, ctx.cast ? ctx.cast.star(id, at) : found(id), false, '★');
  const legendFace = (ctx, at, id, legend) => {
    const l = L.clean(legend);
    return face(id, ctx.cast ? ctx.cast.legend(l, at) : L.star(l), true, l.power.icon);
  };
  function foeCard(ctx, i) {
    const o = opponent(ctx, i);
    const at = o.who === 'rival' ? 'rival' : { kind: EVENTS[i].kind, n: i + 1 };
    const one = starFace(ctx, at);
    const captain = legendFace(ctx, at, o.who, o.captain);
    return { id: o.who, name: o.name, nick: o.nick, kit: o.kit, captain, team: [one(o.gk), captain].concat(o.out.map(one)) };
  }
  const wordsOf = (ctx, i) => FS.TourCast.words(IDS[i], { rival: ctx.rival.captain.n });

  // What the rival has planned, told the way the career tells it, or null.
  const tacticOf = (ctx) => (ctx.tactic && ctx.tactic.key === 'tour:revenge' ? copy(ctx.tactic) : null);

  // ---------------------------------------------------------------- the screens
  function view(state, ctx) {
    const s = read(state);
    if (!s) return null;
    const cleared = s.at === EVENTS.length;
    const tactic = tacticOf(ctx);
    const you = () => legendFace(ctx, 'you', 'captain', ctx.you.captain);
    const events = EVENTS.map((q, i) => {
      const got = s.events[q.e];
      const passed = i < s.at;
      const next = i === s.at;
      const w = wordsOf(ctx, i);
      const plan = q.e === 'revenge' && next ? tactic : null;
      return {
        e: q.e, n: i + 1, title: q.title, venue: q.venue, state: passed ? 'done' : next ? 'next' : 'locked',
        won: !!got && got.won > 0, best: got ? result(got.best) : null,
        stars: q.stars.map((t, k) => ({ text: t.text, got: !!got && got.stars[k] })),
        foe: foeCard(ctx, i), blurb: w.blurb, line: w.hello, twist: q.twist,
        trick: plan ? plan.warn : w.trick, beat: plan ? plan.weak : w.beat, plan,
        bonus: { text: q.bonus, once: true, got: done(s, i) },
        retry: next && i === LAST && s.finalLost > 0, help: next && helping(s) ? (s.finalLost >= HELP_MORE ? HELP_MOST : HELP) : '',
      };
    });
    const champion = cleared
      ? { played: s.played, won: winsOf(s), stars: starsOf(s), record: { w: ctx.record.w, l: ctx.record.l }, news: wordsOf(ctx, LAST).news(true) }
      : null;
    return {
      id: 'tour', name: 'THE LEGEND TOUR', saved: ctx.saved !== false, stage: cleared ? 'cleared' : 'match', at: s.at,
      you: { origin: Object.assign({}, ctx.origin, { kit: kit(ctx.origin.kit) }), captain: you(), team: [starFace(ctx, 'you')(ctx.you.gk), you()].concat(ctx.you.out.map(starFace(ctx, 'you'))) },
      rival: { origin: Object.assign({}, ctx.rivalOrigin, { kit: kit(ctx.rivalOrigin.kit) }), captain: legendFace(ctx, 'rival', 'rival', ctx.rival.captain), record: { w: ctx.record.w, l: ctx.record.l } },
      events, stars: starsOf(s), tactic,
      trophies: TROPHIES.filter((t) => done(s, t.id === 'tour-cup' ? LAST : 0)).map((t) => ({ id: t.id, name: t.name, icon: t.icon, text: t.text })),
      champion,
    };
  }

  // ---------------------------------------------------------------- a match
  // o: { e }. Without it, the next one; once the Tour is over, the final again.
  function plan(state, ctx, attempt, o) {
    const s = read(state);
    if (!s || typeof attempt !== 'string' || !attempt) return null;
    const i = o && o.e !== undefined ? IDS.indexOf(o.e) : Math.min(s.at, LAST);
    if (i < 0 || i > s.at || i > LAST) return null;
    const q = EVENTS[i];
    const replay = i < s.at;
    const helped = !replay && helping(s);
    const other = opponent(ctx, i);
    const me = ctx.origin;
    const rules = copy(q.rules);
    // The crowd of Paris, without anything else Paris has.
    if (q.e === 'encore') rules.crowd = { gain: 1, both: true, wants: 2, pairs: FS.ParisChem ? FS.ParisChem.pairs(ctx, {}) : [] };
    if (helped) rules.help = true;
    const out = {
      v: 2, attempt, chapter: 'tour', fixture: q.e, n: i + 1, title: q.title, kind: q.kind, replay, venue: q.venue,
      difficulty: helped ? (s.finalLost >= HELP_MORE ? 'beginner' : 'easy') : q.difficulty, duration: q.duration, items: q.items && q.items.slice(), ending: 'pens', fight: null, start: null,
      e: q.e, foe: other.who, rules,
      sides: [
        { name: me.name, short: me.short, full: me.crew, kit: kit(me.kit), captain: L.clean(ctx.you.captain), gk: ctx.you.gk, out: ctx.you.out.slice() },
        { name: other.name, short: other.short, full: other.full, kit: other.kit, captain: other.captain, gk: other.gk, out: other.out },
      ],
    };
    // The rival's training comes with them. Yours is the engine's to add.
    if (other.who === 'rival' && ctx.rival.up) out.sides[1].up = copy(ctx.rival.up);
    return out;
  }

  function dress(m, p) {
    if (FS.TourRules) FS.TourRules.apply(m, p);
    return m;
  }
  const report = (m) => (FS.TourRules ? FS.TourRules.facts(m) : null);

  // ---------------------------------------------------------------- full time
  function judge(i, won, facts) {
    const test = {
      win: () => won,
      pass: () => facts.assisted > 0,
      tight: () => facts.conceded <= 1,
      nopunch: () => won && facts.punches === 0,
      nored: () => facts.reds === 0,
      ovation: () => facts.ovations > 1,
      first: () => facts.first === true,
      two: () => won && facts.margin >= 2,
      counter: () => facts.counters > 0,
      clean: () => facts.conceded === 0,
    };
    return EVENTS[i].stars.map((t) => !!test[t.id]());
  }
  const better = (a, b) => {
    const rank = (r) => [wonBy(r) ? 1 : 0, r.score[0] - r.score[1], r.score[0]];
    const x = rank(a);
    const y = rank(b);
    const k = x.findIndex((v, n) => v !== y[n]);
    return k >= 0 && x[k] > y[k];
  };

  // Every bonus that has been earned and not yet handed out. The career keeps the
  // keys, so each is given once in its life.
  function award(s, ctx) {
    const grants = [];
    const rewards = [];
    const claimed = list(ctx.claimed);
    const give = (grant, icon, name, text) => {
      grants.push(grant);
      rewards.push({ key: grant.key, icon, name, text });
    };
    EVENTS.forEach((q, i) => {
      if (!done(s, i)) return;
      for (const key of q.keys) {
        if (claimed.includes(key)) continue;
        const t = TROPHIES.find((w) => w.key === key);
        if (t) give({ key, kind: 'trophy', id: t.id, name: t.name, icon: t.icon, text: t.text }, t.icon, t.name, t.text);
        else if (XP[key]) give({ key, kind: 'xp', who: 'four', amount: XP[key] }, '⭐', '+' + XP[key] + ' XP', 'Tour bonus: ' + q.title);
        else give({ key, kind: 'pack', pack: 'training' }, '🏋️', 'TRAINING PACK', 'Tour bonus: waiting for you');
      }
    });
    return { grants, rewards };
  }

  function finish(state, ctx, p, r, facts) {
    const s = read(state);
    if (!s || !obj(p) || p.chapter !== 'tour' || !obj(r) || !obj(facts)) return null;
    if (typeof r.attempt !== 'string' || r.attempt !== p.attempt || facts.attempt !== r.attempt || r.attempt === s.last || r.attempt.length > 60) return null;
    const pens = r.pens === undefined ? null : r.pens;
    if ((r.winner !== 0 && r.winner !== 1) || !decided(r.score, pens) || (pens || r.score)[r.winner] < (pens || r.score)[1 - r.winner]) return null;
    // The plan has to be one this state could still be waiting on.
    const i = IDS.indexOf(p.e);
    const replay = p.replay === true;
    if (i < 0 || (replay ? i >= s.at : i !== s.at)) return null;

    const won = r.winner === 0;
    const match = { score: r.score.slice(), pens: pens && pens.slice() };
    const foe = foeCard(ctx, i);
    const w = wordsOf(ctx, i);
    const q = s.events[p.e] || { played: 0, won: 0, best: null, stars: [false, false, false] };
    const had = q.stars.slice();
    const now = judge(i, won, facts);
    q.played++;
    if (won) q.won++;
    if (!q.best || better(match, q.best)) q.best = result(match);
    q.stars = had.map((v, k) => v || now[k]);
    s.events[p.e] = q;
    s.played++;
    s.last = r.attempt;
    const at = s.at;
    if (!replay) {
      // Every stop moves on once it is finished, except the last one.
      if (i !== LAST || won) s.at++;
      if (i === LAST) s.finalLost = won ? 0 : s.finalLost + 1;
    }
    const { grants, rewards } = replay ? { grants: [], rewards: [] } : award(s, ctx);
    const outcome = {
      attempt: r.attempt, e: p.e, n: i + 1, replay, won, score: match.score.slice(), pens: match.pens && match.pens.slice(),
      title: EVENTS[i].title, venue: EVENTS[i].venue,
      stars: EVENTS[i].stars.map((t, k) => ({ text: t.text, had: had[k], got: q.stars[k] })),
      news: w.news(won), line: won ? w.won : w.lost, foe, rewards,
      meeting: !replay && p.e === 'revenge',
      moved: s.at !== at,
      next: !replay && i === LAST && won ? 'champion' : 'map',
    };
    return { state: s, outcome, grants };
  }

  FS.CareerChapters.add({
    id: 'tour', v: 1, n: 4, name: 'THE LEGEND TOUR', city: 'Legend Tour', venue: 'rio', after: 'par', ruleset: 'rookie', side: true,
    ui: () => FS.TourView,
    EVENTS,
    // How grown a crew met on the Tour is.
    level: (q) => {
      const e = q && int(q.n, 1, EVENTS.length) ? EVENTS[q.n - 1] : null;
      return e ? e.level : OTHER;
    },
    fresh,
    read,
    view,
    plan,
    dress,
    report,
    finish,
    act: () => null, // nothing to choose between matches
    helping: (state) => {
      const s = read(state);
      return !!s && helping(s);
    },
    stars: (state) => {
      const s = read(state);
      return s ? starsOf(s) : { got: 0, max: MAX };
    },
    cleared: (state) => {
      const s = read(state);
      return !!s && s.at === EVENTS.length;
    },
    summary: (state) => {
      const s = read(state);
      if (!s) return null;
      const next = EVENTS[s.at];
      return { played: s.played, won: winsOf(s), done: s.at, of: EVENTS.length, next: next ? next.title : '', finale: next ? null : { label: 'REPLAY THE FINAL', e: 'final', leg: '' } };
    },
  });
})();
