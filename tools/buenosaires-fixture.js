'use strict';
// One sample of each shape in docs/legends/buenos-aires.md, for the checks and
// for building the screens before the rules exist. Not a check itself.
//   const fx = require('./buenosaires-fixture.js')(FS);
//   fx.ctx('barcelona')  fx.plan('dirt')  fx.vm('map')  fx.outcome('dirt', true)
(function (make) {
  if (typeof module !== 'undefined' && module.exports) module.exports = make;
  else window.BueFixture = make; // the preview page can show screens from it too
})(function (FS) {
  const L = FS.Legends;
  const NAMES = { mareo: 'DJ Mareo', chancla: 'Tía Chancla', siesta: 'Profe Siesta', beto: 'Yeti Beto', iman: 'Don Imán', nonna: 'Nonna Cañón' };
  const star = (id) => FS.STARS.find((s) => s.id === id);
  const ready = (id) => L.clean(Array.from(FS.Rivals).find((r) => r.n === NAMES[id]));
  const PAIRS = { barcelona: ['mareo', 'chancla'], madrid: ['chancla', 'mareo'], brazil: ['iman', 'beto'], argentina: ['beto', 'iman'] };
  const HOMES = Object.keys(PAIRS);
  const originOf = (id) => {
    const o = FS.Career.ORIGINS[id];
    return { id: o.id, name: o.name, kind: o.kind, short: o.short, crew: o.crew, kit: Object.assign({}, o.kit) };
  };
  // The cast's own people when js/chapters/buenosaires-cast.js is loaded, else stand-ins.
  const STAND = { nina: 'mareo', perdon: 'beto', tito: 'iman', tarjeta: 'nonna', primo: 'siesta', chispa: 'chancla' };
  const WHO = {
    nina: ['Nina Polvo', 'THE DUST DEVIL'], perdon: ['Don Perdón', 'THE POLITE ONE'], tito: ['Tito Diez', 'THE AGENT'], tarjeta: ['Doña Tarjeta', 'THE LAW'],
    primo: ['Primo Nueve', 'COUSIN Nº 9'], chispa: ['Gala Chispa', 'THE ELECTRICIAN'], moo: ['Big Moo', 'THE BOSS'],
  };
  const KITS = {
    nina: ['#d9a05b', '#5b2a86', '#5b2a86', '#d9a05b', '#19e6ff'], perdon: ['#f7a8c4', '#4a2036', '#4a2036', '#f7a8c4', '#6dfc9a'], tito: ['#1d1d2b', '#ffd60a', '#1d1d2b', '#ffd60a', '#ff6b1a'],
    tarjeta: ['#ffe100', '#111111', '#111111', '#ffe100', '#d4202a'], primo: ['#2f9e6e', '#fff3d6', '#fff3d6', '#2f9e6e', '#ff7ad9'], chispa: ['#1b2a6b', '#19e6ff', '#0f1633', '#19e6ff', '#ffd60a'], moo: ['#5a1f1f', '#f2f2f2', '#1a0c0c', '#5a1f1f', '#ff6a1f'],
  };
  const kitOf = (id) => {
    const [c1, c2, shorts, socks, gk] = KITS[id];
    return { c1, c2, shorts, socks, gk };
  };
  function legend(id) {
    if (FS.BueCast) return FS.BueCast.legend(id);
    if (id === 'moo') return L.clean(FS.Ladder.BOSSES.find((b) => b.id === 'toro').legend);
    return L.clean(Object.assign({}, ready(STAND[id]), { n: WHO[id][0] }));
  }
  function face(id) {
    const s = star(id);
    return { id, n: s.n, num: s.num, pos: s.pos, legend: false, star: s, ovr: s.ovr, stats: Object.assign({}, s.stats), special: { name: s.sig.name, tip: s.sig.tip, icon: '★' }, perk: s.perkT, nick: '' };
  }
  function lface(id, l, nick) {
    const s = L.star(l);
    return { id, n: s.n, num: s.num, pos: s.pos, legend: true, star: s, ovr: s.ovr, stats: Object.assign({}, s.stats), special: { name: s.sig.name, tip: s.sig.tip, icon: l.power.icon }, perk: s.perkT, nick: nick || '' };
  }

  // o.custom: a captain made in the creator. o.big: a large collection. o.won: won Rio's opener.
  function ctx(home, o) {
    home = home || 'barcelona';
    o = o || {};
    const [a, b] = PAIRS[home];
    const bench = o.big ? ['becks', 'capitano', 'juancho', 'rei', 'diez', 'kyky', 'magic', 'migue'] : ['becks'];
    const custom = L.clean({ n: 'Zurda', num: 77, pos: 'def', look: { skin: 3, hair: 'bun', hc: '#ff2bd6', acc: 'shades', ac: '#111111' }, stats: { spd: 88, sho: 84, pas: 84, skl: 84, str: 80 }, perk: 'quick', power: { act: 'blast', fx: 'push', size: 2, cost: 'none', name: 'LEFT ON READ', shout: 'SEEN!', color: '#ff7ad9', icon: '📵', by: 'Zurda' } });
    return {
      origin: originOf(home), rivalOrigin: originOf(FS.Career.ORIGINS[home].rivalOrigin),
      you: { captain: o.custom ? custom : ready(a), name: o.custom ? custom.n : NAMES[a], gk: 'loco', out: ['tarzan', 'chipi'], bench, boost: { captain: 4, loco: 4, tarzan: 4, chipi: 2 }, owned: ['loco', 'tarzan', 'chipi'].concat(bench) },
      rival: { id: b, captain: ready(b), gk: 'dibu', out: ['bala', 'oscar'], boost: { captain: 2, dibu: 2, bala: 2, oscar: 2 }, signings: ['oscar'] },
      meetings: [
        { chapter: 'rio', n: 1, won: !!o.won, score: o.won ? [2, 1] : [1, 2], pens: null },
        { chapter: 'rio', n: 4, won: true, score: [1, 1], pens: [3, 2] },
      ],
      record: { w: o.won ? 2 : 1, l: o.won ? 0 : 1 },
      signing: { you: 'chipi', rival: 'oscar' }, saved: true, random: o.random || Math.random,
    };
  }

  const E = [
    ['dirt', 'WELCOME TO THE DIRT', '🌪️', 'nina', 'local'], ['enforcers', 'THE ENFORCERS', '🥊', 'perdon', 'local'], ['scout', 'TALENT SCOUT', '📱', 'tito', 'local'], ['uninvited', 'THE UNINVITED', '😤', 'rival', 'rival'],
    ['short', 'SHORT-HANDED', '🟨', 'tarjeta', 'local'], ['cup', 'NEIGHBORHOOD CUP', '🏆', 'primo', 'cup'], ['revenge', 'THE REVENGE MATCH', '🔥', 'rival', 'rival'], ['moo', 'BIG MOO', '🐮', 'moo', 'boss'],
  ];
  const STARS = {
    dirt: ['Win the match', 'Win the ball with 2 slide tackles', 'Score with a green shot'], enforcers: ['Win the match', 'Win a fight against Don Perdón', 'No red card for your crew'],
    scout: ['Win the match', 'Score with a special move', 'Let in one goal at most'], uninvited: ['Win the match', 'Win without throwing a punch', 'Score the first goal'],
    short: ['Win the match', 'Score while a teammate is in the sin bin', 'Let nothing in while short-handed at the start'], cup: ['Win the cup', 'Win a match you were losing', 'Win a match without letting one in'],
    revenge: ['Win the match', 'Win a fight against their captain', 'Score a bicycle kick, a volley or a special'], moo: ['Win the match', 'Make Big Moo charge into the wall', 'Win a fight against Big Moo'],
  };
  const SQUAD = {
    nina: ['arana', 'caroloca', 'zizou'], perdon: ['arana', 'capitano', 'juancho'], tito: ['arana', 'rei', 'josedelu'], tarjeta: ['arana', 'capitano', 'dinho'],
    primo: ['arana', 'juancho', 'bicho'], chispa: ['arana', 'caroloca', 'kyky'], moo: ['arana', 'capitano', 'juancho'],
  };
  const RULES = { dirt: { coach: true }, enforcers: { temper: true }, short: { short: { you: 20, them: 12 } }, revenge: { heat: true }, moo: { boss: { charge: 14, warn: 1.4, daze: 2.5, sulk: 15 } } };

  // o: { leg, attempt, ctx }
  function plan(e, o) {
    o = o || {};
    const c = o.ctx || ctx();
    const n = E.findIndex((q) => q[0] === e) + 1;
    const leg = e === 'cup' ? o.leg || 'semi' : '';
    const who = leg === 'final' ? 'chispa' : E[n - 1][3];
    const l = who === 'rival' ? c.rival.captain : legend(who);
    const items = { enforcers: ['fist', 'shield', 'turbo'], moo: ['turbo', 'shield', 'banana'] }[e] || (leg === 'final' ? ['turbo', 'gol', 'banana'] : null);
    const O = c.rivalOrigin;
    return {
      v: 2, attempt: o.attempt || 'b' + n, chapter: 'bue', fixture: e + (leg && '-' + leg), n, title: E[n - 1][1], kind: E[n - 1][4], replay: false, venue: 'bue', difficulty: ['uninvited', 'revenge', 'moo'].includes(e) || leg === 'final' ? 'normal' : 'easy', duration: e === 'revenge' ? 120 : 90,
      items, ending: 'pens', start: null, e, leg, foe: who, fight: e === 'moo' ? 'moves' : null, rules: Object.assign({}, RULES[e]),
      sides: [
        { name: c.origin.name, short: c.origin.short, full: c.origin.crew, kit: c.origin.kit, captain: c.you.captain, gk: c.you.gk, out: c.you.out.slice() },
        who === 'rival'
          ? { name: O.name, short: O.short, full: O.crew, kit: O.kit, captain: l, gk: c.rival.gk, out: c.rival.out.slice() }
          : { name: l.n, short: who.slice(0, 3).toUpperCase(), full: l.n + '’s crew', kit: kitOf(who), captain: l, gk: SQUAD[who][0], out: SQUAD[who].slice(1) },
      ],
    };
  }

  const LINE = {
    nina: 'You walked across my pitch. That is one bus fare.', perdon: 'I am so sorry. This will hurt. I baked something for after.', tito: 'I represent both teams. And the ball.', tarjeta: 'Yellow for smiling. Do not smile about it.',
    primo: 'Which cousin are you? No? Then you are the other team.', chispa: 'If the lights go out, it was the weather.', moo: 'Big Moo does not go round people. Big Moo goes through.', rival: 'I was in the neighbourhood. I bought the neighbourhood.',
  };
  function foe(who, c) {
    const l = who === 'rival' ? c.rival.captain : legend(who);
    const f = lface(who, l, who === 'rival' ? 'YOUR RIVAL' : WHO[who][1]);
    const ids = who === 'rival' ? [c.rival.gk].concat(c.rival.out) : SQUAD[who];
    return { id: who, name: who === 'rival' ? c.rivalOrigin.name : l.n, nick: f.nick, kit: who === 'rival' ? c.rivalOrigin.kit : kitOf(who), captain: f, team: [face(ids[0]), f, face(ids[1]), face(ids[2])], bio: 'Keeps a ledger of everybody who owes her a bus fare.', style: 'Fast, small and always talking' };
  }
  const R = (won, a, b, pens) => ({ won, score: [a, b], pens: pens || null });
  const BEST = [R(true, 2, 1), R(false, 1, 3), R(true, 3, 1), R(false, 1, 1, [2, 3]), R(true, 1, 0), R(true, 2, 0), R(true, 4, 3), R(true, 2, 1)];

  // What js/roadchapter.js puts beside the view model. o: anything to change.
  const career = (o) => Object.assign({ packs: 0, training: 0, challenge: null, next: null }, o);
  // Samples with it: 'waiting' is 'mid' with everything the career can hand over,
  // 'onward' is 'cleared' with the next chapter open.
  const WAITING = {
    waiting: ['mid', { packs: 3, training: 2, challenge: { kind: 'revenge', title: 'DO IT AGAIN' } }],
    onward: ['cleared', { packs: 1, training: 1, challenge: { kind: 'dare', title: 'NO SPRINTING' }, next: { id: 'paris', place: 'Paris' } }],
  };

  // name: 'new' (event 1), 'offer' (after event 3), 'mid' (event 4), 'semi', 'final', 'revenge', 'moo', 'retry', 'cleared',
  // 'waiting', 'onward'. home: an origin
  function vm(name, home) {
    name = name || 'new';
    if (WAITING[name]) return Object.assign(vm(WAITING[name][0], home), { career: career(WAITING[name][1]) });
    const c = ctx(home);
    const at = { new: 0, offer: 3, mid: 3, semi: 5, final: 5, revenge: 6, moo: 7, retry: 7, cleared: 8 }[name];
    const you = lface('captain', c.you.captain);
    const team = [face(c.you.gk), you].concat(c.you.out.map(face));
    const side = (n, kit, mine) => ({ name: n, kit, you: !!mine, known: true });
    const me = side(c.origin.name, c.origin.kit, true);
    const semi = at > 5 || name === 'final' ? { score: [2, 0], pens: null, won: 0 } : null;
    const over = at > 5;
    const Q = { name: '?', kit: kitOf('primo'), you: false, known: false };
    const cup = {
      leg: over ? 'over' : name === 'final' ? 'final' : 'semi', lost: 0, bye: false, won: over,
      rounds: [
        { id: 'semi', a: me, b: side('Primo Nueve', kitOf('primo')), r: semi }, { id: 'other', a: side('Gala Chispa', kitOf('chispa')), b: side('Los Techistas', kitOf('perdon')), r: { score: [3, 2], pens: null, won: 0 } },
        { id: 'final', a: semi ? me : Q, b: side('Gala Chispa', kitOf('chispa')), r: over ? { score: [2, 1], pens: null, won: 0 } : null },
      ],
    };
    const got = [2, 1, 3, 1, 2, 3, 2, 2];
    return {
      id: 'bue', name: 'NO RULES', saved: true, stage: name === 'offer' ? 'offer' : name === 'cleared' ? 'cleared' : 'match', at,
      you: { origin: c.origin, captain: you, team },
      rival: { origin: c.rivalOrigin, captain: lface('rival', c.rival.captain, 'YOUR RIVAL'), record: { w: 1, l: 1 }, last: R(true, 1, 1, [3, 2]), line: LINE.rival },
      events: E.map((q, i) => {
        const who = q[0] === 'cup' && name === 'final' ? 'chispa' : q[3];
        const done = i < at;
        return {
          e: q[0], n: i + 1, title: q[1], icon: q[2], state: done ? 'done' : i === at && name !== 'offer' ? 'next' : 'locked', won: done && BEST[i].won, best: done ? { score: BEST[i].score, pens: BEST[i].pens } : null,
          stars: STARS[q[0]].map((text, k) => ({ text, got: done && k < got[i] })), foe: foe(who, c),
          blurb: 'One dirt pitch, one crate, one woman with a ledger.', twist: ['The ball dies on dirt', 'They hit first. Iron fists drop', 'They field a player you can sign', '', 'You start a player down', 'Two matches, one dented cup', 'Both star meters start half full', 'BLOCK & DODGE. In the second half he sees red'][i],
          reward: ['', '', 'Sign a new player', '', '', 'THE DENTED CUP', 'THE FRONT PAGE', 'COWBELL and the city'][i], retry: name === 'retry' && i === at, help: name === 'retry' && i === at ? 'Nina put a sock in his bell: Big Moo is easier now' : '',
          scene: [{ who, text: LINE[who] }, { who: 'nina', text: 'Do not worry. I have seen worse. Twice.' }, { who: 'you', text: 'We only came to play.' }], legs: q[0] === 'cup' ? ['semi', 'final'] : null,
        };
      }),
      stars: { got: got.slice(0, at).reduce((a, b) => a + b, 0), max: 24 }, cup,
      offer: name === 'offer' ? { cards: ['rei', 'josedelu'].map(face), target: 'rei', sharp: true, line: 'Sign here, here, and on my other phone.' } : null,
      trophies: at > 5 ? [{ id: 'cup', name: 'THE DENTED CUP', icon: '🏆', text: 'Dropped twice. Once on purpose.' }] : [],
      news: { title: 'STRANGERS OWE BUS FARE', sub: 'Local woman “keeping very calm about it”, says local woman.' },
      champion: name === 'cleared'
        ? { news: { title: 'BIG MOO GOES ROUND', sub: 'For the first time in his life.' }, lines: [{ who: 'moo', text: 'Big Moo needs a moment.' }, { who: 'nina', text: 'You owe me eleven bus fares. Paris is far. Pay me there.' }], played: 11, won: 8, record: { w: 2, l: 2 }, stars: { got: 16, max: 24 }, mvp: team[3] }
        : null,
    };
  }

  // Six prizes at once: the most one match is likely to pay.
  const PRIZES = [
    ['THE DENTED CUP', '🏆', 'Dropped twice. Once on purpose.'], ['NINA POLVO', '🌪️', 'Can captain your crew now'], ['COWBELL', '🔔', 'Everybody near goes dizzy, and it costs nothing but your breath'],
    ['THE FRONT PAGE', '📰', 'Your face, their faces, one headline.'], ['+40 XP', '⭐', 'For your captain'], ['Champion Pack', '🌟', 'Sign one of three'],
  ].map(([name, icon, text]) => ({ name, icon, text }));

  // many: how many prizes, up to six
  function outcome(e, won, many) {
    e = e || 'dirt';
    const v = vm('cleared');
    const q = v.events.find((x) => x.e === e);
    const cup = e === 'cup';
    return {
      attempt: 'b1', e, n: q.n, leg: cup ? 'final' : '', replay: false, won: !!won, score: won ? [2, 1] : [1, 3], pens: null,
      stars: STARS[e].map((text, k) => ({ text, had: k === 2, got: k === 2 || (!!won && k < 2) })),
      news: won ? { title: 'STRANGERS LEARN TO SLIDE', sub: 'Pitch now has two new trenches and one new crew.' } : { title: 'DIRT 1, VISITORS 0', sub: 'The ground wins again, says the ground’s landlady.' },
      lines: [{ who: q.foe.id, text: won ? 'Fine. You may use the pitch. Not the crate.' : 'The dirt likes me better.' }, { who: 'you', text: 'Same time tomorrow?' }], foe: q.foe,
      rewards: many === undefined ? (won ? PRIZES.slice(0, 2) : []).map((r) => Object.assign({}, r)) : PRIZES.slice(0, many).map((r) => Object.assign({}, r)),
      meeting: q.foe.id === 'rival', cup: cup ? v.cup : null, moved: true, next: e === 'scout' ? 'offer' : cup ? 'bracket' : e === 'moo' && won ? 'champion' : 'map',
    };
  }

  // What the watcher says after a match. o: anything to change.
  const facts = (o) => Object.assign({ v: 1, attempt: 'b1', score: [2, 1], pens: null, winner: 0, goals: [], fights: [], punches: 0, slides: 0, reds: 0, yellows: 0, trailed: 0, conceded: 1, wall: 0 }, o);
  const goal = (o) => Object.assign({ team: 0, own: false, by: 'captain', special: false, strike: '', green: false, short: false, start: false, clock: 40 }, o);

  return { HOMES, PAIRS, E, STARS, PRIZES, career, ctx, plan, vm, outcome, facts, goal, face, lface, legend, foe };
});
