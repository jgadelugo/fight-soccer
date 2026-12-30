'use strict';
// Fight Soccer — online play for two devices.
// One player hosts: their device runs the match and sends about 30 snapshots a
// second. The other joins with a 4-digit code, sends their button presses and
// draws what the host sends. The two browsers talk directly (WebRTC); the free
// public PeerJS server only introduces them to each other.
// The snapshot code at the top has no browser calls, so tools/netcheck.js can
// run it headless.
(function () {
  const FS = window.FS;
  const VERSION = 18; // bump when the messages change
  const PREFIX = 'fight-soccer-v' + VERSION + '-';
  const SEND_EVERY = 1 / 30;
  // Keeping the two screens together. The guest reports the number of the last
  // snapshot it drew; the host knows when it sent each one, so it can tell how
  // far behind the guest's picture is and hold the match for both when the line
  // goes bad in either direction.
  const QUIET_HOLD = 1.5; // seconds of silence before the match is held
  const LAG_HOLD = 1.25; // host: hold when the guest's picture is this many seconds old
  const LAG_OK = 0.6; // host: the guest has caught up
  const LAG_SLOW = 0.5; // show the slow-connection note
  const COUNT_STEP = 0.7; // 3, 2, 1 before play carries on
  const GIVE_UP = 30; // seconds of silence before the match ends
  const GIVE_UP_AWAY = 90; // the same, when the other player said their game is in the background
  const BACKLOG = 3000; // bytes waiting to leave before the host skips a snapshot
  const OTHER_GAME = 'You and your friend have different versions of the game. Both reload the page, then try again.';
  const KEYS = ['shoot', 'pass', 'punch', 'jump'];
  const r1 = (v) => Math.round(v * 10) / 10;
  const r2 = (v) => Math.round(v * 100) / 100;
  const r4 = (v) => Math.round(v * 1e4) / 1e4;

  const Net = (FS.Net = {
    role: null, // 'host' | 'guest' | null
    status: 'idle', // idle | opening | waiting | connecting | connected | lost
    code: '',
    error: '',
    why: '', // of a line that is gone, in one word: left | lost | rules | error | full, or nothing
    side: 0, // which team this device plays
    quiet: 0, // seconds since the other side was last heard from
    hold: 0, // 0 playing, 1 held for the connection, 2 counting down to carry on
    count: 0, // seconds left of that countdown
    stalled: false, // hold !== 0: the match waits on both devices
    away: false, // the other player's game is in the background
    slow: false, // playing, but the guest's picture is running late
    lag: 0, // host: how old the guest's picture is, in seconds
    left: 0, // seconds before giving up, while nothing is heard
    theirs: null, // what the other player's game said about recording: { on, by }. js/playtest.js
    rtt: 0.1, // family room: seconds for a round trip to the server
    rec: false, // true while the host's match is stepping
    ev: [], // sounds, shouts and puffs since the last snapshot
    onEvent: null, // set by main.js: (type, message)
  });

  Net.VERSION = VERSION;

  // Two games with the same messages can still disagree: a star, a street or a power-up is
  // only ever sent as its place in a list, and each side works out for itself what a design
  // is worth. This is one short word for all of that, said once with the hello.
  // Only what a list says, never what a match did with it. docs/legends/play-live-interface.md
  let print = '';
  Net.print = function () {
    if (print) return print;
    const L = FS.Legends;
    const R = FS.CareerRules;
    const U = FS.UI;
    const pts = (o) => Object.keys(o).map((k) => [k, o[k].pts]);
    const all = [
      FS.VENUE_ORDER, FS.TEAMS.map((t) => t.short), FS.ITEM_KEYS,
      (FS.STARS || []).map((s) => [s.id, s.pos, s.stats, s.price]),
      U ? [U.LENS, U.ENDS.map((e) => e.key), U.FIGHTS.map((f) => [f.style, f.wide]), U.DRAFTS.length] : 0,
      L ? [L.BUDGET, L.MAX_POWER, L.LOW, L.HIGH, pts(L.ACTS), pts(L.FX), pts(L.COSTS), L.SIZES.map((s) => s && s.k), Object.keys(L.PERKS), L.HAIRS, Object.keys(L.ACCS)] : 0,
      R ? [R.POINTS, R.LOW, R.HIGH, R.TOPS] : 0,
    ];
    let h = 2166136261;
    for (const c of JSON.stringify(all)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
    return (print = h.toString(36));
  };

  // ------------------------------------------------------------------ host side
  let hooked = false;
  function note(e) {
    if (Net.ev.length < 90) Net.ev.push(e);
  }
  // Records what the match shouts, puffs and plays, so the guest can replay it.
  Net.watch = function (m) {
    Net.ev = [];
    const say = m.say;
    const puff = m.puff;
    const ring = m.ring;
    m.say = function (txt, x, y, z, color, size) {
      note(['t', txt, r1(x), r1(y), r1(z || 0), color, size]);
      return say.call(m, txt, x, y, z, color, size);
    };
    m.puff = function (kind, x, y, z, n, color) {
      note(['p', kind, r1(x), r1(y), r1(z), n, color]);
      return puff.call(m, kind, x, y, z, n, color);
    };
    if (ring) {
      m.ring = function (k, x, y, x2, y2, r, c) {
        note(['r', k, r1(x), r1(y), r1(x2), r1(y2), r, c]);
        return ring.call(m, k, x, y, x2, y2, r, c);
      };
    }
    if (!hooked && FS.Audio && FS.Audio.sfx) {
      hooked = true;
      const sfx = FS.Audio.sfx;
      FS.Audio.sfx = function (name) {
        if (Net.rec) note(['a', name]);
        return sfx.apply(FS.Audio, arguments);
      };
    }
  };

  // The exchange being played. Until it is settled the guest only learns that the
  // host has tapped, not when or what.
  function duelBits(f) {
    if (f.phase !== 'duel') return 0;
    const S = f.sides;
    const r = f.res;
    const d = [f.id, f.round, f.sweep, f.mid, f.green, f.gold, S.map((s) => (s.at !== null || s.out ? 1 : 0))];
    if (r) d.push([r2(r.t), r.side, r.why, r.ko ? 1 : 0, S.map((s) => [s.at === null ? null : r4(s.at), s.move])]);
    return d;
  }

  // ------------------------------------------------------------------ switched moves and duos
  // What a match with either has on the pitch besides the players, for the guest's screen.
  // No other match gets a field more. docs/legends/wave-4c-multiplayer.md
  const hasMoves = (m) => !!m.mvs || m.players.some((p) => p.sig && p.sig.mv);

  // An effect as plain data, numbers to two places. A copy: never a live object, and nothing
  // of the host's is touched. seen, what the computer has noticed, stays with the host.
  function plain(v, m, deep) {
    if (typeof v === 'number') return Number.isFinite(v) ? r2(v) : undefined;
    if (typeof v === 'boolean' || typeof v === 'string') return v;
    if (!v || typeof v !== 'object' || deep > 4 || v === m || m.players.includes(v)) return undefined;
    if (Array.isArray(v)) return v.map((q) => plain(q, m, deep + 1));
    const out = {};
    for (const k of Object.keys(v)) {
      const q = k === 'seen' ? undefined : plain(v[k], m, deep + 1);
      if (q !== undefined) out[k] = q;
    }
    return out;
  }

  // [poses, effects, trails, more], or null when there is nothing to say. more is what the
  // drawing reads besides: { b: the ball, p: who is busy with a move, mb: a bend it is on }.
  function moves(m) {
    const P = m.players;
    const b = m.ball;
    const fx = (m.mvs || []).filter(Boolean);
    const poses = P.map((p) => p.mvPose || '');
    const trails = [];
    const busy = [];
    P.forEach((p, i) => {
      if (p.mvTrail) trails.push([i, p.mvTrail.map((q) => [r2(q.x), r2(q.y), r2(q.t)])]);
      if (!p.sig || !p.sig.mv) return;
      const goal = p.powGoal > m.time;
      if (!(p.mvPose || p.eff.star > 0 || p.trick === FS.Match.TRICK.SPECIAL || goal || m.shotBy === p || fx.some((e) => e.pi === i))) return;
      busy.push([i, r1(p.vx), r1(p.vy), r2(p.faceX), r2(p.faceY), goal ? r2(p.powGoal) : 0]);
    });
    // A shot still coming back out of the sky, with nothing else left of the move.
    const k = b.lastKicker;
    const falling = !!(b.shot && !b.owner && b.curve && b.curve.id === b.kickId && k && k.sig && k.sig.mv === 'becks.satellite');
    if (!fx.length && !trails.length && !busy.length && !falling && !poses.some(Boolean)) return null;
    const curve = b.curve && b.curve.id === b.kickId ? r1(b.curve.a) : 0;
    const more = { b: [b.kickId, b.shot ? 1 : 0, r1(b.vy), r1(b.vz), curve, P.indexOf(k)] };
    if (busy.length) more.p = busy;
    if (m.mvBall) more.mb = plain(m.mvBall, m, 0);
    return [poses, fx.map((e) => plain(e, m, 0)), trails, more];
  }

  // [[[fired, wait, on, hint, lit, most], ...], photo, speeds]. lit: a bit for each player it
  // is working on. speeds: of those it makes faster, for what is left behind them.
  function duos(m) {
    const P = m.players;
    const c = m.chem;
    const fast = [];
    const list = c.duos.map((d) => {
      let lit = 0;
      for (const p of d.lit) {
        const i = P.indexOf(p);
        lit |= 1 << i;
        if ((d.id === 'engines' || d.id === 'force') && d.on > 0 && !fast.some((q) => q[0] === i)) fast.push([i, r1(p.vx), r1(p.vy)]);
      }
      return [d.fired, r2(d.wait), r2(d.on), r2(d.hint), lit, d.max.wait];
    });
    const f = c.photo;
    const out = [list, f ? c.duos.findIndex((d) => d.team === f.team && d.a === f.a && d.b === f.b) : -1];
    if (fast.length) out.push(fast);
    return out;
  }

  // Guest: nothing that arrives is trusted to be what it should. Whatever cannot be drawn is
  // left out, never an error: an exception while drawing stops the whole game.
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const list = (v) => (Array.isArray(v) ? v : []);
  const fin = (v) => (Number.isFinite(v) && Math.abs(v) < 1e6 ? v : 0);
  // Some numbers are held to what a pitch can show: a place far off it, or a size below 0,
  // is a radius below 0 to the screen, and that one does throw.
  const PLACES = ['x', 'y', 'x0', 'y0', 'x1', 'y1', 'x2', 'y2', 'sx', 'sy', 'ex', 'ey', 'cx', 'cy', 'ax', 'ay', 'bx', 'by', 'wx', 'wy', 'gx', 'gy', 'ox', 'oy'];
  const SIZES = ['r', 'catchR', 'half', 'top', 'len'];
  const TIMES = ['t', 'dur', 'fall', 'T', 'rise', 'born'];
  const AIMS = ['nx', 'ny', 'dx', 'dy', 'ux', 'uy', 'hx', 'hy'];
  const place = (v) => FS.clamp(fin(v), -600, 1900);
  function number(v, key) {
    if (PLACES.includes(key)) return place(v);
    if (SIZES.includes(key)) return FS.clamp(fin(v), 0, 1000);
    if (TIMES.includes(key)) return Math.max(0, fin(v));
    return AIMS.includes(key) ? FS.clamp(fin(v), -1, 1) : fin(v);
  }
  function safe(v, key, deep) {
    if (typeof v === 'number') return number(v, key);
    if (typeof v === 'boolean') return v;
    if (typeof v === 'string') return v.slice(0, 40);
    if (!v || typeof v !== 'object' || deep > 4) return undefined;
    if (Array.isArray(v)) return v.slice(0, 64).map((q) => safe(q, '', deep + 1));
    const out = {};
    for (const k of Object.keys(v).slice(0, 40)) {
      if (k === '__proto__') continue;
      const q = safe(v[k], k, deep + 1);
      if (q !== undefined) out[k] = q;
    }
    return out;
  }
  // What the drawing cannot do without, by kind. @: a player. []: a list of spots. {}: more data.
  const NEEDS = {
    guard: ['from@', 'to@'], bull: ['who@'], law: ['who@'], taxi: ['to@'], wind: ['plan{}'],
    inferno: ['lava[]'], firefly: ['trail[]'], parade: ['trail[]'], bolt: ['pts[]'], carnival: ['marks[]'], verse: ['fakes[]'],
  };
  const spot = (q) => !!q && typeof q === 'object' && Number.isFinite(q.x) && Number.isFinite(q.y);
  function effect(m, raw) {
    const Mv = FS.Moves;
    const who = (i) => Number.isInteger(i) && i >= 0 && i < m.players.length;
    if (!raw || typeof raw !== 'object' || !has(Mv.KINDS, raw.k) || !who(raw.pi)) return null;
    const FX = Mv.FX;
    if (FX && (FX.UNDER[raw.k] || FX.OVER[raw.k]) && !m.players[raw.pi].sig) return null;
    const e = safe(raw, '', 0);
    for (const need of NEEDS[e.k] || []) {
      const key = need.replace(/\W+$/, '');
      const v = e[key];
      if (need.endsWith('@')) {
        if (!who(v)) return null;
      } else if (need.endsWith('[]')) {
        if (!Array.isArray(v)) return null;
        e[key] = v.filter(spot);
      } else if (!v || typeof v !== 'object') return null;
    }
    // The crater's ring grows from the moment it lands.
    if (e.k === 'meteor' && e.hit) e.fall = Math.min(e.fall || 0, e.t || 0);
    return e;
  }
  function applyMoves(m, mo) {
    if (!FS.Moves || (!mo && !m.sawMoves)) return;
    m.sawMoves = !!mo;
    const P = m.players;
    const b = m.ball;
    const [poses, effects, trails, more] = list(mo);
    const fits = Array.isArray(poses) && poses.length === P.length;
    P.forEach((p, i) => {
      const q = fits ? poses[i] : '';
      p.mvPose = typeof q === 'string' && /^[a-z]{1,12}$/.test(q) && !(q in {}) ? q : '';
      p.mvTrail = null;
      p.vx = p.vy = p.powGoal = 0;
    });
    m.mvs = list(effects).slice(0, 40).map((e) => effect(m, e)).filter(Boolean);
    for (const t of list(trails)) {
      const p = Array.isArray(t) ? P[t[0]] : null;
      if (p && Number.isInteger(t[0])) {
        p.mvTrail = list(t[1]).slice(-20).filter((q) => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite)).map((q) => ({ x: place(q[0]), y: place(q[1]), t: q[2] }));
      }
    }
    const x = more && typeof more === 'object' ? more : {};
    for (const q of list(x.p)) {
      const p = Array.isArray(q) && Number.isInteger(q[0]) ? P[q[0]] : null;
      if (!p) continue;
      p.vx = fin(q[1]);
      p.vy = fin(q[2]);
      p.faceX = fin(q[3]);
      p.faceY = fin(q[4]);
      p.powGoal = fin(q[5]);
    }
    const q = list(x.b);
    b.kickId = fin(q[0]);
    b.shot = !!q[1];
    b.vy = FS.clamp(fin(q[2]), -3000, 3000);
    b.vz = FS.clamp(fin(q[3]), -3000, 3000);
    b.curve = q[4] ? { id: b.kickId, a: FS.clamp(fin(q[4]), -5000, 5000), steer: false } : null;
    b.lastKicker = (Number.isInteger(q[5]) && P[q[5]]) || null;
    m.mvBall = x.mb && typeof x.mb === 'object' ? safe(x.mb, '', 0) : null;
  }
  function applyDuos(m, ch) {
    const c = m.chem;
    if (!c || (!ch && !m.sawDuos)) return;
    m.sawDuos = !!ch;
    const P = m.players;
    const [all, photo, fast] = list(ch);
    // Speeds given here before are taken back, unless the moves set them again just now.
    if (!m.sawMoves) for (const p of m.fast || []) p.vx = p.vy = 0;
    const fits = Array.isArray(all) && all.length === c.duos.length;
    c.duos.forEach((d, i) => {
      const q = fits && Array.isArray(all[i]) && all[i].length === 6 && all[i].every(Number.isFinite) ? all[i] : [0, 0, 0, 0, 0, 0];
      d.fired = fin(q[0]);
      d.wait = Math.max(0, fin(q[1]));
      d.on = Math.max(0, fin(q[2]));
      d.hint = FS.clamp(fin(q[3]), 0, 1);
      // The host's order, a before b: the line between two is drawn from one to the other.
      d.lit = [d.a, d.b].filter((p) => q[4] & (1 << P.indexOf(p)));
      d.max.wait = Math.max(0, fin(q[5]));
    });
    const f = Number.isInteger(photo) ? c.duos[photo] : null;
    c.photo = f ? { a: f.a, b: f.b, team: f.team } : null;
    m.fast = [];
    for (const q of list(fast)) {
      const p = Array.isArray(q) && Number.isInteger(q[0]) ? P[q[0]] : null;
      if (!p) continue;
      p.vx = fin(q[1]);
      p.vy = fin(q[2]);
      m.fast.push(p);
    }
  }

  const MOODS = ['fetch', 'carry', 'sit', 'leave'];
  let seq = 0;
  Net.encode = function (m, paused) {
    const P = m.players;
    const idx = (p) => (p ? P.indexOf(p) : -1);
    const b = m.ball;
    const f = m.fight;
    const s = {
      t: 's',
      n: ++seq,
      T: r2(m.time),
      ph: m.phase,
      pt: r2(m.phaseT),
      ck: r1(m.clock),
      fl: (m.golden ? 1 : 0) | (m.first ? 2 : 0) | (m.done ? 4 : 0) | (paused ? 8 : 0) | (Net.slow ? 16 : 0),
      sc: m.score,
      bg: [r1(m.bigGoal[0]), r1(m.bigGoal[1])],
      w: m.winner,
      fx: [r1(m.shake), r2(m.flash), r2(m.excite)],
      c: m.seats.map((q) => idx(q.ctrl)), // the player each seat controls
      p: P.map((p) => [
        r1(p.x), r1(p.y), r1(p.z), p.dir, p.state, r2(p.st), r2(p.anim),
        (p.moving ? 1 : 0) | (p.tired ? 2 : 0) | (p.charging ? 4 : 0),
        r2(p.stamina), p.yellow, r1(p.binT), r1(p.binMax), r2(p.charge), r2(p.frozen),
        r1(p.eff.turbo), r1(p.eff.giant), r1(p.eff.fuego), r1(p.eff.fist),
        p.trick, r2(p.trT), p.dizzy > 0 ? r1(p.dizzy) : 0,
        p.charging ? r2(p.aim) : 0, p.eff.star > 0 ? r2(p.eff.star) || 0.01 : 0, p.fooled > 0 ? r1(p.fooled) : 0,
        p.eff.shield > 0 ? r1(p.eff.shield) || 0.1 : 0, p.eff.banana > 0 ? 1 : 0,
        ...(p.scared > 0 || p.injured ? [r1(Math.max(0, p.scared)), p.injured ? 1 : 0] : []),
      ]),
      b: [r1(b.x), r1(b.y), r1(b.z), Math.round(b.vx), b.fire ? 1 : 0, r2(b.chicken), r2(b.spin), idx(b.owner), b.mega > 0 ? r2(b.mega) : 0, b.beach > 0 ? r1(b.beach) || 0.1 : 0, ...(b.passTo && m.passFor(b.passTo) ? [idx(b.passTo)] : [])],
      it: m.items.map((i) => [i.type, r1(i.x), r1(i.y), r1(i.z), r2(i.t), ...(i.up ? [r2(i.up) || 0.01, i.dir] : [])]),
      ...(m.peels.length ? { pe: m.peels.map((q) => [Math.round(q.x), Math.round(q.y), q.team, r1(q.t)]) } : {}),
      ...(m.dog ? { dg: [r1(m.dog.x), r1(m.dog.y), m.dog.dir, m.dog.team, MOODS.indexOf(m.dog.mood), Math.round(m.dog.vx), Math.round(m.dog.vy)] } : {}),
      st: m.stats.map((q) => [q.shots, q.steals, q.fights, q.yellow, q.red, q.saves, q.skills]),
    };
    if (m.period || m.brk || m.half > 1) s.pd = [m.period, m.brk, m.half];
    if (m.pens) s.pk = [m.pens.team, r1(m.pens.t), m.pens.n, m.pens.m, m.pens.res];
    if (m.banner) s.bn = [m.banner.txt, m.banner.color, r2(m.banner.t), m.banner.dur, m.banner.team];
    if (m.goalInfo) s.gi = [m.goalInfo.team, m.goalInfo.name, m.goalInfo.own ? 1 : 0, m.goalInfo.star, m.goalInfo.len];
    if (m.stars) {
      s.mt = [r2(m.meter[0]), r2(m.meter[1])];
      // Time fills a meter to 0.999, which goes out as 1: in a match with moves, a bit for each
      // that is not full after all.
      const nearly = !hasMoves(m) ? 0 : (s.mt[0] >= 1 && m.meter[0] < 1 ? 1 : 0) | (s.mt[1] >= 1 && m.meter[1] < 1 ? 2 : 0);
      if (nearly) s.mn = nearly;
    }
    if (f) {
      s.f = [
        idx(f.a), idx(f.d), r2(f.t), f.phase, r2(f.bar), idx(f.winner), idx(f.loser), f.red ? 1 : 0, f.binned ? 1 : 0,
        f.kind, duelBits(f),
        f.pops.map((q) => [Math.round(q.x), Math.round(q.y), q.txt, r2(q.t), r2(q.rot), q.c]),
        f.free ? 1 : 0,
        f.seats.map((k) => (k === null ? -1 : k)),
      ];
    }
    // A Legend's thrown things and his shot.
    if (m.throws.length) s.th = m.throws.map((t) => [r1(t.x), r1(t.y), r1(t.z), Math.round(t.vx), Math.round(t.vy), t.icon, t.color, t.big]);
    if (m.shotBy) s.sh = idx(m.shotBy);
    const q = m.trip;
    if (q) s.tr = [idx(q.p), q.r, q.gone, q.shot ? [q.shot.id, r1(q.shot.x0), q.shot.d.map((d) => [d[0], r1(d[1]), r1(d[2])])] : 0];
    const g = m.magic;
    if (g) s.mg = [idx(g.p), g.seat === null ? -1 : g.seat, g.phase, r2(g.t), g.id, g.tu, g.tol, g.lo, g.hi, g.fill, g.u, g.ag, g.bar, g.pg, g.hold > 0 ? 1 : 0, r2(g.rt)];
    let away = 0;
    let calling = 0;
    for (const q of m.seats) {
      if (q.away) away |= 1 << q.i;
      else if (q.callT > m.time) calling |= 1 << q.i;
    }
    if (away) s.aw = away;
    if (calling) s.cl = calling;
    if (Net.hold) s.wa = [Net.hold, r1(Net.count)];
    const mo = hasMoves(m) ? moves(m) : null;
    if (mo) s.mo = mo;
    if (m.chem) s.ch = duos(m);
    if (Net.ev.length) {
      s.e = Net.ev;
      Net.ev = [];
    }
    return s;
  };

  // ------------------------------------------------------------------ guest side
  let lerpT = 0;
  let gap = SEND_EVERY;
  let ownBar = -1; // guest: the power bar on this screen, -1 when not charging
  function aim(o, x, y, z, snap) {
    if (snap || Math.hypot(x - o.x, y - o.y) > 140) {
      o.x = x; o.y = y; o.z = z;
    }
    o._fx = o.x; o._fy = o.y; o._fz = o.z;
    o._tx = x; o._ty = y; o._tz = z;
  }

  // The seat this device plays, or null when it only watches. Without a seat
  // number (the two-player mode) it is the seat on this device's side.
  Net.ownSeat = function (m) {
    const n = m.net;
    if (!n) return null;
    return (n.seat === undefined ? m.seats.find((q) => q.team === n.side) : m.seats[n.seat]) || null;
  };

  // In the family room your own player runs here at once, by the same rules as on
  // the server, and is eased towards where the server says he is. Everybody else
  // is drawn as they arrive. The server alone decides what happens: this only
  // draws. The numbers that came from it are put back before they are used again.
  const EASE = 9; // how quickly a difference is taken up, per second
  const TURN = 0.016; // both ends work in steps: what that adds to a round trip
  const CATCH = 400; // and at most this many units a second
  const RUSH = 600; // how fast he may be drawn catching up when a pass comes, per second
  const AHEAD = 110; // never drawn further than this from what the server sent
  const ME = { m: null, p: null, raw: null, path: [] };
  let stick = { mx: 0, my: 0, sprint: false }; // what was last sent
  function putBack(m) {
    if (ME.raw && ME.m === m) {
      Object.assign(ME.p, ME.raw.p);
      Object.assign(m.ball, ME.raw.b);
    }
    ME.raw = null;
  }
  function runOwn(m, dt) {
    const seat = m.room ? Net.ownSeat(m) : null;
    const p = seat && !seat.away ? seat.ctrl : null;
    const b = m.ball;
    if (!p) {
      ME.p = null;
      return;
    }
    if (ME.m !== m || ME.p !== p) Object.assign(ME, { m, p, t: 0, x: p.x, y: p.y, vx: 0, vy: 0, cx: 0, cy: 0, anim: p.anim, fx: p.dir, fy: 0, ball: 0, path: [] });
    ME.raw = { p: { x: p.x, y: p.y, anim: p.anim, dir: p.dir, moving: p.moving }, b: { x: b.x, y: b.y } };
    ME.t += dt;
    // A pass is coming to him: he runs to meet it by himself, and only the server knows where.
    const go = b.passTo !== p && m.phase === 'play' && !m.fight && !m.magic && !m.pens && p.state === 'free' && !p.trick && p.frozen <= 0 && !(p.fooled > 0) && lerpT <= 0.25;
    if (go) {
      const real = dt;
      dt *= m.warpRate(p); // somebody has slowed the world down
      p.ix = stick.mx;
      p.iy = stick.my;
      p.sprint = stick.sprint;
      const sp = m.speedOf(p, 0); // 0: his breath is the server's business
      const k = 1 - Math.exp(-m.venue.grip * dt);
      ME.vx += (p.ix * sp - ME.vx) * k;
      ME.vy += (p.iy * sp * 0.82 - ME.vy) * k;
      const e = Math.min(1 - Math.exp(-EASE * real), (CATCH * real) / (Math.hypot(ME.cx, ME.cy) || 1));
      const dx = ME.cx * e;
      const dy = ME.cy * e;
      ME.cx -= dx;
      ME.cy -= dy;
      for (const q of ME.path) {
        q.x += dx;
        q.y += dy;
      }
      ME.x += ME.vx * dt + dx;
      ME.y += ME.vy * dt + dy;
      const v = Math.hypot(ME.vx, ME.vy);
      ME.anim += v * dt * 0.075;
      if (Math.abs(p.ix) + Math.abs(p.iy) > 0.2) {
        const l = Math.hypot(p.ix, p.iy);
        ME.fx = p.ix / l;
        ME.fy = p.iy / l;
        if (Math.abs(p.ix) > 0.2) p.dir = p.ix > 0 ? 1 : -1;
      }
      p.moving = v > 28;
    } else {
      // Meeting a pass, knocked down, sliding, a trick, a goal: back to what the server shows.
      const gx = p.x - ME.x;
      const gy = p.y - ME.y;
      // to a pass at a quick run at most: on a slow line he can be far from it
      const e = Math.min(1 - Math.exp(-12 * dt), b.passTo === p ? (RUSH * dt) / (Math.hypot(gx, gy) || 1) : 1);
      ME.x += gx * e;
      ME.y += gy * e;
      ME.vx = (p._tx - p._fx) / gap;
      ME.vy = (p._ty - p._fy) / gap;
      ME.cx = ME.cy = 0;
      ME.anim = p.anim;
      ME.path = [];
    }
    const P = FS.PITCH;
    ME.x = FS.clamp(FS.clamp(ME.x, p.x - AHEAD, p.x + AHEAD), 8, P.w - 8);
    ME.y = FS.clamp(FS.clamp(ME.y, p.y - AHEAD, p.y + AHEAD), 8, P.h - 8);
    if (go) {
      ME.path.push({ t: ME.t, x: ME.x, y: ME.y });
      while (ME.path[0].t < ME.t - 0.7) ME.path.shift();
    }
    // The ball at his feet comes along; it is let go of gently.
    const mine = b.owner === p;
    ME.ball += ((mine ? 1 : 0) - ME.ball) * (1 - Math.exp(-14 * dt));
    if (ME.ball > 0.01) {
      const reach = p.eff.giant > 0 || b.beach > 0 ? 26 : 18;
      const tx = mine && go ? ME.x + ME.fx * reach : b.x + ME.x - p.x;
      const ty = mine && go ? ME.y + ME.fy * 10 + 2 : b.y + ME.y - p.y;
      b.x += (tx - b.x) * ME.ball;
      b.y += (ty - b.y) * ME.ball;
    }
    p.x = ME.x;
    p.y = ME.y;
    p.anim = ME.anim;
  }
  // A snapshot shows him where the controls of one round trip ago had taken him.
  function compare() {
    const p = ME.p;
    const at = ME.t - Net.rtt - TURN;
    if (!p || !ME.path.length || ME.path[0].t > at) return;
    let q = ME.path[0];
    for (const o of ME.path) if (o.t <= at) q = o;
    ME.cx = p._tx - q.x;
    ME.cy = p._ty - q.y;
  }

  // The guest runs each exchange on its own clock, from the moment it first sees
  // it, so the delay on the line never costs it a hit. m.duel keeps that clock and
  // the guest's own tap; m.fight is rebuilt with every snapshot.
  function applyDuel(m, f, d) {
    let L = m.duel;
    if (!L || L.id !== d[0]) L = m.duel = { id: d[0], rt: -FS.Match.DUEL.ready, sent: false, at: null, move: null };
    f.id = d[0];
    f.round = d[1];
    f.sweep = d[2];
    f.mid = d[3];
    f.green = d[4];
    f.gold = d[5];
    f.rt = L.rt;
    const r = d[7];
    f.res = r ? { t: r[0], side: r[1], why: r[2], ko: !!r[3] } : null;
    const own = Net.ownSeat(m);
    f.sides = [f.a, f.d].map((p, i) => {
      const s = { at: null, move: null, grade: 0, off: 0, out: !!d[6][i] };
      if (r) {
        s.at = r[4][i][0];
        s.move = r[4][i][1];
      } else if (own && f.seats[i] === own.i) {
        s.at = L.at;
        s.move = L.move;
        s.out = L.sent;
      }
      return grade(f, s);
    });
  }
  function grade(f, s) {
    if (s.at === null) return s;
    s.off = s.at - f.mid;
    s.grade = FS.Match.duelGrade(f, s.off);
    return s;
  }

  // Guest, every step of an exchange: move the marker, and send the tap.
  function stepDuel(m, dt) {
    const f = m.fight;
    const L = m.duel;
    if (!f || f.phase !== 'duel' || f.res || !L || L.id !== f.id || !m.net || Net.stalled) return;
    const own = Net.ownSeat(m);
    const mine = own ? f.seats.indexOf(own.i) : -1; // a watcher only sees the marker move
    if (!L.sent && mine >= 0) {
      const inp = FS.Input.p[0];
      const raw = L.rt + (inp.lead || 0);
      const over = L.rt > f.sweep + FS.Match.DUEL.late;
      if (over || (raw >= 0 && (inp.shootP || inp.passP || inp.punchP || inp.jumpP))) {
        L.sent = true;
        if (!over) {
          FS.Input.learnTap(0, raw - f.mid);
          L.at = r4(Math.max(0, raw - FS.Input.tapFix(0)));
          if (f.kind === 'moves') L.move = FS.Match.moveOf(inp);
          FS.Audio.sfx('whoosh');
        }
        const s = f.sides[mine];
        s.at = L.at;
        s.move = L.move;
        s.out = true;
        grade(f, s);
        Net.send({ t: 'h', x: L.id, at: L.at, mv: L.move });
      }
    }
    L.rt += dt;
    f.rt = L.rt;
  }

  // Magic Juan's shot. Like an exchange in a fight: the kicker's own device runs
  // each tap on its own clock from the moment it first sees it.
  function applyMagic(m, g, at) {
    if (!g) {
      m.magic = null;
      return;
    }
    const q = { p: at(g[0]), seat: g[1] < 0 ? null : g[1], phase: g[2], t: g[3], id: g[4], tu: g[5], tol: g[6], lo: g[7], hi: g[8], fill: g[9], u: g[10], ag: g[11], bar: g[12], pg: g[13], hold: g[14], rt: g[15] };
    const own = Net.ownSeat(m);
    q.mine = !!own && q.seat === own.i;
    let L = m.spell;
    if (!L || L.id !== q.id) L = m.spell = { id: q.id, rt: q.mine ? -FS.Match.MAGIC.ready : q.rt, sent: false, u: null, bar: null };
    q.L = L;
    if (q.mine) q.rt = L.rt;
    m.magic = q;
  }
  function stepMagic(m, dt) {
    const q = m.magic;
    if (!q || (q.phase !== 'aim' && q.phase !== 'power') || !m.net || Net.stalled) return;
    const L = q.L;
    if (q.hold || L.sent) return; // the sight and the bar stay where they were tapped
    if (q.mine) {
      const inp = FS.Input.p[0];
      const raw = L.rt + (inp.lead || 0);
      const over = L.rt > FS.Match.MAGIC.limit[q.phase] + FS.Match.MAGIC.late;
      if (over || (raw >= 0 && (inp.shootP || inp.passP || inp.punchP || inp.jumpP))) {
        L.sent = true;
        L.at = over ? null : r4(Math.max(0, raw - FS.Input.tapFix(0)));
        if (!over) FS.Audio.sfx('whoosh');
        Net.send({ t: 'h', x: L.id, at: L.at, mv: null });
        return;
      }
    }
    L.rt += dt;
    q.rt = L.rt;
  }

  // Copies a host snapshot onto the guest's stand-in match.
  Net.apply = function (m, s) {
    const P = m.players;
    const at = (i) => (i >= 0 ? P[i] : null);
    const snap = !m.synced;
    putBack(m);
    m.synced = true;
    if (!snap) gap = FS.clamp(gap * 0.8 + Math.min(lerpT, 0.2) * 0.2, 0.02, 0.12);
    lerpT = 0;
    m.time = s.T;
    m.phase = s.ph;
    m.phaseT = s.pt;
    m.clock = s.ck;
    m.golden = !!(s.fl & 1);
    m.first = !!(s.fl & 2);
    m.done = !!(s.fl & 4);
    m.score = s.sc;
    m.bigGoal = s.bg;
    m.winner = s.w;
    m.shake = s.fx[0];
    m.flash = s.fx[1];
    m.excite = s.fx[2];
    for (const q of m.seats) {
      q.ctrl = at(s.c[q.i]);
      q.away = !!((s.aw || 0) & (1 << q.i));
      q.callT = (s.cl || 0) & (1 << q.i) ? s.T + 1 : 0;
    }
    for (let i = 0; i < P.length; i++) {
      const a = s.p[i];
      const p = P[i];
      aim(p, a[0], a[1], a[2], snap || (a[4] === 'bin') !== (p.state === 'bin'));
      p.dir = a[3];
      p.state = a[4];
      p.st = a[5];
      // The run cycle only counts up; anything else is a reset, so jump to it.
      if (a[6] >= p.anim && a[6] - p.anim < 3 && !snap) {
        p._fa = p.anim;
      } else {
        p._fa = p.anim = a[6];
      }
      p._ta = a[6];
      p.moving = !!(a[7] & 1);
      p.tired = !!(a[7] & 2);
      p.charging = !!(a[7] & 4);
      p.stamina = a[8];
      p.yellow = a[9];
      p.binT = a[10];
      p.binMax = a[11];
      p.charge = a[12];
      p.frozen = a[13];
      p.eff.turbo = a[14];
      p.eff.giant = a[15];
      p.eff.fuego = a[16];
      p.eff.fist = a[17];
      p.trick = a[18];
      p.trT = a[19];
      p.dizzy = a[20];
      p.aim = a[21];
      p.eff.star = a[22];
      p.fooled = a[23];
      p.eff.shield = a[24];
      p.eff.banana = a[25];
      p.scared = a[26] || 0;
      p.injured = !!a[27];
    }
    if (m.room) compare();
    // Your own marker follows your thumb at once, not a round trip later.
    const me = Net.ownSeat(m);
    const own = me && me.ctrl;
    ownBar = own && own.charging ? own.charge : -1;
    if (ownBar >= 0 && FS.Input.p[0].aim !== null) own.aim = FS.Input.p[0].aim;
    const b = m.ball;
    aim(b, s.b[0], s.b[1], s.b[2], snap);
    b.vx = s.b[3];
    b.fire = !!s.b[4];
    b.chicken = s.b[5];
    b.spin = s.b[6];
    b.owner = at(s.b[7]);
    b.mega = s.b[8] || 0;
    m.throws = s.th ? s.th.map((t) => ({ x: t[0], y: t[1], z: t[2], vx: t[3], vy: t[4], icon: t[5], color: t[6], big: t[7] })) : [];
    m.shotBy = s.sh === undefined ? null : at(s.sh);
    b.beach = s.b[9] || 0;
    b.passTo = s.b[10] === undefined ? null : at(s.b[10]); // while a pass is on its way to him
    m.peels = (s.pe || []).map((q) => ({ x: q[0], y: q[1], team: q[2], t: q[3] }));
    if (s.dg) {
      const g = s.dg;
      const fresh = !m.dog;
      if (fresh) m.dog = { x: g[0], y: g[1], z: 0 };
      aim(m.dog, g[0], g[1], 0, snap || fresh);
      Object.assign(m.dog, { dir: g[2], team: g[3], mood: MOODS[g[4]], vx: g[5], vy: g[6] });
    } else m.dog = null;
    m.items = s.it.map((i) => ({ type: i[0], x: i[1], y: i[2], z: i[3], t: i[4], up: i[5] || 0, dir: i[6] || 1 }));
    for (let t = 0; t < 2; t++) {
      const q = s.st[t];
      m.stats[t] = { shots: q[0], steals: q[1], fights: q[2], yellow: q[3], red: q[4], saves: q[5], skills: q[6] };
    }
    if (s.mt) m.meter = [0, 1].map((t) => ((s.mn || 0) & (1 << t) ? 0.999 : s.mt[t]));
    m.period = s.pd ? s.pd[0] : 0;
    m.brk = s.pd ? s.pd[1] : '';
    m.half = s.pd ? s.pd[2] : 1;
    m.pens = s.pk ? { team: s.pk[0], t: s.pk[1], n: s.pk[2], m: s.pk[3], res: s.pk[4] } : null;
    m.banner = s.bn ? { txt: s.bn[0], color: s.bn[1], t: s.bn[2], dur: s.bn[3], team: s.bn[4] } : null;
    m.goalInfo = s.gi ? { team: s.gi[0], name: s.gi[1], own: !!s.gi[2], star: s.gi[3], len: s.gi[4] } : null;
    if (s.f) {
      const f = s.f;
      m.fight = {
        a: at(f[0]), d: at(f[1]), t: f[2], phase: f[3], bar: f[4], winner: at(f[5]), loser: at(f[6]), red: !!f[7], binned: !!f[8], free: !!f[12],
        kind: f[9],
        seats: f[13].map((k) => (k < 0 ? null : k)),
        pops: f[11].map((q) => ({ x: q[0], y: q[1], txt: q[2], t: q[3], rot: q[4], c: q[5] })),
      };
      if (f[10]) applyDuel(m, m.fight, f[10]);
    } else {
      m.fight = null;
    }
    m.trip = s.tr ? { p: at(s.tr[0]), r: s.tr[1], gone: s.tr[2], shot: s.tr[3] ? { id: s.tr[3][0], x0: s.tr[3][1], d: s.tr[3][2] } : null } : null;
    applyMagic(m, s.mg, at);
    applyMoves(m, s.mo);
    applyDuos(m, s.ch);
    if (s.e) {
      for (const e of s.e) {
        if (e[0] === 'a') FS.Audio.sfx(e[1]);
        else if (e[0] === 't') m.say(e[1], e[2], e[3], e[4], e[5], e[6]);
        else if (e[0] === 'p') m.puff(e[1], e[2], e[3], e[4], e[5], e[6]);
        else if (e[0] === 'r' && m.ring) m.ring(e[1], e[2], e[3], e[4], e[5], e[6], e[7]);
      }
    }
  };

  // Called every step on the guest: glides between snapshots and runs the
  // sparks and shouts locally.
  Net.mirror = function (m, dt) {
    if (!m.synced) return;
    putBack(m);
    lerpT += dt;
    const a = Math.min(1, lerpT / gap);
    const glide = (o) => {
      o.x = o._fx + (o._tx - o._fx) * a;
      o.y = o._fy + (o._ty - o._fy) * a;
      o.z = o._fz + (o._tz - o._fz) * a;
    };
    for (const p of m.players) {
      glide(p);
      p.anim = p._fa + (p._ta - p._fa) * a;
    }
    glide(m.ball);
    if (m.dog) glide(m.dog);
    if (m.room) runOwn(m, dt);
    m.stepFx(dt);
    stepDuel(m, dt);
    stepMagic(m, dt);
    if (lerpT > 0.25) return; // nothing new from the host: hold still
    m.time += dt;
    if (m.sawMoves) {
      for (const e of m.mvs) e.t += dt;
      if (m.mvBall) m.mvBall.t += dt;
    }
    if (m.sawDuos) {
      for (const d of m.chem.duos) {
        d.wait = Math.max(0, d.wait - dt);
        d.on = Math.max(0, d.on - dt);
      }
    }
    for (const t of m.throws) {
      t.x += t.vx * dt;
      t.y += t.vy * dt;
    }
    if (m.magic) m.magic.t += dt;
    if (m.fight) {
      m.fight.t += dt;
      if (m.fight.res) m.fight.res.t += dt;
      for (const q of m.fight.pops) q.t += dt;
    }
  };

  // ------------------------------------------------------------------ connection
  let gen = 0; // bumped on every reset so old callbacks can tell they are stale
  let sendT = 0;
  let aliveT = 0;
  let lastIn = '';
  let inT = 0;
  let timers = [];
  let lastHeard = 0; // clock time of the last message from the other side
  let lastTick = 0;
  let ackN = 0; // host: the newest snapshot the guest says it has drawn
  const sentAt = new Float64Array(512); // host: when each recent snapshot left
  let seen = 0; // guest: the newest snapshot drawn
  let snapAt = 0; // guest: when it arrived
  let hostHold = 0; // guest: what the host's last snapshot said
  let hostCount = 0;
  let hostSlow = false;
  Net.now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const remote = { aim: null, charge: -1, mx: 0, my: 0, sprint: false, shoot: false, pass: false, punch: false, jump: false, edge: { shoot: false, pass: false, punch: false, jump: false } };

  function emit(type, msg) {
    if (Net.onEvent) Net.onEvent(type, msg);
  }
  function later(fn, ms) {
    const my = gen;
    timers.push(setTimeout(() => my === gen && fn(), ms));
  }
  function idleRemote() {
    remote.mx = remote.my = 0;
    remote.sprint = false;
    remote.aim = null;
    remote.charge = -1;
    for (const k of KEYS) remote[k] = remote.edge[k] = false;
  }
  function reset() {
    gen++;
    for (const t of timers) clearTimeout(t);
    timers = [];
    const peer = Net.peer;
    Net.peer = Net.conn = null;
    // Give a goodbye a moment to leave before the line is cut.
    if (peer) setTimeout(() => peer.destroy(), 300);
    Net.role = null;
    Net.status = 'idle';
    Net.code = '';
    Net.quiet = 0;
    Net.hold = 0;
    Net.count = 0;
    Net.stalled = Net.away = Net.slow = false;
    Net.lag = 0;
    Net.left = 0;
    Net.theirs = null;
    ackN = seq;
    seen = hostHold = hostCount = 0;
    hostSlow = false;
    Net.ev = [];
    Net.rec = false;
    idleRemote();
    FS.Input.remote = null;
  }
  function fail(msg, why) {
    reset();
    Net.error = msg;
    Net.why = why || '';
    Net.status = 'lost';
    emit('lost');
  }
  // Give up on a live connection, telling the other side why first.
  function drop(why, msg) {
    Net.send({ t: 'bye', why });
    fail(msg, why);
  }

  // What the host wants to play cannot be played here: better no match than two different ones.
  Net.refuse = () => drop('rules', OTHER_GAME);

  function loadLib(cb) {
    if (window.Peer) return cb();
    const my = gen;
    const el = document.createElement('script');
    el.src = 'js/vendor/peerjs.min.js';
    el.onload = () => my === gen && cb();
    el.onerror = () => my === gen && fail('Could not load the online part of the game. Check your internet and reload the page.');
    document.head.appendChild(el);
  }

  function peerError(err) {
    const type = err && err.type;
    if (Net.status === 'connected' && type !== 'browser-incompatible') return; // the matchmaker is no longer needed
    if (type === 'peer-unavailable') {
      return fail('No match found with code ' + Net.code + '. Check the code, and make sure your friend still has it on their screen.');
    }
    // A host whose page was hidden loses the matchmaker for a moment; the
    // 'disconnected' handler below reconnects and keeps the same code.
    if (type === 'network' && Net.role === 'host' && Net.code) return;
    if (type === 'browser-incompatible') return fail('This browser cannot play online. Try Safari or Chrome.');
    if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
      return fail('Could not reach the matchmaking server. Check your internet and try again.');
    }
    fail('Online play hit a problem (' + (type || 'unknown') + '). Try again.');
  }

  function wire(conn) {
    const my = gen;
    Net.conn = conn;
    // Their first words can overtake the news that the line is open. They wait for it: who
    // came with a crew is only known in that order.
    let early = [];
    conn.on('open', () => {
      if (my !== gen || conn !== Net.conn) return;
      Net.status = 'connected';
      Net.quiet = 0;
      lastHeard = lastTick = snapAt = Net.now();
      ackN = seq;
      if (Net.role === 'host') {
        idleRemote();
        FS.Input.remote = remote;
      }
      // What this game can do besides, and whether somebody here wants it. docs/legends/play-live.md
      Net.send(Object.assign({ t: 'hello', v: VERSION, r: Net.print() }, FS.Live ? FS.Live.hello() : null));
      emit('open');
      const said = early || [];
      early = null;
      said.forEach(hear);
    });
    conn.on('data', (msg) => {
      if (early && early.length < 50) early.push(msg);
      else if (!early) hear(msg);
    });
    function hear(msg) {
      if (my !== gen || conn !== Net.conn || !msg) return;
      lastHeard = Net.now();
      Net.away = msg.t === 'away';
      try {
        handle(msg);
      } catch (err) {
        drop('error', 'The online match hit a problem. Try again.');
      }
    }
    conn.on('close', () => {
      if (my !== gen || conn !== Net.conn) return;
      // A player who leaves says goodbye first, so a bare close is the line going.
      if (Net.status === 'connected') fail('The connection to your friend dropped.', 'lost');
    });
    conn.on('error', () => {});
  }

  function handle(msg) {
    switch (msg.t) {
      case 'hello':
        // r: left out by a game from before there was one, which is let in as it always was.
        if (msg.v !== VERSION || (msg.r !== undefined && msg.r !== Net.print())) fail(OTHER_GAME, 'rules');
        else emit('hello', msg);
        break;
      case 'bye':
        fail(
          msg.why === 'lost' ? 'Your friend lost the connection to you.'
            : msg.why === 'error' ? "Your friend's game hit a problem. Try again."
            : msg.why === 'rules' ? OTHER_GAME
              : 'Your friend left the match.',
          ['lost', 'error', 'rules'].includes(msg.why) ? msg.why : 'left'
        );
        break;
      case 'full':
        fail('That match already has two players.', 'full');
        break;
      case 'away':
        break;
      case 'rec':
        // Do they share match statistics, and what do they play with. A game from before
        // there was this never says it, and then nothing is recorded.
        Net.theirs = Net.recWord(msg, Net.theirs);
        break;
      case 'k':
        if (msg.a > ackN) ackN = msg.a;
        break;
      case 's':
        if (Net.role === 'guest') {
          seen = msg.n;
          snapAt = lastHeard;
          hostHold = msg.wa ? msg.wa[0] : 0;
          hostCount = msg.wa ? msg.wa[1] : 0;
          hostSlow = !!(msg.fl & 16);
        }
        emit('s', msg);
        break;
      case 'start':
        snapAt = lastHeard;
        hostHold = 0;
        emit('start', msg);
        break;
      case 'crewstart': // Play Live: the first picture is on its way here too
        snapAt = lastHeard;
        hostHold = 0;
        emit('crewstart', msg);
        break;
      case 'i': {
        if (Net.role !== 'host') break;
        if (msg.a > ackN) ackN = msg.a;
        const d = msg.d;
        remote.mx = FS.clamp(+d[0] || 0, -1, 1);
        remote.my = FS.clamp(+d[1] || 0, -1, 1);
        // Both at once is no faster: a changed game could send 1, 1. An honest 0.71, 0.71 is left be.
        const push = Math.hypot(remote.mx, remote.my);
        if (push > 1.02) {
          remote.mx /= push;
          remote.my /= push;
        }
        KEYS.forEach((k, i) => {
          remote[k] = !!(d[2] & (1 << i));
          if (d[3] & (1 << i)) remote.edge[k] = true;
        });
        remote.sprint = !!(d[2] & 16);
        remote.aim = Number.isFinite(d[4]) ? FS.clamp(d[4], -1, 1) : null;
        remote.charge = Number.isFinite(d[5]) ? d[5] : -1;
        break;
      }
      case 'dpick':
        // A place in FS.STARS and nothing else: 'constructor' is found in any list.
        if (Number.isInteger(msg.i)) emit('dpick', msg);
        break;
      default:
        emit(msg.t, msg);
    }
  }

  // One word about recording, checked: { on, by }. by stays what it was while they have not
  // touched anything yet.
  const BY = ['unknown', 'keyboard', 'pad', 'touch', 'mixed'];
  Net.recWord = function (msg, was) {
    const by = BY.includes(msg.by) ? msg.by : 'unknown';
    return { on: msg.on === true, by: by === 'unknown' && was ? was.by : by };
  };

  Net.send = function (msg) {
    const c = Net.conn;
    if (c && c.open) c.send(msg);
  };

  // Start hosting: asks the matchmaker for a 4-digit code and waits for a friend.
  Net.host = function () {
    reset();
    Net.error = '';
    Net.role = 'host';
    Net.side = 0;
    Net.status = 'opening';
    loadLib(() => openHost(0));
  };
  function openHost(tries) {
    const my = gen;
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const peer = new window.Peer(PREFIX + code);
    Net.peer = peer;
    peer.on('open', () => {
      if (my !== gen) return;
      Net.code = code;
      Net.status = 'waiting';
    });
    peer.on('connection', (conn) => {
      if (my !== gen) return;
      if (Net.conn && Net.status === 'connected') {
        conn.on('open', () => {
          conn.send({ t: 'full' });
          setTimeout(() => conn.close(), 500);
        });
        return;
      }
      // An earlier try that never got through must not keep the seat.
      const old = Net.conn;
      Net.conn = null;
      if (old) {
        try {
          old.close();
        } catch (err) {
          // already gone
        }
      }
      wire(conn);
    });
    peer.on('error', (err) => {
      if (my !== gen) return;
      if (err.type === 'unavailable-id' && tries < 6) {
        peer.destroy();
        openHost(tries + 1); // someone else has that code: pick another
        return;
      }
      peerError(err);
    });
    peer.on('disconnected', () => later(() => peer === Net.peer && !peer.destroyed && peer.disconnected && peer.reconnect(), 1000));
  }

  // Join the match with this code.
  Net.join = function (code) {
    reset();
    Net.error = '';
    Net.role = 'guest';
    Net.side = 1;
    Net.code = code;
    Net.status = 'connecting';
    loadLib(() => {
      const my = gen;
      const peer = new window.Peer();
      Net.peer = peer;
      peer.on('open', () => my === gen && wire(peer.connect(PREFIX + code, { reliable: true, serialization: 'json' })));
      peer.on('error', (err) => my === gen && peerError(err));
      // Found the match but the two devices could not reach each other.
      later(() => Net.status === 'connecting' && fail('Could not connect to your friend. If one of you is on mobile data, try with both of you on Wi-Fi.'), 15000);
    });
  };

  Net.leave = function () {
    Net.send({ t: 'bye' });
    reset();
  };

  Net.link = function () {
    return location.origin + location.pathname + '?join=' + Net.code;
  };

  // Called once per drawn frame. inMatch: an online match is being played.
  // Works out whether the match must wait, by the clock on the wall, so time
  // this page spent asleep (phone locked, another app in front) counts too.
  Net.tick = function (dt, inMatch) {
    if (Net.status !== 'connected') return;
    const now = Net.now();
    const real = (now - lastTick) / 1000;
    lastTick = now;
    const limit = Net.away ? GIVE_UP_AWAY : GIVE_UP;
    const woke = real > 1.5; // this page was asleep
    if (woke) lastHeard = Math.max(lastHeard, now - (limit - 6) * 1000); // give the line a moment to speak
    Net.quiet = (now - lastHeard) / 1000;
    if (Net.quiet > limit) return drop('lost', 'Lost the connection to your friend.');
    const silent = Net.quiet > QUIET_HOLD;
    Net.left = silent ? Math.ceil(limit - Net.quiet) : 0;
    if (Net.role === 'host') {
      // How long ago the oldest snapshot the guest has not drawn yet was sent.
      Net.lag = seq <= ackN ? 0 : seq - ackN > 500 ? 99 : (now - sentAt[(ackN + 1) & 511]) / 1000;
      const behind = inMatch ? Net.lag : 0;
      const bad = silent || Net.away || behind > LAG_HOLD;
      if (!inMatch) {
        Net.hold = bad ? 1 : 0;
      } else if (bad || woke) {
        Net.hold = 1;
      } else if (Net.hold === 1) {
        if (behind < LAG_OK) {
          Net.hold = 2;
          Net.count = 3 * COUNT_STEP;
        }
      } else if (Net.hold === 2) {
        Net.count -= Math.min(real, 0.1);
        if (Net.count <= 0) Net.hold = 0;
      }
      if (Net.hold) idleRemote(); // nothing pressed while waiting carries over
      Net.slow = inMatch && !Net.hold && behind > LAG_SLOW;
    } else {
      Net.hold = silent || Net.away ? 1 : inMatch ? hostHold : 0;
      Net.count = Net.hold === 2 ? hostCount : 0;
      Net.slow = inMatch && !Net.hold && (hostSlow || now - snapAt > LAG_SLOW * 1000);
    }
    Net.stalled = Net.hold !== 0;
    aliveT += dt;
    if (aliveT > 0.4) {
      aliveT = 0;
      Net.send(Net.role === 'guest' ? { t: 'k', a: seen } : { t: 'k' });
    }
  };
  Net.COUNT_STEP = COUNT_STEP;

  // Host, once per drawn frame during a match.
  Net.hostFrame = function (dt, m, paused, force) {
    sendT += dt;
    // While waiting, a few a second is enough to see when the guest is back.
    if (sendT < (Net.hold === 1 ? 0.2 : SEND_EVERY) && !force) return;
    sendT = 0;
    const ch = Net.conn && Net.conn.dataChannel;
    // The line is backed up: skip this one, so the guest gets a fresh picture
    // when it clears instead of working through a queue of old ones.
    if (!force && ch && ch.bufferedAmount > BACKLOG) return;
    const s = Net.encode(m, paused);
    sentAt[s.n & 511] = Net.now();
    Net.send(s);
  };

  // Guest: send this device's controls, when they change and a few times a second.
  Net.sendInput = function (s, dt) {
    let held = 0;
    let edges = 0;
    KEYS.forEach((k, i) => {
      if (s[k]) held |= 1 << i;
      if (s[k + 'P']) edges |= 1 << i;
    });
    if (s.sprint) held |= 16;
    const d = [r2(s.mx), r2(s.my), held, edges, s.aim === null ? null : r2(s.aim)];
    stick = { mx: d[0], my: d[1], sprint: !!s.sprint };
    const key = d.join();
    d.push(ownBar); // left out of the key: only the value when the thumb lifts matters
    inT += dt;
    if (key === lastIn && !edges && inT < 0.1) return;
    lastIn = key;
    inT = 0;
    Net.send({ t: 'i', d, a: seen });
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    // Coming back to the page: the matchmaker link may have dropped while hidden.
    document.addEventListener('visibilitychange', () => {
      const p = Net.peer;
      if (!document.hidden && p && !p.destroyed && p.disconnected && Net.status !== 'connected') p.reconnect();
      // Tell the other player at once, so their match waits without guessing.
      if (document.hidden && Net.status === 'connected') Net.send({ t: 'away' });
    });
    window.addEventListener('pagehide', () => Net.role && Net.send({ t: 'bye' }));
  }
})();
