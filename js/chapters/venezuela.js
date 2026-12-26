'use strict';
// Fight Soccer — Road to Legend, World Tour: Venezuela, "Falta una". The eight events,
// the two regional stops, the road your rival takes, the stars and what is earned.
// docs/legends/venezuela.md, docs/legends/venezuela-interface.md.
// Pure functions on a small JSON state. Nothing is stored, drawn, awarded or added to
// the game here. FS.Venezuela is the full trip; FS.Venezuela.trip makes a shorter one
// out of the same rules (tools/venezuela-short.js).
(function () {
  const FS = window.FS;
  const L = FS.Legends;

  // ---------------------------------------------------------------- the events
  const star = (id, text) => ({ id, text });
  const win = () => star('win', 'Win the match');
  const event = (e, place, title, icon, foe, kind, o) => Object.assign({ e, place, title, icon, foe, kind, venue: 'ccs', difficulty: 'normal', duration: 120, items: null, twist: '', reward: '', built: false }, o);
  // built: there is a match for it. The others wait: plan gives null for them.
  const EVENTS = [
    event('patio', 'CARACAS', 'LA REPETIDA', '🎴', 'chela', 'local', {
      built: true, difficulty: 'easy', duration: 90, twist: 'Two chase the ball. One of yours is free',
      stars: [win(), star('assist', 'Score from an assist'), star('two', 'Score with two players')],
    }),
    event('cabina', 'MÉRIDA', 'ÚLTIMA CABINA', '🚡', 'merida', 'local', {
      built: true, venue: 'mer', twist: 'The middle is shut. A wing is open',
      stars: [win(), star('cross', 'Score from a cross-field pass'), star('def', 'Get a defender assist')],
    }),
    event('rayo', 'LAKE MARACAIBO', 'RELÁMPAGO', '⚡', 'lago', 'local', {
      built: true, venue: 'mar', twist: 'Three marks, then two of them press',
      stars: [win(), star('keep', 'Keep the ball through three presses'), star('quick', 'Beat a press, score within 5 seconds')],
    }),
    event('viento', 'EL YAQUE', 'A FAVOR DEL VIENTO', '🪁', 'yaque', 'local', {
      built: true, venue: 'yaq', twist: 'The kites give their wing away',
      stars: [win(), star('switch', 'Switch wings before a goal'), star('chip', 'Score a chip')],
    }),
    event('foto', 'CARACAS', '¡UNA FOTO!', '📸', 'selfie', 'local', {
      duration: 90, twist: 'He frames his shot before he takes it',
      stars: [win(), star('block', 'Save or block his special'), star('late', 'Score in the final 15 seconds')],
    }),
    event('derbi', 'CARACAS', 'LA QUE FALTA', '🃏', 'rival', 'derby', {
      built: true, venue: 'ccn', twist: 'A trick from the town you skipped',
      stars: [win(), star('beat', 'Beat their tactic once'), star('clean', 'Keep a clean sheet')],
    }),
    event('pase', 'CANAIMA', 'PASE DE ENTRADA', '🛶', 'ribera', 'local', {
      twist: 'They mark whoever scored last',
      stars: [win(), star('relay', 'Assist with the last scorer'), star('save', 'Your keeper makes a save')],
    }),
    event('salto', 'CANAIMA', 'LA CASCADA', '🌊', 'valeria', 'boss', {
      built: true, venue: 'sal', items: [], twist: 'Three passes, then the waterfall', reward: 'The last sticker',
      stars: [win(), star('cut', 'Break a full sequence before the shot'), star('trio', 'Score after all three outfielders touch it')],
    }),
  ];
  const BY = {};
  for (const q of EVENTS) BY[q.e] = q;
  const REGIONS = ['cabina', 'rayo', 'viento'];

  // line: your rival's words. warn: what they do. weak: the way through.
  const tactic = (id, place, icon, name, line, warn, weak, card) => ({ id, place, icon, name, line, warn, weak, card });
  const TACTICS = {
    cabina: tactic('cabina', 'MÉRIDA', '🚡', 'ÚLTIMA CABINA', 'You skipped the mountain. We bought the middle up there.',
      'They squeeze into the middle', 'Go out to the lit wing, then cross back in', 'The last cable car climbs through the clouds. Bring a jacket.'),
    rayo: tactic('rayo', 'LAKE MARACAIBO', '⚡', 'RELÁMPAGO', 'You skipped the lake. Out there we learned to run in pairs.',
      'Three amber marks, then two of them press', 'Pass to the free one before the two arrive', 'Lightning over the water, night after night. Bring a friend.'),
    viento: tactic('viento', 'EL YAQUE', '🪁', 'A FAVOR DEL VIENTO', 'You skipped the beach. The kites showed us where to run.',
      'The kites show the wing they will crowd', 'Switch to the other side', 'Warm water, hard wind, kites everywhere. Hold your hat.'),
  };
  const tacticCard = (id) => {
    const t = TACTICS[id];
    return t ? { id: t.id, icon: t.icon, name: t.name, line: t.line, warn: t.warn, weak: t.weak } : null;
  };

  const TROPHY = { key: 'ven:salto:trophy', id: 'ven-salto', name: 'FALTA UNA', icon: '🎴', text: 'The last sticker. The whole crew is in it.' };
  const TROPHY_XP = 15; // for each of the four
  const HELP = 'Valeria passes slower and the ring stays longer. Same prize';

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
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  const better = (a, b) => {
    const rank = (r) => [wonBy(r) ? 1 : 0, r.score[0] - r.score[1], r.score[0]];
    const x = rank(a);
    const y = rank(b);
    const k = x.findIndex((v, n) => v !== y[n]);
    return k >= 0 && x[k] > y[k];
  };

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

  // Who is really there for an id: the stops not built yet have nobody of their own.
  const hostOf = (foe) => (has(FS.VenezuelaCast.PEOPLE, foe) && FS.VenezuelaCast.legend(foe) ? foe : 'chela');

  // Everything about the other side of one match.
  function opponent(ctx, foe) {
    if (foe === 'rival') {
      const O = ctx.rivalOrigin;
      const t = legal(ctx, ctx.rival.gk, ctx.rival.out);
      return { name: O.name, short: O.short, full: O.crew, kit: kit(O.kit), captain: L.clean(ctx.rival.captain), gk: t.gk, out: t.out };
    }
    const id = hostOf(foe);
    const p = FS.VenezuelaCast.PEOPLE[id];
    const asked = FS.VenezuelaCast.squad(id, { you: ctx.you, rival: ctx.rival });
    const t = legal(ctx, asked.gk, asked.out);
    // The team in the final goes by its own name, not by hers.
    const name = id === 'valeria' ? p.crew : p.n;
    return { name, short: p.short, full: p.crew, kit: against(p.kit, ctx), captain: FS.VenezuelaCast.legend(id), gk: t.gk, out: t.out };
  }

  // ---------------------------------------------------------------- cards
  function face(id, s, legend, icon, nick) {
    const copy = Object.assign({}, s, { stats: Object.assign({}, s.stats), perk: Object.assign({}, s.perk), sig: Object.assign({}, s.sig) });
    return { id, n: s.n, num: s.num, pos: s.pos, legend, star: copy, ovr: s.ovr, stats: Object.assign({}, s.stats), special: { name: s.sig.name, tip: s.sig.tip, icon }, perk: s.perkT, nick };
  }
  // cast: who plays how well in a Rookie career (ctx.cast). at: whose they are.
  const castOf = (ctx) => (ctx && ctx.cast) || null;
  const starFace = (ctx, at) => (id) => face(id, castOf(ctx) ? ctx.cast.star(id, at) : found(id), false, '★', '');
  const legendFace = (ctx, at, id, legend, nick) => {
    const l = L.clean(legend);
    return face(id, castOf(ctx) ? ctx.cast.legend(l, at) : L.star(l), true, l.power.icon, nick);
  };

  function foeCard(ctx, foe, kind, n) {
    if (foe !== 'rival' && hostOf(foe) !== foe) return null; // nobody to show yet
    const o = opponent(ctx, foe);
    const p = foe === 'rival' ? { n: o.name, nick: 'YOUR RIVAL', bio: 'On the cover of the album. Has not stopped mentioning it.', style: 'Trained in the town you skipped' } : FS.VenezuelaCast.PEOPLE[foe];
    const at = foe === 'rival' ? 'rival' : { kind, n };
    const star = starFace(ctx, at);
    const captain = legendFace(ctx, at, foe, o.captain, p.nick);
    return { id: foe, name: p.n, nick: p.nick, kit: o.kit, captain, team: [star(o.gk), captain].concat(o.out.map(star)), bio: p.bio, style: p.style };
  }

  // ---------------------------------------------------------------- what really happened
  const mine = (facts) => list(facts && facts.goals).filter((g) => obj(g) && g.team === 0);
  const captainName = (ctx) => ctx.you.name || ctx.you.captain.n;
  // A goal's scorer by name, or '' when nobody can say.
  const scorerName = (g, name) => (!g || g.own ? '' : g.by === 'captain' ? name : found(g.by) ? found(g.by).n : '');
  // The goals, only when they add up to the score.
  const told = (facts, score) => (mine(facts).length === score[0] ? mine(facts) : null);
  // The goal that decided it: none in a defeat, a shootout or a story that does not add up.
  function decisive(facts, r) {
    const goals = !r.pens && wonBy(r) && told(facts, r.score);
    const g = goals && goals[r.score[1]];
    return g && !g.own && (g.by === 'captain' || found(g.by)) ? g.by : '';
  }
  const scorersOf = (facts, ctx) => Array.from(new Set(mine(facts).map((g) => scorerName(g, captainName(ctx))).filter(Boolean)));

  // One true line for the sticker.
  function memoryOf(e, ctx, r, facts) {
    const them = BY[e].foe === 'rival' ? ctx.rivalOrigin.name : opponent(ctx, BY[e].foe).name;
    const s = r.score;
    if (r.pens) return (wonBy(r) ? 'You beat ' : 'You lost to ') + them + ' ' + r.pens[0] + '-' + r.pens[1] + ' on penalties, after ' + s[0] + '-' + s[1] + '.';
    if (!wonBy(r)) return them + ' took this one, ' + s[1] + ' to ' + s[0] + '.';
    const head = 'You beat ' + them + ' ' + s[0] + ' to ' + s[1] + '.';
    const g = told(facts, s);
    const name = captainName(ctx);
    if (e === 'salto' || e === 'derbi') {
      const by = decisive(facts, r);
      const who = by ? scorerName({ by }, name) : '';
      return who ? head + ' ' + who + ' got the winner.' : head;
    }
    if (!g || !g.every((q) => scorerName(q, name))) return head;
    const names = scorersOf(facts, ctx);
    return head + (names.length === 1 ? ' ' + names[0] + ' scored ' + (s[0] === 1 ? 'the goal.' : 'them all.') : ' ' + (['', '', 'Two', 'Three', 'Four'][names.length] || names.length) + ' of yours scored.');
  }

  // Which of the event's stars this match was good for.
  function judge(e, won, facts, r) {
    const goals = mine(facts).filter((g) => !g.own);
    const seq = facts.seq || {};
    const test = {
      win: () => won,
      assist: () => goals.some((g) => !!g.assist),
      two: () => new Set(goals.map((g) => g.by).filter(Boolean)).size >= 2,
      beat: () => facts.tactic_beaten >= 1,
      clean: () => facts.conceded === 0 && r.score[1] === 0,
      cross: () => goals.some((g) => g.cross === true),
      def: () => goals.some((g) => g.def === true),
      keep: () => facts.kept >= FS.VenezuelaTrack.KEEPS,
      quick: () => goals.some((g) => g.quick === true),
      cut: () => seq.cut >= 1,
      trio: () => goals.some((g) => g.trio === true),
      switch: () => goals.some((g) => g.switch === true),
      chip: () => goals.some((g) => g.chip === true),
    };
    // The stops not built yet: their watcher will have to say which.
    return BY[e].stars.map((t) => !!(test[t.id] ? test[t.id]() : facts.got && facts.got[t.id] === true));
  }

  // ---------------------------------------------------------------- one trip
  // T: { short, ids, key, fresh, readKey(o), needs(s, e, done), tactic(s), next(s, done), stage(s, done), act }
  function trip(T) {
    const IDS = T.ids;
    const MAX = 3 * IDS.length;
    const numberOf = (e) => IDS.indexOf(e) + 1;

    const fresh = () => Object.assign({ v: 1 }, T.short ? { short: true } : null, { last: '', played: 0, events: {}, [T.key]: T.fresh(), meeting: null, lost: 0, photo: null, claimed: [] });
    const STATE = Object.keys(fresh());

    // Behind you. The final only counts once it is won.
    const done = (s, e) => has(s.events, e) && (e !== 'salto' || s.events.salto.won > 0);
    const cleared = (s) => done(s, 'salto');
    const open = (s, e) => IDS.includes(e) && T.needs(s, e, done);
    const starsOf = (s) => ({ got: sum(Object.keys(s.events).map((e) => s.events[e].stars.filter(Boolean).length)), max: MAX });
    const winsOf = (s) => sum(Object.keys(s.events).map((e) => s.events[e].won));
    const earned = (s) => (cleared(s) ? [TROPHY.key] : []);

    function readEvents(o) {
      if (!obj(o.events) || !Object.keys(o.events).every((e) => IDS.includes(e))) return null;
      const out = {};
      for (const e of IDS) {
        if (!has(o.events, e)) continue;
        const q = o.events[e];
        if (!shaped(q, ['played', 'won', 'best', 'stars', 'memory']) || !int(q.played, 1, 1e6) || !int(q.won, 0, q.played)) return null;
        if (!shaped(q.best, ['score', 'pens']) || !decided(q.best.score, q.best.pens) || wonBy(q.best) !== q.won > 0) return null;
        const t = q.stars;
        if (!Array.isArray(t) || t.length !== 3 || !t.every((b) => typeof b === 'boolean') || t[0] !== q.won > 0) return null;
        if (typeof q.memory !== 'string' || !q.memory || q.memory.length > 90) return null;
        out[e] = { played: q.played, won: q.won, best: result(q.best), stars: t.slice(), memory: q.memory };
      }
      return out;
    }

    function readPhoto(p) {
      if (!shaped(p, ['gk', 'out', 'captain', 'score', 'pens', 'scorer']) || !isKeeper(p.gk)) return null;
      if (!Array.isArray(p.out) || p.out.length !== 2 || !p.out.every(isOut) || p.out[0] === p.out[1]) return null;
      const captain = L.clean(p.captain);
      if (!captain || !decided(p.score, p.pens) || !wonBy(p) || !(p.scorer === '' || p.scorer === 'captain' || found(p.scorer))) return null;
      return { gk: p.gk, out: p.out.slice(), captain, score: p.score.slice(), pens: p.pens && p.pens.slice(), scorer: p.scorer };
    }

    // A good state back as a fresh object, or null.
    function read(o) {
      if (!shaped(o, STATE) || o.v !== 1 || (T.short && o.short !== true)) return null;
      if (typeof o.last !== 'string' || o.last.length > 60 || !int(o.played, 0, 1e9) || !int(o.lost, 0, 1e6)) return null;
      const events = readEvents(o);
      if (!events || o.played !== sum(Object.keys(events).map((e) => events[e].played))) return null;
      const s = Object.assign(fresh(), { last: o.last, played: o.played, events, lost: o.lost });
      s[T.key] = T.readKey(o[T.key]);
      if (s[T.key] === null || !Object.keys(events).every((e) => open(s, e))) return null;
      if (T.extra && !T.extra(s, done)) return null;

      // The one story derby, exactly once, and only if it was played.
      const m = o.meeting;
      if (!!m !== has(events, 'derbi')) return null;
      if (m) {
        if (!shaped(m, ['won', 'score', 'pens']) || !decided(m.score, m.pens) || m.won !== wonBy(m) || (m.won && !events.derbi.won)) return null;
        s.meeting = record(m);
      }

      const f = events.salto;
      if (!f ? o.lost !== 0 : f.won ? o.lost > f.played - f.won : o.lost !== f.played) return null;
      if (!!o.photo !== cleared(s)) return null;
      if (o.photo) {
        s.photo = readPhoto(o.photo);
        if (!s.photo) return null;
      }
      const due = earned(s);
      if (!Array.isArray(o.claimed) || o.claimed.length !== due.length || !due.every((k) => o.claimed.includes(k))) return null;
      s.claimed = due;
      return s;
    }

    // ---- what is said
    const meetingsOf = (ctx) => list(ctx.meetings).filter(Boolean).map(record);
    // Only the career's own count.
    const recordOf = (ctx) => {
      if (ctx.record) return { w: ctx.record.w, l: ctx.record.l };
      const all = meetingsOf(ctx);
      return { w: all.filter((r) => r.won).length, l: all.filter((r) => !r.won).length };
    };
    // Info for FS.VenezuelaCast, from the state as it is before the match talked about.
    function info(s, ctx, o) {
      const all = meetingsOf(ctx);
      return Object.assign({
        home: ctx.origin.id, you: ctx.origin.name, crew: ctx.origin.crew, rival: ctx.rivalOrigin.name,
        captain: captainName(ctx), rivalCaptain: ctx.rival.captain.n, record: recordOf(ctx), last: all[all.length - 1] || null,
        tactic: T.tactic(s) || '', done: IDS.filter((e) => done(s, e)),
        lost: cleared(s) ? 0 : s.lost, coach: !cleared(s) && s.lost > 0, cleared: cleared(s), stars: starsOf(s).got, max: MAX,
      }, o);
    }
    const scene = (e, when, about) => list(FS.VenezuelaCast.scene(e, when, about)).map((q) => ({ who: q.who, text: q.text }));

    // ---- the screens
    // Where the sticker for a stop or an event is.
    function sticker(s, id) {
      const q = BY[id];
      const slot = (state, e, text) => ({ id, e, state, title: q.title, text: text || '' });
      if (has(s.events, id) && done(s, id)) return slot('got', id, s.events[id].memory);
      if (!REGIONS.includes(id)) return slot('empty', id);
      const taken = T.tactic(s) === id;
      if (!taken) return slot('empty', id);
      const d = s.events.derbi;
      const beaten = !!d && (d.stars[0] || d.stars[1]);
      return slot(beaten ? 'flipped' : 'taken', id, beaten ? 'Upside down, so they know.' : 'On your rival’s bag.');
    }
    const stickers = (s) => IDS.map((id) => sticker(s, id));

    function posts(s) {
      const taken = T.tactic(s);
      return REGIONS.filter((e) => IDS.includes(e)).map((e) => {
        const t = TACTICS[e];
        const went = done(s, e);
        return { e, place: t.place, title: t.name, icon: t.icon, line: t.card, learn: t.weak, state: went ? 'picked' : taken === e ? 'taken' : 'open', tactic: tacticCard(e) };
      });
    }

    function view(state, ctx) {
      const s = read(state);
      if (!s) return null;
      const over = cleared(s);
      const stage = T.stage(s, done);
      const all = meetingsOf(ctx);
      const last = all[all.length - 1];
      const captain = () => legendFace(ctx, 'you', 'captain', ctx.you.captain, '');
      const you = captain();
      const about = info(s, ctx);
      const taken = T.tactic(s);
      const next = T.next(s, done);
      const events = IDS.map((e, i) => {
        const q = BY[e];
        const got = s.events[e];
        const behind = done(s, e);
        // The regional stops are never the next one: they are open, to choose from or to come back to.
        const free = !behind && open(s, e) && REGIONS.includes(e);
        const ready = !behind && !free && open(s, e) && e === next;
        const retry = !behind && e === 'salto' && s.lost > 0;
        const then = info(s, ctx, { replay: behind });
        return {
          e, n: i + 1, place: q.place, title: q.title, icon: q.icon, court: q.venue, state: behind ? 'done' : ready ? 'next' : free ? 'open' : 'locked',
          won: behind && got.won > 0, best: behind ? result(got.best) : null,
          stars: q.stars.map((t, k) => ({ id: t.id, text: t.text, got: !!got && got.stars[k] })),
          foe: foeCard(ctx, q.foe, q.kind, i + 1), blurb: FS.VenezuelaCast.blurb(e, then), twist: q.twist, reward: q.reward,
          retry, coach: retry, help: retry ? HELP : '',
          scene: scene(e, 'before', then), tactic: e === 'derbi' && taken ? tacticCard(taken) : null, memory: behind ? got.memory : '',
        };
      });
      const stars = starsOf(s);
      let champion = null;
      if (over) {
        const p = s.photo;
        const then = legendFace(ctx, 'you', 'captain', p.captain, ''); // as they were that dawn
        const star = starFace(ctx, 'you');
        champion = {
          lines: scene('salto', 'champion', about),
          photo: {
            team: [star(p.gk), then].concat(p.out.map(star)), kit: kit(ctx.origin.kit), origin: Object.assign({}, ctx.origin, { kit: kit(ctx.origin.kit) }),
            foe: FS.VenezuelaCast.PEOPLE.valeria.crew, score: p.score.slice(), pens: p.pens && p.pens.slice(),
            scorer: p.scorer === 'captain' ? p.captain.n : found(p.scorer) ? found(p.scorer).n : null,
          },
          played: s.played, won: winsOf(s), record: recordOf(ctx), stars: Object.assign({}, stars),
        };
      }
      const played = Object.keys(s.events).length;
      return {
        id: 'ven', name: 'FALTA UNA', short: T.short, saved: ctx.saved !== false, stage, at: IDS.filter((e) => done(s, e)).length,
        you: { origin: Object.assign({}, ctx.origin, { kit: kit(ctx.origin.kit) }), captain: you, team: [starFace(ctx, 'you')(ctx.you.gk), you].concat(ctx.you.out.map(starFace(ctx, 'you'))) },
        rival: {
          origin: Object.assign({}, ctx.rivalOrigin, { kit: kit(ctx.rivalOrigin.kit) }), captain: legendFace(ctx, 'rival', 'rival', ctx.rival.captain, 'YOUR RIVAL'),
          record: recordOf(ctx), last: last ? record(last) : null, line: FS.VenezuelaCast.rivalLine(about), duo: null,
        },
        status: (over ? 'Champion · ' : '') + played + '/' + IDS.length + ' events played · ' + stars.got + '/' + MAX + ' stars',
        talk: FS.VenezuelaCast.talk(about).map((q) => ({ who: q.who, text: q.text })),
        events, posts: posts(s), letter: { from: '8', text: FS.VenezuelaCast.letter(about) }, stickers: stickers(s), stars,
        trophies: over ? [{ id: TROPHY.id, name: TROPHY.name, icon: TROPHY.icon, text: TROPHY.text }] : [],
        champion,
      };
    }

    // ---- a match
    // o: { e }. Without it, the next one. Does not ask whether the match is built.
    function planFor(state, ctx, attempt, o) {
      const s = read(state);
      if (!s || typeof attempt !== 'string' || !attempt) return null;
      const e = o && o.e !== undefined ? o.e : T.next(s, done);
      if (!open(s, e)) return null;
      const q = BY[e];
      const replay = done(s, e);
      // A coached try after a defeat in the final: slower, gentler, the same prize.
      const coach = e === 'salto' && !replay && s.lost > 0;
      const other = opponent(ctx, q.foe);
      const me = ctx.origin;
      const out = {
        v: 2, attempt, chapter: 'ven', fixture: e, n: numberOf(e), title: q.title, kind: q.kind, replay, venue: q.venue,
        difficulty: coach ? 'easy' : q.difficulty, duration: q.duration, items: q.items && q.items.slice(), ending: 'pens', fight: null, start: null,
        e, leg: '', foe: q.foe,
        rules: { ven: { kind: e, tactic: e === 'derbi' ? T.tactic(s) : null, coach, stars: q.stars.map((t) => ({ id: t.id, text: t.text })) } },
        sides: [
          { name: me.name, short: me.short, full: me.crew, kit: kit(me.kit), captain: L.clean(ctx.you.captain), gk: ctx.you.gk, out: ctx.you.out.slice() },
          { name: other.name, short: other.short, full: other.full, kit: other.kit, captain: other.captain, gk: other.gk, out: other.out },
        ],
      };
      // The rival's training comes with them. Yours is the engine's to add.
      if (q.foe === 'rival' && ctx.rival.up) out.sides[1].up = JSON.parse(JSON.stringify(ctx.rival.up));
      return out;
    }

    function plan(state, ctx, attempt, o) {
      const p = planFor(state, ctx, attempt, o);
      return p && BY[p.e].built ? p : null;
    }

    // ---- full time
    function finish(state, ctx, p, r, facts) {
      const s = read(state);
      if (!s || !obj(p) || p.chapter !== 'ven' || !obj(r) || !obj(facts)) return null;
      if (typeof r.attempt !== 'string' || !r.attempt || r.attempt !== p.attempt || facts.attempt !== r.attempt || r.attempt === s.last || r.attempt.length > 60) return null;
      const pens = r.pens === undefined ? null : r.pens;
      if ((r.winner !== 0 && r.winner !== 1) || !decided(r.score, pens) || (pens || r.score)[r.winner] < (pens || r.score)[1 - r.winner]) return null;
      // The plan has to be one this state could still be waiting on.
      const e = p.e;
      const replay = p.replay === true;
      const rules = (p.rules && p.rules.ven) || {};
      if (!open(s, e) || replay !== done(s, e) || (e === 'derbi' && rules.tactic !== T.tactic(s))) return null;

      const won = r.winner === 0;
      const match = { won, score: r.score.slice(), pens: pens && pens.slice() };
      const i = IDS.indexOf(e);
      const foe = foeCard(ctx, BY[e].foe, BY[e].kind, i + 1);
      const memory = memoryOf(e, ctx, match, facts);
      const lost = e === 'salto' && !replay && !won ? s.lost + 1 : s.lost;

      const q = s.events[e] || { played: 0, won: 0, best: null, stars: [false, false, false], memory: '' };
      const had = q.stars.slice();
      const now = judge(e, won, facts, match);
      q.played++;
      if (won) q.won++;
      // The sticker's line stays with the best of them.
      if (!q.best || better(match, q.best)) {
        q.best = result(match);
        q.memory = memory;
      }
      q.stars = had.map((v, k) => v || now[k]);

      s.events[e] = q;
      s.played++;
      s.last = r.attempt;
      s.lost = lost;
      if (!replay) {
        if (T.after) T.after(s, e);
        if (e === 'derbi') s.meeting = record(match);
        if (e === 'salto' && won) {
          const side = p.sides[0];
          s.photo = { gk: side.gk, out: side.out.slice(), captain: L.clean(side.captain), score: match.score.slice(), pens: match.pens && match.pens.slice(), scorer: decisive(facts, match) };
        }
      }

      const grants = [];
      const rewards = [];
      for (const key of earned(s)) {
        if (s.claimed.includes(key)) continue;
        s.claimed.push(key);
        grants.push({ key, kind: 'trophy', id: TROPHY.id, name: TROPHY.name, icon: TROPHY.icon, text: TROPHY.text });
        rewards.push({ key, kind: 'trophy', name: TROPHY.name, icon: TROPHY.icon, text: TROPHY.text });
        // Its own key, so nobody who skips repeated keys drops the XP.
        grants.push({ key: key + ':xp', kind: 'xp', who: 'four', amount: TROPHY_XP });
        rewards.push({ key: key + ':xp', kind: 'xp', name: '+' + TROPHY_XP + ' XP', icon: '⭐', text: 'For everyone who played' });
      }

      const scorer = decisive(facts, match);
      const about = info(s, ctx, {
        won, score: match.score.slice(), pens: match.pens && match.pens.slice(), replay, lost, coach: rules.coach === true,
        scorers: scorersOf(facts, ctx), scorer: scorerName(scorer ? { by: scorer } : null, captainName(ctx)),
        beaten: facts.tactic_beaten || 0, clean: facts.conceded === 0, cut: (facts.seq && facts.seq.cut) || 0,
        trio: mine(facts).some((g) => g.trio === true), cross: mine(facts).some((g) => g.cross === true),
        kept: facts.kept || 0, quick: mine(facts).some((g) => g.quick === true),
        switched: mine(facts).some((g) => g.switch === true), chip: mine(facts).some((g) => g.chip === true),
      });
      const moved = !replay && done(s, e);
      const t = e === 'derbi' ? TACTICS[rules.tactic] : null;
      const at = sticker(s, e);
      const outcome = {
        attempt: r.attempt, e, n: i + 1, replay, won, score: match.score.slice(), pens: match.pens && match.pens.slice(),
        stars: BY[e].stars.map((x, k) => ({ id: x.id, text: x.text, had: had[k], got: q.stars[k] })),
        lines: scene(e, 'after', about), foe, rewards,
        meeting: !replay && e === 'derbi',
        moved, next: moved && T.to(s, e) ? T.to(s, e) : 'map',
        sticker: { id: e, e, state: at.state, title: at.title, text: memory }, memory,
        tactic: t ? { id: t.id, name: t.name, beaten: facts.tactic_beaten || 0 } : null, coach: rules.coach === true,
      };
      return { state: s, outcome, grants };
    }

    function act(state, ctx, a) {
      const s = read(state);
      if (!s || !obj(a) || !T.act || !T.act(s, a, done)) return null;
      return { state: s, grants: [], passed: [] };
    }

    return {
      id: 'ven', v: 1, n: 5, name: 'FALTA UNA', city: 'Caracas', venue: 'ccs', after: 'par',
      ui: () => FS.VenezuelaView,
      SCREENS: T.screens,
      ACTS: T.acts,
      EVENTS: IDS.map((e) => BY[e]),
      fresh,
      read,
      view,
      plan,
      planFor,
      dress(m, p) {
        // Watching first, so the watcher sees what the rules do.
        if (FS.VenezuelaTrack) FS.VenezuelaTrack.watch(m, p);
        if (FS.VenezuelaRules) FS.VenezuelaRules.apply(m, p);
        if (FS.VenezuelaHud) m.paint = FS.VenezuelaHud;
        return m;
      },
      report: (m) => (FS.VenezuelaTrack ? FS.VenezuelaTrack.facts(m) : null),
      finish,
      act,
      stars: (state) => {
        const s = read(state);
        return s ? starsOf(s) : { got: 0, max: MAX };
      },
      // The story: the final won. Every sticker and star is another matter (collected).
      cleared: (state) => {
        const s = read(state);
        return !!s && cleared(s);
      },
      collected: (state) => {
        const s = read(state);
        return !!s && IDS.every((e) => has(s.events, e)) && starsOf(s).got === MAX;
      },
      // Where the player stands, for the career's own screens.
      summary: (state) => {
        const s = read(state);
        const over = !!s && cleared(s);
        const next = s && !over ? T.next(s, done) : '';
        return {
          played: s ? s.played : 0, won: s ? winsOf(s) : 0, done: s ? IDS.filter((e) => done(s, e)).length : 0, of: IDS.length,
          next: s && !over ? (next ? BY[next].title : 'THE POSTCARDS') : '',
          finale: over ? { label: 'REPLAY LA CASCADA', e: 'salto', leg: '' } : null,
        };
      },
    };
  }

  // ---------------------------------------------------------------- the full trip
  // route: the first two regional stops finished, in order. The third is your rival's.
  const NEEDS = { foto: null, derbi: 'foto', pase: 'derbi', salto: 'pase' };
  const FULL = {
    short: false,
    ids: EVENTS.map((q) => q.e),
    screens: [],
    acts: [],
    key: 'route',
    fresh: () => [],
    readKey: (a) => (Array.isArray(a) && a.length <= 2 && a.every((e) => REGIONS.includes(e)) && new Set(a).size === a.length ? a.slice() : null),
    needs(s, e, done) {
      if (e === 'patio') return true;
      if (REGIONS.includes(e)) return done(s, 'patio') && (s.route.length < 2 || s.route.includes(e) || done(s, 'derbi'));
      if (e === 'foto') return s.route.length === 2;
      return done(s, NEEDS[e]);
    },
    // What a state must also say: a stop in the route was played, and no other one before the derby.
    extra: (s, done) => s.route.every((e) => done(s, e)) && REGIONS.every((e) => !done(s, e) || s.route.includes(e) || (s.route.length === 2 && done(s, 'derbi'))),
    tactic: (s) => (s.route.length === 2 ? REGIONS.find((e) => !s.route.includes(e)) : null),
    next(s, done) {
      if (done(s, 'salto')) return '';
      if (!done(s, 'patio')) return 'patio';
      if (s.route.length < 2) return REGIONS.find((e) => !done(s, e));
      return ['foto', 'derbi', 'pase', 'salto'].find((e) => !done(s, e));
    },
    stage: (s, done) => (done(s, 'salto') ? 'cleared' : done(s, 'patio') && s.route.length < 2 ? 'post' : 'match'),
    after(s, e) {
      if (REGIONS.includes(e) && s.route.length < 2 && !s.route.includes(e)) s.route.push(e);
    },
    to: (s, e) => (e === 'salto' ? 'champion' : 'map'),
  };

  const V = trip(FULL);
  V.trip = trip;
  V.FULL = FULL;
  V.TACTICS = TACTICS;
  V.REGIONS = REGIONS.slice();
  FS.Venezuela = V;
})();
