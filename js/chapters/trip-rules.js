'use strict';
// Fight Soccer — World Tour: the rules of the road through Colombia and Mexico, and what
// they paint on the pitch. docs/legends/colombia-mexico.md
//   FS.TripRules.apply(m, { tejo: 2, pinata: true, relevo: true, regrow: 0.5, intro: [txt, color] })
// Everything is wrapped onto that one match, and works the same for both sides. What
// happened is m.extra, plain JSON: a fixture's goals read it as report.extra.
(function () {
  const FS = window.FS;
  const T = (FS.TripRules = {});
  const TAU = Math.PI * 2;
  const hyp = Math.hypot;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Tejo, a game of throwing at paper triangles that go bang. r: how close a loose ball
  // has to roll by. fill: star meter for whoever set it off. blast: how near their
  // opponents have to be to be bowled over, for `down` seconds. rest: until a new one is laid.
  const TEJO = { r: 34, low: 60, fill: 0.34, blast: 95, down: 0.7, rest: 5 };
  // hits: what it takes. r, high: how close the ball has to fly by. arm: how far a punch or a
  // slide reaches. wait: between two hits. rest: until the next one hangs.
  const PINATA = { hits: 3, r: 44, high: 150, arm: 58, wait: 0.4, rest: 16, gifts: 3, hang: 74 };
  const SWEETS = ['turbo', 'giant', 'fuego', 'shield', 'gol'];
  const TAG = { every: 18, first: 4 }; // the tag team: how long somebody rests
  Object.assign(T, { TEJO, PINATA, TAG });

  const open = (m) => m.phase === 'play' && !m.pens && !m.fight && !m.magic;
  // After each step of the match, while the ball is really in play.
  function each(m, fn) {
    const real = m.update;
    m.update = function (dt) {
      const out = real.call(this, dt);
      if (open(this)) fn(dt);
      return out;
    };
  }
  // Somewhere to put a thing: not in a goalmouth, nor beside another one.
  function spot(others, gap) {
    const { w, h } = FS.PITCH;
    let best = null;
    for (let i = 0; i < 12; i++) {
      const q = { x: FS.rand(w * 0.22, w * 0.78), y: FS.rand(h * 0.18, h * 0.82) };
      const d = others.reduce((a, o) => Math.min(a, hyp(o.x - q.x, o.y - q.y)), 1e9);
      if (d >= gap) return q;
      if (!best || d > best.d) best = Object.assign(q, { d });
    }
    return best;
  }

  // ---------------------------------------------------------------- tejo
  function tejo(m, n) {
    const hits = (m.extra.tejo = [0, 0]);
    const pads = (m.tejo = []);
    for (let i = 0; i < n; i++) pads.push(Object.assign(spot(pads.concat({ x: FS.PITCH.w / 2, y: FS.PITCH.h / 2 }), 200), { rest: 0, t: 1 }));
    each(m, (dt) => {
      const b = m.ball;
      for (const q of pads) {
        q.t += dt;
        if (q.rest > 0) {
          q.rest -= dt;
          if (q.rest <= 0) Object.assign(q, spot(pads.filter((o) => o !== q).concat(b), 200), { rest: 0, t: 0 });
          continue;
        }
        // Carrying it over is no throw: it has to be on its way.
        if (b.owner || b.inNet !== null || b.z > TEJO.low || hyp(b.x - q.x, b.y - q.y) > TEJO.r) continue;
        bang(m, q, b.lastTeam);
        hits[b.lastTeam]++;
      }
    });
  }
  function bang(m, q, team) {
    q.rest = TEJO.rest;
    m.say('¡MECHA!', q.x, q.y, 90, '#ff5fb3', 40);
    m.puff('fire', q.x, q.y, 14, 16, '#ff8a1f');
    m.puff('confetti', q.x, q.y, 20, 18, '#ff5fb3');
    m.puff('star', q.x, q.y, 30, 6, '#ffe94a');
    m.shake = Math.max(m.shake, 9);
    m.excite = 1;
    FS.Audio.sfx('boom');
    if (m.meter[team] < 1) {
      m.meter[team] = Math.min(1, m.meter[team] + TEJO.fill);
      if (m.meter[team] >= 1) FS.Audio.sfx('full');
    }
    for (const p of m.players) {
      if (p.team === team || p.role === 'gk' || p.state !== 'free' || p.eff.giant > 0) continue;
      const d = hyp(p.x - q.x, p.y - q.y);
      if (d < TEJO.blast) m.knock(p, TEJO.down, ((p.x - q.x) / (d || 1)) * 150, ((p.y - q.y) / (d || 1)) * 110);
    }
  }

  // ---------------------------------------------------------------- the piñata
  function pinata(m) {
    const broken = (m.extra.pinata = [0, 0]);
    const q = (m.pinata = { x: 0, y: 0, left: 0, rest: 1.5, since: 9, swing: 0, dir: 1, t: 0 });
    each(m, (dt) => {
      const b = m.ball;
      q.t += dt;
      q.since += dt;
      q.swing = Math.max(0, q.swing - dt * 0.8);
      if (q.rest > 0) {
        q.rest -= dt;
        if (q.rest <= 0) Object.assign(q, spot([b, { x: FS.PITCH.w / 2, y: FS.PITCH.h / 2 }], 150), { rest: 0, left: PINATA.hits, since: 9, swing: 0.5 });
        return;
      }
      if (q.since < PINATA.wait) return;
      // A ball on its way, or somebody's fist or boot.
      let team = -1;
      let dir = 1;
      if (!b.owner && b.inNet === null && b.z < PINATA.high && hyp(b.x - q.x, b.y - q.y) < PINATA.r) {
        team = b.lastTeam;
        dir = b.vx < 0 ? -1 : 1;
      }
      for (const p of m.players) {
        if (team >= 0) break;
        if ((p.state !== 'punch' && p.state !== 'slide') || Math.abs(p.x - q.x) > PINATA.arm || Math.abs(p.y - q.y) > 40) continue;
        team = p.team;
        dir = p.dir;
      }
      if (team < 0) return;
      q.since = 0;
      q.swing = 1;
      q.dir = dir;
      q.left--;
      m.puff('confetti', q.x, q.y, PINATA.hang + 30, 8, '#ff5fb3');
      if (q.left > 0) {
        m.say('¡DALE!', q.x, q.y, 170, '#ffe94a', 34);
        FS.Audio.sfx('punch');
        return;
      }
      broken[team]++;
      q.rest = PINATA.rest;
      burst(m, q);
    });
  }
  function burst(m, q) {
    m.say('¡PIÑATA!', q.x, q.y, 160, '#ff5fb3', 48);
    for (const c of ['#ff5fb3', '#19e6ff', '#ffe94a', '#6dfc9a']) m.puff('confetti', q.x, q.y, PINATA.hang + 30, 14, c);
    m.shake = Math.max(m.shake, 6);
    m.excite = 1;
    FS.Audio.sfx('star');
    // Only what may drop in this match, or a bit of everything.
    const from = m.itemKeys.length ? m.itemKeys : SWEETS;
    const a0 = FS.rand(TAU);
    for (let i = 0; i < PINATA.gifts; i++) {
      const a = a0 + (i / PINATA.gifts) * TAU;
      m.items.push({ type: FS.pick(from), x: clamp(q.x + Math.cos(a) * 105, 60, FS.PITCH.w - 60), y: clamp(q.y + Math.sin(a) * 85, 40, FS.PITCH.h - 40), z: 150 + i * 45, t: 0 });
    }
  }

  // ---------------------------------------------------------------- the tag team
  // One of each side always rests; every so often he tags the next one in.
  function relevo(m) {
    let wait = TAG.first;
    const turn = [0, 0];
    const due = [false, false];
    each(m, (dt) => {
      wait -= dt;
      if (wait <= 0) {
        wait = TAG.every;
        due[0] = due[1] = true;
      }
      for (const t of [0, 1]) {
        if (!due[t] || m.benchCount(t) > 0) continue;
        const p = m.players[t * 4 + 1 + (turn[t] % 3)];
        // Nobody leaves with the ball at his feet or in the middle of something.
        if (p.state !== 'free' || p.trick || p.charging || p.eff.star > 0 || m.ball.owner === p || m.ball.passTo === p) continue;
        due[t] = false;
        turn[t]++;
        m.say('¡RELEVO!', p.x, p.y, 120, '#19e6ff', 30);
        m.puff('dust', p.x, p.y, 10, 8, m.venue.dust);
        m.bin(p, TAG.every);
      }
    });
  }

  // Axolotls grow back: theirs sit out only part of the time.
  function regrow(m, k) {
    const real = m.bin;
    m.bin = function (p, secs) {
      if (p.team === 1) this.say('ALREADY GROWING BACK...', p.x, p.y, 130, '#ff9ad5', 24);
      return real.call(this, p, p.team === 1 ? secs * k : secs);
    };
  }

  // ---------------------------------------------------------------- on the pitch
  const at = (x, y, z) => FS.project(x, y, z || 0);
  function shape(ctx, pts, fill) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function disc(ctx, x, y, r, fill) {
    const q = at(x, y);
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, r * q.s, r * q.s * 0.6, 0, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function drawPad(ctx, q) {
    if (q.rest > 0) {
      // A scorch where the last one was, going away.
      ctx.globalAlpha = clamp(q.rest / TEJO.rest, 0, 1) * 0.45;
      disc(ctx, q.x, q.y, 30, '#1a1210');
      ctx.globalAlpha = 1;
      return;
    }
    const k = Math.min(1, q.t / 0.35); // it pops up
    disc(ctx, q.x, q.y, 37 * k, 'rgba(20,10,8,0.45)');
    disc(ctx, q.x, q.y, 34 * k, '#8a4f2c');
    disc(ctx, q.x, q.y, 27 * k, '#b06c3d');
    const r = 25 * k;
    const a = at(q.x, q.y - r);
    const tri = (z) => [0, 1, 2].map((i) => at(q.x + Math.sin((i * TAU) / 3) * r, q.y - Math.cos((i * TAU) / 3) * r, z));
    shape(ctx, tri(0), '#8c1450');
    shape(ctx, tri(5), Math.sin(q.t * 6) > 0 ? '#ff5fb3' : '#ff86c8');
    // the fuse, spitting
    ctx.fillStyle = '#ffe94a';
    for (let i = 0; i < 3; i++) {
      const f = q.t * 9 + i * 2.1;
      ctx.fillRect(a.x + Math.cos(f) * 6 - 1.5, a.y - 9 + Math.sin(f * 1.3) * 5, 3, 3);
    }
  }

  // A star with seven points, fringed, on a rope that goes up out of the picture.
  const FRINGE = ['#ff5fb3', '#ffd60a', '#19c8e6', '#7be04a'];
  function drawPinata(ctx, q) {
    const base = at(q.x, q.y);
    const s = base.s;
    const lean = Math.sin(q.t * 7) * q.swing * 0.55 * q.dir + Math.sin(q.t * 1.7) * 0.05;
    const top = { x: base.x, y: base.y - 330 * s };
    const len = (330 - PINATA.hang - 34) * s;
    const c = { x: top.x + Math.sin(lean) * len, y: top.y + Math.cos(lean) * len };
    ctx.strokeStyle = '#e9dcc0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - 260);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(-lean);
    ctx.scale(s, s);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#2a1030';
    const POINTS = 7;
    for (let i = 0; i < POINTS; i++) {
      // A point is lost with each hit.
      if (i >= POINTS - (PINATA.hits - q.left) * 2) continue;
      ctx.save();
      ctx.rotate((i / POINTS) * TAU);
      ctx.fillStyle = FRINGE[i % 4];
      ctx.beginPath();
      ctx.moveTo(-10, -16);
      ctx.lineTo(0, -44);
      ctx.lineTo(10, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -52, 3, 9); // a paper tassel
      ctx.restore();
    }
    for (let r = 22, i = 0; r > 4; r -= 5.5, i++) {
      ctx.fillStyle = FRINGE[(i + 1) % 4];
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      if (!i) ctx.stroke();
    }
    ctx.restore();
    // How many more it takes.
    for (let i = 0; i < PINATA.hits; i++) {
      ctx.fillStyle = i < q.left ? '#ffe94a' : 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(base.x + (i - 1) * 13, base.y + 13 * s, 4, 0, TAU);
      ctx.fill();
    }
  }
  const hung = (m) => m.pinata && m.pinata.rest <= 0;
  T.paint = {
    under(ctx, m) {
      FS.TripCourts.live(ctx, m);
      ctx.save();
      for (const q of m.tejo || []) drawPad(ctx, q);
      if (hung(m)) disc(ctx, m.pinata.x, m.pinata.y, 26, 'rgba(0,0,0,0.35)');
      ctx.restore();
    },
    over(ctx, m) {
      if (!hung(m)) return;
      ctx.save();
      drawPinata(ctx, m.pinata);
      ctx.restore();
    },
    hud() {},
  };

  T.apply = function (m, o) {
    m.extra = {};
    if (o.tejo) tejo(m, o.tejo);
    if (o.pinata) pinata(m);
    if (o.relevo) relevo(m);
    if (o.regrow) regrow(m, o.regrow);
    m.paint = T.paint;
    if (o.intro) m.banner = { txt: o.intro[0], color: o.intro[1], t: 0, dur: 3.4, team: 1 };
    return m;
  };
})();
