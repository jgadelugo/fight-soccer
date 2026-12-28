'use strict';
// Headless check of the match of Play Live (js/livematch.js and the snapshots in js/net.js).
// Two devices meet through the real HOST and JOIN buttons (tools/peerkit.js), each builds the
// match from the two codes, and a pretend person holds the controls on each. The host's match
// is compared with what the guest has at every snapshot, to the end, through a shootout and a
// rematch. docs/legends/play-live.md
//   node tools/livematchcheck.js                    everything
//   node tools/livematchcheck.js rules mirror twins  only those parts, to run side by side
//   parts: rules, a name of lx.PAIRS, screens (every pair), screens:<name>
const vm = require('vm');
const peerkit = require('./peerkit.js');
const game = require('./headless.js');
const livefixture = require('./livefixture.js');

let bad = 0;
let checks = 0;
const ok = (yes, what) => {
  checks++;
  if (yes) return true;
  if (bad++ < 30) console.log('  FAIL ' + what);
  return false;
};
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
function canon(v) {
  if (!v || typeof v !== 'object') return JSON.stringify(v) || 'null';
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  return '{' + Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function').sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
}
const dice = (seed) => {
  let s = 1 + (seed % 2147483000);
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
};
const reach = livefixture(game({ store: {} }).FS); // the pairs, and what a device has stored
const PAIRS = reach.PAIRS;

// A crew as this device reads it from the friend's code, made of its own objects.
const crewOf = (w, lx, name) => w.FS.CrewCode.decode(lx.code(name)).challenge.crew;
const setupOf = (w, name) => {
  const lx = livefixture(w.FS);
  const p = PAIRS[name];
  return { host: crewOf(w, lx, p.host), guest: crewOf(w, lx, p.guest), format: p.format, venue: 'rio' };
};

// What the two devices must agree about the eight and their shirts. A wall still up at the
// whistle leaves its own layer on the host's keeper, so his perk is the one underneath.
const perkOf = (m, p) => {
  const wall = m.chem && m.chem.duos.find((d) => d.over && d.gk === p && p.perk === d.over);
  return wall ? wall.base : p.perk;
};
const roster = (m) =>
  canon({
    names: m.crewNames,
    teams: m.teams.map((t) => Object.assign({}, t.def, { players: null })),
    players: m.players.map((p) => ({ team: p.team, role: p.role, name: p.name, num: p.num, perk: perkOf(m, p), sig: p.sig, mv: p.mv || null, look: p.look })),
    duos: m.chem ? m.chem.duos.map((d) => [d.team, d.id, d.tier, m.players.indexOf(d.a), m.players.indexOf(d.b)]) : [],
  });

// Two sides must look like two sides, and two copies of one star like two players.
function shirts(w, m, tag) {
  const apart = w.FS.CareerChapters.apart;
  const [a, b] = m.teams.map((t) => t.def);
  ok(apart(a.c1, b.c1) >= 100, tag + 'shirts ' + a.c1 + ' and ' + b.c1 + ' look alike');
  ok(apart(a.gk, b.gk) >= 100, tag + 'keeper shirts ' + a.gk + ' and ' + b.gk + ' look alike');
  for (const [k, o] of [[a, b], [b, a]]) ok(apart(k.gk, o.c1) >= 100, tag + 'a keeper in ' + k.gk + ' against players in ' + o.c1);
  ok(a.name !== b.name && a.short !== b.short && a.full !== b.full, tag + 'the two teams are called the same: ' + [a.name, b.name, a.short, b.short, a.full, b.full].join(', '));
  ok(new Set(m.players).size === 8 && new Set(m.players.map((p) => p.look)).size === 8, tag + 'a player is shared');
}

