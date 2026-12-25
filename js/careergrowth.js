'use strict';
// Fight Soccer — Road to Legend: how a player grows. Levels, XP, training.
// docs/legends/career-interface.md. Pure functions: nothing here is kept or drawn.
(function () {
  const FS = window.FS;
  const G = (FS.CareerGrowth = {});
  G.MAX = 10;
  G.XP = [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080];
  const ST = ['games', 'wins', 'goals', 'assists', 'saves', 'steals', 'blocks', 'fights', 'skills', 'specials', 'specialGoals', 'clean', 'potm', 'hat'];
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  G.levelOf = function (xp) {
    let l = 1;
    while (l < G.MAX && xp >= G.XP[l]) l++;
    return { level: l, from: G.XP[l - 1], next: l < G.MAX ? G.XP[l] : null };
  };
  G.fresh = (how) => ({ xp: 0, picks: [], st: ST.reduce((o, k) => ((o[k] = 0), o), {}), how: Object.assign({ k: 'start' }, how), marks: [], cups: [] });
  G.read = function (p) {
    if (!obj(p) || !Number.isInteger(p.xp) || p.xp < 0) return null;
    const n = G.fresh(obj(p.how) ? copy(p.how) : null);
    n.xp = p.xp;
    n.picks = (Array.isArray(p.picks) ? p.picks : []).filter((q) => obj(q) && Number.isInteger(q.l) && typeof q.id === 'string').map(copy);
    for (const k of ST) if (obj(p.st) && Number.isInteger(p.st[k]) && p.st[k] > 0) n.st[k] = p.st[k];
    n.marks = (Array.isArray(p.marks) ? p.marks : []).filter(obj).map(copy);
    n.cups = (Array.isArray(p.cups) ? p.cups : []).filter((c) => typeof c === 'string');
    return n;
  };
  G.fromV1 = function (xp) {
    const p = G.fresh();
    p.xp = xp <= 40 ? xp : xp <= 80 ? 40 + Math.round((xp - 40) * 1.5) : 100 + (xp - 80);
    return p;
  };
  G.grow = (star) => Object.assign({}, star, { stats: Object.assign({}, star.stats), perk: Object.assign({}, star.perk), sig: Object.assign({}, star.sig), traits: [], evo: [] });
  G.pending = (p) => G.levelOf(p.xp).level - 1 - p.picks.filter((q) => q.l > 0).length;
  G.choice = function (p, star) {
    const left = G.pending(p);
    if (left <= 0) return null;
    const level = G.levelOf(p.xp).level - left + 1;
    const keys = star.pos === 'gk' ? ['ref', 'div', 'thr'] : ['spd', 'sho', 'pas', 'skl', 'str'];
    return { level, kind: 'stat', title: 'TRAIN', left: left - 1, options: keys.map((k) => ({ id: k, name: k.toUpperCase(), icon: '⬆️', text: '', was: star.stats[k], now: star.stats[k], off: false })) };
  };
  G.pick = function (p, star, id) {
    const c = G.choice(p, star);
    if (!c || !c.options.some((o) => o.id === id && !o.off)) return null;
    const n = copy(p);
    n.picks.push({ l: c.level, id });
    return n;
  };
  G.earn = function (p, ev) {
    const n = copy(p);
    const at = () => ({ level: G.levelOf(n.xp).level, xp: n.xp });
    const before = at();
    const parts = ev.xp === false || ev.replay ? [] : [{ text: 'Played', n: 20 }].concat(ev.won ? [{ text: 'Won', n: 10 }] : []);
    const gained = parts.reduce((a, q) => a + q.n, 0);
    n.xp += gained;
    n.st.games++;
    if (ev.won) n.st.wins++;
    const after = at();
    return { person: n, gained, parts, before, after, up: after.level > before.level, marks: [] };
  };
  G.badges = () => [];
  G.profile = (p) => ({ picks: [], st: Object.keys(p.st).map((k) => ({ name: k, n: p.st[k] })), marks: [], badges: [] });
})();
