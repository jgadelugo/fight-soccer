'use strict';
// Fight Soccer — Road to Legend, Buenos Aires: the rules one match has on top of
// the usual ones. docs/legends/buenos-aires.md. Everything is wrapped onto that
// one match: nothing shared is written to.
(function () {
  const FS = window.FS;
  const R = (FS.BueRules = {});
  const hyp = Math.hypot;

  // Big Moo. first: seconds of the second half before he first loses it.
  // speed: a charge, against about 280 for a sprint. reach: how close is run over.
  // over: how high a jump clears him. again: the least wait after he is put off.
  const MOO = { first: 5, charge: 14, warn: 1.4, daze: 2.5, sulk: 15, speed: 560, reach: 32, over: 34, floor: 1.1, edge: 8, again: 4 };
  R.MOO = MOO;
  // Hot tempers: how much more they punch and tackle than their level says.
  const HOT = { punch: 2.2, tackle: 1.35 };
  R.HOT = HOT;
  const TURBO = 5; // how long you are furious when you get out of the bin
  const TIP_GAP = 6; // seconds between two tips
  // Rookie: seconds of turbo for getting away and for finding space, how near a rival
  // may stand to somebody who is in space, and the least time between two shouts.
  const DASH = { slip: 2.5, space: 1.2, counter: 3, room: 110, gap: 4 };
  R.DASH = DASH;

  const TIPS = {
    pass: 'DIRT: the ball dies fast here. Pass harder than you think.',
    slide: 'DIRT: slides run on and on. Start them early.',
    shot: 'TIP: let go in the GREEN. A sweet shot beats the drag.',
    card: 'YELLOW: win a fight, get booked. Two and you sit out.',
    out: 'TIP: the bin is not forever. Keep the ball till he is back.',
    // Rookie only.
    space: 'SPACE: stand apart! Pass to a free friend and they zoom off.',
    slip: 'THEY HIT HARD: do a skill move past the tackle, then RUN!',
  };

  // Calls what was there first, then the addition.
  function after(m, name, fn) {
    const real = m[name];
    m[name] = function (...a) {
      const out = real.apply(this, a);
      fn.apply(this, a);
      return out;
    };
  }
  function before(m, name, fn) {
    const real = m[name];
    m[name] = function (...a) {
      fn.apply(this, a);
      return real.apply(this, a);
    };
  }

  const banner = (m, txt, color, dur, team) => (m.banner = { txt, color, t: 0, dur, team });

  // Outfield, not the captain, still on the pitch: a forward before the defender.
  function spare(m, t) {
    if (m.benchCount(t) >= 2) return null;
    const list = m.players.filter((p) => p.team === t && p.role !== 'gk' && !p.look.legend && p.state !== 'bin');
    return list[list.length - 1] || null;
  }

  // Tips wait their turn: in play, no other banner up, and not one after another.
  function tips(m) {
    const q = m.bue.tips;
    if (!q.length || m.banner || m.fight || m.phase !== 'play' || m.time < m.bue.tipAt) return;
    banner(m, TIPS[q.shift()], '#ffe94a', 3.4);
    m.bue.tipAt = m.time + TIP_GAP;
  }
  function tip(m, key) {
    const s = m.bue;
    if (s.told[key]) return;
    s.told[key] = true;
    s.tips.push(key);
  }

  function coach(m) {
    before(m, 'pass', (p) => p.team === 0 && tip(m, 'pass'));
    before(m, 'startSlide', (p) => p.team === 0 && tip(m, 'slide'));
    before(m, 'startCharge', (p) => p.team === 0 && tip(m, 'shot'));
  }

  function temper(m) {
    m.diff = Object.assign({}, m.diff, { punch: m.diff.punch * HOT.punch, tackle: m.diff.tackle * HOT.tackle });
    let sorryAt = -9;
    const sorry = (p) => {
      if (p.team !== 1 || !p.look.legend || m.time - sorryAt < 7) return;
      sorryAt = m.time;
      m.say('SO SORRY!', p.x, p.y, 135, '#9fd8ff', 30);
    };
    before(m, 'startPunch', sorry);
    before(m, 'startSlide', sorry);
    after(m, 'decideFight', () => !m.fight.free && tip(m, 'card'));
  }

  // ---------------------------------------------------------------- Rookie: beat the big crews
  // Do not stand and take it: slip the tackle or find the free one, and go.
  function lessons(m) {
    let shout = -9;
    const dash = (p, secs, txt) => {
      p.eff.turbo = Math.max(p.eff.turbo, secs);
      if (m.time - shout < DASH.gap) return;
      shout = m.time;
      m.say(txt, p.x, p.y, 120, '#7cff6b', 28);
    };
    const slip = (tackler, who) => {
      if (tackler.team === 1 && who.team === 0) dash(who, DASH.slip, 'SLIP AWAY!');
    };
    // A skill move leaves whoever it beats dizzy: that is how it shows.
    const startTrick = m.startTrick;
    m.startTrick = function (p, mx, my) {
      const was = this.players.map((o) => o.dizzy);
      const out = startTrick.call(this, p, mx, my);
      this.players.forEach((o, i) => o.dizzy > was[i] && slip(o, p));
      return out;
    };
    const slideCheck = m.slideCheck;
    m.slideCheck = function (p) {
      const was = p.dizzy;
      const o = this.ball.owner;
      const out = slideCheck.call(this, p);
      if (p.dizzy > was && o) slip(p, o);
      return out;
    };
    // A pass that arrives to somebody with nobody near.
    before(m, 'give', (p) => {
      const b = m.ball;
      const from = b.lastKicker;
      if (m.phase !== 'play' || m.pens || p.team !== 0 || p.role === 'gk' || !from || from === p || from.team !== 0 || b.passKick !== b.kickId || b.shot) return;
      if (m.players.every((o) => o.team === 0 || o.state === 'bin' || hyp(o.x - p.x, o.y - p.y) > DASH.room)) dash(p, DASH.space, 'IN SPACE!');
    });
    tip(m, 'space');
    tip(m, 'slip');
    // Big Moo in the wall: that is the moment. Everybody forward.
    let hit = 0;
    after(m, 'update', () => {
      if (m.bue.wall <= hit) return;
      hit = m.bue.wall;
      for (const p of m.players) if (p.team === 0 && p.role !== 'gk' && p.state !== 'bin') p.eff.turbo = Math.max(p.eff.turbo, DASH.counter);
      banner(m, '⚡ COUNTER-ATTACK! GO, GO, GO!', '#7cff6b', 2.4, 0);
    });
  }

  // ---------------------------------------------------------------- short-handed
  function short(m, rule) {
    const s = m.bue;
    const p = spare(m, 0);
    if (p && rule.you > 0) {
      s.short = p;
      s.startT = rule.you;
      m.bin(p, rule.you);
      // He may have been standing over the ball: kick off again without him.
      if (m.phase === 'kickoff') m.kickoff(m.kick0, true);
      banner(m, '🟨 SHORT-HANDED! ' + p.name + ' sits out ' + rule.you + 's', '#ffe100', 3.6, 0);
      tip(m, 'out');
    }
    after(m, 'unbin', (q) => {
      if (q !== s.short) return;
      s.short = null;
      s.startT = 0;
      q.eff.turbo = TURBO;
      banner(m, '😤 ' + q.name + ' IS BACK, AND FURIOUS!', '#ffe94a', 2.6, 0);
      m.ring('blast', q.x, q.y, 0, 0, 90, '#ffe94a');
    });
    let done = !(rule.them > 0);
    // Doña Tarjeta books her own at the start of the second half.
    before(m, 'kickoff', () => {
      if (done || m.half !== 2) return;
      done = true;
      const q = spare(m, 1);
      if (!q) return;
      m.bin(q, rule.them);
      banner(m, '🟨 FAIR IS FAIR: ' + q.name + ' sits out ' + rule.them + 's', '#ffe100', 3, 1);
      m.puff('spark', q.x, q.y, 60, 8, '#ffe100');
    });
  }

  // The clock on your first stint. The shootout empties the bin without a word.
  function shortStep(m, dt) {
    const s = m.bue;
    if (!s.short) return;
    if (s.short.state !== 'bin') {
      s.short = null;
      s.startT = 0;
    } else s.startT = Math.max(0, s.short.binT);
  }

  // ---------------------------------------------------------------- Big Moo
  const fit = (p) => p.state === 'free' && !(p.frozen > 0) && !(p.dizzy > 0) && !(p.scared > 0) && !(p.fooled > 0) && !(p.shoveT > 0);
  const keeperHasIt = (m) => !!m.guard || (!!m.ball.owner && m.ball.owner.role === 'gk');
  const quiet = (m) => m.phase === 'play' && !m.pens && !m.fight && !m.magic;

  // Whoever of yours has the ball, the ball itself when it is loose, or nobody.
  function prey(m) {
    const o = m.ball.owner;
    if (keeperHasIt(m)) return null;
    if (o) return o.team === 0 ? o : null;
    return m.ball;
  }

  function calm(m, wait) {
    const b = m.bue;
    b.mad = '';
    b.t = 0;
    b.next = Math.max(b.next, wait);
  }

  function daze(m, moo, secs) {
    const b = m.bue;
    b.mad = 'daze';
    b.t = secs;
    moo.dizzy = secs;
    moo.noBallT = Math.max(moo.noBallT, secs);
    moo.vx = moo.vy = 0;
  }

  function launch(m, moo, at) {
    const b = m.bue;
    let dx = at.x - moo.x;
    let dy = at.y - moo.y;
    const d = hyp(dx, dy);
    if (d < 1) {
      dx = -1;
      dy = 0;
    } else {
      dx /= d;
      dy /= d;
    }
    // Where that line meets the tin.
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    const kx = dx > 0 ? (W - MOO.edge - moo.x) / dx : dx < 0 ? (MOO.edge - moo.x) / dx : 1e9;
    const ky = dy > 0 ? (H - MOO.edge - moo.y) / dy : dy < 0 ? (MOO.edge - moo.y) / dy : 1e9;
    b.run = { x: moo.x, y: moo.y, dx, dy, s: 0, end: Math.max(0, Math.min(kx, ky)) };
    b.mad = 'charge';
    b.charges++;
    moo.faceX = dx;
    moo.faceY = dy;
    moo.dir = dx >= 0 ? 1 : -1;
    moo.charging = false;
    m.ring('beam', moo.x, moo.y, moo.x + dx * b.run.end, moo.y + dy * b.run.end, 0, '#ff6a1f');
    m.say('MOOOOO!', moo.x, moo.y, 150, '#ff6a1f', 40);
    FS.Audio.sfx('whoosh');
  }

  // One step of the charge, in place of everything he would otherwise do.
  function run(m, moo, dt) {
    const b = m.bue;
    const r = b.run;
    r.s = Math.min(r.end, r.s + MOO.speed * dt);
    const x = r.x + r.dx * r.s;
    const y = r.y + r.dy * r.s;
    moo.vx = r.dx * MOO.speed;
    moo.vy = r.dy * MOO.speed;
    moo.x = x;
    moo.y = y;
    moo.moving = true;
    moo.anim += MOO.speed * dt * 0.075;
    moo.noBallT = Math.max(moo.noBallT, 0.3);
    m.fall(moo, dt);
    if (Math.random() < dt * 40) m.puff('dust', x, y, 0, 2, m.venue.dust);
    for (const o of m.players) {
      if (o.team === moo.team || o.role === 'gk' || o.state === 'bin' || o.state === 'down' || o.frozen > 0 || o.z > MOO.over) continue;
      if (hyp(o.x - x, o.y - y) > MOO.reach) continue;
      if (o.eff.giant > 0) {
        m.say('CLANG!', x, y, 100, '#7cff6b', 32);
        daze(m, moo, MOO.floor);
        return;
      }
      // One victim a charge, and he stops to admire it.
      if (m.knock(o, MOO.floor, r.dx * 240, r.dy * 240)) m.say('TROMPLED!', o.x, o.y, 90, '#ff6a1f', 32);
      m.shake = Math.max(m.shake, 9);
      FS.Audio.sfx('tackle');
      moo.vx = moo.vy = 0;
      calm(m, b.every);
      return;
    }
    if (r.s >= r.end) {
      m.bue.wall++;
      m.shake = 16;
      m.say('CLANG!', x, y, 110, '#ffffff', 44);
      m.say('DIZZY BIG MOO', x, y, 150, '#ffe94a', 26);
      m.puff('star', x, y, 80, 10, '#ffe94a');
      m.puff('dust', x, y, 0, 12, m.venue.dust);
      FS.Audio.sfx('boom');
      daze(m, moo, b.daze);
      b.next = b.every;
    }
  }

  function boss(m, rule) {
    const b = m.bue;
    b.every = rule.charge || MOO.charge;
    b.warn = rule.warn || MOO.warn;
    b.daze = rule.daze || MOO.daze;
    b.sulk = rule.sulk || MOO.sulk;
    b.next = MOO.first;
    b.t = 0;
    b.charges = 0;
    b.run = null;
    b.moo = m.players.find((p) => p.team === 1 && p.look.legend) || null;
    if (!b.moo) return;
    const moo = b.moo;

    const step = m.stepPlayer;
    m.stepPlayer = function (p, dt) {
      if (p === moo && b.mad === 'charge') {
        // Anything done to him ends it, and the usual rules take him back.
        if (quiet(m) && fit(moo) && !keeperHasIt(m)) return run(m, moo, dt);
        moo.vx = moo.vy = 0;
        calm(m, b.every);
      }
      return step.call(this, p, dt);
    };
    // He stands and paws the ground, or sees stars.
    const ai = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      if (p !== moo || (b.mad !== 'warn' && b.mad !== 'daze')) return ai.call(this, p, dt);
    };
    after(m, 'decideFight', () => {
      if (m.fight.loser !== moo) return;
      calm(m, b.sulk);
      m.say('BIG MOO IS EMBARRASSED', moo.x, moo.y, 170, '#ff9a1f', 28);
    });
    after(m, 'startFight', () => calm(m, MOO.again));
    after(m, 'kickoff', () => calm(m, MOO.again));
  }

  function bossStep(m, dt) {
    const b = m.bue;
    const moo = b.moo;
    if (!moo || m.fight || m.magic) return;
    // Goals, breaks and the shootout stop whatever he was at.
    if (m.phase !== 'play' || m.pens) {
      if (b.mad) calm(m, MOO.again);
      return;
    }
    if (m.half < 2) return;
    if (b.mad === 'charge') return;
    if (b.mad === 'daze') {
      b.t -= dt;
      if (b.t <= 0) b.mad = '';
      return;
    }
    if (b.mad === 'warn') {
      if (!fit(moo) || keeperHasIt(m)) return calm(m, 2);
      moo.vx *= Math.exp(-12 * dt);
      moo.vy *= Math.exp(-12 * dt);
      const at = prey(m) || m.ball;
      moo.dir = at.x >= moo.x ? 1 : -1;
      if (Math.random() < dt * 24) m.puff('dust', moo.x - moo.dir * 16, moo.y, 0, 2, m.venue.dust);
      b.t -= dt;
      if (b.t <= 0) launch(m, moo, at);
      return;
    }
    b.next -= dt;
    if (b.next > 0 || !fit(moo) || moo.powRun || moo.z > 0 || !prey(m) || m.ball.owner === moo) return;
    b.mad = 'warn';
    b.t = b.warn;
    b.next = 0;
    banner(m, '🐮 BIG MOO SEES RED! STEP ASIDE OR JUMP!', '#ff6a1f', b.warn + 0.3, 1);
    m.say('!!', moo.x, moo.y, 140, '#ff4b4b', 54);
    m.ring('blast', moo.x, moo.y, 0, 0, 70, '#ff4b4b');
    FS.Audio.sfx('bell');
  }

  // ---------------------------------------------------------------- the match
  R.apply = function (m, plan) {
    const rules = (plan && plan.rules) || {};
    m.bue = { wall: 0, short: null, startT: 0, mad: '', tips: [], told: {}, tipAt: 0 };
    if (rules.coach) coach(m);
    if (rules.temper) temper(m);
    if (rules.short) short(m, rules.short);
    if (rules.heat) {
      m.meter = [0.5, 0.5];
      banner(m, '🔥 NO LOVE LOST: both star meters start half full', '#ff6a1f', 3.2);
      FS.Audio.crowd(1);
    }
    if (rules.boss) boss(m, rules.boss);
    if (plan && plan.ruleset === 'rookie') lessons(m);
    after(m, 'update', (dt) => {
      if (rules.heat && m.excite < 0.5 && !m.done) m.excite = 0.5;
      shortStep(m, dt);
      if (rules.boss) bossStep(m, dt);
      tips(m);
    });
    return m;
  };
})();