// ---------------------------------------------------------------- a canvas that writes down
function canvas(log) {
  const stop = (at, color) => log.push('stop ' + Math.round(at * 10) + ' ' + color);
  const grad = { addColorStop: stop };
  const word = (v) => (typeof v === 'number' ? Math.round(v) : typeof v === 'object' ? '.' : v);
  return new Proxy(
    {},
    {
      get(t, k) {
        if (k === 'measureText') return (s) => ({ width: String(s).length * 8 });
        if (k === 'canvas') return { width: 1280, height: 720 };
        if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
        return (...a) => {
          if (a.some((v) => Number.isNaN(v))) throw new Error(String(k) + ' with NaN');
          log.push(String(k) + ' ' + a.map(word).join(' '));
        };
      },
      set(t, k, v) {
        log.push(String(k) + '=' + (typeof v === 'object' ? 'gradient' : typeof v === 'number' ? Math.round(v) : v));
        return true;
      },
    }
  );
}
// The whole screen of a match, without the sparks and shouts, which each screen makes itself.
// own: as this screen really shows it, the guest's mirrored and from its own side.
function picture(d, m, own) {
  const log = [];
  const keep = [m.parts, m.texts, m.rings, m.net, m.shake];
  const inputs = d.FS.Input.p.map((s) => Object.assign({}, s));
  const random = vm.runInContext('Math', d).random;
  for (const s of d.FS.Input.p) Object.assign(s, d.FS.Input.blank());
  m.parts = [];
  m.texts = [];
  m.rings = [];
  if (!own) m.net = { side: 0, seat: 0 };
  m.shake = 0;
  vm.runInContext('Math', d).random = dice(4321);
  d.FS.VIEW.flip = !!own;
  const ctx = canvas(log);
  d.draw.call(d.FS.Render, ctx, m, {});
  d.FS.ChemFx.draw(ctx, m);
  [m.parts, m.texts, m.rings, m.net, m.shake] = keep;
  d.FS.Input.p.forEach((s, i) => Object.assign(s, inputs[i]));
  vm.runInContext('Math', d).random = random;
  return log.filter((q, i) => !(q === 'save ' && log[i + 1] === 'restore ') && !(q === 'restore ' && log[i - 1] === 'save '));
}
const num = /^-?[\d.]+(e-?\d+)?/;
function sameLine(a, b) {
  if (a === b) return true;
  const x = a.split(/[ =]/);
  const y = b.split(/[ =]/);
  return x.length === y.length && x.every((v, i) => v === y[i] || (num.test(v) && num.test(y[i]) && Math.abs(parseFloat(v) - parseFloat(y[i])) <= 2));
}
function samePicture(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && sameLine(a[i], b[i])) i++;
  return i === a.length && i === b.length ? '' : 'call ' + i + ' of ' + a.length + ': host "' + a.slice(i, i + 3).join(' | ') + '", guest "' + b.slice(i, i + 3).join(' | ') + '"';
}

// ---------------------------------------------------------------- what a match looks like now
// guest: a player is where the last snapshot says, not part of the way there.
function state(m, guest) {
  const P = m.players;
  const at = (p) => (p ? P.indexOf(p) : -1);
  const spot = (q) => (guest ? [q._tx, q._ty, q._tz] : [q.x, q.y, q.z]);
  const b = m.ball;
  const f = m.fight;
  const g = m.magic;
  const q = m.pens;
  return plain({
    score: m.score,
    phase: m.phase,
    phaseT: m.phaseT,
    clock: m.clock,
    time: m.time,
    winner: m.winner,
    done: m.done,
    golden: !!m.golden,
    period: m.period,
    half: m.half,
    brk: m.brk,
    ctrl: m.seats.map((s) => at(s.ctrl)),
    players: P.map((p) => ({
      at: spot(p), dir: p.dir, state: p.state, st: p.st, anim: guest ? p._ta : p.anim, moving: !!p.moving, tired: !!p.tired,
      charging: !!p.charging, charge: p.charge, aim: p.charging ? p.aim : 0, stamina: p.stamina, yellow: p.yellow, binT: p.binT, binMax: p.binMax,
      frozen: p.frozen, eff: p.eff, trick: p.trick, trT: p.trT, dizzy: Math.max(0, p.dizzy), fooled: Math.max(0, p.fooled),
      scared: Math.max(0, p.scared), injured: !!p.injured, pose: p.mvPose || '', trail: (p.mvTrail || []).map((t) => [t.x, t.y, t.t]),
    })),
    ball: { at: spot(b), owner: at(b.owner), fire: !!b.fire, chicken: b.chicken, mega: Math.max(0, b.mega || 0), beach: Math.max(0, b.beach || 0), passTo: b.passTo && (guest || m.passFor(b.passTo)) ? at(b.passTo) : -1 },
    meter: m.meter.map((v) => (v >= 1 ? 'full' : v)),
    bigGoal: m.bigGoal,
    fight: f ? { a: at(f.a), d: at(f.d), t: f.t, phase: f.phase, bar: f.bar, winner: at(f.winner), loser: at(f.loser), red: !!f.red, binned: !!f.binned, free: !!f.free, kind: f.kind, seats: f.seats, pops: f.pops.length, id: f.phase === 'duel' ? f.id : 0, res: f.phase === 'duel' && f.res ? { side: f.res.side, why: f.res.why, ko: !!f.res.ko } : null } : null,
    magic: g ? { p: at(g.p), phase: g.phase, t: g.t } : null,
    pens: q ? { team: q.team, t: q.t, n: q.n, m: q.m, res: q.res } : null,
    goal: m.goalInfo && { team: m.goalInfo.team, name: m.goalInfo.name, own: !!m.goalInfo.own, star: m.goalInfo.star, len: m.goalInfo.len },
    banner: m.banner && { txt: m.banner.txt, color: m.banner.color, team: m.banner.team },
    stats: m.stats,
    effects: (m.mvs || []).filter(Boolean).map((e) => Object.assign({}, e, { seen: undefined, plan: e.plan && Object.assign({}, e.plan, { seen: undefined }) })),
    duos: m.chem ? m.chem.duos.map((d) => ({ fired: d.fired, wait: d.wait, on: d.on, hint: d.hint, lit: d.lit.map(at).sort(), max: d.max.wait, a: at(d.a), b: at(d.b) })) : [],
    photo: m.chem && m.chem.photo ? [at(m.chem.photo.a), at(m.chem.photo.b)] : null,
  });
}
// The first thing that differs. Numbers travel to one or two places.
function diff(a, b, path) {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 0.051 ? '' : path + ': host ' + a + ', guest ' + b;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (k === 'seen' || (a[k] == null && b[k] == null)) continue; // not there either way
      const d = diff(a[k], b[k], path + '.' + k);
      if (d) return d;
    }
    return '';
  }
  return a === b ? '' : path + ': host ' + JSON.stringify(a) + ', guest ' + JSON.stringify(b);
}

