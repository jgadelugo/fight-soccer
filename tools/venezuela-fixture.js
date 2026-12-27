'use strict';
// One sample of each shape in docs/legends/venezuela-interface.md, for the checks and for
// building the matches and the screens before the rest exists. Not a check itself.
//   const fx = require('./venezuela-fixture.js')(FS);
//   fx.ctx('venezuela')  fx.plan('derbi', { tactic: 'rayo' })  fx.vm('post')  fx.outcome('patio', true)
(function (make) {
  if (typeof module !== 'undefined' && module.exports) module.exports = (FS) => make(FS, require('./paris-fixture.js'));
  else window.VenezuelaFixture = (FS) => make(FS, window.ParisFixture);
})(function (FS, ParisFixture) {
  const L = FS.Legends;
  const par = ParisFixture(FS);
  const { face, lface } = par;
  const HOMES = par.HOMES;
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const Cast = () => FS.VenezuelaCast;

  // Stand-ins, for as long as js/chapters/venezuela-cast.js is not there.
  const STAND = {
    patio: { n: 'Patio Captain', nick: 'THE PATIO', short: 'PAT', crew: 'El Patio', kit: { c1: '#e4572e', c2: '#ffe8b8', shorts: '#3a1d2e', socks: '#ffe8b8', gk: '#3ddc97' }, from: 'gaffer' },
    valeria: { n: 'Valeria Rojas', nick: 'LA CASCADA', short: 'CAS', crew: 'La Cascada', kit: { c1: '#0e7c86', c2: '#e8fbff', shorts: '#073b4c', socks: '#e8fbff', gk: '#ffb45e' }, from: 'cometa' },
  };
  // The id the cast gives the captain of the patio crew.
  const patioId = () => (Cast() && Cast().PEOPLE.chela ? 'chela' : 'patio');
  function person(id) {
    if (Cast() && Cast().PEOPLE[id]) return Cast().PEOPLE[id];
    const s = STAND[id === 'valeria' ? 'valeria' : 'patio'];
    return Object.assign({ id, role: '', bio: 'Somebody you have not met.', style: 'Plays the way they talk', icon: '⚽' }, s);
  }
  function legend(id) {
    if (Cast() && Cast().PEOPLE[id] && Cast().legend) return Cast().legend(id);
    const s = STAND[id === 'valeria' ? 'valeria' : 'patio'];
    return L.clean(Object.assign({}, FS.Career.ready(s.from), { n: s.n, num: id === 'valeria' ? 8 : 10 }));
  }
  function squad(id, c) {
    if (Cast() && Cast().squad) return Cast().squad(id, { you: c.you, rival: c.rival });
    const mine = [c.you.gk].concat(c.you.out);
    const free = (gk) => FS.STARS.filter((s) => (s.pos === 'gk') === gk && !mine.includes(s.id)).map((s) => s.id);
    return { gk: free(true)[0], out: (id === 'valeria' ? ['zizou', 'rainha', 'diez', 'pulga'] : ['caroloca', 'josedelu', 'kyky', 'rei']).filter((k) => free(false).includes(k)).slice(0, 2) };
  }

  // o: what tools/paris-fixture.js takes (custom, big, new, top)
  function ctx(home, o) {
    const c = par.ctx(home || 'barcelona', o);
    const won = !(o && o.top);
    if (c.meetings.length) c.meetings.push({ chapter: 'par', n: 5, won, score: won ? [3, 2] : [1, 2], pens: null });
    c.record = { w: c.meetings.filter((r) => r.won).length, l: c.meetings.filter((r) => !r.won).length };
    c.claimed = c.claimed.concat('par:pigeon:title');
    return c;
  }

  // ---------------------------------------------------------------- the events
  const E = [
    ['patio', 'CARACAS', 'LA REPETIDA', '🎴', 'ccs', 'local'],
    ['cabina', 'MÉRIDA', 'ÚLTIMA CABINA', '🚡', 'mer', 'local'],
    ['rayo', 'LAKE MARACAIBO', 'RELÁMPAGO', '⚡', 'mar', 'local'],
    ['viento', 'EL YAQUE', 'A FAVOR DEL VIENTO', '🪁', 'yaq', 'local'],
    ['foto', 'CARACAS', '¡UNA FOTO!', '📸', 'azo', 'local'],
    ['derbi', 'CARACAS', 'LA QUE FALTA', '🃏', 'ccn', 'derby'],
    ['pase', 'CANAIMA', 'PASE DE ENTRADA', '🛶', 'can', 'local'],
    ['salto', 'CANAIMA', 'LA CASCADA', '🌊', 'sal', 'boss'],
  ];
  const IDS = E.map((q) => q[0]);
  const STARS = {
    patio: [['win', 'Win the match'], ['assist', 'Score from an assist'], ['two', 'Score with two players']],
    cabina: [['win', 'Win the match'], ['cross', 'Score from a cross-field pass'], ['def', 'Get a defender assist']],
    rayo: [['win', 'Win the match'], ['keep', 'Keep the ball through three presses'], ['quick', 'Beat a press, score within 5 seconds']],
    viento: [['win', 'Win the match'], ['switch', 'Switch wings before a goal'], ['chip', 'Chip one in: tap shoot']],
    foto: [['win', 'Win the match'], ['block', 'Save or block 3 of his specials'], ['late', 'Score in the final 15 seconds']],
    pase: [['win', 'Win the match'], ['relay', 'Assist with the last scorer'], ['save', 'Your keeper makes 4 saves']],
    derbi: [['win', 'Win the match'], ['beat', 'Beat their tactic 3 times'], ['clean', 'Keep a clean sheet']],
    salto: [['win', 'Win the match'], ['cut', 'Break a full sequence before the shot'], ['trio', 'Score after all three outfielders touch it']],
  };
  const starsOf = (e) => STARS[e].map(([id, text]) => ({ id, text }));
  const TACTIC = {
    cabina: { id: 'cabina', icon: '🚡', name: 'ÚLTIMA CABINA', line: 'You should have come up the mountain. Lovely view of the middle.', warn: 'They squeeze into the middle', weak: 'Go out to the lit wing, then cross back in' },
    rayo: { id: 'rayo', icon: '⚡', name: 'RELÁMPAGO', line: 'You should have come to the lake. We learned to run in pairs.', warn: 'Three amber marks, then two of them press', weak: 'Pass before the third mark goes out' },
    viento: { id: 'viento', icon: '🪁', name: 'A FAVOR DEL VIENTO', line: 'You should have come to the beach. The kites told us where to run.', warn: 'The kites show the wing they will crowd', weak: 'Switch to the other side' },
  };
  const TOWNS = ['cabina', 'rayo', 'viento'];
  // The two that are played when this one is left.
  const without = (skip) => TOWNS.filter((e) => e !== skip);
  const foeOf = (e) => ({ derbi: 'rival', salto: 'valeria', cabina: 'merida', rayo: 'lago', viento: 'yaque', foto: 'selfie', pase: 'ribera' }[e] || patioId());

  // o: { attempt, ctx, tactic, coach, difficulty, duration }
  function plan(e, o) {
    o = o || {};
    const c = o.ctx || ctx();
    const i = IDS.indexOf(e);
    const who = foeOf(e);
    const O = c.rivalOrigin;
    const P = who === 'rival' ? null : person(who);
    const t = who === 'rival' ? null : squad(who, c);
    return {
      v: 2, attempt: o.attempt || 'v' + (i + 1), chapter: 'ven', fixture: e, n: i + 1, title: E[i][2], kind: E[i][5], replay: false, venue: E[i][4],
      difficulty: o.difficulty || (e === 'patio' ? 'easy' : 'normal'), duration: o.duration || (e === 'patio' || e === 'foto' ? 90 : 120), items: null, ending: 'pens', start: null, fight: null, e, leg: '', foe: who,
      rules: { ven: { kind: e, tactic: e === 'derbi' ? o.tactic || 'rayo' : null, coach: !!o.coach, stars: starsOf(e) } },
      sides: [
        { name: c.origin.name, short: c.origin.short, full: c.origin.crew, kit: c.origin.kit, captain: L.clean(c.you.captain), gk: c.you.gk, out: c.you.out.slice() },
        P
          ? { name: who === 'valeria' ? P.crew : P.n, short: P.short, full: P.crew, kit: Object.assign({}, P.kit), captain: legend(who), gk: t.gk, out: t.out }
          : { name: O.name, short: O.short, full: O.crew, kit: O.kit, captain: L.clean(c.rival.captain), gk: c.rival.gk, out: c.rival.out.slice() },
      ],
    };
  }

  // ---------------------------------------------------------------- the screens
  function foe(who, c) {
    if (who === 'rival') {
      const f = lface('rival', c.rival.captain, 'YOUR RIVAL');
      return { id: who, name: c.rivalOrigin.name, nick: 'YOUR RIVAL', kit: c.rivalOrigin.kit, captain: f, team: [face(c.rival.gk), f].concat(c.rival.out.map(face)), bio: 'Already on the cover of the album.', style: 'Trained in the town you skipped' };
    }
    const P = person(who);
    const f = lface(who, legend(who), P.nick);
    const t = squad(who, c);
    return { id: who, name: P.n, nick: P.nick, kit: Object.assign({}, P.kit), captain: f, team: [face(t.gk), f].concat(t.out.map(face)), bio: P.bio, style: P.style };
  }
  const R = (won, a, b, pens) => ({ won, score: [a, b], pens: pens || null });
  const BEST = [R(true, 3, 1), R(true, 2, 0), R(true, 4, 2), R(true, 3, 2), R(true, 1, 0), R(false, 1, 2), R(true, 4, 3), R(true, 2, 1)];
  const MEMORY = ['Barcelona 3, El Patio 1. Two of yours scored.', 'You beat Los Frailejones 2 to 0.', 'You beat Los Palafitos 4 to 2.', 'You beat Los Papagayos 3 to 2.', 'You beat Saint Selfie 1 to 0.', 'Your rival took this one, 2 to 1.', 'You beat Los Morichales 4 to 3.', 'You won it at dawn, 2 to 1.'];
  const TWIST = ['Two of them chase the ball. One of yours is free', 'The middle is shut. A wing is open', 'Three marks, then two of them press', 'The kites give their wing away', 'He frames his shot before he takes it', 'Your rival learned a trick in the town you skipped', 'They mark whoever scored last', 'Three passes, then the waterfall'];
  const TROPHY = { id: 'ven-salto', name: 'FALTA UNA', icon: '🎴', text: 'The last sticker. The whole crew is in it.' };

  const AT = { new: 0, post: 1, half: 2, foto: 3, derbi: 4, pase: 5, retry: 6, salto: 6, cleared: 7, all: 8 };
  // name: 'new' (before the first match), 'post' (three postcards), 'half' (one town played, two to pick from), 'foto' (two played), 'derbi', 'pase', 'salto', 'retry' (lost the final once), 'cleared' (the third town still open), 'all' (every star)
  // o: { skip: the town that is left ('viento'), custom, top, chem }
  function vm(name, home, o) {
    name = AT[name] === undefined ? 'new' : name;
    o = o || {};
    const c = ctx(home, o);
    const at = AT[name];
    const taken = o.skip || 'viento';
    const picked = at >= 3;
    const you = lface('captain', c.you.captain);
    // In the order they are played: the town that was left comes last, if at all.
    const played = ['patio'].concat(without(taken), 'foto', 'derbi', 'pase', 'salto', taken).slice(0, at);
    const got = name === 'all' ? [3, 3, 3, 3, 3, 3, 3, 3] : [2, 2, 1, 2, 2, 1, 3, 2];
    const n = IDS.reduce((a, e, i) => a + (played.includes(e) ? got[i] : 0), 0);
    const cleared = at >= 7;
    const beaten = at >= 5;
    const story = name === 'new' ? 'patio' : ['foto', 'derbi', 'pase'].includes(name) ? name : name === 'salto' || name === 'retry' ? 'salto' : '';
    const town = (e) => TOWNS.includes(e);
    const choosing = name === 'post' || name === 'half';
    const stop = (e, i, title) => slot(e, e, played.includes(e) ? 'got' : picked && e === taken ? (beaten ? 'flipped' : 'taken') : 'empty', title, played.includes(e) ? MEMORY[i] : '');
    const retry = name === 'retry';
    const slot = (id, e, state, title, text) => ({ id, e, state, title, text: text || '' });
    return {
      id: 'ven', name: 'FALTA UNA', saved: true, stage: cleared ? 'cleared' : choosing ? 'post' : 'match', at,
      you: { origin: c.origin, captain: you, team: [face(c.you.gk), you].concat(c.you.out.map(face)) },
      rival: { origin: c.rivalOrigin, captain: lface('rival', c.rival.captain, 'YOUR RIVAL'), record: c.record, last: R(true, 3, 2), line: 'I am on the cover. You are in the pile of doubles.', duo: null },
      status: (cleared ? 'Champion · ' : '') + at + '/8 events played · ' + n + '/24 stars',
      talk: [{ who: 'kid', text: at ? 'One more and the sheet is full. Do not breathe on it.' : 'I have two of you. I’ll trade you for a keeper.' }],
      events: E.map(([e, place, title, icon, court], i) => {
        const done = played.includes(e);
        const free = !done && town(e) && (choosing || beaten);
        const last = e === 'salto';
        return {
          e, n: i + 1, place, title, icon, court, state: done ? 'done' : e === story ? 'next' : free ? 'open' : 'locked', won: done && BEST[i].won, best: done ? { score: BEST[i].score, pens: BEST[i].pens } : null,
          stars: STARS[e].map(([id, text], k) => ({ id, text, got: done && k < got[i] })), foe: foe(foeOf(e), c), blurb: 'A crew that knows every crack in this court, and names for most of them.', twist: TWIST[i], reward: last ? 'The last sticker' : '',
          retry: retry && last, coach: retry && last, help: retry && last ? 'Valeria slows down so you can count the steps with her' : '',
          scene: e === 'derbi' ? [{ who: 'rival', text: TACTIC[taken].line }, { who: 'kid', text: 'He has the sticker you need. It is on his bag. Upside up.' }]
            : last ? [{ who: 'valeria', text: 'You read my letters. Good. I was running out of stamps.' }, { who: 'you', text: 'You are number eight.' }, { who: 'valeria', text: 'Count to three when we pass. Then duck.' }]
              : [{ who: 'kid', text: 'I have two of you. I’ll trade you for a keeper.' }, { who: foeOf(e), text: 'Win and he will never stop talking about you. Lose, same thing.' }],
          tactic: e === 'derbi' && picked ? TACTIC[taken] : null, memory: done ? MEMORY[i] : '',
        };
      }),
      posts: TOWNS.map((e) => ({
        e, place: { cabina: 'MÉRIDA', rayo: 'LAKE MARACAIBO', viento: 'EL YAQUE' }[e], title: TACTIC[e].name, icon: TACTIC[e].icon, line: { cabina: 'The last cable car goes up through the clouds. Bring a jacket.', rayo: 'Lightning with no thunder, most nights of the year. Bring a friend.', viento: 'Warm water, hard wind, kites everywhere. Hold your hat.' }[e],
        learn: TACTIC[e].weak, state: played.includes(e) ? 'picked' : picked ? 'taken' : 'open', tactic: TACTIC[e],
      })),
      letter: { from: '8', text: picked ? 'You chose. They chose the other one. Funny how that works.' : 'Three postcards, time for two. Pick the ones you would miss.' },
      stickers: E.map((q, i) => stop(q[0], i, q[2])),
      stars: { got: n, max: 24 }, trophies: cleared ? [TROPHY] : [],
      champion: cleared
        ? {
          lines: [{ who: 'kid', text: 'Sign here. And here. Now turn it over.' }, { who: 'you', text: 'It is full.' }, { who: 'kid', text: 'Now the keeper too. The keeper is hard to find.' }],
          photo: { team: [face(c.you.gk), you].concat(c.you.out.map(face)), kit: c.origin.kit, origin: c.origin, foe: 'La Cascada', score: [2, 1], pens: null, scorer: you.n },
          played: at + 1, won: at - 1, record: c.record, stars: { got: n, max: 24 },
        }
        : null,
    };
  }

  // o: { skip, custom, coach }. A town: the first of the two that are played, the second, or the one left for last.
  function outcome(e, won, home, o) {
    e = IDS.includes(e) ? e : 'patio';
    o = o || {};
    const v = vm('cleared', home, o);
    const i = IDS.indexOf(e);
    const q = v.events[i];
    const t = TACTIC[o.skip || 'viento'];
    const nth = without(t.id).indexOf(e);
    const state = e === 'salto' && !won ? 'empty' : 'got';
    return {
      attempt: 'v' + (i + 1), e, n: i + 1, replay: false, won: !!won, score: won ? [3, 1] : [1, 2], pens: null,
      stars: STARS[e].map(([id, text], k) => ({ id, text, had: false, got: !!won && k < 2 })),
      lines: [{ who: foeOf(e), text: won ? 'Take the sticker. I had two of it anyway.' : 'You ran a lot. It was nice to watch.' }, { who: 'kid', text: won ? 'I am going to need more glue.' : 'Losing stickers are worth more. That is a rule I just made.' }],
      foe: q.foe, rewards: won && e === 'salto' ? [{ kind: 'trophy', name: TROPHY.name, icon: TROPHY.icon, text: TROPHY.text }] : [],
      meeting: e === 'derbi', moved: e !== 'salto' || !!won, next: e === 'patio' || nth === 0 ? 'post' : e === 'foto' ? 'reveal' : e === 'salto' && won ? 'champion' : 'map',
      sticker: { id: e, e, state, title: q.title, text: MEMORY[i] }, memory: MEMORY[i], tactic: e === 'derbi' ? { id: t.id, name: t.name, beaten: won ? 1 : 0, turned: !!won } : null, coach: !!o.coach,
    };
  }

  // What the watcher says after a match. o: anything to change.
  const seq = (o) => Object.assign({ runs: 0, full: 0, cut: 0, shots: 0, saved: 0, goals: 0 }, o);
  const photo = (o) => Object.assign({ taken: 0, rushed: 0, saved: 0, blocked: 0, goals: 0 }, o);
  const facts = (o) => Object.assign({ v: 1, attempt: 'v1', score: [2, 1], pens: null, winner: 0, conceded: 1, kind: 'patio', tactic: null, coach: false, goals: [], escapes: 0, tactic_runs: 0, tactic_beaten: 0, kept: 0, saves: 0, photo: photo(), seq: seq() }, o);
  const goal = (o) => Object.assign({ team: 0, own: false, by: 'captain', assist: '', clock: 40, special: false, chip: false, green: false, trio: false, tactic: false, quick: false, switch: false, cross: false, def: false, relay: false, late: false }, o);

  return { HOMES, E, IDS, STARS, TACTIC, TOWNS, without, foeOf, ctx, plan, vm, outcome, facts, goal, seq, photo, face, lface, foe, copy, tale: par.tale };
});
