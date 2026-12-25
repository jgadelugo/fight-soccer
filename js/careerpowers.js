'use strict';
// Fight Soccer — Road to Legend: the switchable moves inside a Rookie career: what the
// career keeps of them, who plays with what, and what a match did for them. The rules are
// js/careermoves.js, the album js/poweralbum.js. docs/legends/powers-interface.md
// Started by js/career.js with its helpers. A Classic career never comes here.
window.FS.CareerPowers = function (H) {
  const FS = window.FS;
  const M = FS.MoveList;
  const CM = FS.CareerMoves;
  const L = FS.Legends;
  const K = FS.CareerRookie;
  const { has, obj, copy, G, members, playing, current, captainLegend, cardOf, star } = H;
  const Q = {};
  const levelOf = (s, key) => G.levelOf((s.people[key] || {}).xp || 0).level;
  // The upgrade somebody has picked, if any.
  const evoOf = (p) => ((p && p.picks.find((q) => q.l === M.EVO_LEVEL)) || {}).id || null;
  const line = (s, key) => ({ key, level: levelOf(s, key), evo: levelOf(s, key) >= M.EVO_LEVEL ? evoOf(s.people[key]) : null });
  const crew = (s, keys) => (keys || members(s)).map((k) => line(s, k));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  Q.fresh = () => CM.fresh();
  // Puts down what everybody's level has earned. at: where that happened, or null.
  Q.sync = (s, at) => {
    s.powers = CM.sync(CM.read(s.powers), crew(s), at);
  };
  // As it is, for a career from before there was anything to switch: no past is made up.
  Q.read = (s) => {
    const old = !obj(s.powers);
    s.powers = CM.read(s.powers);
    if (old) Q.sync(s, null);
  };
  // Where something was earned that no match gave.
  Q.here = (s) => ({ ch: current(s).id, foe: '' });

  // ---------------------------------------------------------------- who plays with what
  Q.moveOf = (s, key, ctx) => CM.equipped(s.powers, key, levelOf(s, key), ctx);
  // The captain's own power as he is known for: { small, whole }.
  const powerOf = (s) => {
    const whole = captainLegend(s).power;
    return { small: L.basic(whole), whole };
  };
  // A chapter has sewn the captain another power for tonight.
  function sewn(s, legend) {
    const own = powerOf(s);
    const now = L.cleanPower(legend.power);
    return !same(now, L.cleanPower(own.small)) && !same(now, L.cleanPower(own.whole));
  }
  // The card a chapter draws of one of yours says the special he has switched to.
  Q.worn = function (s, key, who, legend, ctx) {
    const m = Q.card(s, key, ctx);
    if (!m || m.slot === 1 || m.id === 'c.full' || (legend && sewn(s, legend))) return who;
    return Object.assign({}, who, { sig: Object.assign({}, who.sig, { name: m.name, tip: m.tip || who.sig.tip }) });
  };
  // Your four, for K.dress. Only who has switched is named, and your captain always is:
  // his plain special is the small one his card shows.
  Q.yours = function (s, side, ctx) {
    const out = {};
    for (const k of ['captain', side.gk].concat(side.out)) {
      if (!has(s.people, k)) continue;
      const id = Q.moveOf(s, k, ctx);
      if (k === 'captain') {
        if (sewn(s, side.captain)) continue; // that is the one he wears
        side.captain.power = copy(powerOf(s).whole);
        out[k] = id;
      } else if (id !== M.first(k)) out[k] = id;
    }
    return out;
  };
  // The other side: switched by the same levels, the same way for the same match. A boss
  // keeps the power he is known for, and somebody you scout the special the job is about.
  // o: { boss, fixed: [ids], level: (key) => n }
  Q.theirs = function (side, attempt, o) {
    const out = {};
    for (const k of ['captain', side.gk].concat(side.out)) {
      if ((k === 'captain' && o.boss) || (o.fixed || []).includes(k)) continue;
      const id = CM.foe(k, o.level(k), attempt + ':' + k, { stars: M.STARS });
      if (id && id !== M.first(k)) out[k] = id;
    }
    return out;
  };

  // ---------------------------------------------------------------- after a match
  // r: from FS.CareerMatch.result. Put onto s, levels and rewards already in. Returns the news.
  Q.after = function (s, keys, r, at) {
    const lines = Array.isArray(r.moves) ? r.moves : [];
    if (!lines.length) return Q.sync(s, at), [];
    const tallies = {};
    for (const q of (r.report && r.report.players) || []) if (q.team === 0) tallies[q.key] = q;
    const got = CM.after(s.powers, crew(s, keys), lines, tallies, at);
    s.powers = got.P;
    Q.sync(s, at); // the bench too
    // His own power goes by the name he gave it, as on his card.
    const { whole } = powerOf(s);
    return got.news.map((n) => (n.id === 'c.basic' || n.id === 'c.full' ? Object.assign({}, n, { icon: whole.icon || n.icon, text: n.text.replace(M.get(n.id).name, whole.name + (n.id === 'c.full' ? ' MAX' : '')) }) : n));
  };

  // ---------------------------------------------------------------- the views
  Q.card = function (s, key, ctx) {
    const id = Q.moveOf(s, key, ctx);
    const q = M.get(id);
    // ready: he has earned another one and never used it in a match.
    const ready = CM.open(s.powers, key, levelOf(s, key), ctx).some((o) => o !== id && M.get(o).slot > 1 && !(s.powers.use[o] && s.powers.use[o].uses));
    return q && { id, name: q.name, icon: q.icon, slot: q.slot, tip: q.tip, ready };
  };
  Q.view = function (s, key, ctx, album) {
    if (key !== 'captain' && !star(key)) return null;
    const card = cardOf(s, key);
    const evo = (card.evo || [])[0] || null;
    return CM.view(s.powers, {
      key, star: { n: card.n, pos: card.pos }, level: card.level, evo: evoOf(s.people[key]),
      evoCard: evo && { name: evo.name, icon: evo.icon, text: evo.tip }, special: card.first || card.special,
    }, ctx, album);
  };
  Q.equip = function (s, key, id, ctx) {
    const next = CM.equip(s.powers, key, id, levelOf(s, key), ctx);
    if (next) s.powers = next;
    return !!next;
  };

  // A practice match with one of yours and any move of his, earned or not. Nothing in it is
  // the career's: everything is a copy, and practice has no result.
  Q.practice = function (s, key, id, plan) {
    const q = M.get(id);
    if (!q || q.star !== key) return null;
    const side = plan.sides[0];
    if (key !== 'captain' && key !== side.gk && !side.out.includes(key)) {
      if (star(key).pos === 'gk') side.gk = key;
      else side.out[0] = key;
    }
    side.captain = Object.assign(copy(captainLegend(s)), { power: copy(powerOf(s).whole) });
    const lv = Math.max(levelOf(s, key), q.slot);
    const you = {};
    for (const k of ['captain', side.gk].concat(side.out)) {
      const p = s.people[k];
      you[k] = p ? { level: k === key ? lv : levelOf(s, k), picks: copy(p.picks) } : { level: 1, picks: [] };
    }
    you.captain.mv = 'c.basic';
    you[key].mv = id;
    return K.dress(plan, { you, rival: null, level: lv, boss: false });
  };
  return Q;
};
