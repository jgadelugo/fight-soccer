'use strict';
// One sample of each shape in docs/legends/paris.md, for the checks and for
// building the screens before the rules exist. Not a check itself.
//   const fx = require('./paris-fixture.js')(FS);
//   fx.ctx('barcelona')  fx.plan('train')  fx.vm('mid')  fx.outcome('train', true)
(function (make) {
  if (typeof module !== 'undefined' && module.exports) module.exports = make;
  else window.ParisFixture = make; // the preview page can show screens from it too
})(function (FS) {
  const L = FS.Legends;
  const C = FS.Career;
  const Cast = FS.ParisCast;
  const HOMES = Object.keys(C.ORIGINS);
  const star = (id) => FS.STARS.find((s) => s.id === id);
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const kitOf = (who) => Object.assign({}, Cast.PEOPLE[who].kit);
  const originOf = (id) => {
    const o = C.ORIGINS[id];
    return { id: o.id, name: o.name, kind: o.kind, short: o.short, crew: o.crew, kit: Object.assign({}, o.kit) };
  };
  const MINE = L.clean({ n: 'Zurda', num: 77, pos: 'def', look: { skin: 3, hair: 'bun', hc: '#ff2bd6', acc: 'shades', ac: '#111111' }, stats: { spd: 88, sho: 84, pas: 84, skl: 84, str: 80 }, perk: 'quick', power: { act: 'blast', fx: 'push', size: 2, cost: 'none', name: 'HAIRSPRAY', shout: 'PSSSHT!', color: '#ff7ad9', icon: '💇', by: 'You' } });

  // What chemistry says of a crew (docs/legends/chemistry.md). duos, rival: ids of the
  // ones that play. x: the bond of every pair in it.
  const PAIRS = { engines: [['captain', 'chipi'], ['bala', 'captain']], magic: [['captain', 'tarzan'], ['captain', 'oscar']], force: [['chipi', 'tarzan'], ['bala', 'oscar']], wall: [['loco', 'tarzan'], ['dibu', 'oscar']] };
  function chem(duos, rival, x) {
    const n = x === undefined ? 70 : x;
    const tier = [150, 65, 20].reduce((t, at, i) => t || (n >= at ? 3 - i : 0), 0);
    const side = (ids, i) => ({
      duos: (ids || []).map((id) => ({ id, a: PAIRS[id][i][0], b: PAIRS[id][i][1], tier: tier || 1 })),
      pairs: Object.keys(PAIRS).map((id) => PAIRS[id][i]).map(([a, b]) => ({ key: a + '|' + b, a, b, x: n, tier, games: 9, wins: 5, fired: 0, duo: null, open: [] })),
    });
    return { v: 1, you: side(duos, 0), rival: side(rival, 1) };
  }

  // home: an origin, or 'mine' for one the player made up, with the longest names there can be.
  // o.custom: a captain made in the creator. o.big: a large collection. o.new: no history at all. o.top: the rival leads
  function ctx(home, o) {
    o = o || {};
    const real = home === 'mine' ? 'milan' : home || 'barcelona';
    const me = originOf(real);
    const them = originOf(C.ORIGINS[real].rivalOrigin);
    if (home === 'mine') {
      Object.assign(me, { id: 'custom', name: 'WWWWWWWWWWWW', crew: 'WWWWWWWWWWWWWWWWWW', short: 'WWW' });
      Object.assign(them, { id: 'customrival', name: 'MMMMMMMMMMMM', crew: 'MMMMMMMMMMMMMMMMMM', short: 'MMM' });
    }
    const [mine, rival] = C.pairOf(home === 'mine' ? {} : real);
    const captain = o.custom ? MINE : C.ready(mine);
    const bench = o.big ? ['becks', 'capitano', 'juancho', 'rei', 'diez', 'kyky', 'magic', 'migue'] : ['becks', 'rei'];
    const won = !o.top;
    return {
      origin: me, rivalOrigin: them,
      you: { captain: copy(captain), name: captain.n, gk: 'loco', out: ['tarzan', 'chipi'], bench, boost: { captain: 6, loco: 5, tarzan: 6, chipi: 4 }, owned: ['loco', 'tarzan', 'chipi'].concat(bench) },
      rival: { id: rival, captain: C.ready(rival), gk: 'dibu', out: ['bala', 'oscar'], boost: { captain: 4, dibu: 4, bala: 4, oscar: 3 }, up: {}, signings: ['oscar'] },
      meetings: o.new ? [] : [
        { chapter: 'rio', n: 1, won: false, score: [1, 2], pens: null }, { chapter: 'rio', n: 4, won, score: [1, 1], pens: won ? [3, 2] : [2, 3] },
        { chapter: 'bue', n: 4, won: false, score: [0, 1], pens: null }, { chapter: 'bue', n: 7, won, score: won ? [3, 1] : [1, 3], pens: null },
      ],
      signing: o.new ? null : { you: 'chipi', rival: 'oscar' }, claimed: ['bue:cup:trophy', 'bue:moo:power', 'bue:moo:title', 'bue:friend:nina'],
      saved: true, random: o.random || Math.random,
    };
  }

  const E = [
    ['train', 'THE LAST TRAIN', '🚇', 'lulu', 'local', 'FANTÔME'], ['critic', 'EVERYBODY’S A CRITIC', '🧐', 'bof', 'local', 'PLACE DU BOF'],
    ['rush', 'RUSH HOUR', '🛵', 'odile', 'local', 'CORRESPONDANCE'], ['roof', 'LIGHTS OUT', '🔦', 'projo', 'local', 'LES TOITS'],
    ['guests', 'THE GUEST LIST', '🎟️', 'rival', 'rival', 'TAPIS ROUGE'], ['duo', 'TABLE FOR TWO', '🎭', 'dede', 'local', 'DEUX PAR DEUX'],
    ['night', 'THE SLEEPLESS NIGHT', '🌙', 'ourlet', 'cup', 'NUIT BLANCHE'], ['pigeon', 'LADY PIGEON', '🕊️', 'pigeon', 'boss', 'LA TOUR'],
  ];
  const STARS = {
    train: ['Win the match', 'Reach CHIC', 'Give the crowd what it wants'], critic: ['Win the match', 'Score a trick goal', 'Get an 8 for a goal and watch him faint'],
    rush: ['Win the match', 'Beat a rushing courier with a skill move', 'Let in one goal at most'], roof: ['Win the match', 'Score from inside the spotlight', 'Earn an ovation'],
    guests: ['Win the match', 'Finish with more style than your rival', 'Show seven different moves'], duo: ['Win the match', 'Score two goals with an assist', 'Score within 5 seconds of three passes in a row'],
    night: ['Win two of the three shows', 'Win all three shows', 'Score during an ovation'], pigeon: ['Win the match', 'Win over the flock: nobody of yours is pecked', 'Score with the Chicken Ball'],
  };
  const LEGS = ['chef', 'mime', 'ourlet'];
  const SHOWS = { chef: ['BUTTERFINGERS', '🧈', 'The pitch is buttered. Nobody can turn.'], mime: ['THE FOURTH WALL', '🤍', 'He builds a wall you cannot see. Chip it.'], ourlet: ['FINAL FITTING', '🪡', 'Nothing twice. A repeated move is worth nothing.'] };
  const HARD = { rush: 'normal', roof: 'normal', guests: 'normal', pigeon: 'normal' };
  const RULES = {
    train: { coach: true }, critic: { critic: true }, rush: { rush: { every: 20, warn: 2, secs: 4.5 } }, roof: { spot: { r: 125 } }, guests: {}, duo: { duo: true },
    chef: { butter: true }, mime: { wall: { every: 14, warn: 1.2, secs: 6 } }, ourlet: { strict: true }, pigeon: { boss: { every: 13, warn: 1.8, r: 100, peck: 1.5, mob: 3, last: 30 } },
  };
  const ITEMS = { rush: ['turbo', 'shield', 'banana'], chef: ['banana', 'playa', 'turbo'], mime: ['shield', 'gol'], pigeon: ['gallina'] };

  // o: { leg, attempt, ctx, look, gain, start, wants, difficulty }
  function plan(e, o) {
    o = o || {};
    const c = o.ctx || ctx();
    const n = E.findIndex((q) => q[0] === e) + 1;
    const leg = e === 'night' ? o.leg || 'chef' : '';
    const what = leg || e;
    const who = leg || E[n - 1][3];
    const O = c.rivalOrigin;
    const t = who === 'rival' ? null : Cast.squad(who, { you: c.you, rival: c.rival });
    const l = who === 'rival' ? L.clean(c.rival.captain) : Cast.legend(who);
    const P = Cast.PEOPLE[who];
    return {
      v: 2, attempt: o.attempt || 'p' + n, chapter: 'par', fixture: e + (leg && '-' + leg), n, title: E[n - 1][1], kind: E[n - 1][4], replay: false, venue: 'par',
      difficulty: o.difficulty || (leg === 'ourlet' ? 'normal' : HARD[e] || 'easy'), duration: leg ? 60 : e === 'guests' || e === 'pigeon' ? 120 : 90,
      items: ITEMS[what] ? ITEMS[what].slice() : null, ending: 'pens', start: null, fight: null, e, leg, foe: who,
      rules: Object.assign({
        flair: { gain: o.gain || 1, start: o.start || [0, 0], both: ['roof', 'guests', 'ourlet', 'pigeon'].includes(what), look: o.look || '', wants: o.wants || (n < 3 ? 1 : n < 6 ? 2 : 3), stale: leg === 'ourlet' ? [1, 0] : [1, 0.5, 0.25, 0], pairs: [['captain', 'chipi']] },
      }, copy(RULES[what])),
      sides: [
        { name: c.origin.name, short: c.origin.short, full: c.origin.crew, kit: c.origin.kit, captain: L.clean(c.you.captain), gk: c.you.gk, out: c.you.out.slice() },
        who === 'rival'
          ? { name: O.name, short: O.short, full: O.crew, kit: O.kit, captain: l, gk: c.rival.gk, out: c.rival.out.slice() }
          : { name: P.n, short: P.short, full: P.crew, kit: kitOf(who), captain: l, gk: t.gk, out: t.out },
      ],
    };
  }

  // ---------------------------------------------------------------- the screens
  function face(id) {
    const s = star(id);
    return { id, n: s.n, num: s.num, pos: s.pos, legend: false, star: s, ovr: s.ovr, stats: Object.assign({}, s.stats), special: { name: s.sig.name, tip: s.sig.tip, icon: '★' }, perk: s.perkT, nick: '' };
  }
  function lface(id, l, nick) {
    const s = L.star(l);
    return { id, n: s.n, num: s.num, pos: s.pos, legend: true, star: s, ovr: s.ovr, stats: Object.assign({}, s.stats), special: { name: s.sig.name, tip: s.sig.tip, icon: l.power.icon }, perk: s.perkT, nick: nick || '' };
  }
  function foe(who, c) {
    if (who === 'rival') {
      const f = lface('rival', c.rival.captain, 'YOUR RIVAL');
      return { id: who, name: c.rivalOrigin.name, nick: 'YOUR RIVAL', kit: c.rivalOrigin.kit, captain: f, team: [face(c.rival.gk), f].concat(c.rival.out.map(face)), bio: 'Followed you from Buenos Aires and packed a better jacket.', style: 'Knows how you play. Wrote it down' };
    }
    const P = Cast.PEOPLE[who];
    const f = lface(who, Cast.legend(who), P.nick);
    const t = Cast.squad(who, { you: c.you, rival: c.rival });
    return { id: who, name: P.n, nick: P.nick, kit: kitOf(who), captain: f, team: [face(t.gk), f].concat(t.out.map(face)), bio: P.bio, style: P.style };
  }
  const pow = (w) => ({ name: w.name, icon: w.icon, color: w.color, text: L.describe(w), shout: w.shout, power: w });
  function atelier(c, open, sewn) {
    const cloth = (id, from, w) => ({ id, from, pow: pow(L.cleanPower(w)), cuts: FS.Forge.fuse(w, Cast.THREAD, 'Mme Ourlet').map((q, i) => Object.assign(pow(q), { drop: i * 6 })) });
    const cloths = [cloth('bell', 'Big Moo', Cast.BELL), cloth('own', c.you.name, c.you.captain.power), cloth('rival', c.rival.captain.n, c.rival.captain.power)];
    return { open, lines: Cast.scene('', sewn ? 'sewn' : 'atelier', { power: 'COWBELL TRAIN' }), thread: pow(L.cleanPower(Cast.THREAD)), cloths, sewn: sewn ? cloths[0].cuts[0] : null, cloth: sewn ? 'bell' : '', wear: !!sewn };
  }
  const R = (won, a, b, pens) => ({ won, score: [a, b], pens: pens || null });
  const BEST = [R(true, 2, 1), R(false, 1, 3), R(true, 3, 1), R(false, 1, 1, [2, 3]), R(true, 1, 0), R(true, 2, 0), R(true, 4, 3), R(true, 2, 1)];
  const TWIST = ['Style counts. Try things', 'He marks every goal out of ten', 'Every train makes them faster', 'One spotlight. Flair counts double in it', 'The crowd remembers who won last time', 'Three passes and somebody is IN TUNE', 'Three shows, three rules, one night', 'The flock lands where you stand'];
  const REWARD = ['Choose your look', '', '', '', 'THE GUEST LIST', '', 'A new power, and the atelier', 'CITY OF LIGHTS'];
  const TROPHY = { pass: ['THE GUEST LIST', '🎟️', 'Your name is on it. Spelled wrong, but on it.'], hanger: ['THE GOLDEN HANGER', '🏆', 'Two shows out of three. Holds one coat.'], title: ['CITY OF LIGHTS', '🗼', 'They left them on for you.'], tower: ['THE TOWER, LIT', '✨', 'All 24. You can see it from the ghost station.'] };
  const trophy = (id) => ({ id, name: TROPHY[id][0], icon: TROPHY[id][1], text: TROPHY[id][2] });

  function night(c, n) {
    const got = [R(true, 1, 0), R(false, 0, 2), R(true, 2, 1)];
    const r = LEGS.map((id, i) => (i < n ? got[i] : null));
    const wins = r.filter((q) => q && q.won).length;
    return { leg: LEGS[n] || '', won: wins >= 2, over: n === 3, wins, shows: LEGS.map((id, i) => ({ id, title: SHOWS[id][0], icon: SHOWS[id][1], rule: SHOWS[id][2], foe: foe(id, c), r: r[i] })) };
  }
  const LOOKS = [['feet', 'THE MAGICIAN', '🎩', 'Skill moves are worth half as much again'], ['boot', 'THE THUNDER', '⚡', 'Shots, chips, volleys and specials are worth half as much again'], ['heart', 'THE MAESTRO', '🎼', 'Passes and assists are worth half as much again']];

  // name: 'new' (event 1), 'look' (event 2), 'mid' (event 4), 'guests', 'night' (one show played), 'atelier' (before the finale), 'pigeon' (sewn, two lost), 'cleared', 'all' (24 stars)
  function vm(name, home, o) {
    name = name || 'new';
    const c = ctx(home, o);
    const at = { new: 0, look: 1, mid: 3, guests: 4, night: 6, atelier: 7, pigeon: 7, cleared: 8, all: 8 }[name];
    const you = lface('captain', c.you.captain);
    const got = name === 'all' ? [3, 3, 3, 3, 3, 3, 3, 3] : [2, 1, 3, 1, 2, 3, 2, 2];
    const lights = got.slice(0, at).reduce((a, b) => a + b, 0);
    const shows = night(c, at > 6 ? 3 : at === 6 ? 1 : 0);
    const cleared = at === 8;
    const duo = at > 1 ? { a: you, b: face('chipi'), name: o && o.chem ? 'THE MAGICIANS' : '', bond: o && o.chem ? 'PARTNERS IN GRIME' : '', n: 4 } : null;
    const style = { total: at * 90, best: at ? 148 : 0, ovations: Math.max(0, at - 2) };
    const help = name === 'pigeon';
    return {
      id: 'par', name: 'UNDER THE LIGHTS', saved: true, stage: cleared ? 'cleared' : 'match', at,
      you: { origin: c.origin, captain: you, team: [face(c.you.gk), you].concat(c.you.out.map(face)) },
      rival: { origin: c.rivalOrigin, captain: lface('rival', c.rival.captain, 'YOUR RIVAL'), record: { w: 2, l: 2 }, last: R(true, 3, 1), line: 'I am on every guest list. I wrote most of them.', duo: o && o.chem ? { a: 'Oscar', b: '', name: 'THE MAGICIANS', counter: FS.Chemistry.DUOS.magic.counter, star: true } : null },
      events: E.map((q, i) => {
        const done = i < at;
        const who = q[0] === 'night' ? shows.leg || 'ourlet' : q[3];
        return {
          e: q[0], n: i + 1, station: q[5], title: q[1], icon: q[2], state: done ? 'done' : i === at ? 'next' : 'locked', won: done && (i === 6 ? shows.won : BEST[i].won), best: done ? { score: BEST[i].score, pens: BEST[i].pens } : null,
          stars: STARS[q[0]].map((text, k) => ({ text, got: done && k < got[i] })), foe: foe(who, c), blurb: 'One stop down the line. Mind the gap, and the critic.', twist: TWIST[i], reward: REWARD[i], friend: q[3] === 'rival' || q[3] === 'pigeon' ? '' : Cast.PEOPLE[q[3]].n,
          retry: help && i === at, help: help && i === at ? 'Gérard told Lulu where they will land. Worth the croissant' : '',
          scene: [{ who: q[3], text: 'You are late. Good. Everybody interesting is late. Stand there. No, there, in the light.' }, { who: 'lulu', text: 'We are live. Eleven people are watching. One of them is asleep.' }, { who: 'you', text: 'We only came to play.' }],
          legs: i === 6 ? LEGS.slice() : null,
        };
      }),
      stars: { got: lights, max: 24 }, lights, cold: help,
      look: { id: at > 1 ? 'feet' : '', lines: Cast.scene('', 'look', {}), choices: LOOKS.map(([id, n, icon, text]) => ({ id, name: n, icon, text, on: at > 1 && id === 'feet' })) },
      night: shows, atelier: atelier(c, at >= 7, help || cleared), duo, call: o && o.chem ? 'two tricks running' : '', style,
      trophies: [at > 4 && 'pass', at > 6 && 'hanger', cleared && 'title', name === 'all' && 'tower'].filter(Boolean).map(trophy),
      news: { title: 'STRANGERS SEEN HAVING FUN', sub: 'Lulu Minuit has it on tape. Monsieur Bof has seen the tape.' },
      champion: cleared
        ? { news: { title: 'THE LIGHTS ARE ON', sub: 'Lady Pigeon clapped. Once. Experts are studying it.' }, lines: [{ who: 'pigeon', text: 'You may have the night. I keep the mornings. And the bread.' }, { who: 'lulu', text: 'Eleven thousand people watching. One is still asleep.' }, { who: 'gerard', text: 'Coo.' }], played: 13, won: 9, record: { w: 3, l: 2 }, stars: { got: lights, max: 24 }, mvp: you, style, duo }
        : null,
    };
  }

  function outcome(e, won, home, o) {
    e = e || 'train';
    const leg = LEGS.includes(e) ? e : '';
    const v = vm('cleared', home, o);
    const q = v.events.find((x) => x.e === (leg ? 'night' : e));
    const f = leg ? foe(leg, ctx(home, o)) : q.foe;
    const rewards = [];
    if (won && e === 'guests') rewards.push({ kind: 'trophy', name: TROPHY.pass[0], icon: '🎟️', text: TROPHY.pass[2] }, { kind: 'xp', name: '+30 XP', icon: '⭐', text: 'For your captain' });
    if (won && e === 'train') rewards.push({ kind: 'captain', name: 'LULU MINUIT', icon: '🎥', text: 'Can captain your crew now' });
    if (leg === 'ourlet') rewards.push({ kind: 'power', name: 'THE LAST TRAIN', icon: '🚇', text: L.describe(Cast.THREAD) });
    if (won && leg === 'ourlet') rewards.push({ kind: 'trophy', name: TROPHY.hanger[0], icon: '🏆', text: TROPHY.hanger[2] });
    if (won && e === 'pigeon') rewards.push({ kind: 'trophy', name: TROPHY.title[0], icon: '🗼', text: TROPHY.title[2] });
    return {
      attempt: 'p1', e: q.e, n: q.n, leg, replay: false, won: !!won, score: won ? [3, 2] : [1, 3], pens: null,
      stars: STARS[q.e].map((text, k) => ({ text, had: k === 2, got: k === 2 || (!!won && k < 2) })),
      news: won ? { title: 'STRANGERS SEEN HAVING FUN', sub: 'Monsieur Bof was heard to breathe in.' } : { title: 'BOF', sub: 'The full review. He is saving ink.' },
      lines: [{ who: f.id, text: won ? 'I have seen worse. I was in it.' : 'It was very brave. I say that when it was not good.' }, { who: 'lulu', text: 'Back after this power cut.' }], foe: f, rewards,
      meeting: e === 'guests', night: leg ? night(ctx(home, o), LEGS.indexOf(leg) + 1) : null, rank: won ? 3 : 1, style: won ? [148, 60] : [31, 88],
      show: { marks: won ? [7, 9, 10] : [2, 4, 2], moves: won ? [{ id: 'rainbow', name: 'RAINBOW', n: 3 }, { id: 'combo', name: 'THREE PASSES', n: 2 }, { id: 'chip', name: 'CHIP', n: 1 }] : [{ id: 'green', name: 'GREEN SHOT', n: 1 }], best: won ? 9 : 3, up: !!won },
      moved: true, next: e === 'train' ? 'look' : leg ? (leg === 'ourlet' ? 'atelier' : 'night') : e === 'pigeon' && won ? 'champion' : 'map',
    };
  }

  // What FS.Tally would say of a match both crews played as pairs, so that their duos
  // open by the career's own rules. how: 'engines', 'magic' or 'force'.
  const COUNTS = ['goals', 'assists', 'own', 'shots', 'saves', 'steals', 'blocks', 'fights', 'lost', 'skills', 'specials', 'specialGoals', 'green', 'greenGoals', 'chips', 'volleys', 'items', 'touches', 'yellow', 'red', 'hurt'];
  function tale(p, score, how) {
    const zero = () => COUNTS.reduce((a, k) => ((a[k] = 0), a), {});
    const players = [];
    const goals = [];
    p.sides.forEach((s, team) => {
      [s.gk, 'captain'].concat(s.out).forEach((key, place) => {
        const q = Object.assign({ key, team, place, pos: key === 'captain' ? 'fwd' : star(key).pos, legend: key === 'captain' }, zero());
        if (!place) q.saves = 3;
        if (place === 2) q.steals = 3;
        if (place === 1 || place === 3) Object.assign(q, how === 'magic' ? { skills: 3 } : how === 'force' ? { fights: 1 } : {});
        players.push(q);
      });
      for (let i = 0; i < score[team]; i++) {
        const two = i % 2 ? ['captain', s.out[1]] : [s.out[1], 'captain'];
        goals.push({ team, key: two[0], assist: how === 'engines' ? two[1] : null, own: false, clock: 20 + i, special: false, green: false, chip: false, volley: false, score: [1, 0] });
        players.find((q) => q.team === team && q.key === two[0]).goals++;
        if (how === 'engines') players.find((q) => q.team === team && q.key === two[1]).assists++;
      }
    });
    return { v: 1, score, pens: null, won: score[0] > score[1], team: [zero(), zero()], players, goals, fights: [], cards: [], trailed: 0, led: 1, comeback: false, late: false, clean: false, potm: { team: 0, key: 'captain' } };
  }

  // What the watcher says after a match. o: anything to change.
  const facts = (o) => Object.assign({ v: 1, attempt: 'p1', score: [2, 1], pens: null, winner: 0, conceded: 1, trailed: 0, goals: [], style: [40, 0], rank: 1, ovations: 0, wants: 0, moves: [{ id: 'green', n: 2, pts: 9 }], dodges: 0, mobbed: 0, pecked: 0, duos: 0 }, o);
  const goal = (o) => Object.assign({ team: 0, own: false, by: 'captain', assist: '', clock: 40, special: false, strike: '', chip: false, green: false, trick: false, chain: false, lit: false, ovation: false, chicken: false, mark: 3 }, o);

  return { HOMES, E, LEGS, STARS, SHOWS, LOOKS, chem, ctx, plan, vm, outcome, tale, facts, goal, face, lface, foe, night, pow };
});