// ---------------------------------------------------------------- two devices and two people
function hands(d, seed) {
  const rnd = dice(seed);
  const poll = d.FS.Input.poll;
  const held = { mx: 0, my: 0, sprint: false, shoot: 0, pass: 0, punch: 0, jump: 0 };
  let next = 0;
  d.FS.Input.poll = function (at) {
    poll.call(this, at);
    const s = d.FS.Input.p[0];
    const m = d.FS.App.match;
    if (--next <= 0) {
      next = 6 + Math.floor(rnd() * 20);
      // Towards the goal as often as not, so that there is a match to see.
      const up = m && d.FS.App.state === 'match' && m.net && m.net.side === 1 ? -1 : 1;
      held.mx = rnd() < 0.6 ? up : Math.round(rnd() * 2) - 1;
      held.my = Math.round(rnd() * 2) - 1;
      held.sprint = rnd() < 0.3;
    }
    s.mx = held.mx;
    s.my = held.my;
    s.sprint = held.sprint;
    s.aim = null;
    s.lead = 0;
    for (const k of ['shoot', 'pass', 'punch', 'jump']) {
      const down = held[k] > 0;
      if (!down && rnd() < (k === 'shoot' ? 0.05 : 0.025)) {
        held[k] = 2 + Math.floor(rnd() * 18);
        s[k + 'P'] = true;
      }
      s[k] = held[k] > 0;
      if (held[k] > 0) held[k]--;
    }
  };
}

