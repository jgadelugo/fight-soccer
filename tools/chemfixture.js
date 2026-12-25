'use strict';
// Sample chemistry data, one of each shape in docs/legends/chemistry.md, for
// tools/chemviewcheck.js and tools/chempreview.html. Not a check itself.
//   const cf = require('./chemfixture.js')(FS, fx);   // fx: tools/careerfixture.js
//   cf.vm('long', 'some')  cf.news()  cf.done('full')
// The second word of vm: 'new' (a new career), 'some', 'max' (six bonds at the top).
module.exports = function (FS, fx) {
  const C = () => FS.Chemistry;
  const lite = (id) => {
    const d = C().DUOS[id];
    return { id, name: d.name, icon: d.icon, color: d.color, text: d.text, counter: d.counter };
  };
  const tierAt = (x) => C().TIERS.filter((t) => x >= t.at).pop();
  const tier = (t) => ({ n: t.n, name: t.name, icon: t.icon, color: t.color, at: t.at, text: t.text });
  const order = (a, b) => (a.key < b.key ? [a, b] : [b, a]);

  // o: x, games, wins, fired, have (by duo), duo, on, friends
  function bond(a, b, o) {
    o = o || {};
    const who = order(a, b);
    const x = o.x || 0;
    const t = tierAt(x);
    const next = C().TIERS[t.n + 1];
    const ids = a.pos === 'gk' || b.pos === 'gk' ? ['wall'] : ['engines', 'magic', 'force'];
    if (o.friends) ids.push('friends');
    const story = ids.map((id) => {
      const d = C().DUOS[id];
      const have = id === 'friends' ? 0 : (o.have && o.have[id]) || 0;
      return Object.assign(lite(id), { how: d.how, have, need: d.need, open: t.n >= 1 && have >= d.need });
    });
    const open = story.filter((s) => s.open && s.id !== 'friends');
    const duo = o.duo !== undefined ? o.duo : open.length ? open[0].id : null;
    const first = story[0];
    return {
      key: who.map((c) => c.key).join('|'), who, x, tier: tier(t), next: next ? { name: next.name, at: next.at, left: next.at - x } : null,
      along: next ? (x - t.at) / (next.at - t.at) : 1, games: o.games || 0, wins: o.wins || 0, fired: o.fired || 0, story, duo, on: !!o.on,
      tips: !next ? ['Nothing left to prove. Keep them together.'] : duo ? ['Win matches with both of them on the pitch.', 'Make goals for each other: that counts most.'] : [first.how + ': ' + first.have + ' of ' + first.need + ' for ' + first.name + '.', 'Start both of them. Winning together counts for more.', 'A win against your rival is worth even more.'],
    };
  }
  const duoOf = (p, id) => Object.assign({ key: p.key, who: p.who, tier: Math.max(1, p.tier.n) }, lite(id || p.duo));

  // The six of a four, in the order captain-out, captain-out, out-out, captain-keeper, out-keeper twice.
  const SIX = [[0, 1], [0, 2], [1, 2], [0, 3], [1, 3], [2, 3]];
  const SOME = [
    { x: 74, games: 12, wins: 8, fired: 3, have: { engines: 2, magic: 3, force: 3 }, on: true, friends: true },
    { x: 28, games: 6, wins: 3, have: { engines: 1, magic: 2 } },
    { x: 31, games: 7, wins: 4, have: { engines: 2 } },
    { x: 12, games: 3, wins: 1, have: { wall: 2 } },
    { x: 66, games: 11, wins: 7, fired: 1, have: { wall: 6 } },
    { x: 8, games: 2, wins: 1 },
  ];
  const MAXED = { x: C().MAX, games: 999, wins: 876, fired: 214, have: { engines: 9, magic: 9, force: 9, wall: 9 } };

  function chem(v, how) {
    how = how || 'some';
    const t = v.team;
    const team = [t.captain, t.out[0], t.out[1], t.gk];
    let pairs = SIX.map(([i, j], n) => bond(team[i], team[j], how === 'new' ? {} : how === 'max' ? Object.assign({}, MAXED, { on: true, friends: n === 0, duo: n === 1 ? 'magic' : undefined }) : Object.assign({}, SOME[n], { on: true })));
    if (how !== 'new') {
      // History with people on the bench.
      t.bench.forEach((c, i) => {
        pairs.push(bond(team[1 + (i % 2)], c, c.pos === 'gk' ? { x: 44, games: 9, wins: 5, have: { wall: 6 } } : { x: Math.max(4, 90 - i * 17), games: 14 - i, wins: 7 - i, have: { engines: 2, magic: 5, force: i } }));
        pairs.push(bond(team[0], c, { x: Math.max(4, 40 - i * 7), games: 5, wins: 2 }));
      });
    }
    pairs = pairs.filter((p) => new Set(p.who.map((c) => c.pos === 'gk')).size > 1 || p.who[0].pos !== 'gk');
    pairs.sort((a, b) => b.x - a.x || (a.key < b.key ? -1 : 1));
    const find = (n) => pairs.find((p) => p.key === order(team[SIX[n][0]], team[SIX[n][1]]).map((c) => c.key).join('|'));
    const duos = how === 'new' ? [] : how === 'max' ? [duoOf(find(1), 'magic'), duoOf(find(4), 'wall'), duoOf(find(0), 'friends')] : [duoOf(find(0)), duoOf(find(4)), duoOf(find(0), 'friends')];

    const swaps = {};
    t.bench.forEach((c, n) => {
      swaps[c.id] = {};
      [t.gk].concat(t.out).forEach((s, i) => {
        if ((s.pos === 'gk') !== (c.pos === 'gk')) return;
        swaps[c.id][s.id] = how === 'new' ? { gain: [], lose: [], bond: 0 } : [
          { gain: [], lose: [lite('wall')], bond: -18 },
          { gain: [lite('force')], lose: [lite('engines'), lite('friends')], bond: -46 },
          { gain: [lite('engines')], lose: [], bond: 31 },
        ][(i + n) % 3];
      });
    });

    const r = v.rival.team;
    const gk = r.find((c) => c.pos === 'gk') || r[0];
    const cap = r.find((c) => c.key === 'captain') || r[1];
    const rt = [cap].concat(r.filter((c) => c !== gk && c !== cap), gk);
    const theirs = SIX.map(([i, j], n) => bond(rt[i], rt[j], how === 'new' ? {} : how === 'max' ? MAXED : [{ x: 82, have: { engines: 3 } }, { x: 22 }, { x: 9 }, { x: 14 }, { x: 3 }, { x: 40, have: { wall: 6 } }][n]));
    const rd = how === 'new' ? [] : how === 'max' ? [duoOf(theirs[0], 'force'), duoOf(theirs[5], 'wall')] : [duoOf(theirs[0]), duoOf(theirs[5])];
    return { tiers: C().TIERS.map(tier), pairs, duos, lead: null, swaps, rival: { pairs: theirs.slice().sort((a, b) => b.x - a.x), duos: rd } };
  }

  // The career's own sample, with chemistry in it.
  function vm(name, how) {
    const v = fx.vm(name);
    v.chem = chem(v, how);
    return v;
  }

  // One of each: a new tier, a higher one with a duo, a new duo, the friends.
  function news() {
    const v = vm('long', 'some');
    const t = v.team;
    const first = bond(t.out[0], t.out[1], { x: 20, games: 5, wins: 3 });
    const high = bond(t.captain, t.out[0], { x: C().MAX, games: 30, wins: 22, have: { engines: 4 }, on: true });
    const got = bond(t.gk, t.out[1], { x: 64, games: 11, wins: 6, have: { wall: 6 }, on: true });
    const old = bond(t.captain, t.out[1], { x: 22, games: 6, wins: 4, friends: true });
    return [
      { k: 'tier', pair: first, tier: first.tier, duo: null },
      { k: 'tier', pair: high, tier: high.tier, duo: null },
      { k: 'duo', pair: got, tier: got.tier, duo: lite('wall') },
      { k: 'duo', pair: old, tier: old.tier, duo: lite('friends') },
    ];
  }

  // name: 'full' (long names, new tiers, both sides fired), 'quiet' (bonds only), 'empty'
  function done(name) {
    name = name || 'full';
    if (name === 'empty') return { gains: [], news: [], fired: [] };
    const v = vm(name === 'full' ? 'long' : 'twist', 'some');
    const t = v.team;
    const gain = (a, b, was, now) => ({ key: order(a, b).map((c) => c.key).join('|'), who: order(a, b), gained: now - was, parts: [{ text: 'Played', n: 4 }, { text: 'Won', n: 3 }], before: { x: was, tier: tierAt(was).n }, after: { x: now, tier: tierAt(now).n } });
    const gains = [gain(t.captain, t.out[0], 55, 68), gain(t.gk, t.out[1], 30, 39), gain(t.out[0], t.out[1], 12, 16), gain(t.captain, t.gk, 4, 8)];
    const fired = (id, n, you) => ({ id, name: C().DUOS[id].name, icon: C().DUOS[id].icon, n, you });
    return name === 'quiet' ? { gains: gains.slice(2, 3), news: [], fired: [] } : { gains, news: news().slice(0, 1), fired: [fired('engines', 12, true), fired('wall', 3, true), fired('force', 2, false), fired('magic', 1, false)] };
  }

  return { lite, bond, chem, vm, news, done };
};
