'use strict';
// Sample career data for the checks, one of each shape in
// docs/legends/career-interface.md. Not a check itself.
//   const fx = require('./careerfixture.js')(FS);  // after the game's files are loaded
//   fx.vm('hub')  fx.plan(4)  fx.outcome()  fx.origins()  fx.save()
module.exports = function (FS) {
  const star = (id) => FS.STARS.find((s) => s.id === id);
  const NAMES = { mareo: 'DJ Mareo', chancla: 'Tía Chancla', siesta: 'Profe Siesta', beto: 'Yeti Beto', iman: 'Don Imán', nonna: 'Nonna Cañón' };
  const legend = (id) => (id === 'salsa' ? FS.Ladder.BOSSES[0].legend : Array.from(FS.Rivals).find((r) => r.n === NAMES[id]));

  function growth(xp, gk) {
    const level = xp >= 80 ? 3 : xp >= 40 ? 2 : 1;
    return { level, xp, from: [0, 40, 80][level - 1], next: [40, 80, null][level - 1], boost: { stat: gk ? 'THROWING' : 'PASSING', plus: (level - 1) * 2 } };
  }
  function card(id, xp) {
    const s = star(id);
    const g = growth(xp || 0, s.pos === 'gk');
    const stats = Object.assign({}, s.stats);
    const k = s.pos === 'gk' ? 'thr' : 'pas';
    stats[k] = Math.min(99, stats[k] + g.boost.plus);
    return Object.assign({ key: id, id, n: s.n, num: s.num, pos: s.pos, legend: false, star: s, ovr: s.ovr, stats, special: { name: s.sig.name, tip: s.sig.tip, icon: '★' }, perk: s.perkT }, g);
  }
  function captain(id, xp) {
    const l = legend(id);
    const s = FS.Legends.star(FS.Legends.clean(l));
    const g = growth(xp || 0, false);
    const stats = Object.assign({}, s.stats, { pas: Math.min(99, s.stats.pas + g.boost.plus) });
    return Object.assign({ key: 'captain', id, n: s.n, num: s.num, pos: s.pos, legend: true, star: s, ovr: s.ovr, stats, special: { name: s.sig.name, tip: s.sig.tip, icon: l.power.icon }, perk: s.perkT }, g);
  }

  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  const LOCAL_KIT = kit('#d43b2a', '#f2f2f2', '#22222c', '#f2f2f2', '#ffb703');
  const ORIGINS = {
    barcelona: { id: 'barcelona', name: 'Barcelona', kind: 'city', short: 'BCN', crew: 'Rompeolas', kit: kit('#12b5a6', '#fff3d6', '#0d3b4c', '#fff3d6', '#ff8a1f') },
    madrid: { id: 'madrid', name: 'Madrid', kind: 'city', short: 'MAD', crew: 'Gatos del Barrio', kit: kit('#7a3ff2', '#ffd60a', '#22143f', '#ffd60a', '#6dfc9a') },
    brazil: { id: 'brazil', name: 'Brazil', kind: 'country', short: 'BRA', crew: 'Faísca', kit: kit('#ff7a1a', '#18181f', '#18181f', '#ff7a1a', '#19e6ff') },
    argentina: { id: 'argentina', name: 'Argentina', kind: 'country', short: 'ARG', crew: 'La Yapa', kit: kit('#e83e8c', '#ffffff', '#3a1030', '#ffffff', '#c7f000') },
  };
  const PAIRS = [['barcelona', 'madrid', 'mareo', 'chancla'], ['madrid', 'barcelona', 'chancla', 'mareo'], ['brazil', 'argentina', 'iman', 'beto'], ['argentina', 'brazil', 'beto', 'iman']];
  const origins = () => PAIRS.map((p) => ({ origin: ORIGINS[p[0]], rival: ORIGINS[p[1]], captain: captain(p[2]), rivalCaptain: captain(p[3]) }));

  const TITLES = [['rival', 'FIRST MEETING'], ['local', 'THE PICKUP GAME'], ['twist', 'TURBO STREET'], ['derby', 'THE REMATCH'], ['boss', 'CAPT. SALSA']];
  const BLURBS = [
    'Rio, one cage, two crews. Madrid got here first.', 'Profe Siesta runs the morning game. Bring your new signing.', 'Nonna’s rules: only TURBO drops.',
    'Madrid again, and this time they have your card.', 'The king of the neighbourhood. Beat him and Rio is yours.',
  ];
  const TWISTS = ['', '', 'Only TURBO drops', '', 'Only FUEGO and TURBO drop'];
  const RESULTS = [{ won: false, score: [1, 2], pens: null }, { won: true, score: [3, 1], pens: null }, { won: true, score: [1, 1], pens: [3, 2] }, { won: true, score: [2, 1], pens: null }, { won: true, score: [2, 0], pens: null }];
  const XP = [0, 20, 50, 80, 110, 140];
  const SQUADS = {
    siesta: ['arana', 'capitano', 'diez'], nonna: ['arana', 'caroloca', 'zizou'], salsa: ['arana', 'juancho', 'kyky'],
  };

  // name: 'new' (before match 1), 'signing', 'signed' (before match 2), 'twist', 'derby', 'captain', 'boss', 'retry', 'cleared'
  function vm(name) {
    name = name || 'signed';
    const done = { new: 0, signing: 1, signed: 1, twist: 2, derby: 3, captain: 4, boss: 4, retry: 4, cleared: 5 }[name];
    const stage = { signing: 'signing', captain: 'captain', cleared: 'cleared' }[name] || 'match';
    const n = Math.min(5, done + 1);
    const signed = done >= 1 && name !== 'signing';
    const xp = XP[done] + (name === 'retry' ? 20 : 0);
    const chipi = signed ? card('chipi', Math.max(0, xp - 20)) : null;
    const theirs = signed ? ['bala', 'oscar'] : ['bala', 'rainha'];
    const rivalTeam = [card('dibu'), captain('chancla')].concat(theirs.map((id) => card(id)));
    const who = ['', 'siesta', 'nonna', '', 'salsa'][n - 1];
    const meetings = RESULTS.filter((r, i) => i < done && (i === 0 || i === 3));
    const record = { w: meetings.filter((r) => r.won).length, l: meetings.filter((r) => !r.won).length };
    const last = meetings.length ? Object.assign({ n: meetings.length > 1 ? 4 : 1 }, meetings[meetings.length - 1]) : null;
    const line = !last ? 'This cage is ours. Ask anybody.' : last.won ? 'Enjoy it. I am already counting the days.' : 'Two one. I had it printed on a shirt.';
    const team = {
      captain: captain('mareo', xp), gk: card('loco', xp), out: signed ? [card('tarzan', xp), chipi] : [card('tarzan', xp), card('becks', xp)],
      bench: signed ? [card('becks', 20)] : [], suggested: signed ? ['tarzan', 'chipi'] : ['tarzan', 'becks'],
    };
    return {
      saved: true, origin: ORIGINS.barcelona, stage,
      rival: { origin: ORIGINS.madrid, captain: captain('chancla'), line, record, last, team: rivalTeam, signed: signed ? card('oscar') : null },
      fixtures: TITLES.map((t, i) => ({ n: i + 1, kind: t[0], title: t[1], state: i < done ? 'done' : i === done && stage === 'match' ? 'next' : 'locked', result: i < done ? RESULTS[i] : null })),
      fixture: {
        n, kind: TITLES[n - 1][0], title: TITLES[n - 1][1], blurb: BLURBS[n - 1], twist: TWISTS[n - 1], retry: name === 'retry',
        opponent: who
          ? { name: captain(who).n, kit: LOCAL_KIT, line: who === 'salsa' ? FS.Ladder.BOSSES[0].taunt : 'Shoes on? Good. Let us play.', captain: captain(who), team: [card(SQUADS[who][0]), captain(who), card(SQUADS[who][1]), card(SQUADS[who][2])] }
          : { name: 'Madrid', kit: ORIGINS.madrid.kit, line, captain: captain('chancla'), team: rivalTeam },
      },
      team,
      offer: name === 'signing' ? [card('chipi'), card('oscar'), card('magic')] : null,
      signing: signed ? { you: chipi, rival: card('oscar'), replaced: card('rainha') } : null,
      captain: { unlocked: done >= 4, custom: false },
      summary: name === 'cleared' ? { record, played: 5, won: 4, favorite: chipi, team: [team.gk, team.captain].concat(team.out) } : null,
    };
  }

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
      v: 1, attempt: 'c' + n, fixture: n, kind: TITLES[n - 1][0], replay: false, venue: 'rio', difficulty: n > 3 ? 'normal' : 'easy', duration: 90,
      items: n === 3 ? ['turbo'] : n === 5 ? ['fuego', 'turbo'] : null, ending: 'pens',
      sides: [
        { name: 'Barcelona', short: 'BCN', full: O.barcelona.crew, kit: O.barcelona.kit, captain: FS.Legends.clean(legend('mareo')), gk: 'loco', out: n > 1 ? ['tarzan', 'chipi'] : ['tarzan', 'becks'], boost: { captain: up, loco: up, tarzan: up } },
        them,
      ],
    };
  }

  const result = (o) => Object.assign({ attempt: 'c1', score: [1, 2], pens: null, winner: 1 }, o);

  // After match 1 (lost), or a won match 2 where three players reach level 2.
  function outcome(won) {
    const v = vm(won ? 'twist' : 'signing');
    const gain = won ? 30 : 20;
    return {
      attempt: won ? 'c2' : 'c1', fixture: won ? 2 : 1, kind: won ? 'local' : 'rival', replay: false, won: !!won, score: won ? [3, 1] : [1, 2], pens: null,
      line: won ? 'Not bad. Class dismissed.' : 'Two one. I had it printed on a shirt.', headline: won ? 'CLASS DISMISSED' : 'MADRID TAKE THE FIRST ONE',
      opponent: won ? { name: 'Profe Siesta', kit: LOCAL_KIT, captain: captain('siesta') } : { name: 'Madrid', kit: ORIGINS.madrid.kit, captain: captain('chancla') }, record: { w: 0, l: 1 },
      gains: [v.team.gk, v.team.captain].concat(v.team.out).map((c) => {
        const xp = c.xp - gain;
        const was = xp >= 80 ? 3 : xp >= 40 ? 2 : 1;
        return { card: c, gained: gain, before: { level: was, xp }, after: { level: c.level, xp: c.xp }, up: c.level > was };
      }),
      next: won ? 'match' : 'signing',
    };
  }

  // What the save should hold. The exact layout is js/career.js's own business.
  const save = () => ({
    v: 1, origin: 'barcelona', seq: 1, fixture: 2, attempt: null,
    captain: { kind: 'ready', id: 'mareo' }, team: { gk: 'loco', out: ['tarzan', 'chipi'], bench: ['becks'] },
    rival: { captain: 'chancla', gk: 'dibu', out: ['bala', 'oscar'] },
    xp: { captain: 20, loco: 20, tarzan: 20, becks: 20, chipi: 0 },
    results: [{ n: 1, won: false, score: [1, 2], pens: null }],
    offer: null, signing: { you: 'chipi', rival: 'oscar', replaced: 'rainha' }, captainDone: false,
  });

  return { ORIGINS, card, captain, legend, origins, vm, plan, result, outcome, save };
};
