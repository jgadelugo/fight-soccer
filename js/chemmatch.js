'use strict';
// Fight Soccer — Road to Legend: what a signature duo does in one career match.
// docs/legends/chemistry.md. Everything is wrapped onto that one match: nothing shared
// is written to, and no other kind of match ever comes here.
(function () {
  const FS = window.FS;
  const M = (FS.ChemMatch = {});
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  // Every number, by duo. Lists are tiers 1 to 3. Times are seconds of play.
  // last: how long it works. window: how long the second half may take. wait: until it may again.
  M.TUNE = {
    engines: { speed: [1.16, 1.19, 1.22], last: 3.5, window: 4, wait: [12, 12, 9] },
    magic: { meter: [0.12, 0.15, 0.18], last: 1.2, window: 8, wait: [20, 20, 16] },
    wall: { react: [0.78, 0.72, 0.66], dive: [1.08, 1.1, 1.12], last: 7, wait: [18, 18, 14] },
    force: { speed: [1.12, 1.15, 1.18], last: 5, wait: [20, 20, 16] },
    friends: { last: 2.2 },
  };
  const LOG = 60; // lines of the log that are kept
  const ARRIVES = 2; // seconds a pass can still arrive in
  const FULL = 0.999; // the last drop of a star meter is always earned

  const idOf = (p) => (p.look.legend ? 'captain' : p.look.id);
  const other = (d, p) => (p === d.a ? d.b : d.a);
  const inIt = (d, p) => p === d.a || p === d.b;
  const colour = (id) => FS.Chemistry.DUOS[id].color;

  // The duos of one side that can be trusted: known, on its pitch, nobody in two.
  function read(m, t, list) {
    const out = [];
    const taken = new Set();
    let play = 0;
    let show = 0;
    for (const q of Array.isArray(list) ? list : []) {
      if (!obj(q) || !has(FS.Chemistry.DUOS, q.id) || !Number.isInteger(q.tier) || q.tier < 1 || q.tier > 3 || q.a === q.b) continue;
      const find = (id) => m.players.find((p) => p.team === t && idOf(p) === id);
      const a = find(q.a);
      const b = find(q.b);
      if (!a || !b) continue;
      const kind = FS.Chemistry.DUOS[q.id];
      if (kind.play) {
        const keepers = (a.role === 'gk' ? 1 : 0) + (b.role === 'gk' ? 1 : 0);
        if (play >= FS.Chemistry.SLOTS || taken.has(a) || taken.has(b) || keepers !== (kind.keeper ? 1 : 0)) continue;
        play++;
        taken.add(a).add(b);
      } else if (show++) continue;
      out.push({
        team: t, id: q.id, key: [q.a, q.b].sort().join('|'), tier: q.tier, a, b,
        fired: 0, wait: 0, on: 0, max: { wait: 0, on: 0 }, hint: 0,
        lit: [], // who it is working on right now
        half: null, // the first half of a one-two or a second trick: { p, at }
      });
    }
    return out;
  }

  M.apply = function (m, plan) {
    const sides = obj(plan) && Array.isArray(plan.sides) ? plan.sides : [];
    const duos = [0, 1].reduce((all, t) => all.concat(read(m, t, obj(sides[t]) && sides[t].duos)), []);
    if (!duos.length) return;
    m.chem = { duos, log: [], photo: null };
    wrap(m);
  };

  function wrap(m) {
    const chem = m.chem;
    const duos = chem.duos;
    let now = 0; // seconds of play so far
    const playing = () => m.phase === 'play' && !m.pens && !m.fight && !m.magic;

    function unchain(d) {
      d.half = null;
      d.hint = 0;
    }
    function stop(d) {
      if (d.over) {
        // Only take back the layer that is ours.
        if (d.gk.perk === d.over) d.gk.perk = d.base;
        d.over = d.base = d.gk = null;
      }
      d.on = 0;
      d.lit = [];
    }
    function clear() {
      for (const d of duos) {
        stop(d);
        unchain(d);
        d.pending = null;
      }
      chem.photo = null;
    }
    // Whoever goes down loses what he had, and what he was half way through.
    function drop(p) {
      for (const d of duos) {
        if (!inIt(d, p)) continue;
        unchain(d);
        if (d.pending === p) d.pending = null;
        if (d.id !== 'engines' && d.id !== 'force') continue;
        d.lit = d.lit.filter((q) => q !== p);
        if (!d.lit.length) d.on = 0;
      }
    }

    // It fires: the word, the colour and the sound, and a line for the report.
    function fire(d, word, sfx, lit) {
      const tune = M.TUNE[d.id];
      const c = colour(d.id);
      d.fired++;
      unchain(d);
      d.wait = d.max.wait = tune.wait ? tune.wait[d.tier - 1] : 0;
      d.on = d.max.on = tune.last;
      d.lit = lit;
      const part = FS.Match.ET ? m.period * ((m.duration * FS.Match.ET.part) / 2) : 0;
      chem.log.push({ team: d.team, id: d.id, key: d.key, clock: m.period === 1 || m.period === 2 ? m.duration + part - m.clock : m.duration - m.clock });
      if (chem.log.length > LOG) chem.log.shift();
      if (word) m.say(word, (d.a.x + d.b.x) / 2, (d.a.y + d.b.y) / 2, 150, c, 36);
      for (const p of lit) {
        m.ring('blast', p.x, p.y, 0, 0, 62, c);
        m.puff('spark', p.x, p.y, 40, 8, c);
      }
      FS.Audio.sfx(sfx);
    }

    // Something that takes two: the first does his half, the other one finishes.
    const arm = (d, p) => {
      d.half = { p, at: now };
      d.hint = 1;
    };
    const inTime = (d) => !!d.half && now - d.half.at <= M.TUNE[d.id].window;

    // The pass, and the pass straight back.
    function engines(d, p, from) {
      const b = m.ball;
      if (!(inIt(d, p) && from === other(d, p) && b.passTo === p && b.passAt >= 0 && m.time - b.passAt <= ARRIVES)) return unchain(d);
      if (d.wait > 0) return;
      if (inTime(d) && d.half.p === from) fire(d, 'ONE-TWO!', 'item', [d.a, d.b]);
      else arm(d, p);
    }

    function magic(d, p) {
      if (!inIt(d, p) || d.wait > 0) return;
      if (!inTime(d) || d.half.p === p) return arm(d, p);
      // Nothing to add to a full meter: the trick is kept for when there is.
      if (!m.stars || m.meter[d.team] >= 1) return arm(d, p);
      const t = d.team;
      m.meter[t] = Math.max(m.meter[t], Math.min(FULL, m.meter[t] + M.TUNE.magic.meter[d.tier - 1]));
      fire(d, 'ABRACADABRA!', 'full', [d.a, d.b]);
    }

    function wall(d, p) {
      const gk = d.a.role === 'gk' ? d.a : d.b;
      if (p !== other(d, gk) || d.wait > 0) return;
      stop(d);
      const base = gk.perk;
      // The perk may be the star's own, so ours goes on top and comes off again.
      const over = Object.create(base);
      over.react = (base.react || 1) * M.TUNE.wall.react[d.tier - 1];
      over.dive = (base.dive || 1) * M.TUNE.wall.dive[d.tier - 1];
      d.gk = gk;
      d.base = base;
      d.over = gk.perk = over;
      d.faced = -1;
      fire(d, 'BRICK WALL!', 'save', [gk]);
    }

    function friends(d) {
      const g = m.tally && m.tally.goals[m.tally.goals.length - 1];
      if (!g || g.own || g.team !== d.team || !g.assist || [g.key, g.assist].sort().join('|') !== d.key) return;
      fire(d, '', 'item', [d.a, d.b]); // the picture and the banner say it
      chem.photo = { a: d.a, b: d.b, team: d.team };
      const x = m.ball.x;
      const y = m.ball.y;
      for (const p of [d.a, d.b]) m.puff('confetti', p.x, p.y, 60, 16, colour('friends'));
      m.puff('confetti', x, y, 60, 16, '#ffffff');
      if (!m.banner) m.banner = { txt: '📸 CHILDHOOD FRIENDS: ' + d.a.name + ' & ' + d.b.name, color: colour('friends'), t: 0, dur: 2.6, team: d.team };
    }

    function heard(p, what, info) {
      if (!p || m.pens) return;
      if (what === 'goal') {
        for (const d of duos) {
          unchain(d);
          if (d.id === 'friends' && d.team === p.team) friends(d);
        }
        return;
      }
      if (what === 'fight') {
        // The partner gets his wind when play goes on.
        for (const d of duos) if (d.id === 'force' && inIt(d, p) && d.wait <= 0 && m.phase === 'play') d.pending = other(d, p);
        return;
      }
      if (m.phase !== 'play' || m.fight) return;
      const ball = what === 'touch' || what === 'steal' || what === 'block' || what === 'save' || what === 'shot' || what === 'skill';
      if (!ball) return;
      for (const d of duos) {
        // Anything the other side does with the ball ends a chain.
        if (d.team !== p.team) {
          unchain(d);
          continue;
        }
        if (d.id === 'engines') {
          if (what === 'touch') engines(d, p, info);
          else if (what === 'shot') unchain(d);
        } else if (d.id === 'magic') {
          if (what === 'skill') magic(d, p);
        } else if (d.id === 'wall') {
          if (what === 'steal' || (what === 'block' && m.ball.lastTeam !== p.team)) wall(d, p);
        }
      }
    }

    // Runs while the ball is in play, and only then.
    function tick(dt) {
      now += dt;
      const b = m.ball;
      for (const d of duos) {
        if (d.pending) {
          const q = d.pending;
          d.pending = null;
          if (q.state !== 'bin') {
            q.stamina = 1;
            q.tired = false;
            fire(d, 'SECOND WIND!', 'bell', [q]);
            continue;
          }
        }
        if (d.wait > 0) d.wait = Math.max(0, d.wait - dt);
        if (d.on > 0) {
          d.on = Math.max(0, d.on - dt);
          // The wall is good for one shot: over when that one is caught or gone by.
          const spent = d.over && d.faced >= 0 && (b.owner || b.kickId !== d.faced || b.vx * (d.gk.team === 0 ? 1 : -1) >= 0);
          if (!d.on || spent) stop(d);
        }
        if (d.half) {
          if (!inTime(d)) unchain(d);
          else d.hint = 1 - (now - d.half.at) / M.TUNE[d.id].window;
        }
      }
    }

    const credit = m.credit;
    m.credit = function (p, what, info) {
      credit.call(this, p, what, info);
      heard(p, what, info);
    };

    const speedOf = m.speedOf;
    m.speedOf = function (p, dt) {
      const sp = speedOf.call(this, p, dt);
      if (this.pens) return sp;
      let k = 1; // one speed-up at the most
      for (const d of duos) {
        if (d.on > 0 && (d.id === 'engines' || d.id === 'force') && d.lit.includes(p)) k = Math.max(k, M.TUNE[d.id].speed[d.tier - 1]);
      }
      return sp * k;
    };

    const aiKeeper = m.aiKeeper;
    m.aiKeeper = function (p, dt) {
      const was = p.ai.shotId;
      aiKeeper.call(this, p, dt);
      if (p.ai.shotId === was || !this.ball.shot || this.ball.lastTeam === p.team) return;
      for (const d of duos) if (d.over && d.gk === p) d.faced = this.ball.kickId;
    };

    const knock = m.knock;
    m.knock = function (p, ...rest) {
      const down = knock.call(this, p, ...rest);
      if (down) drop(p);
      return down;
    };
    const bin = m.bin;
    m.bin = function (p, secs) {
      bin.call(this, p, secs);
      drop(p);
    };

    const startFight = m.startFight;
    m.startFight = function (a, d) {
      const was = this.fight;
      startFight.call(this, a, d);
      if (this.fight && this.fight !== was) for (const q of duos) unchain(q);
    };

    for (const name of ['kickoff', 'startBreak']) {
      const real = m[name];
      m[name] = function (...a) {
        const out = real.apply(this, a);
        clear();
        return out;
      };
    }

    const update = m.update;
    m.update = function (dt) {
      const step = this.slow > 0 ? dt * 0.35 : dt;
      update.call(this, dt);
      if (this.pens) {
        if (duos.some((d) => d.on > 0 || d.half || d.pending)) clear();
      } else if (playing()) tick(step);
    };
  }

  M.report = function (m) {
    const c = m && m.chem;
    if (!c) return null;
    return {
      v: 1,
      duos: c.duos.map((d) => ({ team: d.team, id: d.id, key: d.key, tier: d.tier, fired: d.fired })),
      log: c.log.map((q) => Object.assign({}, q)),
    };
  };
})();
