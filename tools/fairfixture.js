'use strict';
// Made-up designs and careers for the fair-play checks. Not a check itself, and nobody's
// real save. docs/legends/wave-4c-multiplayer.md
//   const fx = require('./fairfixture.js')(FS); // after the game's files are loaded
//   fx.designs()      { name: a raw design }, veterans, rookies and nonsense. New objects every call
//   fx.full           the names of those worth exactly the whole budget in a match
//   fx.legal          the names of those that are already as the creator would leave them
//   fx.shelf(names)   what localStorage holds on a device with these on its shelf
//   fx.device(career, names)   the same with a made-up career next to them (tools/crewfixture.js)
module.exports = function (FS) {
  const L = FS.Legends;
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const look = { skin: 2, hair: 'bun', hc: '#111111', beard: '', stache: false, acc: 'none', ac: '#ffd60a' };
  const power = (o) => Object.assign({ act: 'blast', fx: 'push', size: 1, cost: 'none', name: 'HOT SOUP', shout: 'SLURP!', color: '#ff7a1f', icon: '🥣', by: '' }, o);
  const five = (spd, sho, pas, skl, str) => ({ spd, sho, pas, skl, str });
  const man = (n, stats, w, o) => Object.assign({ n, num: 9, pos: 'fwd', look: copy(look), stats, perk: 'power', power: power(w) }, o);

  const MADE = {
    // Veterans: designs on the old budget of 446, spent to the last point.
    veteran: man('Old Hand', five(80, 92, 80, 90, 84), { act: 'shot', fx: 'knock', size: 2 }),
    spiky: man('All Pace', five(99, 99, 80, 82, 64), { act: 'shot', fx: 'knock', size: 3, cost: 'card' }), // two 99s
    wall: man('The Wall', five(90, 64, 93, 80, 99), { act: 'wave', fx: 'freeze', size: 2, cost: 'none' }, { pos: 'def', perk: 'tough' }),
    // Legal, but with points left over: his own choice, and never more than anybody else has.
    thrifty: man('Saver', five(78, 78, 78, 78, 78), {}),
    // Fresh rookies: 375 points from 65 to 80, any power for nothing.
    rookie: man('New Kid', five(78, 80, 72, 77, 68), {}, { rk: 1 }),
    loaded: man('Big Plans', five(74, 73, 80, 79, 69), { act: 'grow', fx: 'freeze', size: 3, cost: 'none' }, { rk: 1, pos: 'def' }),
    // Not legal: over the budget, wild numbers, words that are not on any list, somebody lying.
    greedy: man('Too Much', five(99, 99, 99, 99, 99), { act: 'wave', fx: 'freeze', size: 3 }),
    cheat: man('Fake Rookie', five(99, 99, 99, 99, 99), { act: 'grow', fx: 'knock', size: 3 }, { rk: 1 }),
    wild: man('Wild', { spd: 1e308, sho: -5, pas: '99', skl: null, str: 1.5 }, { act: '__proto__', fx: 'constructor', size: 9, cost: 'free' }),
    empty: {},
    // More than a design may say. None of it may come out the other end.
    stowaway: Object.assign(man('Carrier', five(80, 80, 80, 80, 80), {}), { xp: 1080, level: 10, picks: [{ l: 2, id: 'sho' }], career: { id: 'x' }, budget: 999, ovr: 99, lid: 'kabc1234', voice: 'joker' }),
  };
  const fx = { designs: () => copy(MADE), full: ['veteran', 'spiky', 'wall', 'rookie', 'loaded'], legal: ['veteran', 'spiky', 'wall', 'thrifty', 'rookie', 'loaded'] };
  fx.shelf = (names) => ({ 'fightsoccer.legends': JSON.stringify(L.cleanStore({ list: names.map((n) => L.clean(copy(MADE[n]))), cur: 0 })) });
  fx.device = (career, names) => Object.assign(require('./crewfixture.js')(FS).store(career), fx.shelf(names));
  return fx;
};
