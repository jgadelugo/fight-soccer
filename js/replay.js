'use strict';
// Fight Soccer — instant replay. Keeps the last few seconds of what was on the
// pitch and, when the match says 'replay' after a goal, plays them back: the
// build-up at full speed, then the goal in slow motion with a close-up.
// Each screen plays its own tape, so online it needs nothing from the host
// except the match phase.
(function () {
  const FS = window.FS;
  const clamp = FS.clamp;
  const KEEP = 7; // seconds of tape kept
  const AFTER = 1.2; // seconds recorded after the ball goes in

  const Rp = (FS.Replay = {
    frames: [],
    tape: 0, // seconds recorded so far
    goalAt: -1, // tape time of the last goal
    on: false, // playing now
    ok: false, // there is enough tape to show
    t: 0, // seconds into the playback
    m: null,
  });
  let was = '';
  let from = 0; // playback: tape time it starts at
  let slowAt = 0; // where the slow motion starts
  let to = 0; // where it ends
  let cur = 0; // the frame the playback is on
  let camX = 640;
  let camY = 360;

  const copy = (o) => Object.assign({}, o);
  function grab(m) {
    const P = m.players;
    return {
      tape: Rp.tape,
      time: m.time,
      players: P.map((p) => {
        const q = copy(p);
        q.eff = copy(p.eff);
        return q;
      }),
      ball: Object.assign({}, m.ball, { owner: P.indexOf(m.ball.owner) }),
      ctrl: m.teams.map((t) => P.indexOf(t.ctrl)),
      seats: m.seats.map((s) => [P.indexOf(s.ctrl), s.away]),
      items: m.items.map(copy),
      peels: m.peels.map(copy),
      dog: m.dog ? copy(m.dog) : null,
      parts: m.parts.map(copy),
      throws: m.throws.map(copy),
      rings: m.rings.map(copy),
      shotBy: P.indexOf(m.shotBy),
      texts: m.texts.map(copy),
      bigGoal: m.bigGoal.slice(),
      trip: m.trip ? Object.assign({}, m.trip, { p: P.indexOf(m.trip.p) }) : null,
      // Switched moves: plain data, but the wind-up's plan changes under it.
      mvs: m.mvs ? m.mvs.map((e) => (e.plan ? Object.assign({}, e, { plan: copy(e.plan) }) : copy(e))) : null,
    };
  }

  Rp.reset = function (m) {
    Rp.frames = [];
    Rp.tape = 0;
    Rp.goalAt = -1;
    Rp.on = Rp.ok = false;
    Rp.m = m || null;
    was = '';
  };

  // Works out which stretch of tape to show.
  function plan() {
    const R = FS.Match.REPLAY;
    const f = Rp.frames;
    Rp.t = 0;
    cur = 0;
    camX = 640;
    camY = 360;
    Rp.ok = false;
    if (f.length < 10 || Rp.goalAt < 0) return;
    from = Math.max(f[0].tape, Rp.goalAt - R.lead);
    slowAt = Math.max(from, Rp.goalAt - R.slowLead);
    to = Math.min(f[f.length - 1].tape, Rp.goalAt + R.tail);
    Rp.ok = to > from + 0.4;
    if (Rp.ok) FS.Audio.sfx('whoosh');
  }
  // The tape time shown t seconds into the playback.
  Rp.pos = function (t) {
    const n = slowAt - from;
    return t <= n ? from + t : Math.min(to, slowAt + (t - n) * FS.Match.REPLAY.speed);
  };
  Rp.slow = () => Rp.on && Rp.ok && Rp.t > slowAt - from;

  // Once a drawn frame while a match is being played (not paused).
  Rp.tick = function (m, dt) {
    if (Rp.m !== m) Rp.reset(m);
    if (m.phase === 'replay') {
      if (!Rp.on) {
        Rp.on = true;
        plan();
      }
      Rp.t += dt;
      was = m.phase;
      return;
    }
    Rp.on = false;
    // A kick-off or a fight is a cut: the tape starts again after it.
    if (m.fight || m.magic || (m.phase !== 'play' && m.phase !== 'goal')) {
      if (Rp.frames.length) Rp.frames = [];
      was = m.phase;
      return;
    }
    if (m.phase === 'goal' && was !== 'goal') Rp.goalAt = Rp.tape;
    was = m.phase;
    if (m.phase === 'goal' && Rp.tape - Rp.goalAt > AFTER) return;
    // The match itself slows down for a moment as the ball goes in.
    Rp.tape += dt * (m.slow > 0 ? 0.35 : 1);
    const f = Rp.frames;
    if (f.length && Rp.tape - f[f.length - 1].tape < 1 / 70) return; // fast screens: 60 a second is plenty
    f.push(grab(m));
    while (f.length && f[0].tape < Rp.tape - KEEP) f.shift();
  };

  // A stand-in match showing the tape at time tp, between two recorded frames.
  Rp.view = function (m, tp) {
    const f = Rp.frames;
    while (cur < f.length - 2 && f[cur + 1].tape <= tp) cur++;
    while (cur > 0 && f[cur].tape > tp) cur--;
    const a = f[cur];
    const b = f[Math.min(cur + 1, f.length - 1)];
    const k = b.tape > a.tape ? clamp((tp - a.tape) / (b.tape - a.tape), 0, 1) : 0;
    const mix = (o, p, q, far) => {
      if (Math.hypot(q.x - p.x, q.y - p.y) > far) return; // a jump, not a move
      o.x = p.x + (q.x - p.x) * k;
      o.y = p.y + (q.y - p.y) * k;
      o.z = p.z + (q.z - p.z) * k;
    };
    const players = a.players.map((p, i) => {
      const q = b.players[i];
      const o = copy(p);
      if (p.state !== 'bin' && q.state !== 'bin') mix(o, p, q, 60);
      if (q.anim >= p.anim && q.anim - p.anim < 3) o.anim = p.anim + (q.anim - p.anim) * k;
      return o;
    });
    const ball = copy(a.ball);
    mix(ball, a.ball, b.ball, 140);
    ball.owner = a.ball.owner >= 0 ? players[a.ball.owner] : null;
    const v = Object.create(m);
    v.players = players;
    v.ball = ball;
    const at = (i) => (i >= 0 ? players[i] : null);
    // defineProperty: on a team `ctrl` is only a window onto the first seat.
    v.teams = m.teams.map((t, i) => Object.defineProperty(Object.assign({}, t), 'ctrl', { value: at(a.ctrl[i]), writable: true, enumerable: true }));
    v.seats = m.seats.map((s, i) => Object.assign({}, s, { ctrl: at(a.seats[i][0]), away: a.seats[i][1], callT: 0 }));
    v.items = a.items;
    v.peels = a.peels;
    v.dog = a.dog && copy(a.dog);
    if (a.dog && b.dog) mix(v.dog, a.dog, b.dog, 60);
    v.parts = a.parts;
    v.throws = a.throws.map((t) => Object.assign({}, t, { x: t.x + t.vx * (b.tape - a.tape) * k, y: t.y + t.vy * (b.tape - a.tape) * k }));
    v.rings = a.rings;
    v.shotBy = a.shotBy >= 0 ? players[a.shotBy] : null;
    v.texts = a.texts;
    v.bigGoal = a.bigGoal;
    v.time = a.time + (b.time - a.time) * k;
    v.phase = 'play';
    v.shake = 0;
    v.flash = 0;
    v.fight = null;
    v.magic = null;
    v.trip = a.trip ? Object.assign({}, a.trip, { p: at(a.trip.p) }) : null;
    v.banner = null;
    v.mvs = a.mvs;
    return v;
  };

  // Draws the replay. False when there is nothing to show (then the caller
  // draws the match as usual).
  Rp.draw = function (ctx, m) {
    if (!Rp.on || !Rp.ok || Rp.m !== m) return false;
    const R = FS.Render;
    const tp = Rp.pos(Rp.t);
    const v = Rp.view(m, tp);
    // Close in on the ball as the slow motion starts.
    let e = clamp((tp - (slowAt - 0.5)) / 0.6, 0, 1);
    e = e * e * (3 - 2 * e);
    const z = 1 + 0.5 * e;
    const g = FS.project(v.ball.x, v.ball.y, v.ball.z);
    const wantX = clamp(g.x, 640 / z, FS.W - 640 / z);
    const wantY = clamp(g.y - 30, 360 / z, FS.H - 360 / z);
    camX += (wantX - camX) * 0.18;
    camY += (wantY - camY) * 0.18;
    camX = clamp(camX, 640 / z, FS.W - 640 / z);
    camY = clamp(camY, 360 / z, FS.H - 360 / z);
    ctx.save();
    ctx.translate(640, 360);
    ctx.scale(z, z);
    ctx.translate(-camX, -camY);
    R.match(ctx, v, { replay: true });
    ctx.restore();

    // The frame around it: black bars, the label, who scored, how to skip.
    const bar = 50 * Math.min(1, Rp.t / 0.25);
    ctx.fillStyle = '#08060f';
    ctx.fillRect(0, 0, FS.W, bar);
    ctx.fillRect(0, FS.H - bar, FS.W, bar);
    const top = bar - 25;
    const slow = Rp.slow();
    const label = slow ? 'REPLAY  ·  SLOW MOTION' : 'REPLAY';
    if (Math.floor(Rp.t * 2.5) % 2 === 0) {
      ctx.fillStyle = '#ff3b3b';
      ctx.beginPath();
      ctx.arc(640 - (slow ? 178 : 76), top, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    R.txt(ctx, label, 640 + 10, top + 1, 30, '#ffffff', { italic: true, stroke: false });
    const gi = m.goalInfo;
    const bot = FS.H - bar + 25;
    if (gi) {
      const def = m.teams[gi.team].def;
      const who = (gi.own ? 'OWN GOAL  ·  ' : 'GOAL  ·  ') + gi.name + '  ·  ' + def.name + '   ' + m.score[R.leftTeam()] + ' - ' + m.score[1 - R.leftTeam()];
      R.txt(ctx, who, 640, bot, 24, '#ffe600', { italic: true, stroke: false });
    }
    const touch = FS.Touch && FS.Touch.on;
    R.txt(ctx, touch ? 'tap to skip' : 'any button skips', FS.W - 24, top + 1, 15, 'rgba(255,255,255,0.6)', { stroke: false, align: 'right', font: 'Arial, sans-serif' });
    // How far through it is.
    const len = slowAt - from + (to - slowAt) / FS.Match.REPLAY.speed;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, FS.H - 4, FS.W, 4);
    ctx.fillStyle = '#ffe600';
    ctx.fillRect(0, FS.H - 4, FS.W * clamp(Rp.t / len, 0, 1), 4);
    if (Rp.t < 0.25) {
      ctx.fillStyle = 'rgba(255,255,255,' + ((1 - Rp.t / 0.25) * 0.7).toFixed(3) + ')';
      ctx.fillRect(0, 0, FS.W, FS.H);
    }
    return true;
  };
})();
