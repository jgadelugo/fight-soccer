'use strict';
// Fight Soccer — Rookie careers: how you played, as your rival would describe it.
// docs/legends/wave-3a-interface.md. It only listens, on top of js/tally.js.
// A habit is a count of what your side did in one match. Never an input or a position.
(function () {
  const FS = window.FS;
  const T = (FS.RivalTrack = {});
  const COUNTS = ['goals', 'assisted', 'shots', 'long', 'longGoals', 'breaks', 'fights', 'specials'];
  const MOST = 99;
  const SCORERS = 8; // the most names one match keeps
  const NAME = /^[a-z][a-z0-9]{0,15}$/;
  const LONG = 360; // a shot from further out than this is a long one
  const FAST = 4; // seconds from winning the ball to a fast break goal
  const DEEP = 0.36; // and this far up the pitch at most, where it was won
  T.LONG = LONG;
  T.FAST = FAST;

  T.watch = function (m) {
    const h = { v: 1, by: {} };
    for (const k of COUNTS) h[k] = 0;
    m.habits = h;
    const add = (k) => (h[k] = Math.min(MOST, h[k] + 1));
    let holder = -1; // which side had it last
    let won = -99; // when yours took it off them in your own half
    let shot = null; // the latest shot of yours

    function touch(p) {
      if (holder === p.team) return;
      holder = p.team;
      won = p.team === 0 && p.x < FS.PITCH.w * DEEP ? m.time : -99;
    }

    const credit = m.credit;
    m.credit = function (p, what, info) {
      const goals = this.tally ? this.tally.goals.length : 0;
      const out = credit.call(this, p, what, info);
      // The shootout is not part of anybody's numbers.
      if (!p || m.pens) return out;
      if (what === 'touch') {
        if (m.phase === 'play') touch(p);
        else {
          // Set down for a kick-off: nobody won it.
          holder = p.team;
          won = -99;
        }
      } else if (what === 'shot') {
        touch(p);
        if (p.team !== 0) return out;
        const g = m.goal(1);
        const far = Math.hypot(g.x - p.x, g.cy - p.y) > LONG;
        add('shots');
        if (far) add('long');
        // An ordinary shot is told before the ball has left, a special after.
        shot = { p, kick: m.ball.kickId + (info && info.special ? 0 : 1), far, fast: m.time - won <= FAST };
      } else if (what === 'goal') {
        if (info && info.team === 0 && !info.own) {
          const key = p.look.legend ? 'captain' : p.look.id;
          add('goals');
          if (NAME.test(key) && (h.by[key] || Object.keys(h.by).length < SCORERS)) h.by[key] = Math.min(MOST, (h.by[key] || 0) + 1);
          if (m.tally && m.tally.goals.length > goals && m.tally.goals[goals].assist) add('assisted');
          if (shot && shot.p === p && shot.kick === m.ball.kickId) {
            if (shot.far) add('longGoals');
            if (shot.fast) add('breaks');
          }
        }
        holder = -1;
        won = -99;
        shot = null;
      } else if (p.team === 0) {
        if (what === 'fight') add('fights');
        else if (what === 'special') add('specials');
      }
      return out;
    };
  };

  T.report = (m) => (m && m.habits ? Object.assign({}, m.habits, { by: Object.assign({}, m.habits.by) }) : null);

  // A plain object, from this window or another: nothing made by a class, no arrays.
  const plain = (o) => !!o && typeof o === 'object' && Object.prototype.toString.call(o) === '[object Object]' && (Object.getPrototypeOf(o) === null || Object.getPrototypeOf(Object.getPrototypeOf(o)) === null);
  const int = (v, lo) => Number.isInteger(v) && v >= lo && v <= MOST;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // Saves come from outside: everything there, nothing else, and the counts agree.
  T.sound = function (h) {
    try {
      if (!plain(h) || h.v !== 1 || !plain(h.by)) return false;
      if (Object.keys(h).length !== COUNTS.length + 2 || !COUNTS.every((k) => own(h, k) && int(h[k], 0))) return false;
      const names = Object.keys(h.by);
      if (names.length > SCORERS || !names.every((k) => NAME.test(k) && k !== 'constructor' && k !== 'prototype' && int(h.by[k], 1))) return false;
      if (h.assisted > h.goals || h.longGoals > h.goals || h.breaks > h.goals || h.long > h.shots) return false;
      return names.reduce((a, k) => a + h.by[k], 0) <= h.goals;
    } catch (e) {
      return false;
    }
  };
})();
