'use strict';
// Sample career data for the checks, one of each shape in
// docs/legends/career-interface.md. Not a check itself. tools/careershape.js
// proves the shapes (tools/careerviewcheck.js runs them through it).
//   const fx = require('./careerfixture.js')(FS);  // after the game's files are loaded
//   fx.vm('long')  fx.vm('ownCleared')  fx.progress('big')  fx.outcome('big')  fx.choice('trait')  fx.profile('full')  fx.origins()
//   fx.rivalry('stake')  fx.pack('boss', 2)  fx.album('some')  fx.look('arana')  fx.missions()  fx.friends()
// plan() and save() are still in the version 1 shape: other checks compare with them.
module.exports = function (FS) {
  const star = (id) => FS.STARS.find((s) => s.id === id);
  const NAMES = { mareo: 'DJ Mareo', chancla: 'Tía Chancla', siesta: 'Profe Siesta', beto: 'Yeti Beto', iman: 'Don Imán', nonna: 'Nonna Cañón' };
  const legend = (id) => (id === 'salsa' ? FS.Ladder.BOSSES[0].legend : Array.from(FS.Rivals).find((r) => r.n === NAMES[id]));

  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  const LOCAL_KIT = kit('#d43b2a', '#f2f2f2', '#22222c', '#f2f2f2', '#ffb703');
  const ORIGINS = {
    barcelona: { id: 'barcelona', name: 'Barcelona', kind: 'city', short: 'BCN', crew: 'Rompeolas', kit: kit('#12b5a6', '#fff3d6', '#0d3b4c', '#fff3d6', '#ff8a1f') },
    madrid: { id: 'madrid', name: 'Madrid', kind: 'city', short: 'MAD', crew: 'Gatos del Barrio', kit: kit('#7a3ff2', '#ffd60a', '#22143f', '#ffd60a', '#6dfc9a') },
    brazil: { id: 'brazil', name: 'Brazil', kind: 'country', short: 'BRA', crew: 'Faísca', kit: kit('#ff7a1a', '#18181f', '#18181f', '#ff7a1a', '#19e6ff') },
    argentina: { id: 'argentina', name: 'Argentina', kind: 'country', short: 'ARG', crew: 'La Yapa', kit: kit('#e83e8c', '#ffffff', '#3a1030', '#ffffff', '#c7f000') },
  };
  const crew = (id, name, kind, short, c, c1, c2) => (ORIGINS[id] = { id, name, kind, short, crew: c, kit: kit(c1, c2, '#22222c', c2, '#ffb703') });
  crew('portugal', 'Portugal', 'country', 'POR', 'Sardinhas', '#0f7a4a', '#ffffff');
  crew('spain', 'Spain', 'country', 'SPA', 'La Sobremesa', '#c21f2e', '#ffd60a');
  crew('mexico', 'Mexico', 'country', 'MEX', 'Los Chiles', '#127a3f', '#ffffff');
  crew('usa', 'USA', 'country', 'USA', 'Free Refills', '#2747c9', '#ffffff');
  crew('colombia', 'Colombia', 'country', 'COL', 'El Tinto', '#ffd60a', '#2747c9');
  crew('venezuela', 'Venezuela', 'country', 'VEN', 'Arepa United', '#7d1530', '#ffffff');
  crew('milan', 'Milan', 'city', 'MIL', 'Nebbia', '#d22d2d', '#111118');
  crew('turin', 'Turin', 'city', 'TUR', 'Gianduia', '#e8e8ee', '#111118');
  crew('london', 'London', 'city', 'LON', 'Night Buses', '#e0262f', '#ffffff');
  crew('manchester', 'Manchester', 'city', 'MAN', 'Drizzle FC', '#5cc8ff', '#ffffff');
  const RIVALS = [['barcelona', 'madrid', 'mareo', 'chancla'], ['brazil', 'argentina', 'iman', 'beto'], ['portugal', 'spain', 'nonna', 'siesta'], ['mexico', 'usa', 'chancla', 'iman'], ['colombia', 'venezuela', 'siesta', 'mareo'], ['milan', 'turin', 'nonna', 'beto'], ['london', 'manchester', 'beto', 'nonna']];
  // Each pair next to each other, both ways round.
  const PAIRS = [].concat(...RIVALS.map((p) => [p, [p[1], p[0], p[3], p[2]]]));
  const origins = () => PAIRS.map((p) => ({ origin: ORIGINS[p[0]], rival: ORIGINS[p[1]], captain: captain(p[2]), rivalCaptain: captain(p[3]) }));

  // What js/career.js will give a home of one's own, until it does.
  const KITS = [['#d43b2a', '#ffffff'], ['#2747c9', '#ffd60a'], ['#0f7a4a', '#ffffff'], ['#ffd60a', '#111118'], ['#7a3ff2', '#ffffff'], ['#ff7a1a', '#111118'], ['#e83e8c', '#ffffff'], ['#111118', '#5cc8ff']].map(([c1, c2]) => kit(c1, c2, '#22222c', c2, '#19e6ff'));
  if (FS.Career) {
    FS.Career.KITS = FS.Career.KITS || KITS;
    FS.Career.cleanName = FS.Career.cleanName || ((text, max) => (/dirty/i.test(text) ? '' : String(text).trim().replace(/\s+/g, ' ').slice(0, max)));
  }

  const XP = [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080]; // where each level begins
  const TRAINED = { 2: 0, 4: 1, 6: 0, 8: 1, 9: 2 }; // which of the ratings each stat level went into
  const TRAITS = [
    { id: 'poacher', name: 'POACHER', tip: 'Shots from close in fly harder', icon: '🎯' },
    { id: 'engine', name: 'NEVER TIRED', tip: 'Gets the sprint back much faster', icon: '🔋' },
  ];
  const EVO = { id: 'long', name: 'LONGER', tip: 'The special move lasts a second more', icon: '⏳' };
  const sum = (o) => Object.keys(o).reduce((a, k) => a + o[k], 0);

  // o: level (1 to 10), pending, key, legend, rarity
  function grown(key, id, s, icon, o) {
    o = o || {};
    const level = o.level || 1;
    const from = XP[level - 1];
    const next = level < 10 ? XP[level] : null;
    const stats = Object.assign({}, s.stats);
    const keys = Object.keys(stats);
    for (const l of Object.keys(TRAINED)) if (level >= +l) stats[keys[TRAINED[l]]] = Math.min(99, stats[keys[TRAINED[l]]] + 3);
    const c = {
      key, id, n: s.n, num: s.num, pos: s.pos, legend: !!o.legend, star: s,
      ovr: Math.min(99, s.ovr + Math.round((sum(stats) - sum(s.stats)) / keys.length)), stats, base: { ovr: s.ovr, stats: Object.assign({}, s.stats) },
      special: { name: s.sig.name, tip: s.sig.tip, icon }, evo: level >= 5 ? [EVO] : [], perk: s.perkT, traits: TRAITS.slice(0, level >= 7 ? 2 : level >= 3 ? 1 : 0),
      level, xp: o.xp === undefined ? (next ? from + Math.round((next - from) * 0.4) : from + 240) : o.xp, from, next, pending: o.pending || 0,
    };
    if (o.rarity) c.rarity = o.rarity;
    return c;
  }
  const RARITY = ['common', 'rising', 'star', 'elite', 'legend'];
  const rarityOf = (id) => RARITY[Math.min(4, Math.floor((FS.STARS.findIndex((s) => s.id === id) * 7) % 11 / 2))];
  const card = (id, o) => grown(id, id, star(id), '★', Object.assign({ rarity: rarityOf(id) }, o, o && o.rarity === undefined && { rarity: rarityOf(id) }));
  function captain(id, o) {
    const l = legend(id);
    return grown('captain', id, FS.Legends.star(FS.Legends.clean(l)), l.power.icon, Object.assign({ legend: true }, o));
  }

  const RIO = [
    ['first', 'rival', 'FIRST MEETING', 'Rio, one cage, two crews. Madrid got here first.', ''],
    ['pickup', 'local', 'THE PICKUP GAME', 'Profe Siesta runs the morning game. Bring your new signing.', ''],
    ['turbo', 'twist', 'TURBO STREET', 'Nonna’s rules: only TURBO drops.', 'Only TURBO drops'],
    ['rematch', 'derby', 'THE REMATCH', 'Madrid again, and this time they have your card.', ''],
    ['salsa', 'boss', 'CAPT. SALSA', 'The king of the neighbourhood. Beat him and Rio is yours.', 'Only FUEGO and TURBO drop'],
  ];
  const EXTRA = [
    ['rooftop', 'side', 'THE ROOFTOP DARE', 'No walls. Long way down. Somebody has to fetch the ball.', 'No walls up here'],
    ['midnight', 'cup', 'MIDNIGHT CUP', 'One night, one net, no parents.', ''],
    ['gulls', 'side', 'SEAGULL TROUBLE', 'The gulls want the ball more than you do.', 'Gulls steal loose balls'],
    ['grudge', 'derby', 'THE LAST GRUDGE', 'Madrid. Again. Obviously.', 'Only FUEGO and TURBO drop'],
  ];
  const WHO = { pickup: 'siesta', turbo: 'nonna', salsa: 'salsa', rooftop: 'beto', midnight: 'iman', gulls: 'siesta' };
  const SQUADS = { siesta: ['arana', 'capitano', 'diez'], nonna: ['arana', 'caroloca', 'zizou'], salsa: ['arana', 'juancho', 'kyky'], beto: ['arana', 'bala', 'kyky'], iman: ['dibu', 'migue', 'magic'] };
  const RESULTS = [{ won: false, score: [1, 2], pens: null }, { won: true, score: [3, 1], pens: null }, { won: true, score: [1, 1], pens: [3, 2] }, { won: true, score: [2, 1], pens: null }, { won: true, score: [2, 0], pens: null }, { won: false, score: [10, 12], pens: null }, { won: true, score: [1, 1], pens: [11, 10] }, { won: true, score: [4, 0], pens: null }, { won: true, score: [2, 1], pens: null }];
  const PLACES = [['rio', 'THE NEIGHBORHOOD', 'Rio'], ['baires', 'NO RULES', 'Buenos Aires'], ['paris', 'UNDER THE LIGHTS', 'Paris'], ['tour', 'WORLD TOUR', 'Everywhere'], ['cup', 'LEGENDS CUP', 'The big one']];
  const goal = (id, text, got) => ({ id, text, got: !!got, reward: '+10 XP' });
  const GOALS = [goal('clean', 'Keep a clean sheet'), goal('three', 'Score three goals'), goal('green', 'Score with a perfect green shot from your own half')];
  const chapters = (name) => PLACES.map((p, i) => ({ id: p[0], n: i + 1, name: p[1], place: p[2], venue: 'rio', own: i === 1, state: i === 0 ? 'now' : i === 1 && name === 'cleared' ? 'open' : i === 1 && name === 'long' ? 'done' : i === 2 && name === 'long' ? 'open' : 'locked' })).map((q) => {
    const won = q.state === 'done' || (name === 'cleared' && q.id === 'rio');
    const of = q.id === 'rio' ? 5 : 8;
    return Object.assign(q, { done: won ? of : 0, of, stars: q.own ? { got: won ? 17 : 0, max: 24 } : null });
  });

  const PACK_NAMES = { scout: 'Scout Pack', victory: 'Victory Pack', training: 'Training Pack', rivalry: 'Rivalry Pack', poach: 'Poach Pack', boss: 'Boss Pack', champion: 'Champion Pack' };
  const PACK_ICONS = { scout: '🔭', victory: '🏆', training: '💪', rivalry: '🔥', poach: '🕶', boss: '👑', champion: '🌟' };
  const THEMES = [
    { id: 'strikers', name: 'Goal Hunters', icon: '🥅', text: 'People who shoot first and ask later' },
    { id: 'walls', name: 'Brick Walls', icon: '🧱', text: 'Nobody gets past. Nobody.' },
    { id: 'tricks', name: 'Show-offs', icon: '✨', text: 'Feet so quick they annoy everyone' },
  ];
  // A pack of that kind with n cards in it. n 0: still sealed, three themes to pick from.
  function pack(kind, n, rare) {
    kind = kind || 'scout';
    n = n === undefined ? 3 : n;
    const ids = kind === 'training' ? ['tarzan', 'becks', 'chipi'] : ['oscar', 'magic', 'zizou'];
    const offer = n ? ids.slice(0, n).map((id, i) => card(id, rare && rare[i] ? { rarity: rare[i] } : {})) : null;
    const p = { id: 'p1', kind, name: PACK_NAMES[kind], must: false, offer };
    if (kind === 'scout') p.themes = THEMES.map((t) => Object.assign({}, t));
    return p;
  }
  const packList = (kinds) => kinds.map((k, i) => ({ id: 'p' + (i + 1), kind: k, name: PACK_NAMES[k], icon: PACK_ICONS[k] }));

  const CLUES = ['Beat a crew they play for', 'Wins the hearts of boss beaters', 'Scout them, then win the match', 'Comes in a Scout Pack, if you are lucky', 'Win a chapter and look in the box', 'Somebody’s rival has them. For now.'];
  const REWARDS = [[3, '🎽', 'New socks', 'A second kit for every career'], [6, '🤝', 'Bring a friend', 'Start a career with one star from here'], [10, '🖼', 'Big frame', 'Your album gets a gold spine'], [14, '⚽', 'Golden ball', 'A golden ball in every match'], [18, '🎆', 'Fireworks', 'Goals go off with a bang'], [22, '👑', 'Collector', 'Everybody. You did it.']];
  // name: 'some' (a third of it, every frame), 'none', 'all'
  function album(name) {
    name = name || 'some';
    const stars = FS.STARS.map((s, i) => {
      const got = name === 'all' || (name === 'some' && i % 3 === 0);
      const frame = got ? (i / 3) % 4 | 0 : 0;
      return { id: s.id, card: card(s.id), rarity: rarityOf(s.id), got, times: got ? [1, 2, 4, 7][frame] : 0, frame, best: got ? 1 + (i % 10) : 0, clue: CLUES[i % CLUES.length] };
    });
    const got = stars.filter((s) => s.got).length;
    const rewards = REWARDS.map((r) => ({ id: 'r' + r[0], at: r[0], icon: r[1], name: r[2], text: r[3], got: got >= r[0] }));
    const cups = name === 'none' ? [] : [{ id: 'rio', name: 'King of Rio', icon: '🏆', times: 3 }, { id: 'midnight', name: 'Midnight Cup', icon: '🥇', times: 1 }];
    return { got, of: stars.length, stars, rewards, next: rewards.find((r) => !r.got) || null, cups, careers: name === 'none' ? 0 : 7 };
  }
  // The close-up of one of them, as the road hands it over.
  function look(id, name) {
    const s = album(name).stars.find((q) => q.id === id);
    return { card: s.card, got: s.got, clue: s.clue, times: s.times, best: s.best };
  }
  const MISSIONS = [['STOP THE ROAR', 'Survive Oscarzilla and win'], ['SHOW OFF', 'Do five skill moves and win'], ['LOCK THE DOOR', 'Win without letting one in'], ['THREE OF A KIND', 'Score three goals'], ['NO ITEMS', 'Win a match where nothing drops'], ['ONE FROM DOWNTOWN', 'Score from your own half']];
  // The board: everybody who is not in the first crew, the target first.
  function missions() {
    const ids = FS.STARS.map((s) => s.id).filter((id) => !['loco', 'tarzan', 'becks'].includes(id));
    return ids.map((id, i) => {
      const m = MISSIONS[i % MISSIONS.length];
      const state = i === 0 ? 'on' : i === 3 ? 'done' : i === 4 ? 'rival' : i === 5 ? 'mine' : 'open';
      const tries = i === 0 ? 2 : i === 1 ? 3 : 0;
      return { star: card(id), title: m[0], text: m[1], tries, easy: tries >= 3, state };
    });
  }
  const friends = () => ['oscar', 'magic', 'zizou', 'dibu', 'chipi', 'bala', 'rainha', 'arana', 'kyky', 'juancho', 'migue', 'diez'].map((id) => card(id));

  const LEVELS = [['COLD', '🧊', 'They barely know your name.'], ['NEEDLE', '🌡', 'Somebody said something about your socks.'], ['HEATED', '🔥', 'The whole street is picking sides.'], ['BOILING', '🌋', 'Mothers have been told to stay indoors.'], ['EPIC', '💥', 'Nobody remembers how it started. Nobody wants it to end.']].map((l, n) => ({ n, name: l[0], icon: l[1], text: l[2] }));
  const CHALLENGE = {
    revenge: () => ({ kind: 'revenge', title: 'DO IT AGAIN', text: 'Tía Chancla: "Lucky. Do it twice and I will believe it."', reward: 'A Rivalry Pack', star: null }),
    dare: () => ({ kind: 'dare', title: 'NO SPRINTING', text: 'They lost, so they make the rules: walk like you are late for nothing.', reward: '30 XP for the four who played', star: null }),
    stake: (star_) => ({ kind: 'stake', title: 'SHIRT ON THE LINE', text: 'Beat us and take one of ours. If you can.', reward: star_ ? star_.n + ' joins you' : 'One of their stars joins you', star: star_ }),
  };
  const TAGS = [['💥', 'Thrashing'], ['⏱', 'Late winner'], ['🥊', 'Fight night'], ['🟥', 'Red card'], ['🎩', 'Hat trick'], ['🧤', 'Clean sheet'], ['🔁', 'Comeback'], ['🎯', 'On penalties']].map(([icon, text]) => ({ icon, text }));
  // name: 'full' (a long feud with a shirt at stake), 'stake' (one picked), 'revenge',
  // 'dare', 'quiet' (played, no challenge), 'empty' (never met)
  function rivalry(name) {
    name = name || 'full';
    const empty = name === 'empty';
    const stars = ['oscar', 'bala', 'rainha', 'magic', 'zizou'].map((id) => card(id, { level: 4 }));
    const places = ['Rio', 'Buenos Aires', 'Paris', 'Everywhere'];
    const matches = empty ? [] : Array.from({ length: 13 }, (_, i) => ({
      place: places[i % 4], title: i % 3 ? 'THE REMATCH' : 'THE LAST GRUDGE', won: i % 3 !== 1, score: i % 5 === 3 ? [1, 1] : i % 3 !== 1 ? [3, 1] : [0, 2], pens: i % 5 === 3 ? [11, 10] : null,
      tags: i % 4 === 2 ? [] : [TAGS[i % 8], TAGS[(i + 3) % 8], TAGS[(i + 5) % 8]].slice(0, 1 + (i % 3)), hero: i % 3 !== 1 ? 'Migueldinho' : '',
    }));
    const moments = empty ? [] : Array.from({ length: 11 }, (_, i) => ({ icon: TAGS[i % 8].icon, text: i % 2 ? 'Tarzán scored in the last second and Tía Chancla threw a slipper at the sun' : 'Three fights before half time', when: places[i % 4] + ' · THE REMATCH' }));
    const star_ = name === 'stake' ? stars[2] : null;
    return {
      origin: ORIGINS.barcelona, rival: ORIGINS.madrid, captains: [captain('mareo', { level: 8 }), captain('chancla', { level: 7 })], heat: empty ? 0 : name === 'full' ? 82 : 45, level: LEVELS[empty ? 0 : name === 'full' ? 4 : 2],
      record: empty ? { w: 0, l: 0 } : { w: 9, l: 4 }, goals: empty ? [0, 0] : [31, 19], fights: empty ? [0, 0] : [14, 11], pens: empty ? { w: 0, l: 0 } : { w: 2, l: 1 }, streak: empty ? { you: false, n: 0 } : { you: true, n: 3 },
      best: empty ? null : { score: [10, 2], place: 'Buenos Aires' }, worst: empty ? null : { score: [0, 5], place: 'Paris' }, matches, moments,
      team: [card('dibu', { level: 6 }), captain('chancla', { level: 7 }), stars[1], stars[2]], bench: empty ? [] : [stars[3], stars[4]],
      signings: empty ? [] : ['oscar', 'magic', 'zizou', 'kyky', 'diez'].map((id, i) => ({ card: card(id), text: i % 2 ? 'Signed on their own while you were busy winning in Rio' : 'Took them from the pack you left behind' })),
      challenge: name === 'full' || name === 'stake' ? CHALLENGE.stake(star_) : name === 'revenge' || name === 'dare' ? CHALLENGE[name]() : null,
      stakes: empty ? [] : [stars[0], stars[1], stars[2], stars[3], stars[4]],
    };
  }

  // name: 'new' (before match 1), 'pack', 'signed' (before match 2), 'twist', 'derby',
  // 'captain', 'boss', 'retry', 'cleared', 'long' (as full as a career gets),
  // 'own' and 'ownCleared' (in a chapter that runs itself)
  function vm(name) {
    if (name === 'own' || name === 'ownCleared') return ownVm(name === 'ownCleared');
    name = name === 'signing' ? 'pack' : name || 'signed'; // 'signing' was version 1's word for it
    const long = name === 'long';
    const done = { new: 0, pack: 1, signed: 1, twist: 2, derby: 3, captain: 4, boss: 4, retry: 4, cleared: 5, long: 7 }[name];
    const stage = { pack: 'pack', captain: 'captain', cleared: 'cleared' }[name] || 'match';
    const signed = done >= 1 && name !== 'pack';
    const level = long ? 10 : Math.min(5, 1 + Math.floor(done / 2));
    const o = (more) => Object.assign({ level }, more);
    const list = long ? RIO.concat(EXTRA) : RIO;
    const at = Math.min(list.length - 1, done);

    const chipi = card('chipi', o({ level: Math.max(1, level - 1), rarity: long ? 'elite' : undefined }));
    const team = {
      captain: captain('mareo', o()), gk: card('loco', o()),
      out: signed ? [card('tarzan', o({ pending: long || name === 'twist' ? 2 : 0 })), chipi] : [card('tarzan', o()), card('becks', o())],
      bench: signed ? [card('becks')] : [], suggested: { gk: 'loco', out: signed ? ['tarzan', 'chipi'] : ['tarzan', 'becks'], why: 'Your best ratings are already on.' },
    };
    if (long) {
      team.captain.n = 'WWWWWWWWWWWW';
      team.captain.special.name = 'WWWWWWWWWWWWWWWWWW';
      team.captain.rarity = 'legend';
      team.gk.rarity = 'star';
      team.bench = [card('dibu', { level: 10, rarity: 'common' }), card('migue', { level: 7, pending: 1, rarity: 'rising' }), card('caroloca', { level: 6 }), card('josedelu', { level: 9 }), card('becks', { level: 10 }), card('magic', { level: 4 })];
      team.bench[3].stats.sho = 99;
      team.suggested = { gk: 'dibu', out: ['migue', 'josedelu'], why: 'Dibu reads shots, and Migueldinho and Josedelu give you a special to shoot with and one to run with.' };
    }

    const rivalTeam = [card('dibu', o()), captain('chancla', o())].concat((signed ? ['bala', 'oscar'] : ['bala', 'rainha']).map((id) => card(id, o())));
    const meetings = RESULTS.filter((r, i) => i < done && (i === 0 || i === 3));
    const record = long ? { w: 123, l: 145 } : { w: meetings.filter((r) => r.won).length, l: meetings.filter((r) => !r.won).length };
    const last = long ? RESULTS[6] : meetings.length ? meetings[meetings.length - 1] : null;
    const line = !last ? 'This cage is ours. Ask anybody.' : last.won ? 'Enjoy it. I am already counting the days.' : 'Two one. I had it printed on a shirt.';

    const f = list[at];
    const who = WHO[f[0]];
    const opponent = who
      ? { name: captain(who).n, kit: LOCAL_KIT, line: who === 'salsa' ? FS.Ladder.BOSSES[0].taunt : 'Shoes on? Good. Let us play.', captain: captain(who), team: [card(SQUADS[who][0]), captain(who), card(SQUADS[who][1]), card(SQUADS[who][2])] }
      : { name: 'Madrid', kit: ORIGINS.madrid.kit, line, captain: captain('chancla', o()), team: rivalTeam };

    team.full = long;
    const v = {
      rivalry: { heat: long ? 82 : done * 14, level: LEVELS[long ? 4 : Math.min(3, done)], streak: { you: !long, n: long ? 3 : done ? 1 : 0 }, challenge: long ? CHALLENGE.stake(null) : done >= 2 ? CHALLENGE.revenge() : null },
      album: { got: long ? 17 : done + 2, of: FS.STARS.length, fresh: long ? ['oscar', 'magic'] : [] },
      scouting: done >= 2 ? missions()[0] : null,
      saved: !long, origin: ORIGINS.barcelona, stage,
      chapter: { id: 'rio', n: 1, name: 'THE NEIGHBORHOOD', place: 'Rio', venue: 'rio', intro: 'One cage in Rio. One crew. One rival who will not let it go.', cleared: name === 'cleared', line: name === 'cleared' ? 'King of Rio? Fine. Next time, on our streets.' : '', own: false, done, of: list.length, next: done < list.length ? list[done][2] : '', stars: toldStars(name) },
      chapters: chapters(name),
      rival: { origin: ORIGINS.madrid, captain: captain('chancla', o()), line, record, last, team: rivalTeam, signed: signed ? card('oscar', o()) : null },
      fixtures: list.map((t, i) => ({ id: t[0], n: i + 1, kind: t[1], title: t[2], state: i < done ? 'done' : i === done && stage === 'match' ? 'next' : 'locked', result: i < done ? RESULTS[i] : null, goals: { got: i < done && i % 2 ? 1 : 0, of: i ? 1 : 0 } })),
      fixture: {
        id: f[0], n: at + 1, kind: f[1], title: f[2], blurb: f[3], twist: f[4], retry: name === 'retry', must: f[1] === 'boss',
        scene: name === 'derby' || long ? { who: captain('chancla', o()), lines: ['I signed them while you were still reading the card.', 'Bring tissues.'] } : null,
        goals: long ? [GOALS[0], goal('three', 'Score three goals', true), GOALS[2]] : f[0] === 'pickup' ? [GOALS[0]] : f[0] === 'turbo' ? [GOALS[1]] : [],
        opponent,
      },
      team,
      pack: name === 'pack' || long ? { id: 'p1', kind: 'scout', name: 'Scout Pack', must: !long, offer: [card('chipi'), card('oscar'), card('magic')] } : null,
      packs: long ? 12 : name === 'pack' ? 1 : 0,
      packList: packList(long ? ['scout', 'victory', 'training', 'rivalry', 'poach', 'boss', 'champion', 'victory', 'training', 'scout', 'poach', 'boss'] : name === 'pack' ? ['scout'] : []),
      signing: signed ? { you: chipi, rival: card('oscar'), replaced: card('rainha') } : null,
      captain: { unlocked: done >= 4, custom: false },
      training: long ? ['tarzan', 'migue'] : name === 'twist' ? ['tarzan'] : [],
      badges: name === 'cleared' || long ? [{ id: 'rio', name: 'King of Rio', icon: '🏆' }] : [],
      summary: name === 'cleared' || long ? { record, played: long ? 312 : 5, won: long ? 201 : 4, stars: toldStars(name), replay: { label: 'REPLAY THE FINAL', fx: long ? 'grudge' : 'salsa' }, favorite: chipi, team: [team.gk, team.captain].concat(team.out) } : null,
    };
    return v;
  }

  const toldStars = (name) => (name === 'cleared' ? { got: 2, max: 4 } : name === 'long' ? { got: 8, max: 8 } : null);

  // A chapter that runs itself has no fixtures: the screens get where it stands.
  function ownVm(cleared) {
    const v = vm(cleared ? 'cleared' : 'twist');
    const stars = cleared ? { got: 17, max: 24 } : { got: 6, max: 24 };
    const done = cleared ? 8 : 2;
    v.chapter = { id: 'baires', n: 2, name: 'NO RULES', place: 'Buenos Aires', venue: 'rio', intro: '', cleared, line: '', own: true, done, of: 8, next: cleared ? '' : 'TALENT SCOUT', stars };
    const row = (i, state, done, of, stars) => ({ id: PLACES[i][0], n: i + 1, name: PLACES[i][1], place: PLACES[i][2], venue: 'rio', own: i === 1, state, done, of, stars });
    v.chapters = [row(0, 'done', 5, 5, { got: 3, max: 8 }), row(1, 'now', done, 8, Object.assign({}, stars)), row(2, cleared ? 'open' : 'locked', 0, 0, null), row(3, 'locked', 0, 0, null)];
    v.fixtures = [];
    v.fixture = null;
    v.captain = { unlocked: true, custom: false };
    v.packs = 2;
    v.packList = packList(['victory', 'scout']);
    v.training = ['tarzan'];
    if (cleared) Object.assign(v.summary, { played: 11, won: 8, stars: Object.assign({}, stars), replay: { label: 'REPLAY BIG MOO', e: 'moo', leg: '' } });
    return v;
  }

  const badge = (icon, name, text) => ({ icon, name, text });
  const BADGES = [badge('🎩', 'HAT TRICK', 'Three goals in one match'), badge('🧤', 'IRON WALL OF THE STREET', 'Fifty saves, and only some of them with your face'), badge('🕊', 'PEACEMAKER OF THE YEAR', 'Ten matches without throwing one punch'), badge('🎯', 'SHARPSHOOTER', 'Ten perfect green shots'), badge('👑', 'LEGEND OF THE CAGE', 'Every single thing')];
  // What the `report` screen gets after a match of a chapter that runs itself.
  // name: 'quiet' (one gain and nothing else), 'big' (the most and the longest there
  // can be), 'rival', 'challenge' (they dare you again), 'cleared'
  function progress(name) {
    const o = outcome(name === 'quiet' ? 'lost' : name === 'big' ? 'big' : 'won');
    const p = { won: o.won, replay: false, score: o.score.slice(), pens: null, gains: o.gains, rewards: o.rewards, rivalry: null, record: o.record, challenge: null, cleared: name === 'cleared' };
    const feud = (before, after, n, tags) => ({ before, after, level: LEVELS[n], tags, signed: null, theirs: null });
    if (name === 'quiet') {
      p.rewards = [];
      p.gains.forEach((g, i) => i && Object.assign(g, { gained: 0, parts: [], before: Object.assign({}, g.after) }));
    } else if (name === 'rival') p.rivalry = feud(58, 41, 2, [TAGS[6]]);
    else if (name === 'challenge') {
      p.rivalry = feud(38, 61, 3, [TAGS[1], TAGS[3]]);
      p.challenge = CHALLENGE.revenge();
    } else if (name === 'big') {
      p.gains.forEach((g, i) => {
        g.card = Object.assign({}, g.card, { n: 'WWWWWWWWWWWW' });
        g.badges = i === 1 ? BADGES.slice() : i === 3 ? [BADGES[1]] : BADGES.slice(0, 2);
        g.marks = [{ icon: '🎩', text: 'Hat trick in the last ten seconds of extra time!' }];
        g.parts = [{ text: 'Played', n: 20 }, { text: 'Won', n: 10 }, { text: 'Goals and saves', n: 20 }, { text: 'Player of the match', n: 5 }];
      });
      p.score = [128, 117];
      p.record = { w: 128, l: 145 };
      p.rivalry = Object.assign(feud(64, 100, 4, [TAGS[1], TAGS[6], TAGS[5]]), { signed: Object.assign(card('rainha'), { n: 'WWWWWWWWWWWW' }), theirs: Object.assign(card('kyky'), { n: 'MMMMMMMMMMMM' }) });
      p.challenge = Object.assign(CHALLENGE.stake(null), { title: 'WWWWWWWWWWWWWWWWWWWWWW' });
      p.cleared = true;
    }
    return p;
  }

  const signing = () => vm('signed').signing;
  const shelf = () => ['nonna', 'beto', 'iman', 'siesta', 'chancla', 'mareo'].map((id) => captain(id));
  // Two Legends won in chapters, then a full shelf of the player's own.
  const offers = () => ['beto', 'nonna'].map((id) => captain(id));

  // The plan for match n (1 to 5) with Chipi signed from match 2 on.
  function plan(n) {
    n = n || 1;
    const who = ['', 'siesta', 'nonna', '', 'salsa'][n - 1];
    const up = Math.min(4, Math.max(0, n - 2) * 2);
    const O = ORIGINS;
    const them = who
      ? { name: legend(who).n, short: ['', 'SIE', 'NON', '', 'SAL'][n - 1], full: legend(who).n + '’s crew', kit: LOCAL_KIT, captain: FS.Legends.clean(legend(who)), gk: SQUADS[who][0], out: SQUADS[who].slice(1), boost: {} }
      : { name: 'Madrid', short: 'MAD', full: O.madrid.crew, kit: O.madrid.kit, captain: FS.Legends.clean(legend('chancla')), gk: 'dibu', out: n > 1 ? ['bala', 'oscar'] : ['bala', 'rainha'], boost: {} };
    return {
      v: 1, attempt: 'c' + n, fixture: n, kind: RIO[n - 1][1], replay: false, venue: 'rio', difficulty: n > 3 ? 'normal' : 'easy', duration: 90,
      items: n === 3 ? ['turbo'] : n === 5 ? ['fuego', 'turbo'] : null, ending: 'pens',
      sides: [
        { name: 'Barcelona', short: 'BCN', full: O.barcelona.crew, kit: O.barcelona.kit, captain: FS.Legends.clean(legend('mareo')), gk: 'loco', out: n > 1 ? ['tarzan', 'chipi'] : ['tarzan', 'becks'], boost: { captain: up, loco: up, tarzan: up } },
        them,
      ],
    };
  }

  const result = (o) => Object.assign({ attempt: 'c1', score: [1, 2], pens: null, winner: 1 }, o);

  // name: 'lost' (the first meeting), 'won' (match 2, with new levels), 'replay',
  // 'big' (the most there can be to say). true and false are 'won' and 'lost'.
  function outcome(name) {
    if (name === 'scout' || name === 'missed') return scouted(name === 'scout');
    if (name === 'derby' || name === 'challenge') return feud(name === 'challenge');
    name = name === true ? 'won' : name ? name : 'lost';
    const won = name !== 'lost';
    const big = name === 'big';
    const v = vm(big ? 'long' : won ? 'twist' : 'pack');
    const gain = name === 'replay' ? 0 : big ? 60 : won ? 34 : 22;
    const players = [v.team.gk, v.team.captain].concat(v.team.out);
    const gains = players.map((c, i) => {
      const up = won && name !== 'replay' && (big ? i > 1 : i < 3);
      const level = up ? Math.max(2, c.level) : c.level;
      const card_ = Object.assign({}, c, up ? { level, from: XP[level - 1], next: XP[level] || null, xp: XP[level - 1] + 12, pending: 1 } : {});
      return {
        card: card_, gained: gain, parts: gain ? [{ text: 'Played', n: 20 }].concat(won ? [{ text: 'Won', n: 10 }] : []) : [],
        before: { level: up ? level - 1 : level, xp: card_.xp - gain }, after: { level, xp: card_.xp }, up, marks: big && i === 1 ? [{ icon: '🎩', text: 'Hat trick!' }] : [],
        badges: big && i === 1 ? [{ icon: '🎩', name: 'Hat Trick', text: 'Three goals in one match' }] : [],
      };
    });
    const who = won ? captain('siesta') : captain('chancla');
    return {
      attempt: won ? 'c2' : 'c1', chapter: 'rio', fixture: won ? 'pickup' : 'first', n: won ? 2 : 1, kind: won ? 'local' : 'rival', title: won ? 'THE PICKUP GAME' : 'FIRST MEETING', replay: name === 'replay',
      won, score: won ? [3, 1] : [1, 2], pens: null,
      headline: big ? 'MADRID WILL NEVER LIVE THIS ONE DOWN' : won ? 'CLASS DISMISSED' : 'MADRID TAKE THE FIRST ONE',
      line: big ? 'I have watched it back forty times and I still say the ball was flat, your keeper was offside and the sun was in my eyes.' : won ? 'Not bad. Class dismissed.' : 'Two one. I had it printed on a shirt.',
      opponent: won ? { name: 'Profe Siesta', kit: LOCAL_KIT, captain: who } : { name: 'Madrid', kit: ORIGINS.madrid.kit, captain: who },
      record: big ? { w: 124, l: 145 } : { w: 0, l: 1 }, gains,
      goals: big ? GOALS.map((g) => Object.assign({}, g, { got: true, fresh: true })) : name === 'won' ? [Object.assign({ fresh: false }, GOALS[0])] : [],
      rewards: big ? [{ icon: '🎁', name: 'Scout Pack', text: 'Sign one of three' }, { icon: '🏆', name: 'King of Rio', text: '' }, { icon: '⭐', name: 'Your own captain', text: 'Bring a Legend' }] : name === 'won' ? [{ icon: '🎁', name: 'Poach Pack', text: 'Take one of theirs' }] : [],
      potm: name === 'replay' ? null : { name: big ? players[1].n : won ? players[3].n : who.n, you: won }, cleared: big, next: won ? 'match' : 'pack', training: gains.filter((g) => g.up).map((g) => g.card.key),
    };
  }

  // Against the rival: 'derby' in the story, 'challenge' with a star to win.
  function feud(challenge) {
    const o = outcome(challenge ? 'won' : 'big');
    const star_ = challenge ? card('rainha') : null;
    return Object.assign(o, challenge ? { kind: 'challenge', fixture: 'challenge', title: 'SHIRT ON THE LINE', headline: 'HAND IT OVER', goals: [], rewards: [], next: 'match' } : { kind: 'derby' }, {
      rivalry: { before: 58, after: challenge ? 74 : 69, level: LEVELS[challenge ? 3 : 2], tags: [TAGS[1], TAGS[2], TAGS[4]], signed: star_ },
    });
  }

  // A scouting match: 'scout' got them, 'missed' did not.
  function scouted(signed) {
    const o = outcome(signed ? 'won' : 'lost');
    const star_ = card('magic');
    return Object.assign(o, {
      kind: 'side', fixture: 'scout', title: 'SCOUTING', headline: signed ? 'THEY ARE IN' : 'NOT TODAY', rewards: [], goals: [], next: 'match', training: [],
      scouting: { star: star_, met: signed, signed, text: signed ? 'Five skill moves. ' + star_.n + ' was watching.' : 'Do five skill moves and win. You did two.' },
    });
  }

  const opt = (id, name, icon, text, was, now, off) => ({ id, name, icon, text, was: was === undefined ? null : was, now: now === undefined ? null : now, off: !!off });
  const CHOICES = {
    stat: { level: 4, kind: 'stat', title: 'What to work on?', left: 1, options: [opt('spd', 'SPEED', '👟', 'Gets there first', 84, 87), opt('sho', 'SHOOTING', '🥅', 'Harder, truer shots', 99, 99, true), opt('pas', 'PASSING', '🧵', 'Passes that find feet', 82, 85), opt('skl', 'SKILL', '✨', 'Quicker feet', 97, 99), opt('str', 'STRENGTH', '💪', 'Wins the shoving', 76, 79)] },
    keeper: { level: 2, kind: 'stat', title: 'Gloves on. What gets better?', left: 0, options: [opt('ref', 'REFLEXES', '⚡', 'Reacts to close shots', 85, 88), opt('div', 'DIVING', '🤸', 'Reaches the corners', 82, 85), opt('thr', 'THROWING', '🤾', 'Longer, quicker throws', 78, 81)] },
    trait: { level: 3, kind: 'trait', title: 'Pick a trait for good', left: 0, options: [opt('poacher', 'POACHER', '🎯', 'Shots from close in fly much harder. Lives for tap-ins.'), opt('engine', 'NEVER TIRED', '🔋', 'Gets the sprint back much faster than anyone else.')] },
    evo: { level: 5, kind: 'evo', title: 'JUNGLE ROAR grows up. Which way?', left: 0, options: [opt('long', 'LONGER ROAR', '⏳', 'Everybody stays down for a whole second more'), opt('wide', 'WIDER ROAR', '📢', 'Knocks over players much further away'), opt('quick', 'READY SOONER', '⏩', 'The star meter fills faster for this move')] },
    mastery: { level: 10, kind: 'mastery', title: 'A true master. One last gift.', left: 0, options: [opt('gold', 'GOLDEN TOUCH', '👑', 'Every rating that is not capped goes up by one. Forever.'), opt('crowd', 'CROWD FAVORITE', '📣', 'The star meter starts a quarter full in every match.')] },
    six: { level: 7, kind: 'trait', title: 'So many ways to be unbearable', left: 3, options: ['POACHER', 'NEVER TIRED', 'IRON SHINS', 'SHOWBOAT', 'BIG ENGINE ROOM', 'ELBOWS OUT'].map((n, i) => opt('t' + i, n, '⭐', 'Wins the second fight of every match without even trying very hard', undefined, undefined, i === 5)) },
  };
  const choice = (name) => JSON.parse(JSON.stringify(CHOICES[name || 'stat']));

  const COUNTED = ['Games', 'Wins', 'Goals', 'Assists', 'Saves', 'Steals', 'Blocks', 'Fights won', 'Skill moves', 'Specials', 'Special goals', 'Clean sheets', 'Best player', 'Hat tricks'];
  // name: 'full' (everything, and more than a page of it), 'empty' (a new signing), 'keeper'
  function profile(name) {
    name = name || 'full';
    const empty = name === 'empty';
    // 'story' and 'gone' are 'full' with what the Passport remembers.
    if (name === 'story') return Object.assign(profile('full'), { legacy: legacy('full') });
    if (name === 'gone') return Object.assign(profile('full'), { card: card('kyky', { level: 6 }), active: false, legacy: legacy('gone') });
    const c = empty ? card('chipi') : name === 'keeper' ? card('loco', { level: 3 }) : vm('long').team.out[0];
    const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    return {
      card: c, how: empty ? 'Signed from the first pack in Rio' : 'Signed from the first pack in Rio, while Madrid looked the other way and complained', since: empty ? '' : 'Match 2: THE PICKUP GAME', active: true,
      picks: empty ? [] : many(9, (i) => ({ level: i + 2, name: i % 2 ? 'NEVER TIRED' : 'SPEED +3', icon: i % 2 ? '🔋' : '👟', text: i % 2 ? 'Gets the sprint back much faster than anyone else on the street' : 'Speed 84 → 87' })),
      st: COUNTED.map((n, i) => ({ name: n, n: empty ? 0 : (i * 137) % 1000 })),
      marks: empty ? [] : many(12, (i) => ({ icon: ['🎩', '🧤', '🥊', '⚽'][i % 4], text: i % 2 ? 'First derby winner, in extra time, with the whole street watching from the roof' : 'Hat trick!', when: 'Rio · FIRST MEETING · 2-1' })),
      badges: empty ? [] : many(7, (i) => ({ icon: '🏅', name: ['SHARPSHOOTER', 'IRON WALL', 'PEACEMAKER'][i % 3], text: 'Fifty goals in a career, and only some of them off a shin' })),
      cups: empty ? [] : [{ icon: '🏆', name: 'King of Rio' }, { icon: '🥇', name: 'Midnight Cup' }],
    };
  }

  // ---- the Passport: what profile.legacy, rivalry.past and the milestones look like.
  const who = (key, name) => ({ key, name });
  const match = (i, won) => ({
    id: 'm' + i, day: '12 MAR 2026', old: false, chapter: 'rio', place: 'Rio', title: 'THE REMATCH', kind: 'rival', foe: 'Madrid', rival: true, replay: false,
    won, score: won ? [3, 2] : [1, 1], pens: won ? null : [10, 11], cast: [who('captain', 'DJ Mareo'), who('loco', 'El Loco'), who('tarzan', 'Tarzán'), who('chipi', 'Migueldinho')],
    keeper: Object.assign({ saves: 5 }, who('loco', 'El Loco')), goals: [Object.assign({ assist: 'DJ Mareo' }, who('tarzan', 'Tarzán'))], winner: won ? who('tarzan', 'Tarzán') : null,
    theirs: won ? '' : 'Tía Chancla', best: who('tarzan', 'Tarzán'), tags: [TAGS[1]].map((t) => ({ icon: t.icon, text: t.text })), lines: ['Tarzán scored the winner.', 'El Loco made 5 saves.'],
  });
  // Every third one has no match to hold up.
  const moment = (i, o) => Object.assign({
    id: 'mo' + i, icon: TAGS[i % 8].icon, title: i % 2 ? 'MIGUELDINHO CHANGES SHIRTS' : 'ROBBED AT THE DEATH', text: i % 2 ? 'From Buenos Aires to you.' : 'Lost to Madrid 1-1 (10-11 on penalties).',
    tone: ['gold', 'rival', 'crew', 'city', 'plain'][i % 5], day: i % 7 === 6 ? '' : '12 MAR 2026', place: 'Buenos Aires', keys: ['tarzan'], match: i % 3 === 2 ? null : match(i, i % 2 === 0), also: [], old: i % 7 === 6, q: 60,
  }, o);
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  // name: 'full' (every title, chemistry, lots of moments), 'gone' (left and missed), 'new' (nothing to tell yet)
  function legacy(name) {
    const full = !name || name === 'full';
    const none = name === 'new';
    const titles = [['💛', 'FAVORITE TEAMMATE', '175 matches with your captain'], ['🕰️', 'LONGEST-SERVING', 'Here since the first day'], ['⚽', 'TOP SCORER', '999 goals'], ['⏰', 'MATCH WINNER', '22 winning goals'], ['🔥', 'DERBY HERO', '28 goals against Manchester']];
    return {
      here: name !== 'gone', joined: { text: none ? 'Signed from a pack in Buenos Aires' : 'Signed from a pack in Rio', day: none ? '' : '19 DEC 2025', place: 'Rio', back: name === 'gone' ? '28 APR 2026' : '' },
      left: name === 'gone' ? { text: 'Left after 130 matches', day: '8 MAY 2026' } : null,
      titles: full ? titles.map(([icon, label, text]) => ({ icon, label, text })) : [], derby: none ? null : { games: 46, wins: 24, goals: 28 }, winners: none ? 0 : 22, bosses: none ? 0 : 2,
      moments: none ? [] : times(full ? 14 : 4, (i) => moment(i, { role: i % 3 === 2 ? '' : 'Scored 3, the winner among them' })),
      bonds: full ? [['oscar', 'Migueldinho', 3, '🤝', 'PARTNERS IN CRIME', 'THE TWIN STORMS'], ['loco', 'El Loco', 2, '🧃', 'JUICE BUDDIES', ''], ['becks', 'Becks', 1, '👋', 'ON NODDING TERMS', '']].map(([key, n, tier, icon, title, duo]) => ({ pair: 'tarzan+' + key, key, name: n, tier, icon, title, duo, text: '40 matches together', games: 40 })) : [],
      partly: full,
    };
  }
  // name: 'full' (a long feud), 'none' (nothing remembered yet)
  function past(name) {
    const none = name === 'none';
    const passed = [['zizou', 'theirs', 26, 5], ['kyky', 'yours', 4, 2], ['diez', 'gone', 2, 0], ['magic', 'gone', 0, 0], ['oscar', 'theirs', 0, 0]].map(([id, now, goals, winners], i) => ({
      key: id, card: card(id), instead: i === 3 ? '' : 'Migueldinho', day: '18 DEC 2025', now, games: i === 3 ? 0 : 45, goals, winners, text: goals ? goals + ' goals against you' + (winners ? ', ' + winners + ' winners' : '') : 'Has not hurt you yet',
    }));
    return {
      timeline: none ? [] : times(23, (i) => moment(i)), passed: none ? [] : passed, ruined: none ? 0 : 3, partly: !none,
      tormentor: none ? null : { name: 'Migueldinho', goals: 126, winners: 15, games: 145 },
    };
  }
  const milestones = () => [{ id: 'derby', icon: '🔥', title: 'FIRST DERBY WIN', text: 'Madrid want a recount.', key: null }, { id: 'p-goals', icon: '⚽', title: '100 GOALS FOR MIGUELDINHO', text: 'The net has filed a complaint.', key: 'chipi' }];

  // What the save should hold. The exact layout is js/career.js's own business.
  const save = () => ({
    v: 1, origin: 'barcelona', seq: 1, fixture: 2, attempt: null,
    captain: { kind: 'ready', id: 'mareo' }, team: { gk: 'loco', out: ['tarzan', 'chipi'], bench: ['becks'] },
    rival: { captain: 'chancla', gk: 'dibu', out: ['bala', 'oscar'] },
    xp: { captain: 20, loco: 20, tarzan: 20, becks: 20, chipi: 0 },
    results: [{ n: 1, won: false, score: [1, 2], pens: null }],
    offer: null, signing: { you: 'chipi', rival: 'oscar', replaced: 'rainha' }, captainDone: false,
  });

  return { legacy, past, milestones, progress, offers, KITS, rivalry, ORIGINS, card, captain, legend, origins, vm, signing, shelf, plan, result, outcome, choice, profile, save, pack, packList, album, look, missions, friends };
};
