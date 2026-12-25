'use strict';
// Made-up careers and people for the Rookie to Legend checks. Not a check itself.
//   const fx = require('./rookiefixture.js')(FS); // after the game's files are loaded
// Every call gives a new object. docs/legends/rookie-interface.md
module.exports = function (FS) {
  const G = FS.CareerGrowth;
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const person = (xp, picks, k) => Object.assign(G.fresh({ k: k || 'start' }), { xp, picks: picks || [] });
  // As v2 of the career wrote it: nothing about rules.
  function classic() {
    return copy({
      v: 2, id: 'fixold', rev: 7, seq: 3, origin: 'barcelona', captain: { kind: 'ready', id: 'mareo' }, captainOpen: false, captainDone: false,
      team: { gk: 'loco', out: ['tarzan', 'becks'], bench: ['chipi'] },
      people: { captain: person(130, [{ l: 2, id: 'sho' }, { l: 3, id: 'power' }], 'captain'), loco: person(110, [{ l: 2, id: 'ref' }]), tarzan: person(105, [{ l: 2, id: 'str' }]), becks: person(60, [{ l: 2, id: 'pas' }]), chipi: person(45, [], 'pack') },
      rival: { captain: 'chancla', gk: 'dibu', out: ['bala', 'rainha'], bench: [], people: { chancla: { xp: 100 }, dibu: { xp: 100 }, bala: { xp: 100 }, rainha: { xp: 90 } } },
      chapter: 'rio',
      chapters: { rio: { fx: { first: { plays: 1, lost: 0, won: true, score: [2, 1], pens: null }, pickup: { plays: 1, lost: 0, won: false, score: [0, 1], pens: null } }, goals: [], cleared: false, state: null } },
      meetings: [{ ch: 'rio', fx: 'first', seq: 1, won: true, score: [2, 1], pens: null }],
      packs: [], claimed: ['rio:first:done:0'], signing: { you: 'chipi', rival: null, replaced: null }, badges: [], captains: [],
      packN: 1, wins: 1, scouted: 0, target: null, tries: {}, passed: null, heat: 8,
    });
  }
  // The same place in the story under the Rookie rules.
  const rookie = () => Object.assign(classic(), { id: 'fixnew', rules: 'rookie' });
  // Far along: level 10, 9, 5 and 1, everything chosen but one.
  function long() {
    const s = rookie();
    const all = (stat, t3, t7, evo, m) => [{ l: 2, id: stat }, { l: 3, id: t3 }, { l: 4, id: stat }, { l: 5, id: evo }, { l: 6, id: stat }, { l: 7, id: t7 }, { l: 8, id: stat }, { l: 9, id: stat }, { l: 10, id: m }];
    s.people.captain = person(1200, all('sho', 'sweet', 'volley', 'speed', 'star'), 'captain');
    s.people.loco = person(900, all('ref', 'react', 'ice', 'wait', 'brick').slice(0, 8));
    s.people.tarzan = person(300, all('str', 'speed', 'slide', 'wide', 'bully').slice(0, 3)); // level 5, its evolution waiting
    s.people.becks = person(10);
    return s;
  }
  return {
    person, classic, rookie, long,
    keeper: () => ({ id: 'loco', person: person(280, [{ l: 2, id: 'ref' }, { l: 3, id: 'react' }, { l: 4, id: 'div' }]) }),
    pending: () => ({ id: 'tarzan', person: person(45) }), // level 2, nothing chosen yet
    rival: () => copy(long().rival),
    // From the old creator, or a friend's link: far over what a rookie may have.
    imported: () => ({
      n: 'Abuela', num: 9, pos: 'fwd', look: { skin: 2, hair: 'bun', hc: '#111111', beard: '', stache: false, acc: 'none', ac: '#ffd60a' },
      stats: { spd: 90, sho: 99, pas: 72, skl: 90, str: 61 }, perk: 'power',
      power: { act: 'wave', fx: 'freeze', size: 3, cost: 'dizzy', name: 'COLD SOUP', shout: 'SLURP!', color: '#7fe9ff', icon: '🥣', by: '' },
    }),
  };
};
