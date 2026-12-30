'use strict';
// Fight Soccer — Rookie careers: how your rival plays a derby they have prepared for.
// docs/legends/wave-3a-interface.md. Everything is wrapped onto that one match.
// A plan moves one of theirs to another spot. It never makes anybody faster or better,
// and their keeper plays as ever.
(function () {
  const FS = window.FS;
  const P = (FS.RivalPlan = {});
  const hyp = Math.hypot;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // Pixels. The pitch is 1250 by 568 and theirs is the goal on the right.
  const T = (P.TUNE = {
    cover: 0.5, // receiver: how far from him towards the passer the man stands
    coverFrom: 500, // and only when the carrier is at least this far up the pitch
    pressFrom: 560, // press: a carrier this near their goal is in long range
    pressGap: 70, // and how far in front of him the second man steps up
    keep: 130, // distance: how far the chaser stays off the carrier
    engage: 320, // until the carrier is this near their goal
    deep: 120, // deep: how much further back the last man stands
    hold: 0.72, // and he leaves the ball to the others until it is this far down the pitch
    shade: 45, // lane: how close to the star
    shadeFrom: 0.45, // once the ball is this far up the pitch
  });
  const SAY_AFTER = 1.5; // seconds of play before the banner

  // May this one of theirs be given a job just now?
  const free = (p) => p.team === 1 && p.role !== 'gk' && p.state === 'free' && !(p.frozen > 0) && !(p.dizzy > 0) && !(p.scared > 0) && !(p.fooled > 0) && !p.charging && !p.trick;
  const on = (p) => p.role !== 'gk' && p.state !== 'bin' && p.state !== 'down';
  // A live move or a keeper with the ball has its own rules: the plan waits.
  const open = (m) => m.phase === 'play' && !m.pens && !m.fight && !m.magic && !(m.mvs && m.mvs.length) && !(m.guard && m.guard.k.team === 0);
  // Yours who has the ball, or whom a pass is on its way to.
  const yours = (m) => {
    const o = m.ball.owner;
    return o && o.team === 0 && o.role !== 'gk' ? o : null;
  };

  // The nearest of theirs to a spot, not the one going for the ball. was: whoever
  // had the job, who keeps it unless somebody is clearly better placed.
  function nearest(m, x, y, was) {
    let best = null;
    let bd = 1e9;
    for (const p of m.players) {
      if (!free(p) || p === m.teams[1].chaser) continue;
      const d = hyp(p.x - x, p.y - y) - (p === was ? 60 : 0);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }
  // The point `gap` from p towards (x, y).
  function towards(p, x, y, gap) {
    const d = hyp(x - p.x, y - p.y) || 1;
    const k = Math.min(1, gap / d);
    return { x: p.x + (x - p.x) * k, y: p.y + (y - p.y) * k };
  }

  // Each of these says where one of theirs should be: { p, x, y }, or null.
  const JOBS = {
    // Stand in the way of the pass to whoever is best placed to get it.
    receiver(m, s) {
      const c = yours(m);
      if (!c || c.x < T.coverFrom) return null;
      let best = null;
      let bs = -1e9;
      for (const q of m.players) {
        if (q === c || q.team !== 0 || !on(q)) continue;
        const score = (q.x - c.x) * 0.6 - hyp(q.x - c.x, q.y - c.y) * 0.2 + (q === s.mark ? 60 : 0);
        if (score > bs) {
          bs = score;
          best = q;
        }
      }
      s.mark = best;
      if (!best) return null;
      const x = best.x + (c.x - best.x) * T.cover;
      const y = best.y + (c.y - best.y) * T.cover;
      const p = nearest(m, x, y, s.man);
      return p && { p, x, y };
    },
    // A second man steps into the shooting lane before the shot.
    press(m, s) {
      const c = yours(m);
      if (!c) return null;
      const g = m.goal(1);
      if (hyp(g.x - c.x, g.cy - c.y) > T.pressFrom) return null;
      const at = towards(c, g.x, g.cy, c.charging ? T.pressGap / 2 : T.pressGap);
      const p = nearest(m, at.x, at.y, s.man);
      return p && { p, x: at.x, y: at.y };
    },
    // The chaser stands off, between the carrier and their goal.
    distance(m) {
      const c = yours(m);
      const p = m.teams[1].chaser;
      if (!c || !p || !free(p)) return null;
      const g = m.goal(1);
      if (hyp(g.x - c.x, g.cy - c.y) < T.engage) return null;
      const at = towards(c, g.x, g.cy, T.keep);
      return { p, x: at.x, y: at.y };
    },
    // Their star's shadow: between him and the ball, or goal side of him with it.
    lane(m, s) {
      const b = m.ball;
      if (b.x < T.shadeFrom * FS.PITCH.w || !(b.owner ? b.owner.team === 0 : m.carried(0))) return null;
      let q = m.players.find((o) => o.team === 0 && on(o) && (o.look.legend ? 'captain' : o.look.id) === s.target);
      // He is not playing: whoever of yours is furthest forward.
      if (!q) q = m.players.filter((o) => o.team === 0 && on(o)).sort((a, z) => z.x - a.x)[0];
      if (!q) return null;
      const g = m.goal(1);
      const to = b.owner === q ? g : { x: b.x, cy: b.y };
      const at = towards(q, to.x, to.cy, b.owner === q ? T.shade * 2 : T.shade);
      const p = nearest(m, at.x, at.y, s.man);
      return p && { p, x: at.x, y: at.y };
    },
  };

  // Their last man: the defender, or whoever is furthest back without one.
  function lastMan(m) {
    const theirs = m.players.filter((p) => p.team === 1 && p.role !== 'gk' && p.state !== 'bin' && p.state !== 'down' && !(p.frozen > 0));
    return theirs.find((p) => p.role === 'def') || theirs.sort((a, b) => b.x - a.x)[0] || null;
  }
  function deeper(m, s) {
    const home = m.homeTarget;
    m.homeTarget = function (p, teamHas) {
      const t = home.call(this, p, teamHas);
      // While they attack he stays home, so there is nothing to break into.
      if (p.team === 1 && teamHas && p === lastMan(this)) t.x = clamp(t.x + T.deep, t.x, FS.PITCH.w - 90);
      return t;
    };
    // He stays at home while somebody else can go for the ball.
    const chasers = m.assignChasers;
    m.assignChasers = function () {
      chasers.call(this);
      const team = this.teams[1];
      s.man = lastMan(this);
      if (!team.chaser || team.chaser !== s.man || this.ball.x > FS.PITCH.w * T.hold) return;
      const b = this.ball;
      const others = this.players.filter((p) => p.team === 1 && p !== s.man && p.role !== 'gk' && p.state !== 'bin' && p.state !== 'down' && !(p.frozen > 0));
      if (others.length) team.chaser = others.sort((a, z) => hyp(a.x - b.x, a.y - b.y) - hyp(z.x - b.x, z.y - b.y))[0];
    };
  }

  // What they are doing, said once, when no other banner is up.
  function announce(m, s, title) {
    const update = m.update;
    let played = 0;
    m.update = function (dt) {
      const out = update.call(this, dt);
      if (s.said || this.phase !== 'play' || this.fight || this.magic) return out;
      played += dt;
      if (played >= SAY_AFTER && !this.banner) {
        s.said = true;
        this.banner = { txt: '🧠 THEIR PLAN: ' + title.toUpperCase(), color: '#ff9a1f', t: 0, dur: 3.2, team: 1 };
      }
      return out;
    };
  }

  P.apply = function (m, plan) {
    const R = FS.CareerRival;
    if (!m || !R.planOk(plan)) return;
    const s = (m.rivalPlan = { id: plan.id, target: plan.target, man: null, mark: null, said: false });
    const words = R.tell(plan);
    if (words.title) announce(m, s, words.title);
    if (plan.id === 'deep') return deeper(m, s);
    if (plan.id === 'distance') {
      // Nobody of theirs swings first.
      const punch = m.startPunch;
      m.startPunch = function (p) {
        return p.team === 1 && p.role !== 'gk' ? undefined : punch.call(this, p);
      };
    }
    const job = Object.prototype.hasOwnProperty.call(JOBS, plan.id) ? JOBS[plan.id] : null;
    if (!job) return; // 'move': the swap is already in the match
    const ai = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      ai.call(this, p, dt);
      if (p.team !== 1 || !open(this) || !free(p)) return;
      const q = job(this, s);
      if (!q) return;
      if (plan.id !== 'distance') s.man = q.p;
      if (q.p !== p) return;
      // A power-up at his feet is still worth picking up.
      if (this.items.some((it) => it.type !== 'chocochita' && it.z < 120 && hyp(it.x - p.x, it.y - p.y) < 90)) return;
      const d = hyp(q.x - p.x, q.y - p.y);
      p.ix = p.iy = 0;
      p.sprint = false;
      this.moveTo(p, q.x, q.y, d > 70);
    };
  };
})();
