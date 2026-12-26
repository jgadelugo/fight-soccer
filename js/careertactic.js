'use strict';
// Fight Soccer — Road to Legend: what your rival has planned for the next derby, in a
// Rookie career. docs/legends/wave-3a-interface.md
// One answer for one fixture. It is worked out when that fixture comes up, from the last
// meetings the save holds, and kept in s.tactics: no retry and no reload changes it.
// What they answer with, and the words for it, are FS.CareerRival's; how it plays is
// js/rivalplan.js. Started by js/career.js. A Classic career never comes here.
(function () {
  const FS = window.FS;
  const KEY = /^[a-z][a-z0-9]{0,15}:[a-z0-9-]{1,24}$/;
  const KEPT = 12; // fixtures remembered: a career has four of these
  const LOOK = 2; // how many meetings they look back
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const Rv = () => FS.CareerRival;

  FS.CareerTactic = function (H) {
    const { has, copy, G, current, standing, runsItself, theirXp } = H;
    const T = {};

    // The meetings they learn from. A dare has rules of its own and says nothing.
    const eligible = (s) => s.meetings.filter((m) => m.challenge !== 'dare').slice(-LOOK);
    // Two in a row lost: they leave you alone.
    const mercy = (s) => {
      const last = eligible(s);
      return last.length === LOOK && last.every((m) => !m.won);
    };
    const levels = (s) => ['captain', s.rival.gk].concat(s.rival.out).reduce((o, k) => ((o[k] = G.levelOf(theirXp(s.rival, k)).level), o), {});

    // The key of the derby that comes next in ch, or null when something else does.
    function ahead(s, ch) {
      if (!ch || !runsItself(ch) || !Array.isArray(ch.EVENTS)) return null;
      const e = ch.EVENTS[standing(s, ch).done];
      return e && e.who === 'rival' ? ch.id + ':' + e.e : null;
    }
    // Their answer, once: null is an answer too.
    T.pin = function (s) {
      try {
        const key = ahead(s, current(s));
        if (!key || (obj(s.tactics) && has(s.tactics, key))) return;
        const got = mercy(s)
          ? null
          : Rv().plan({
              key, seed: s.id + ':' + key, team: { captain: s.rival.captain, gk: s.rival.gk, out: s.rival.out.slice() }, levels: levels(s),
              meetings: eligible(s).map((m) => ({ ch: m.ch, fx: m.fx || '', seq: m.seq || 0, won: m.won, score: m.score.slice(), habits: m.habits ? copy(m.habits) : null })),
            });
        s.tactics = Object.assign({}, s.tactics, { [key]: Rv().planOk(got) ? copy(got) : null });
      } catch (e) {
        console.error(e); // an ordinary derby then
      }
    };
    // The answer kept for a fixture, when it still holds: whoever switched his move is on
    // the pitch, and nobody is being helped. replay: a match that counts for nothing.
    function at(s, ch, e, replay) {
      const q = obj(s.tactics) && has(s.tactics, ch.id + ':' + e) ? s.tactics[ch.id + ':' + e] : null;
      if (!q || mercy(s)) return null;
      if (!replay && typeof ch.helping === 'function' && ch.helping(copy((s.chapters[ch.id] || {}).state || null))) return null;
      if (q.swap && !(has(levels(s), q.swap.key) && FS.MoveList.fits(q.swap.key, q.swap.id, levels(s)[q.swap.key]))) return null;
      return q;
    }
    const told = (q, key) => (q ? Object.assign({ key }, Rv().tell(copy(q))) : null);
    // For the screens: { key, id, icon, title, why, warn, weak }, or null.
    T.view = (s, ch, e, replay) => told(at(s, ch, e, replay), ch.id + ':' + e);
    T.next = function (s, ch) {
      const key = ahead(s, ch);
      return key ? T.view(s, ch, key.slice(ch.id.length + 1), false) : null;
    };
    // Puts it into the plan of the match.
    T.dress = function (s, ch, plan) {
      if (plan.foe !== 'rival' || typeof plan.e !== 'string') return;
      const q = at(s, ch, plan.e, plan.replay);
      if (!q) return;
      plan.tactic = copy(q);
      if (q.swap) plan.sides[1].mv = Object.assign({}, plan.sides[1].mv, { [q.swap.key]: q.swap.id });
    };
    return T;
  };

  // From a save: only what this game understands. Anything else is worked out again.
  FS.CareerTactic.read = function (s) {
    if (s.tactics === undefined) return;
    const was = obj(s.tactics) ? s.tactics : {};
    s.tactics = {};
    for (const k of Object.keys(was).filter((q) => KEY.test(q)).slice(-KEPT)) if (was[k] === null || Rv().planOk(was[k])) s.tactics[k] = was[k];
  };
})();
