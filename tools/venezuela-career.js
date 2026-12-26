'use strict';
// A made-up career that has cleared Rio, Buenos Aires and Paris, by the career's own
// rules, with made-up results. For the Venezuela preview and its checks: nobody's real
// save is read. Works in a page and in node.
//   const kit = VenezuelaCareer(FS);  const c = kit.cleared({ slot, home, custom, losing });
(function (make) {
  if (typeof module !== 'undefined' && module.exports) module.exports = make;
  else window.VenezuelaCareer = make;
})(function (FS, fixtures) {
  const par = fixtures.par(FS);
  const bue = fixtures.bue(FS);
  // A home the player makes up, with the longest names there can be.
  const MINE = { custom: { name: 'WWWWWWWWWWWW', crew: 'WWWWWWWWWWWWWWWWWW', kit: 3, rival: 'MMMMMMMMMMMM', rivalCrew: 'MMMMMMMMMMMMMMMMMM', rivalKit: 4 } };
  const HOMES = Object.keys(FS.Career.ORIGINS).concat('mine');

  const ended = (p, score) => ({ attempt: p.attempt, score, pens: null, winner: score[0] > score[1] ? 0 : 1, report: par.tale(p, score, 'engines') });
  const won = (p) => ended(p, [2, 1]);
  const lost = (p) => ended(p, [1, 3]);

  // Every training choice that waits: the first thing on offer.
  function train(c) {
    for (let i = 0; i < 200 && c.view().training.length; i++) {
      const key = c.view().training[0];
      const q = c.choice(key).options.find((o) => !o.off);
      if (!q || c.train(key, q.id) === false) return;
    }
  }
  // Every pack that waits: the first card. Some come sealed, with a theme to pick.
  function unpack(c) {
    for (let i = 0; i < 20 && c.view().stage === 'pack'; i++) {
      let p = c.view().pack;
      if (!p.offer && p.themes && c.theme) {
        c.theme(p.id, p.themes[0].id || p.themes[0]);
        p = c.view().pack;
      }
      const bench = c.view().team.bench;
      if (p && p.offer) c.choose(p.offer[0].id, p.id, bench.length ? bench[bench.length - 1].id : undefined);
    }
  }
  // Powers won off the pitch go in the forge box too, as the road does it.
  function box(rewards) {
    for (const r of rewards || []) if (r.power) FS.Legends.keepPower(r.power, true);
    FS.Legends.save();
  }
  function rio(c, o) {
    c.start(o.home === 'mine' ? MINE : o.home);
    for (let i = 0; i < 60 && c.view().stage !== 'cleared'; i++) {
      const v = c.view();
      if (v.stage === 'pack') unpack(c);
      else if (v.stage === 'captain') c.captain(o.custom ? par.ctx('barcelona', { custom: true }).you.captain : null);
      else {
        const p = c.begin();
        c.finish(i ? won(p) : ended(p, [1, 2]));
        train(c);
      }
    }
  }
  function own(c, id, play) {
    if (!c.travel(id)) throw new Error('no way to ' + id + ': ' + c.view().stage);
    for (let i = 0; i < 40 && c.view().stage !== 'cleared'; i++) {
      unpack(c);
      const v = c.own.view(id);
      if (v.stage === 'cleared') break;
      play(v);
      train(c);
    }
    unpack(c);
  }
  function bueOnce(c, losing) {
    return (v) => {
      if (v.stage === 'offer') return c.own.act('bue', { a: 'sign', id: v.offer.cards[0].id });
      const p = c.own.begin('bue');
      const r = p.e === 'uninvited' || (p.e === 'revenge' && losing) ? lost(p) : won(p);
      box((c.own.finish(r, bue.facts(Object.assign({ goals: [bue.goal(), bue.goal({ special: true }), bue.goal({ team: 1 })] }, r))) || {}).rewards);
    };
  }
  function parOnce(c, losing) {
    return (v) => {
      if (v.at === 1 && !v.look.id) c.own.act('par', { a: 'dress', id: 'feet' });
      const p = c.own.begin('par');
      const r = losing && p.e === 'guests' ? lost(p) : won(p);
      box((c.own.finish(r, par.facts(Object.assign({ goals: [par.goal({ assist: p.sides[0].out[1] }), par.goal({ trick: true, mark: 7 }), par.goal({ team: 1, mark: 0 })], style: [92, 40], rank: 2, ovations: 1, wants: 1 }, r))) || {}).rewards);
    };
  }

  // o: { slot: 'classic' | 'rookie', home, custom, losing (your rival has won every derby since) }
  function cleared(o) {
    o = Object.assign({ slot: 'classic', home: 'barcelona' }, o);
    if (!HOMES.includes(o.home)) o.home = 'barcelona';
    const c = FS.Career.create({ slot: o.slot });
    c.load();
    rio(c, o);
    own(c, 'bue', bueOnce(c, o.losing));
    own(c, 'par', parOnce(c, o.losing));
    return c;
  }
  return { HOMES, MINE, cleared, unpack, train, box, ended, won, lost, par, bue };
});
