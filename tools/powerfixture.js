'use strict';
// Made-up plans, match lines and views for the Wave 2 checks. Not a check itself.
//   const px = require('./powerfixture.js')(FS); // after the game's files are loaded
// Every call gives a new object. docs/legends/powers-interface.md
module.exports = function (FS) {
  const M = FS.MoveList;
  const K = FS.CareerRookie;
  const kit = (a, b) => ({ c1: a, c2: b, shorts: '#111111', socks: a, gk: '#2ec4b6' });
  const legend = (n, power) => FS.Legends.toRookie({
    n, num: 9, pos: 'fwd', look: { skin: 2, hair: 'bun', hc: '#111111', beard: '', stache: false, acc: 'none', ac: '#ffd60a' },
    stats: { spd: 76, sho: 75, pas: 77, skl: 78, str: 69 }, perk: 'power',
    power: Object.assign({ act: 'blast', fx: 'push', size: 2, cost: 'tired', name: 'HOT SOUP', shout: 'SLURP!', color: '#ff7a1f', icon: '🥣', by: '' }, power),
  });
  // sides: [{ gk, out: [a, b], level or lv: { key: n }, mv: { key: id }, up: { key: picks } }, ...]
  function plan(o) {
    o = o || {};
    const sides = (o.sides || [{}, {}]).map((q, t) => Object.assign({ gk: t ? 'dibu' : 'loco', out: t ? ['bala', 'rainha'] : ['oscar', 'becks'], level: 7, mv: {} }, q));
    const base = {
      v: 2, attempt: 'c1', chapter: 'rio', fixture: 'first', n: 1, kind: 'match', title: 'Sample', replay: false,
      venue: o.venue || 'rio', difficulty: o.difficulty || 'normal', duration: o.duration || 90, items: o.items || [], ending: o.ending || 'pens', fight: null, start: o.start || null,
      sides: sides.map((q, t) => ({ name: t ? 'THEM' : 'YOU', short: t ? 'THM' : 'YOU', full: t ? 'Them' : 'You', kit: t ? kit('#d62828', '#ffffff') : kit('#ffd60a', '#1d3557'), captain: q.captain || legend(t ? 'Tia' : 'Abuela'), gk: q.gk, out: q.out.slice() })),
    };
    const who = (q) => ['captain', q.gk].concat(q.out).reduce((a, k) => {
      const level = (q.lv && q.lv[k]) || q.level;
      const star = k === 'captain' ? FS.Legends.star(q.captain || legend('x')) : K.star(k);
      a[k] = { level, picks: (q.up && q.up[k]) || K.picks(star, level), mv: q.mv[k] };
      return a;
    }, {});
    return K.dress(base, { you: who(sides[0]), rival: who(sides[1]), level: 1, boss: !!o.boss });
  }
  const line = (team, key, id, o) => Object.assign({ team, key, id, evo: null, uses: 0, good: 0, goals: 0, assists: 0, saves: 0, wins: 0, target: 0, recoveries: 0, feat: 0, tags: [] }, o);
  const lines = () => [
    line(0, 'loco', 'loco.pinball', { uses: 2, good: 1, saves: 2, feat: 1 }),
    line(0, 'captain', 'c.cross', { uses: 1, good: 1, assists: 1, target: 2, feat: 1 }),
    line(0, 'oscar', 'oscar.zilla', { evo: 'time', uses: 1, good: 1, wins: 2, recoveries: 4 }),
    line(0, 'becks', 'becks.corner', { uses: 2, good: 1, assists: 1, target: 1, feat: 1 }),
    line(1, 'dibu', 'dibu.mind', { uses: 1 }), line(1, 'captain', 'c.basic'), line(1, 'bala', 'bala.ricochet', { uses: 1 }), line(1, 'rainha', 'rainha.samba'),
  ];
  const at = { ch: 'rio', foe: 'Chancla' };
  const P = () => ({
    eq: { becks: 'becks.corner' }, ch: { becks: { n: 1, tags: [], easy: 3, by: '' } }, seen: ['bala.ricochet', 'becks.corner'],
    got: { 'becks.bend': {}, 'becks.corner': Object.assign({}, at), 'becks.evo': {} },
    use: { 'becks.corner': { uses: 3, good: 2, goals: 0, assists: 2, saves: 0, wins: 0, first: Object.assign({}, at), foil: Object.assign({}, at) } },
  });
  const words = { tip: 'Curls a pass around one defender.', act: 'With the ball', warn: 'A curved line on the ground', weak: 'The receiver stands still for a moment', beat: 'Stand next to the receiver', clue: 'Straight lines are for buses.' };
  // state: how far along. 'new' level 1, 'mid' level 7, 'open' level 9, 'done' level 10.
  function playerView(key, state) {
    key = key || 'becks';
    const level = { new: 1, mid: 7, open: 9, done: 10 }[state || 'mid'];
    const star = key === 'captain' ? { n: 'Abuela', pos: 'fwd' } : FS.STARS.find((s) => s.id === key);
    const all = M.of(key);
    const on = (level >= 3 ? all.find((q) => q.slot === 3) : all[0]).id;
    return {
      key, n: star.n, pos: star.pos, level, equipped: on,
      moves: all.map((q) => {
        const open = level >= q.slot;
        return Object.assign({}, words, { id: q.id, slot: q.slot, kind: q.slot === 10 ? 'legend' : key === 'captain' && q.from ? 'own' : 'core', name: q.name, icon: q.icon, state: q.id === on ? 'on' : open ? 'open' : 'locked', lock: open ? '' : 'Reach level ' + q.slot, note: '', seen: open, got: open, foil: q.id === on, uses: open ? 3 : 0 });
      }),
      evo: { level: 5, state: level < 5 ? 'none' : 'asleep', name: level < 5 ? '' : 'WHIP IT', icon: '🚀', text: level < 5 ? '' : 'Shot 15% faster', works: [all[0].id] },
      challenge: { state: level < 9 ? 'locked' : level < 10 ? 'open' : 'done', by: level < 10 ? '' : 'feat', feat: { text: 'Assist with Around the Corner', n: level < 10 ? 0 : 1, need: 1 }, easy: { text: 'Shots on target', n: 3, need: 6 } },
    };
  }
  function albumView() {
    const STATES = ['foil', 'got', 'seen', 'hidden', 'hidden'];
    const stars = FS.STARS.map((s, i) => {
      const ids = M.ENTRIES.filter((id) => id.split('.')[0] === s.id);
      const entries = ids.map((id, j) => {
        const q = M.get(id);
        const state = i === 0 ? 'foil' : i > 15 ? 'hidden' : STATES[Math.max(0, j - (i % 3))];
        const hid = state === 'hidden';
        const got = state === 'got' || state === 'foil';
        return { id, kind: !q ? 'evo' : q.slot === 10 ? 'legend' : 'core', slot: q ? q.slot : 5, state, fresh: i === 1 && got, name: hid ? null : q ? q.name : 'UPGRADE', icon: hid ? '❔' : q ? q.icon : '⬆️', clue: words.clue, tip: hid ? '' : words.tip, act: hid ? '' : words.act, warn: hid ? '' : words.warn, weak: hid ? '' : words.weak, beat: hid ? '' : words.beat, facts: { uses: got ? 4 : 0, good: 2, goals: 1, assists: 2, saves: 0, wins: 0 }, story: { got: got && j ? at : null, first: got ? at : null, foil: state === 'foil' ? at : null } };
      });
      const got = entries.filter((e) => e.state === 'got' || e.state === 'foil').length;
      return { id: s.id, n: s.n, pos: s.pos, got, mastered: entries[4].state === 'foil', entries };
    });
    const got = stars.reduce((a, s) => a + s.got, 0);
    return { got, of: 110, foils: 9, mastered: 1, masters: 22, fresh: [], stars };
  }
  return { legend, plan, line, lines, at, P, playerView, albumView };
};