const ALLOWED = 'fightSoccerTapFix';
function line(name, seed, exact) {
  const kit = peerkit();
  const p = PAIRS[name];
  // exact: nothing is rounded on the way, so the two screens can be compared call by call.
  const source = exact ? (f, t) => (f === 'js/net.js' ? t.replace(/const (r1|r2|r4) = .*;/g, 'const $1 = (v) => v;').replace(/Math\.round\(/g, '(') : t) : undefined;
  const devs = ['host', 'guest'].map((role, i) => {
    const d = kit.device({ name: role, store: reach.store(p[role]), seed: seed + i, source, draw: true });
    d.draw = d.FS.Render.match;
    d.FS.Render.match = () => {};
    return d;
  });
  const [host, guest] = devs;
  if (!ok(kit.link(host, guest), name + ': the two devices did not meet')) return null;
  devs.forEach((d, i) => {
    hands(d, seed * 7 + i);
    d.FS.Live.finished = () => (d.FS.App.state = 'over'); // the lead's screens come here
    d.written = [];
    const set = d.localStorage.setItem;
    d.localStorage.setItem = (k, v) => (d.written.push(k), set.call(d.localStorage, k, v));
    d.text = () => JSON.stringify(setupText(d));
  });
  const setupText = (d) => d.setup;
  devs.forEach((d) => (d.setup = setupOf(d, name)));
  return { kit, host, guest, devs, name, p };
}

// o: { pens: end level so that there is a shootout, pictures: compare the screens too }
function playMatch(t, o) {
  const { kit, host, guest, devs } = t;
  const H = host.FS;
  const G = guest.FS;
  const tag = t.name + (o.pictures ? ' screens: ' : o.rematch ? ' rematch: ' : ': ');
  const before = devs.map((d) => JSON.stringify(d.setup));
  const m = H.LiveMatch.start(host.setup, 0, null);
  if (!ok(!!m, tag + 'the host could not start')) return null;
  const seeds = host.read(JSON.stringify(H.LiveMatch.seeds(m)));
  const g = G.LiveMatch.start(guest.setup, 1, guest.read(JSON.stringify(seeds)));
  if (!ok(!!g, tag + 'the guest could not start')) return null;
  ok(m.live && g.live && m.net.side === 0 && g.net.side === 1 && g.net.seat === 1 && H.Input.solo && G.Input.solo, tag + 'the match is not marked as a live one');
  ok(g.players.every((p, i) => p.seed === m.players[i].seed), tag + 'the guest has other seeds');
  ok(roster(m) === roster(g), tag + 'the eight or their shirts differ');
  const at0 = roster(m);
  for (const d of devs) {
    const L = d.FS.legendStars;
    ok(L[0].n === d.setup.host.captain.n && L[1].n === d.setup.guest.captain.n, tag + 'the captains went in the wrong order');
  }
  shirts(host, m, tag);
  H.Net.watch(m);
  H.App.enter(m);
  G.App.enter(g);

  const seen = { snaps: 0, pictures: 0, fights: 0, duels: 0, pens: 0, goals: 0, replay: 0, guestMoved: 0, hostMoved: 0, specials: [0, 0], effects: new Set(), duos: 0, bin: 0, bytes: 0, biggest: 0 };
  const sent = new Map();
  const encode = H.Net.encode;
  const apply = G.Net.apply;
  let lastPhase = '';
  let n = 0;
  H.Net.encode = function (match, paused) {
    const s = encode.call(this, match, paused);
    if (match !== m) return s;
    n++;
    // An exchange still open looks different on purpose: each screen has its own tap.
    const shot = o.pictures && !(m.fight && m.fight.phase === 'duel' && !m.fight.res) && !m.magic && (n % 20 === 0 || (m.phase !== lastPhase && m.phase !== 'replay') || (m.phase === 'goal' && n % 5 === 0) || (m.pens && n % 7 === 0));
    lastPhase = m.phase;
    // The SKILL button, only where nothing is rounded: a last twentieth of a second is sent as none.
    const skill = o.pictures ? m.seats.map((q) => !!q.ctrl && m.canSignature(q.ctrl)) : null;
    sent.set(s.n, { state: state(m, false), skill, picture: shot ? picture(host, m) : null });
    return s;
  };
  G.Net.apply = function (match, s) {
    apply.call(this, match, s);
    const ref = sent.get(s.n);
    if (match !== g || !ref) return;
    sent.delete(s.n);
    seen.snaps++;
    const d = diff(ref.state, plain(state(g, true)), 'match');
    ok(!d, tag + 'snapshot ' + seen.snaps + ' (' + ref.state.phase + ') ' + d);
    // Put everybody where the snapshot says, not part of the way there.
    if (o.pictures) {
      for (const q of [...g.players, g.ball, g.dog].filter(Boolean)) {
        q.x = q._tx;
        q.y = q._ty;
        q.z = q._tz;
      }
      for (const q of g.players) q.anim = q._ta;
    }
    if (ref.skill) {
      const skill = g.seats.map((q) => !!q.ctrl && g.canSignature(q.ctrl));
      ok(skill.join() === ref.skill.join(), tag + 'the SKILL button, snapshot ' + seen.snaps + ': host ' + ref.skill + ', guest ' + skill);
    }
    if (ref.picture) {
      try {
        const why = samePicture(ref.picture, picture(guest, g));
        picture(guest, g, true); // and as the guest really sees it: nothing throws
        ok(!why, tag + 'the two screens differ, snapshot ' + seen.snaps + ' (' + g.phase + (g.pens ? ', shootout' : '') + '): ' + why);
      } catch (e) {
        ok(false, tag + 'drawing on the guest threw: ' + e.message);
      }
      seen.pictures++;
    }
  };

  const from = kit.log.length;
  let forcedGoal = false;
  let fought = false;
  let binned = false;
  let was = '';
  for (let f = 0; f < 30 * 900 && !(host.FS.App.state === 'over' && guest.FS.App.state === 'over'); f++) {
    if (H.App.state === 'match' && !m.done) {
      const open = m.phase === 'play' && !m.fight && !m.magic && !m.pens;
      if (f % 150 === 0) m.meter[0] = m.meter[1] = 1;
      if (open && !fought && m.time > 6) {
        const a = m.seats[0].ctrl;
        const b = m.seats[1].ctrl;
        if (a && b && a.role !== 'gk' && b.role !== 'gk' && a.state === 'free' && b.state === 'free') {
          m.startFight(a, b);
          fought = !!m.fight;
        }
      }
      if (open && !forcedGoal && m.time > 25) {
        forcedGoal = true;
        m.scoreGoal(1); // one for the host's side, the real way
      }
      if (open && !binned && m.time > 40) {
        const q = m.players.find((p) => p.team === 1 && p.role === 'def' && p.state === 'free');
        if (q && m.ball.owner !== q) {
          m.bin(q, 6);
          binned = true;
        }
      }
      // Level at the end, so that penalties settle it: real goals for whoever is behind.
      if (o.pens && open && m.clock < 4 && !m.period && m.score[0] !== m.score[1]) m.scoreGoal(m.score[0] < m.score[1] ? 1 : 0);
    }
    // Five each and still level: the taker is given one, or two keepers can go on for ever.
    if (H.App.state === 'match' && m.pens && m.phase === 'play' && m.pens.m[0].length > 7 && m.pens.team === 0) m.scoreGoal(1);
    kit.frames(1, host, guest);
    if (H.App.state === 'match') {
      if (m.phase !== was && m.phase === 'goal') seen.goals++;
      was = m.phase;
      if (m.fight) seen.fights++;
      if (m.pens) seen.pens++;
      if (m.players.some((p) => p.state === 'bin')) seen.bin++;
      for (const e of m.mvs || []) if (e) seen.effects.add(e.k);
      if (H.Input.p[1].mx && m.seats[1].ctrl && m.seats[1].ctrl.moving) seen.guestMoved++;
      if (H.Input.p[0].mx && m.seats[0].ctrl && m.seats[0].ctrl.moving) seen.hostMoved++;
      if (G.Replay.on && G.Replay.ok) {
        seen.replay++;
        if (o.pictures && seen.replay % 10 === 0) {
          try {
            const view = G.Replay.view(g, G.Replay.pos(G.Replay.t));
            ok(view.players.every((p, i) => p.look === g.players[i].look), tag + 'the replay shows somebody else');
            picture(guest, view);
          } catch (e) {
            ok(false, tag + 'the guest\'s replay threw: ' + e.message);
          }
        }
      }
    }
  }
  H.Net.encode = encode;
  G.Net.apply = apply;
  if (!ok(m.done && g.done && H.App.state === 'over' && G.App.state === 'over', tag + 'the match did not end on both (' + H.App.state + ' ' + m.phase + ', ' + G.App.state + ' ' + g.phase + ', score ' + m.score + ', clock ' + Math.round(m.clock) + ', period ' + m.period + ', time ' + Math.round(m.time) + (m.pens ? ', kicks ' + m.pens.m.map((k) => k.length) + ' ' + m.pens.n : '') + ')')) return null;
  for (const q of kit.log.slice(from)) {
    if (q.msg.t === 'h' && q.from === 'guest') seen.duels++;
    if (q.msg.t !== 's') continue;
    seen.bytes += q.bytes;
    seen.biggest = Math.max(seen.biggest, q.bytes);
  }
  seen.specials = m.tally.lines.reduce((a, q) => ((a[q.team] += q.specials), a), [0, 0]);
  seen.duos = m.chem ? m.chem.duos.reduce((a, d) => a + d.fired, 0) : 0;

  // ---- the result, on both
  ok(G.LiveMatch.pack(g) === null, tag + 'the guest made up a result');
  const body = H.LiveMatch.pack(m);
  if (!ok(!!body, tag + 'the host has no result')) return null;
  const text = JSON.stringify(body);
  ok(text.length < 4096, tag + 'the result is ' + text.length + ' bytes');
  const got = G.LiveMatch.read(guest.read(text), g);
  if (!ok(!!got, tag + 'the guest refused the host\'s result: ' + text)) return null;
  ok(canon(got) === canon(body), tag + 'the guest reads another result: ' + JSON.stringify(got) + ' for ' + text);
  const mine = [H.LiveMatch.mine(body, 0), G.LiveMatch.mine(got, 1)];
  ok(mine[0].score[0] === mine[1].score[1] && mine[0].score[1] === mine[1].score[0] && mine[0].winner === 1 - mine[1].winner, tag + 'the two sides see other scores or winners');
  ok(!mine[0].pens === !mine[1].pens && (!mine[0].pens || (mine[0].pens[0] === mine[1].pens[1] && mine[0].pens[1] === mine[1].pens[0])), tag + 'the penalties are not turned round');
  if (o.pens) ok(!!m.pens && !!body.pens && body.pens[0] !== body.pens[1], tag + 'there was no shootout');
  ok(mine[0].highlights.length === mine[1].highlights.length && mine[0].duos.length === mine[1].duos.length, tag + 'one side has more to read');
  // Every line lands on the same place on the pitch, on both devices, and it is the one who did it.
  const keyOf = (p) => (p.look.legend ? 'captain' : p.look.id);
  body.highlights.forEach((q, i) => {
    ok(mine[1].highlights[i].team === 1 - mine[0].highlights[i].team, tag + 'the team of a highlight is not turned round');
    if (!q.key) return;
    const a = m.players.findIndex((p) => p.team === q.team && keyOf(p) === q.key);
    const b = g.players.findIndex((p) => p.team === q.team && keyOf(p) === q.key);
    ok(a >= 0 && a === b && g.players[b].name === m.players[a].name && q.text.includes(m.players[a].name), tag + 'highlight ' + q.id + ' is about another player: ' + a + ', ' + b);
    const did = m.tally.lines[a];
    const proof = { winner: did.goals, hattrick: did.goals >= 3, brace: did.goals === 2, special: did.specialGoals, saves: did.saves >= 3, assists: did.assists >= 2, tackles: did.steals + did.blocks >= 6, clean: did.saves }[q.id];
    ok(q.id.startsWith('duo-') || !!proof, tag + 'highlight ' + q.id + ' names somebody who did not do it');
  });
  body.duos.forEach((q, i) => {
    ok(m.chem.duos.some((d) => d.team === q.team && d.id === q.id && d.fired === q.n), tag + 'duo ' + q.id + ' did not go off ' + q.n + ' times');
    ok(mine[1].duos[i].team === 1 - mine[0].duos[i].team, tag + 'the team of a duo is not turned round');
  });

  ok(roster(m) === roster(g), tag + 'the eight differ at the end');
  ok(seen.snaps > 2000, tag + 'only ' + seen.snaps + ' snapshots were compared');
  ok(seen.fights > 0, tag + 'there was no fight');
  ok(seen.duels > 0, tag + 'the guest never tapped in a fight');
  ok(seen.guestMoved > 100 && seen.hostMoved > 100, tag + 'a person\'s controls moved nobody: host ' + seen.hostMoved + ', guest ' + seen.guestMoved);
  ok(seen.goals > 0 && seen.replay > 0, tag + 'no replay on the guest');
  ok(seen.bin > 0, tag + 'nobody was in the bin');
  ok(at0 === roster(m), tag + 'a player changed during the match');
  H.LiveMatch.end();
  G.LiveMatch.end();
  devs.forEach((d, i) => {
    ok(d.FS.legendStars.every((q) => !q), tag + 'the captains stayed after end()');
    ok(JSON.stringify(d.setup) === before[i], tag + 'the setup of the ' + d.device + ' was changed');
  });
  console.log(
    tag + m.score.join('-') + (m.pens ? ' (' + m.pens.n.join('-') + ' on penalties)' : '') + ', ' + seen.snaps + ' snapshots' + (o.pictures ? ', ' + seen.pictures + ' pictures' : '') +
      ', average ' + Math.round(seen.bytes / seen.snaps) + ' bytes, guest taps ' + seen.duels + ', specials ' + seen.specials.join('+') + ', duos fired ' + seen.duos + ', cards ' + m.stats.reduce((a, q) => a + q.yellow + q.red, 0) + ', effects ' + [...seen.effects].join(' ')
  );
  return seen;
}

function pairPart(name, seed) {
  const t = line(name, seed, false);
  if (!t) return;
  playMatch(t, { pens: true });
  playMatch(t, { rematch: true });
  for (const d of t.devs) {
    const wrote = d.written.filter((k) => k !== ALLOWED);
    ok(!wrote.length, name + ': the ' + d.device + ' wrote ' + wrote.join(', '));
  }
}
function screenPart(name, seed) {
  const t = line(name, seed, true);
  if (t) playMatch(t, { pens: true, pictures: true });
}

// ---------------------------------------------------------------- print, start, end, read
function device(source, seed) {
  const store = reach.store('barcelona');
  const w = game({ store, source });
  if (seed) vm.runInContext('Math', w).random = dice(seed);
  w.read = vm.runInContext('JSON.parse', w);
  w.saved = store;
  return w;
}
const turned = (v) => (Array.isArray(v) ? v.map(turned) : v && typeof v === 'object' ? Object.keys(v).reverse().reduce((o, k) => ((o[k] = turned(v[k])), o), {}) : v);
const freeze = (v) => {
  if (v && typeof v === 'object') Object.values(v).forEach(freeze);
  return Object.freeze(v);
};

function prints() {
  const a = device(null, 11);
  const b = device(null, 99);
  const lx = livefixture(a.FS);
  const Math_ = vm.runInContext('Math', a);
  const words = {};
  let drawn = 0;
  const random = Math_.random;
  Math_.random = () => (drawn++, random());
  for (const name of Object.keys(PAIRS)) {
    const own = lx.setup(name); // the careers' own crews
    const coded = setupOf(b, name); // the same, as the other device reads them
    const text = JSON.stringify(own);
    freeze(own);
    const before = [a.FS.legendStars, a.FS.Input.solo, a.FS.PITCH.size];
    const word = a.FS.LiveMatch.print(own);
    words[name] = word;
    ok(/^[0-9a-z]+$/.test(word), name + ': no word for it');
    ok(JSON.stringify(own) === text, name + ': print changed the setup');
    ok(a.FS.legendStars === before[0] && a.FS.Input.solo === before[1] && a.FS.PITCH.size === before[2], name + ': print left something changed');
    ok(b.FS.LiveMatch.print(coded) === word, name + ': the other device, from the codes, says ' + b.FS.LiveMatch.print(coded) + ' for ' + word);
    ok(a.FS.LiveMatch.print(a.read(JSON.stringify(turned(own)))) === word, name + ': the order of keys changes the word');
    ok(a.FS.LiveMatch.print(own) === word, name + ': the word is another one the second time');
  }
  ok(drawn === 0, 'print drew ' + drawn + ' random numbers');
  Math_.random = random;
  for (const junk of [null, undefined, 1, 'x', [], {}, { host: null }, { host: {}, guest: {}, format: 'level' }, Object.assign(lx.setup('mixed'), { format: 'trained' }), Object.assign(lx.setup('rookies'), { format: 'x' })]) {
    ok(a.FS.LiveMatch.print(junk) === '', 'print gives a word for ' + JSON.stringify(junk));
    ok(a.FS.LiveMatch.start(junk, 0, null) === null, 'start builds ' + JSON.stringify(junk));
  }
  // It shows on the pitch, so it shows in the word: one thing at a time.
  const base = lx.setup('rookies');
  const word = a.FS.LiveMatch.print(base);
  const changes = {
    'a name': (s) => (s.guest.name = 'Otro'),
    'a short name': (s) => (s.host.short = 'ZZZ'),
    'a shirt': (s) => (s.host.kit.c1 = '#123456'),
    'a keeper shirt': (s) => (s.host.kit.gk = '#654321'),
    'the captain\'s number': (s) => (s.host.captain.num = s.host.captain.num === 7 ? 8 : 7),
    'the captain\'s name': (s) => (s.guest.captain.n = 'Otra'),
    'the captain\'s look': (s) => (s.guest.captain.look.hc = '#00ff00'),
    'a level': (s) => (s.guest.lv.bala = 10),
    'a switched move': (s) => delete s.host.mv.dibu,
    'a duo': (s) => s.guest.duos.pop(),
    'a duo\'s tier': (s) => (s.host.duos[0].tier = 1),
  };
  for (const [what, change] of Object.entries(changes)) {
    const s = lx.setup('rookies');
    change(s);
    const other = a.FS.LiveMatch.print(s);
    ok(!!other && other !== word, 'another word is wanted for ' + what + ', got ' + (other || 'none'));
  }
  // A game with one rule changed, and nobody raised CrewCode.GAME.
  const rules = {
    'the second of two twin names written another way': ['js/crewmatch.js', "trim() + ' 2'", "trim() + ' II'", 'twins'],
    'one player a point quicker as a rookie': ['js/careerrookie.js', 'becks: [70,', 'becks: [71,', 'rookies'],
    'a duo list in another order': ['js/chemmatch.js', '[0, 1].reduce(', '[1, 0].reduce(', 'duos'],
    'keeper moves that last longer': ['js/moves/keepers.js', 'time: 1.8, wait: 42', 'time: 1.9, wait: 42', 'powers'],
  };
  for (const [what, [file, find, put, pair]] of Object.entries(rules)) {
    let hit = false;
    const changed = (f, text) => {
      if (f !== file) return text;
      const next = text.replace(find, put);
      hit = next !== text;
      return next;
    };
    const c = device(changed, 5);
    const other = c.FS.LiveMatch.print(setupOf(c, pair));
    ok(hit, what + ': the rule was not found in ' + file);
    ok(!!other && other !== words[pair], 'a game with ' + what + ' has the same word (' + other + ')');
  }
  console.log('print: ' + Object.keys(PAIRS).length + ' pairs, the same from careers, codes and turned keys; ' + Object.keys(changes).length + ' single changes and ' + Object.keys(rules).length + ' changed rules all show');
}

// A quick end: the host's match is stopped where it is, and the guest has its last picture.
function ended(host, guest, name, score) {
  const s = setupOf(host, name);
  const m = host.FS.LiveMatch.start(s, 0, null);
  const g = guest.FS.LiveMatch.start(setupOf(guest, name), 1, guest.read(JSON.stringify(host.FS.LiveMatch.seeds(m))));
  host.FS.Net.watch(m);
  m.score = score.slice();
  m.endMatch();
  m.done = true;
  guest.FS.Net.apply(g, guest.read(JSON.stringify(host.FS.Net.encode(m, false))));
  return { m, g, s };
}

function matches() {
  const host = device(null, 3);
  const guest = device(null, 4);
  const lx = livefixture(host.FS);
  const setup = lx.setup('mirror');
  const text = JSON.stringify(setup);
  freeze(setup);
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  for (const [side, q] of [[2, seeds], [-1, seeds], ['1', seeds], [1, null], [1, []], [1, seeds.slice(1)], [1, seeds.map(String)], [1, [NaN].concat(seeds.slice(1))], [1, 'abcdefgh']]) {
    ok(host.FS.LiveMatch.start(setup, side, q) === null, 'start accepts side ' + side + ' with seeds ' + JSON.stringify(q));
  }
  const stored = JSON.stringify(host.saved);
  // Ten rematches, each played for a while by the computer.
  for (let i = 0; i < 11; i++) {
    const m = host.FS.LiveMatch.start(setup, 0, null);
    if (!ok(!!m, 'rematch ' + i + ' did not start')) return;
    for (const q of m.seats) m.setAway(q.i, true);
    for (let k = 0; k < 120 * 20; k++) m.update(1 / 120);
    ok(host.FS.LiveMatch.pack(m) === null, 'a match that is not over has a result');
    host.FS.LiveMatch.end();
    ok(host.FS.legendStars.every((q) => !q), 'the captains stayed after end()');
  }
  ok(JSON.stringify(setup) === text, 'the setup is not what it was after ten rematches');
  ok(JSON.stringify(host.saved) === stored, 'a match wrote to storage');

  // Every shirt a career can wear against every other one.
  const C = host.FS.Career;
  const kits = C.KITS.concat(Object.values(C.ORIGINS).map((q) => q.kit));
  const unlike = kits.filter((k, i) => kits.findIndex((o) => canon(o) === canon(k)) === i);
  let worn = 0;
  for (const name of ['twins', 'mirror']) {
    for (const x of unlike) {
      for (const y of unlike) {
        const s = lx.setup(name);
        s.host.kit = Object.assign({}, x);
        s.guest.kit = Object.assign({}, y);
        const m = host.FS.LiveMatch.start(s, 0, null);
        shirts(host, m, name + ' in ' + x.c1 + ' against ' + y.c1 + ': ');
        worn++;
        host.FS.LiveMatch.end();
      }
    }
  }
  console.log('shirts: ' + unlike.length + ' career kits, ' + worn + ' matches of two of them told apart, keepers too');

  // ---- what may arrive instead of a result
  const t = ended(host, guest, 'duos', [2, 1]);
  const m = t.m;
  const g = t.g;
  m.chem.duos.forEach((d, i) => (d.fired = i + 1));
  const L = guest.FS.LiveMatch;
  const body = host.FS.LiveMatch.pack(m);
  if (!ok(!!body && body.duos.length === m.chem.duos.length && body.highlights.length > 0, 'no result to tamper with')) return;
  const wire = JSON.stringify(body);
  ok(!!L.read(guest.read(wire), g), 'the honest result is refused');
  ok(!!L.read(guest.read(JSON.stringify(Object.assign({ t: 'crewend', key: 'abc' }, body))), g), 'the result is refused with the message round it');
  let tried = 0;
  let refused = 0;
  const feed = (value, match) => {
    tried++;
    try {
      const got = L.read(value, match === undefined ? g : match);
      if (!got) return refused++, null;
      ok(JSON.stringify(got).length < 4096 && got.score.join() === '2,1' && got.winner === 0, 'a result got through that says something else: ' + JSON.stringify(got).slice(0, 200));
      ok(Object.keys(got).sort().join() === 'duos,highlights,pens,score,winner', 'more got through than a result has');
      return got;
    } catch (e) {
      ok(false, 'read threw: ' + e.message);
      return null;
    }
  };
  const change = (fn) => {
    const q = JSON.parse(wire);
    fn(q);
    return feed(guest.read(JSON.stringify(q)));
  };
  const JUNK = [undefined, null, -1, -1e9, 1e308, 1.5, 99, 100000, '', 'x', '__proto__', 'constructor', 'toString', true, false, [], [null], [1], [1, 'a'], [2, 1, 0], {}, { length: 2 }, { toString: 1 }];
  for (const v of JUNK) {
    feed(v);
    for (const k of Object.keys(body)) change((q) => (q[k] = v));
    for (const k of Object.keys(body.highlights[0])) change((q) => (q.highlights[0][k] = v));
    for (const k of Object.keys(body.duos[0])) change((q) => (q.duos[0][k] = v));
    change((q) => (q.highlights = [v]));
    change((q) => (q.duos = [v]));
    change((q) => (q.score[0] = v));
  }
  const nulls = (fn, what) => ok(change(fn) === null, 'let in: ' + what);
  nulls((q) => (q.score = [3, 1]), 'another score');
  nulls((q) => (q.winner = 1), 'another winner');
  nulls((q) => (q.pens = [5, 4]), 'penalties nobody saw');
  nulls((q) => (q.highlights = Array(5).fill(q.highlights[0])), 'five lines');
  nulls((q) => (q.highlights[0].key = 'nobody'), 'a player who is not there');
  nulls((q) => (q.highlights[0].id = 'duo-nothing'), 'a kind of line there is not');
  nulls((q) => (q.duos = Array(7).fill(q.duos[0])), 'seven duos');
  nulls((q) => (q.duos = [q.duos[0], q.duos[0]]), 'one duo twice');
  nulls((q) => (q.duos[0].id = 'friends2'), 'a duo there is not');
  const long = change((q) => Object.assign(q.highlights[0], { title: 'T'.repeat(1e6), text: '🥜'.repeat(5000), icon: 'I'.repeat(99), more: 'x' }));
  ok(!!long && long.highlights[0].title.length === 32 && Array.from(long.highlights[0].text).length === 120 && long.highlights[0].icon.length === 8 && !('more' in long.highlights[0]), 'long words were not cut to what fits');
  ok(feed(guest.read(wire), null) === null && feed(guest.read(wire), {}) === null && feed(guest.read(wire), { done: true }) === null, 'a result was read with no match');
  const fresh = guest.FS.LiveMatch.start(setupOf(guest, 'duos'), 1, guest.read('[1,2,3,4,5,6,7,8]'));
  ok(feed(guest.read(wire), fresh) === null, 'a result was read for a match that is not over');
  console.log('results from outside: ' + tried + ' read, ' + refused + ' refused, none threw');
  host.FS.LiveMatch.end();
  guest.FS.LiveMatch.end();
}

// ---------------------------------------------------------------- which parts
const names = Object.keys(PAIRS);
const all = ['rules', ...names, 'screens'];
const parts = process.argv.slice(2).length ? process.argv.slice(2) : all;
const started = Date.now();
for (const part of parts) {
  if (part === 'rules') {
    prints();
    matches();
  } else if (PAIRS[part]) pairPart(part, 100 + names.indexOf(part) * 13);
  else if (part === 'screens') names.forEach((n, i) => screenPart(n, 500 + i * 17));
  else if (part.startsWith('screens:') && PAIRS[part.slice(8)]) screenPart(part.slice(8), 500 + names.indexOf(part.slice(8)) * 17);
  else ok(false, 'no such part: ' + part);
}
console.log((bad ? 'FAILED (' + bad + ' problems)' : 'OK') + ' livematchcheck: ' + checks + ' checks, ' + parts.join(' ') + ', ' + Math.round((Date.now() - started) / 1000) + ' s');
process.exit(bad ? 1 : 0);
