'use strict';
// Fight Soccer — Road to Legend, Paris: the rule each event has on top of the
// usual ones, and Lady Pigeon. docs/legends/paris.md. Everything is wrapped onto
// that one match: nothing shared is written to.
(function () {
  const FS = window.FS;
  const R = (FS.ParisRules = {});
  const hyp = Math.hypot;
  const TIP_GAP = 6; // seconds between two coach tips

  const TIPS = {
    flair: 'FLAIR: tricks, green shots, three passes. Variety fills it!',
    want: 'THE CROWD WANTS something. Give it: it counts double!',
    stale: 'DÉJÀ VU: the same move again is worth less. Mix it up!',
    rank: 'YOU MOVED UP! Flair never drops. 100 is an OVATION.',
    guard: 'SAVES and CLEAN TACKLES are flair too. Defend with style!',
  };
  R.TIPS = TIPS;

  // The spotlight: how much the pitch is dimmed, how fast the meter fills in it.
  const SPOT = { r: 125, dark: 0.3, late: 0.44, fill: 0.07 };
  const DUO = { turbo: 3, fill: 0.12 };
  const BUTTER = { grip: 3, friction: 0.45 };
  // The mime's wall: how far in front of his goal line, half its length, how
  // close a player's middle gets, how high it reaches.
  const WALL = { every: 14, warn: 1.2, secs: 6, first: 6, from: 200, half: 105, pad: 22, top: 46, over: 45 };
  // dizzy: not used here. call: how long her arm is up. lag: between two shadows.
  const BOSS = { every: 13, warn: 1.8, r: 100, peck: 1.5, mob: 3, last: 30, first: 7, call: 0.9, lag: 0.7, again: 9, sulk: 10, chicken: 8 };
  const CRITIC = { card: 3.2, faint: 8, dizzy: 3 };
  const RUSH = { every: 20, warn: 2, secs: 4.5, down: 1.2 };
  const PUFFED = 0.8; // how fast a courier out of breath still is
  R.SPOT = SPOT;
  R.WALL = WALL;
  R.BOSS = BOSS;
  R.RUSH = RUSH;

  function after(m, name, fn) {
    const real = m[name];
    m[name] = function (...a) {
      const out = real.apply(this, a);
      fn.apply(this, a);
      return out;
    };
  }

  const banner = (m, txt, color, dur, team) => (m.banner = { txt, color, t: 0, dur, team });
  const quiet = (m) => m.phase === 'play' && !m.pens && !m.fight && !m.magic;
  const keeperHasIt = (m) => !!m.guard || (!!m.ball.owner && m.ball.owner.role === 'gk');
  const outfield = (p) => p.role !== 'gk' && p.state !== 'bin';

  // Banners that wait their turn: in play, no other one up, not one on another.
  function say(m, txt, color, dur) {
    m.par.tips.push({ txt, color: color || '#fff6e4', dur: dur || 3.2 });
  }
  function tips(m) {
    const s = m.par;
    if (!s.tips.length || m.banner || !quiet(m) || m.time < s.tipAt) return;
    const t = s.tips.shift();
    banner(m, t.txt, t.color, t.dur);
    s.tipAt = m.time + TIP_GAP;
  }

  function coach(m) {
    const tip = (key) => {
      if (m.par.told[key]) return;
      m.par.told[key] = true;
      say(m, TIPS[key], '#19e6c8', 3.6);
    };
    tip('flair');
    if (m.par.rule.rookie) tip('guard');
    FS.ParisFlair.on(m, 'want', () => tip('want'));
    FS.ParisFlair.on(m, 'stale', () => tip('stale'));
    FS.ParisFlair.on(m, 'rank', (team) => team === 0 && tip('rank'));
  }

  // ---------------------------------------------------------------- the critic
  function critic(m) {
    const bof = m.players.find((p) => p.team === 1 && p.look.legend);
    let faint = false;
    FS.ParisFlair.on(m, 'goal', (rec) => {
      if (rec.team !== 0 || !rec.mark) return;
      const down = rec.mark >= CRITIC.faint;
      m.par.act = { kind: 'mark', mark: rec.mark, faint: down, t: CRITIC.card, of: CRITIC.card };
      if (down && bof) {
        faint = true;
        m.say('BOF… *FAINTS*', bof.x, bof.y, 130, '#fff6e4', 34);
        FS.Audio.sfx('ko');
      }
    });
    after(m, 'kickoff', () => {
      if (!faint || !bof || bof.state === 'bin') return;
      faint = false;
      bof.dizzy = CRITIC.dizzy;
      m.say('STILL DIZZY', bof.x, bof.y, 120, '#ffd36b', 28);
    });
  }

  // ---------------------------------------------------------------- rush hour
  function rush(m, rule) {
    const every = rule.every || RUSH.every;
    const q = (m.par.rush = { every, warn: 0, run: 0, next: every * 0.6, of: rule.secs || RUSH.secs, lead: rule.warn || RUSH.warn, count: 0, missed: [], beep: 0 });
    const courier = (p) => p.team === 1 && outfield(p) && !q.missed.includes(p);
    // A skill move that beats a courier in the rush: he misses the stop.
    const miss = (p, who) => {
      if (q.run <= 0 || !courier(p) || who.team !== 0) return;
      q.missed.push(p);
      m.par.dodges++;
      const dx = p.x - who.x;
      const dy = p.y - who.y;
      const d = hyp(dx, dy) || 1;
      p.eff.turbo = 0;
      m.knock(p, RUSH.down, (dx / d) * 150, (dy / d) * 150, true);
      m.say('MISSED THE 6:42!', p.x, p.y, 110, '#19e6c8', 30);
      FS.Audio.sfx('bounce');
    };
    const startTrick = m.startTrick;
    m.startTrick = function (p, mx, my) {
      const was = q.run > 0 ? this.players.map((o) => o.dizzy) : null;
      const out = startTrick.call(this, p, mx, my);
      if (was) this.players.forEach((o, i) => o.dizzy > was[i] && miss(o, p));
      return out;
    };
    const slideCheck = m.slideCheck;
    m.slideCheck = function (p) {
      const was = p.dizzy;
      const o = this.ball.owner;
      const out = slideCheck.call(this, p);
      if (q.run > 0 && p.dizzy > was && o) miss(p, o);
      return out;
    };
    FS.ParisFlair.on(m, 'flip', (who, o) => miss(o, who));
    // Your crew on the computer goes looking for that trick.
    const ai = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      ai.call(this, p, dt);
      if (q.run <= 0 || p.team !== 0 || p.trick || p.charging || this.ball.owner !== p) return;
      const near = this.players.some((o) => courier(o) && o.state === 'free' && hyp(o.x - p.x, o.y - p.y) < 60);
      if (near && Math.random() < 2.5 * dt) this.startTrick(p, p.ix, p.iy);
    };
    const clear = () => {
      if (q.run > 0) for (const p of m.players) if (p.team === 1 && p.eff.turbo <= q.run + 0.05) p.eff.turbo = 0;
      q.warn = q.run = q.puffed = 0;
      q.missed = [];
    };
    // Rookie (rule.tired seconds): a rush takes it out of them. Time to hit back.
    q.puffed = 0;
    if (rule.tired) {
      const speedOf = m.speedOf;
      m.speedOf = function (p, dt) {
        const sp = speedOf.call(this, p, dt);
        return q.puffed > 0 && p.team === 1 && p.role !== 'gk' ? sp * PUFFED : sp;
      };
    }
    after(m, 'kickoff', clear);
    return function (dt) {
      if (m.pens || m.phase === 'fulltime' || m.phase === 'break') return clear();
      if (!quiet(m)) return;
      if (q.run > 0) {
        q.run = Math.max(0, q.run - dt);
        if (!q.run && rule.tired) {
          q.puffed = rule.tired;
          banner(m, '😮‍💨 THE COURIERS ARE PUFFED OUT! GO!', '#19e6c8', 2.4, 0);
        }
        return;
      }
      q.puffed = Math.max(0, q.puffed - dt);
      if (q.warn > 0) {
        q.warn -= dt;
        m.shake = Math.max(m.shake, 2.2);
        if ((q.beep -= dt) <= 0) {
          q.beep = 0.4;
          FS.Audio.sfx('count');
        }
        if (q.warn > 0) return;
        q.warn = 0;
        q.run = q.of;
        q.count++;
        q.missed = [];
        for (const p of m.players) {
          if (p.team !== 1 || !outfield(p)) continue;
          p.eff.turbo = Math.max(p.eff.turbo, q.of);
          m.puff('spark', p.x, p.y, 30, 8, '#ff7a1a');
        }
        banner(m, '🛵 RUSH HOUR! Trick one and they miss the stop', '#ff7a1a', 2.6, 1);
        FS.Audio.sfx('whoosh');
        return;
      }
      q.next -= dt;
      if (q.next > 0 || keeperHasIt(m)) return;
      q.next = q.every;
      q.warn = q.lead;
      q.beep = 0;
      banner(m, '🚇 THE 6:42! Doors closing…', '#ffd36b', q.lead, 1);
    };
  }

  // ---------------------------------------------------------------- lights out
  function spot(m, rule) {
    const r = rule.r || SPOT.r;
    let at = 0;
    const where = () => {
      const W = FS.PITCH.w;
      const H = FS.PITCH.h;
      return { x: W / 2 + W * 0.34 * Math.sin(at * 0.27), y: H / 2 + H * 0.27 * Math.sin(at * 0.43 + 0.6), r };
    };
    m.par.spot = where();
    m.par.rule.spot = { r };
    let late = false;
    return function (dt) {
      const s = m.par;
      s.dark = m.pens || m.phase === 'fulltime' ? 0 : m.half === 2 ? SPOT.late : SPOT.dark;
      if (m.pens) return (s.spot = null);
      if (m.half === 2 && !late && quiet(m)) {
        late = true;
        banner(m, '🔦 Jo turns the other lamps down', '#ffd36b', 2.6);
      }
      if (!quiet(m)) return;
      at += dt;
      s.spot = where();
      const o = m.ball.owner;
      if (m.stars && o && o.role !== 'gk' && hyp(o.x - s.spot.x, o.y - s.spot.y) <= r) {
        const t = o.team;
        const was = m.meter[t];
        m.meter[t] = Math.min(1, was + SPOT.fill * dt);
        if (was < 1 && m.meter[t] >= 1) FS.Audio.sfx('full');
      }
    };
  }

  // ---------------------------------------------------------------- table for two
  // Three passes, or a duo that does it their own way.
  function duo(m) {
    m.par.rule.duo = true;
    const tune = (team, p, id) => {
      if (m.stars) m.meter[team] = Math.min(1, m.meter[team] + DUO.fill);
      if (!p) return;
      // TWIN ENGINES are running already.
      if (id !== 'engines') p.eff.turbo = Math.max(p.eff.turbo, DUO.turbo);
      m.say('IN TUNE!', p.x, p.y, 205, '#19e6c8', 34);
      m.ring('blast', p.x, p.y, 0, 0, 60, '#19e6c8');
      FS.Audio.sfx('item');
    };
    FS.ParisFlair.on(m, 'combo', tune);
    FS.ParisFlair.on(m, 'duo', tune);
  }

  // ---------------------------------------------------------------- the wall
  function wall(m, rule) {
    const q = { x: 0, y0: 0, y1: 0, up: 0, warn: 0, secs: rule.secs || WALL.secs, lead: rule.warn || WALL.warn, every: rule.every || WALL.every, next: WALL.first, count: 0 };
    m.par.wall = q;
    const place = () => {
      const W = FS.PITCH.w;
      const H = FS.PITCH.h;
      q.x = W - WALL.from;
      q.y0 = H / 2 - WALL.half;
      q.y1 = H / 2 + WALL.half;
    };
    place();
    const mime = m.players.find((p) => p.team === 1 && p.look.legend);
    const at = new Map(); // which side of it everybody is on
    const along = (y, more) => y > q.y0 - more && y < q.y1 + more;
    const clear = () => {
      q.up = q.warn = 0;
    };
    after(m, 'kickoff', () => {
      clear();
      at.clear();
      q.next = Math.max(q.next, 3);
    });

    function hold(p) {
      if (p.state === 'bin') return;
      let s = at.get(p);
      if (!s || !along(p.y, 10)) at.set(p, (s = p.x < q.x ? -1 : 1));
      if (p.role === 'gk' || !along(p.y, 10) || p.z > WALL.over) {
        if (p.z > WALL.over) at.set(p, p.x < q.x ? -1 : 1);
        return;
      }
      if ((p.x - q.x) * s >= WALL.pad) return;
      p.x = q.x + s * WALL.pad;
      if (p.vx * s < 0) p.vx = -p.vx * 0.35;
      if (p.state === 'slide') p.state = 'free';
    }

    const stepBall = m.stepBall;
    m.stepBall = function (dt) {
      const b = this.ball;
      const x = b.x;
      const y = b.y;
      stepBall.call(this, dt);
      if (q.up <= 0 || b.owner || b.inNet !== null || this.phase !== 'play') return;
      const was = x - q.x;
      const now = b.x - q.x;
      if (was === 0 || was * now > 0) return;
      const yc = y + ((b.y - y) * was) / (was - now);
      if (!along(yc, 0) || b.z > WALL.top || (b.lob === b.kickId && (b.z > 4 || b.vz > 0))) return;
      const s = was < 0 ? -1 : 1;
      b.x = q.x + s * 3;
      b.vx = s * Math.abs(b.vx) * 0.65;
      b.shot = false;
      b.fire = false;
      b.passAt = -9;
      if (hyp(b.vx, b.vy) > 120) {
        this.say('DOINK!', q.x, yc, 60, '#fff6e4', 30);
        this.puff('spark', q.x, yc, 30, 8, '#fff6e4');
        FS.Audio.sfx('bounce');
      }
    };

    // The computer goes round it, and chips it when in range.
    const ai = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      ai.call(this, p, dt);
      if (q.up <= 0 && q.warn <= 0) return;
      const d = p.x - q.x;
      if (p.charging && this.ball.owner === p && d < 0 && p.team === 0) {
        const g = this.goal(1);
        const yc = p.y + ((g.cy - p.y) * -d) / (g.x - p.x || 1);
        if (along(yc, 20)) {
          if (hyp(g.x - p.x, g.cy - p.y) < 420) p.ai.hold = 0.16;
          else p.charging = false;
        }
      }
      if (Math.abs(d) > 110 || !along(p.y, 24) || p.ix * d >= 0) return;
      const up = p.y < (q.y0 + q.y1) / 2 ? -1 : 1;
      p.ix *= Math.abs(d) < 45 ? 0 : 0.35;
      p.iy = up;
    };

    after(m, 'collide', () => {
      if (q.up > 0) for (const p of m.players) hold(p);
    });

    return function (dt) {
      place();
      if (m.pens || m.phase === 'fulltime' || m.phase === 'break') return clear();
      if (q.up > 0 && quiet(m)) q.up = Math.max(0, q.up - dt);
      if (!quiet(m)) return;
      if (q.warn > 0) {
        q.warn -= dt;
        if (q.warn > 0) return;
        q.warn = 0;
        q.up = q.secs;
        q.count++;
        // Whoever stands there is put on the side he was nearer.
        at.clear();
        m.say('THE WALL!', q.x, (q.y0 + q.y1) / 2, 110, '#fff6e4', 36);
        FS.Audio.sfx('bell');
        return;
      }
      if (q.up > 0 || (q.next -= dt) > 0 || keeperHasIt(m)) return;
      q.next = q.every;
      q.warn = q.lead;
      banner(m, '🧤 MIME BOUM BUILDS A WALL! Chip it or go round', '#fff6e4', q.lead + 1.2, 1);
      if (mime && mime.state !== 'bin') m.say('IT IS A WALL!', mime.x, mime.y, 130, '#ff3d9a', 38);
      FS.Audio.sfx('whoosh');
    };
  }

  // ---------------------------------------------------------------- Lady Pigeon
  function boss(m, rule) {
    const her = m.players.find((p) => p.team === 1 && p.look.legend) || null;
    const q = (m.par.boss = {
      every: rule.every || BOSS.every, warn: rule.warn || BOSS.warn, r: rule.r || BOSS.r, peck: rule.peck || BOSS.peck,
      mobFor: rule.mob || BOSS.mob, last: rule.last || BOSS.last,
      her, next: BOSS.first, call: 0, mob: 0, sulk: 0, bouquet: false, calls: 0,
      waiting: null, // the second shadow, not yet over the pitch
      hit: false, // one of yours was caught by this call
    });
    if (!her) return () => {};
    const flocks = m.par.flocks;
    const fit = () => her.state === 'free' && !(her.frozen > 0) && !(her.dizzy > 0) && !(her.scared > 0) && !(her.fooled > 0);
    const calling = () => q.call > 0 || q.mob > 0;

    // Calls it off: whatever is in the air flies away.
    function off(wait) {
      for (let i = flocks.length - 1; i >= 0; i--) if (!flocks[i].landed) flocks.splice(i, 1);
      q.waiting = null;
      q.call = 0;
      q.next = Math.max(q.next, wait || 0);
    }
    function clear() {
      off(3);
      flocks.length = 0;
      if (q.mob > 0) her.dizzy = 0;
      q.mob = 0;
    }

    function shadow(x, y) {
      const W = FS.PITCH.w;
      const H = FS.PITCH.h;
      flocks.push({ x: FS.clamp(x, 30, W - 30), y: FS.clamp(y, 30, H - 30), r: q.r, t: 0, warn: q.warn, landed: false });
    }
    // Where the ball is, or where it will be a moment from now.
    function heading(secs) {
      const b = m.ball;
      const o = b.owner;
      return { x: b.x + (o ? o.vx : b.vx) * secs, y: b.y + (o ? o.vy : b.vy) * secs };
    }

    function call() {
      q.calls++;
      q.hit = false;
      q.call = BOSS.call;
      q.next = q.bouquet ? BOSS.again : q.every;
      shadow(m.ball.x, m.ball.y);
      q.waiting = m.half === 2 ? BOSS.lag : null;
      her.charging = false;
      m.say('COO!', her.x, her.y, 140, '#c79bff', 46);
      FS.Audio.sfx('cluck');
      if (q.calls <= 2) banner(m, q.calls === 1 ? '🐦 LADY PIGEON CALLS! Get out of the shadow!' : '🐦 Nobody in the shadow and the flock turns on HER', '#c79bff', 2.4, 1);
    }

    function land(f) {
      f.landed = true;
      f.t = 0;
      for (const p of m.players) {
        if (p.team !== 0 || !outfield(p) || p.z > 60 || hyp(p.x - f.x, p.y - f.y) > f.r) continue;
        q.hit = true;
        if (m.pop(p)) continue;
        p.dizzy = Math.max(p.dizzy, q.peck);
        p.charging = false;
        p.trick = 0;
        p.vx *= 0.2;
        p.vy *= 0.2;
        m.par.pecked++;
        m.say('PECKED!', p.x, p.y, 110, '#ff3d9a', 30);
      }
      const b = m.ball;
      if (b.inNet === null && !keeperHasIt(m) && hyp(b.x - f.x, b.y - f.y) <= f.r) {
        b.chicken = Math.max(b.chicken, BOSS.chicken);
        b.beach = 0;
        b.squirmT = Math.min(b.squirmT, 0.8);
        m.say('BAWK!', b.x, b.y, 70, '#fff6e4', 34);
      }
      m.puff('dust', f.x, f.y, 0, 10, '#c79bff');
      m.shake = Math.max(m.shake, 6);
      FS.Audio.sfx('cluck');
      FS.Audio.sfx('whoosh');
    }

    function mob() {
      q.mob = q.mobFor;
      m.par.mobbed++;
      her.dizzy = q.mob;
      her.noBallT = Math.max(her.noBallT, q.mob);
      her.charging = false;
      her.trick = 0;
      her.vx = her.vy = 0;
      if (m.ball.owner === her) {
        m.ball.owner = null;
        m.ball.vx = 60;
        m.ball.vy = 60;
        m.ball.vz = 160;
      }
      banner(m, '🍞 THE FLOCK WANTS THE BREAD SHE PROMISED!', '#19e6c8', 2.4, 0);
      m.say('NOT ME! HIM!', her.x, her.y, 150, '#c79bff', 32);
      m.excite = 1;
      FS.Audio.sfx('cluck');
      FS.Audio.crowd(1);
    }

    // She stands for it, and can do nothing while they have her.
    const ai = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      if (p === her && calling()) return;
      ai.call(this, p, dt);
      if (p.team !== 0) return;
      // Your crew on the computer gets out from under a shadow, after a moment.
      for (const f of flocks) {
        if (f.landed || f.t < 0.45) continue;
        const dx = p.x - f.x;
        const dy = p.y - f.y;
        const d = hyp(dx, dy);
        if (d > f.r + 46) continue;
        if (d <= f.r + 12) {
          p.ix = d > 1 ? dx / d : p.team === 0 ? -1 : 1;
          p.iy = d > 1 ? dy / d : 0;
          // Against the boards there is only one way out.
          if ((p.x < 30 && p.ix < 0) || (p.x > FS.PITCH.w - 30 && p.ix > 0)) p.ix = 0;
          if ((p.y < 30 && p.iy < 0) || (p.y > FS.PITCH.h - 30 && p.iy > 0)) p.iy = 0;
          p.sprint = true;
          p.charging = false;
        } else if (p.ix * dx + p.iy * dy < 0) {
          p.ix = p.iy = 0;
        }
      }
    };
    const speedOf = m.speedOf;
    m.speedOf = function (p, dt) {
      const sp = speedOf.call(this, p, dt);
      return p === her && q.sulk > 0 ? sp * 0.6 : sp;
    };
    FS.ParisFlair.on(m, 'ovation', (team) => {
      if (team !== 0) return;
      off(0);
      q.sulk = BOSS.sulk;
      q.next = Math.max(q.next, BOSS.sulk);
      m.say('NOT FOR ME?!', her.x, her.y, 150, '#c79bff', 34);
    });
    after(m, 'kickoff', () => {
      clear();
      m.par.act = null;
    });
    after(m, 'startFight', () => off(3));

    return function (dt) {
      const s = m.par;
      if (m.pens || m.phase === 'fulltime' || m.phase === 'break') {
        clear();
        if (m.pens) m.ball.chicken = 0;
        if (q.bouquet) {
          s.dark = 0;
          s.spot = null;
        }
        return;
      }
      for (let i = flocks.length - 1; i >= 0; i--) {
        const f = flocks[i];
        if (f.landed && (f.t += dt) > 1.2) flocks.splice(i, 1);
      }
      if (q.bouquet) s.spot = { x: her.x, y: her.y, r: 110 };
      // A goal and the kick-off that follows call it off.
      if (m.phase !== 'play') return off(3);
      if (!quiet(m)) return;
      // The end of the second half: one lamp, on her, and nothing but chicken.
      if (!q.bouquet && m.half === 2 && (m.golden || m.clock <= q.last)) {
        q.bouquet = true;
        q.next = Math.min(q.next, Math.max(2, q.sulk));
        s.dark = 0.45;
        s.spot = { x: her.x, y: her.y, r: 110 };
        banner(m, '💐 THE BOUQUET! The ball is a CHICKEN', '#ff3d9a', 3, 1);
        m.flash = Math.max(m.flash, 0.4);
        FS.Audio.sfx('star');
      }
      if (q.bouquet) {
        m.ball.chicken = Math.max(m.ball.chicken, m.golden ? 9 : m.clock);
        m.ball.beach = 0;
      }
      if (q.sulk > 0) q.sulk -= dt;
      q.next -= dt; // from one call to the next, whatever happens in between
      if (q.mob > 0) {
        q.mob = Math.max(0, q.mob - dt);
        her.noBallT = Math.max(her.noBallT, q.mob);
        if (q.mob > 0) her.dizzy = Math.max(her.dizzy, q.mob);
        if (Math.random() < dt * 14) m.puff('spark', her.x, her.y, 40 + Math.random() * 60, 1, '#f2f2f2');
      }
      if (q.call > 0) q.call -= dt;
      const up = flocks.filter((f) => !f.landed);
      if (up.length || q.waiting !== null) {
        if (keeperHasIt(m)) return off(3);
        if (q.waiting !== null && (q.waiting -= dt) <= 0) {
          q.waiting = null;
          const at = heading(0.9);
          shadow(at.x, at.y);
        }
        let landed = false;
        for (const f of up) {
          if ((f.t += dt) >= f.warn) {
            land(f);
            landed = true;
          }
        }
        // Every shadow of the call has to miss.
        if (landed && q.waiting === null && !flocks.some((f) => !f.landed) && !q.hit) mob();
        return;
      }
      if (q.next > 0 || q.mob > 0 || q.sulk > 0 || !fit() || her.z > 0 || keeperHasIt(m)) return;
      call();
    };
  }

  // ---------------------------------------------------------------- the match
  // What each rule says when the match starts.
  const INTRO = {
    rush: ['🚇 When the doors beep, the couriers fly', '#ffd36b'],
    spot: ['🔦 In the light, flair counts DOUBLE', '#ffd36b'],
    duo: ['🎭 Three passes: the third is IN TUNE', '#19e6c8'],
    butter: ['🧈 Somebody buttered the pitch', '#ffd36b'],
    wall: ['🤍 He builds walls. Chip them or go round', '#fff6e4'],
    strict: ['🪡 DRESS CODE: nothing twice', '#ff3d9a'],
    boss: ['🕊️ An OVATION sends her flock away', '#c79bff'],
  };

  R.apply = function (m, plan) {
    const rules = (plan && plan.rules) || {};
    FS.ParisFlair.start(m, rules.flair);
    const steps = [];
    if (rules.coach) coach(m);
    if (rules.critic) critic(m);
    if (rules.rush) steps.push(rush(m, rules.rush));
    if (rules.spot) steps.push(spot(m, rules.spot));
    if (rules.duo) duo(m);
    if (rules.butter) m.venue = Object.assign({}, m.venue, BUTTER);
    if (rules.wall) steps.push(wall(m, rules.wall));
    if (rules.boss) steps.push(boss(m, rules.boss));
    for (const [key, [txt, color]] of Object.entries(INTRO)) if (rules[key]) say(m, txt, color);
    // The crowd remembers.
    const start = m.par.rule.start;
    if (plan && plan.e === 'guests' && (start[0] || start[1])) say(m, '👏 The crowd remembers who won last time', '#ffd36b');
    else if (start[0]) say(m, '👏 Friends in the front row: +' + start[0] + ' flair', '#19e6c8');
    after(m, 'update', (dt) => {
      const a = m.par.act;
      if (a && !m.fight && (a.t -= dt) <= 0) m.par.act = null;
      for (const step of steps) step(dt);
      tips(m);
    });
    return m;
  };
})();
