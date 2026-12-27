'use strict';
// Headless check of what online play sends about switched moves and duos (`mo` and `ch` in
// js/net.js). Two devices each build the same match; the host's computer plays it, every
// snapshot goes to the guest as text, and the two are compared. Then: the guest's screen
// against the host's, a replay on the guest, every move in the game one at a time, and
// snapshots that have been tampered with, which may draw less but must never throw.
// No crew message is sent here: Play Live is not built. docs/legends/wave-4c-multiplayer.md
//   node tools/peermovecheck.js
const kit = require('./peerkit.js')();
const fixture = require('./crewfixture.js');

const STEP = 1 / 120;
let bad = 0;
const ok = (yes, what) => {
  if (yes) return;
  if (bad++ < 25) console.log('  FAIL ' + what);
};

// ---------------------------------------------------------------- a canvas as strict as a real one
// Writes down what is drawn, and throws where a browser would.
function canvas(log) {
  const need = (yes, what) => {
    if (!yes) throw new Error(what);
  };
  const stop = (at, color) => need(at >= 0 && at <= 1 && typeof color === 'string', 'addColorStop(' + at + ', ' + color + ')');
  const grad = { addColorStop: (at, color) => (stop(at, color), log.push('stop ' + Math.round(at * 10) + ' ' + color)) };
  const made = {};
  const word = (v) => (typeof v === 'number' ? Math.round(v) : typeof v === 'object' ? '.' : v);
  const note = (name, a) => log.push(name + ' ' + a.map(word).join(' '));
  return new Proxy(made, {
    get(t, k) {
      if (k === 'measureText') return (s) => ({ width: String(s).length * 8 });
      if (k === 'canvas') return { width: 1280, height: 720 };
      if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') {
        return (...a) => {
          need(a.every(Number.isFinite), k + ' with ' + a);
          need(k === 'createLinearGradient' || (a[2] >= 0 && a[5] >= 0), k + ' with a negative radius ' + a);
          note(k, a);
          return grad;
        };
      }
      return (...a) => {
        if (k === 'arc') need(!(a[2] < 0), 'arc with radius ' + a[2]);
        if (k === 'ellipse') need(!(a[2] < 0 || a[3] < 0), 'ellipse with radius ' + a[2] + ', ' + a[3]);
        note(k, a);
      };
    },
    set(t, k, v) {
      log.push(k + '=' + (typeof v === 'object' ? 'gradient' : typeof v === 'number' ? Math.round(v) : v));
      return true;
    },
  });
}

// ---------------------------------------------------------------- the two devices
const realDraw = new Map();
function device(name, exact) {
  // exact: nothing is rounded on the way, so the two screens can be compared call by call.
  const source = exact ? (f, t) => (f === 'js/net.js' ? t.replace(/const (r1|r2|r4) = .*;/g, 'const $1 = (v) => v;').replace(/Math\.round\(/g, '(') : t) : undefined;
  const w = kit.device({ name, source, draw: true });
  realDraw.set(w, w.FS.Render.match);
  let s = 1;
  w.seed = (n) => (s = 1 + (n % 2147483000));
  w.eval = require('vm').runInContext;
  w.eval('Math', w).random = () => (s = (s * 48271) % 2147483647) / 2147483647;
  w.cx = fixture(w.FS);
  return w;
}
const host = device('host');
const guest = device('guest');
const hostX = device('host, exact', true);
const guestX = device('guest, exact', true);

// The whole picture of a match, without the sparks and shouts, which each screen makes for itself.
function picture(w, m, side) {
  const log = [];
  const keep = [m.parts, m.texts, m.rings, m.net];
  m.parts = [];
  m.texts = [];
  m.rings = [];
  m.net = { side, seat: side };
  w.seed(4321);
  w.FS.setPitch(m.size);
  const ctx = canvas(log);
  realDraw.get(w).call(w.FS.Render, ctx, m, {});
  w.FS.ChemFx.draw(ctx, m);
  [m.parts, m.texts, m.rings, m.net] = keep;
  // A save with nothing in it draws nothing: a list of effects may be empty or not there.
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
  return i === a.length && i === b.length ? '' : 'call ' + i + ' of ' + a.length + ': host "' + a[i] + '", guest "' + b[i] + '"';
}

// ---------------------------------------------------------------- is the guest's the host's?
function diff(a, b, path, out) {
  if (typeof a === 'number' && typeof b === 'number') {
    if (!(Math.abs(a - b) <= 0.011)) out.push(path + ': host ' + a + ', guest ' + b);
  } else if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== 'seen' && !(a[k] === undefined && b[k] === undefined)) diff(a[k], b[k], path + '.' + k, out);
  } else if (a !== b) out.push(path + ': host ' + JSON.stringify(a) + ', guest ' + JSON.stringify(b));
  return out;
}
// An effect holds nothing that would not go into text and come out the same.
function live(v, m, path, deep) {
  if (v === null || v === undefined || typeof v === 'boolean' || typeof v === 'string') return '';
  if (typeof v === 'number') return Number.isFinite(v) ? '' : path + ' is ' + v;
  if (typeof v !== 'object') return path + ' is a ' + typeof v;
  if (deep > 4 || v === m || m.players.includes(v) || v === m.ball) return path + ' is a live thing';
  const proto = Object.getPrototypeOf(v);
  if (!Array.isArray(v) && proto && Object.getPrototypeOf(proto)) return path + ' is not plain data';
  return Object.keys(v).map((k) => live(v[k], m, path + '.' + k, deep + 1)).find(Boolean) || '';
}

const seenKinds = new Set();
const samples = {}; // one real snapshot for each kind, to tamper with later
let bytes = 0;
let biggest = 0;
let snaps = 0;
let withMo = 0;
let withCh = 0;
let bigBoth = 0;
const duosSeen = { fired: 0, on: 0, hint: 0, photo: 0 };

function check(w, m, g, s, tag) {
  const P = m.players;
  P.forEach((p, i) => {
    const q = g.players[i];
    ok((p.mvPose || '') === q.mvPose || (!s.mo && !q.mvPose), tag + 'pose of ' + p.name + ': host ' + p.mvPose + ', guest ' + q.mvPose);
    const a = p.mvTrail || [];
    const b = q.mvTrail || [];
    ok(a.length === b.length && diff(a.map((t) => [t.x, t.y, t.t]), b.map((t) => [t.x, t.y, t.t]), 'trail', []).length === 0, tag + 'trail of ' + p.name);
  });
  const fx = (m.mvs || []).filter(Boolean);
  const got = g.mvs || [];
  ok(fx.length === got.length, tag + 'effects: host ' + fx.map((e) => e.k) + ', guest ' + got.map((e) => e.k));
  if (fx.length === got.length) {
    fx.forEach((e, i) => {
      const d = diff(e, got[i], e.k, []);
      ok(!d.length, tag + 'effect ' + d[0]);
    });
  }
  if (m.chem) {
    ok(!!g.chem && g.chem.duos.length === m.chem.duos.length, tag + 'the guest has other duos');
    m.chem.duos.forEach((d, i) => {
      const e = g.chem.duos[i];
      for (const k of ['fired', 'wait', 'on', 'hint']) ok(Math.abs(d[k] - e[k]) <= 0.011, tag + d.id + ' ' + k + ': host ' + d[k] + ', guest ' + e[k]);
      ok(d.max.wait === e.max.wait, tag + d.id + ' longest wait');
      const who = (q, mm) => q.lit.map((p) => mm.players.indexOf(p)).sort().join();
      ok(who(d, m) === who(e, g), tag + d.id + ' works on ' + who(d, m) + ', guest ' + who(e, g));
      if (d.fired) duosSeen.fired++;
      if (d.on > 0) duosSeen.on++;
      if (d.hint > 0) duosSeen.hint++;
    });
    const f = m.chem.photo;
    ok(!!f === !!g.chem.photo && (!f || P.indexOf(f.a) === g.players.indexOf(g.chem.photo.a)), tag + 'the picture of two');
    if (f) duosSeen.photo++;
  }
  ok(m.score.join() === g.score.join(), tag + 'score');
  ok(m.winner === g.winner, tag + 'winner');
  ok(m.phase === g.phase, tag + 'phase');
  // Put everybody where the snapshot says, not part of the way there.
  if (w.exact) settle(g);
  // The star meters and the SKILL button: the same words and the same yes or no. Only with
  // nothing rounded off: a last twentieth of a second of being dizzy is sent as none.
  for (const i of w.exact ? [0, 1] : []) {
    ok(m.meter[i] >= 1 === g.meter[i] >= 1, tag + 'star meter full: host ' + m.meter[i] + ', guest ' + g.meter[i]);
    const a = m.teams[i].ctrl;
    const b = a && g.players[P.indexOf(a)];
    if (!a) continue;
    ok(m.canSignature(a) === g.canSignature(b), tag + 'SKILL button for ' + a.name + ' (' + (a.sig && a.sig.mv) + ')');
    if (a.sig && a.sig.mv && a.sig.when !== 'auto') ok(w.host.FS.Moves.ready(m, a) === w.guest.FS.Moves.ready(g, b), tag + 'meter words for ' + a.sig.mv + ': host "' + w.host.FS.Moves.ready(m, a) + '", guest "' + w.guest.FS.Moves.ready(g, b) + '"');
  }
}

function settle(g) {
  for (const q of [...g.players, g.ball, g.dog].filter(Boolean)) {
    q.x = q._tx;
    q.y = q._ty;
    q.z = q._tz === undefined ? q.z : q._tz;
  }
  for (const q of g.players) q.anim = q._ta;
}

// ---------------------------------------------------------------- one match on both
// build(w) makes the match on a device. o: { secs, exact, fire: seconds between forced
// specials, replay: watch one on the guest }
function play(tag, build, o) {
  const w = o.exact ? { host: hostX, guest: guestX, exact: true } : { host, guest };
  const H = w.host.FS;
  const G = w.guest.FS;
  w.host.seed(o.seed);
  w.guest.seed(o.seed + 1);
  const g = build(w.guest);
  w.host.seed(o.seed);
  const m = build(w.host);
  m.net = { side: 0, seat: 0 };
  g.net = { side: 1, seat: 1 };
  H.setPitch(m.size);
  G.setPitch(g.size);
  H.Net.watch(m);
  for (const s of m.seats) m.setAway(s.i, true); // the computer plays both teams
  G.Replay.reset(g);
  let steps = 0;
  let n = 0;
  let pictures = 0;
  let replayed = 0;
  const end = () => m.done || steps >= (o.secs || 400) / STEP;
  while (!end()) {
    H.Net.rec = true;
    m.update(STEP);
    H.Net.rec = false;
    steps++;
    if (o.stage && steps % Math.round(o.fire / STEP) === 0) o.stage(m, Math.round(steps * STEP / o.fire));
    else if (o.fire && steps % Math.round(o.fire / STEP) === 0 && m.phase === 'play') {
      m.meter[0] = m.meter[1] = 1;
      const can = m.players.filter((p) => p.sig && p.sig.mv && m.canSignature(p));
      if (can.length) {
        const p = can[Math.floor(steps / 7) % can.length];
        m.signature(p, ((steps % 5) - 2) / 2, ((steps % 3) - 1) / 1.5);
      }
    }
    if (steps % 4 && !m.done) continue;
    n++;
    for (const e of m.mvs || []) {
      const why = e && live(e, m, e.k, 0);
      ok(!why, tag + 'effect holds more than data: ' + why);
    }
    const before = JSON.stringify([m.mvs, m.players.map((p) => [p.mvPose, p.mvTrail, p.vx, p.vy]), m.mvBall, m.ball.curve]);
    const events = H.Net.ev;
    const snap = H.Net.encode(m, false);
    const wire = JSON.stringify(snap);
    ok(before === JSON.stringify([m.mvs, m.players.map((p) => [p.mvPose, p.mvTrail, p.vx, p.vy]), m.mvBall, m.ball.curve]), tag + 'encoding changed the host\'s match');
    ok(events.length === 0 || snap.e === events, tag + 'events');
    const s = w.guest.read(wire);
    if (!o.exact) {
      snaps++;
      bytes += wire.length;
      biggest = Math.max(biggest, wire.length);
      if (s.mo) withMo++;
      if (s.ch) withCh++;
      if (s.mo && s.ch) bigBoth = Math.max(bigBoth, wire.length);
    }
    for (const e of (s.mo && s.mo[1]) || []) {
      seenKinds.add(e.k);
      if (!samples[e.k]) samples[e.k] = { wire, build, seed: o.seed, pitch: m.size };
    }
    G.Net.apply(g, s);
    check(w, m, g, s, tag);
    if (n % (o.exact ? 5 : 11) === 0) {
      try {
        const under = canvas([]);
        G.Moves.FX.under(under, g);
        G.Moves.FX.over(under, g);
        G.ChemFx.draw(under, g);
        if (o.exact && !(m.fight && m.fight.phase === 'duel') && !m.magic) {
          const why = samePicture(picture(w.host, m, 0), picture(w.guest, g, 0));
          H.setPitch(m.size);
          ok(!why, tag + 'the two screens differ at snapshot ' + n + ' (' + (m.mvs || []).map((e) => e.k) + '): ' + why);
          pictures++;
        }
      } catch (e) {
        ok(false, tag + 'drawing on the guest threw: ' + e.message);
      }
    }
    for (let k = 0; k < 4; k++) G.Net.mirror(g, STEP);
    G.Replay.tick(g, 4 * STEP);
    if (o.replay && G.Replay.on && G.Replay.ok && n % 3 === 0) {
      const view = G.Replay.view(g, G.Replay.pos(G.Replay.t));
      if (view.mvs && view.mvs.length) replayed++;
      try {
        G.Replay.draw(canvas([]), g);
      } catch (e) {
        ok(false, tag + 'the guest\'s replay threw: ' + e.message);
      }
    }
  }
  return { m, g, n, pictures, replayed };
}

// ---- friendlies between two crews, built on both devices as Play Live would
const crews = (a, b, format) => (w) => {
  const o = { you: w.read(JSON.stringify(w.cx.crew(a))), them: w.read(JSON.stringify(w.cx.crew(b))), format: format || 'trained', venue: 'rio' };
  const m = w.FS.CrewMatch.start(o, w.read('{"humans":[0,1],"replay":true}'));
  ok(!!m, a + ' against ' + b + ' could not be started');
  return m;
};
const PAIRS = [['barcelona', 'madrid'], ['maxed', 'mirror'], ['home', 'maxed'], ['classic', 'classictwo'], ['mirror', 'barcelona']];
let replayed = 0;
PAIRS.forEach(([a, b], i) => {
  const r = play(a + ' v ' + b + ': ', crews(a, b), { seed: 100 + i, fire: 1.5, replay: true, secs: 150 });
  replayed += r.replayed;
  console.log(a + ' v ' + b + ': ' + r.m.score.join('-') + ', ' + r.n + ' snapshots, duos ' + (r.m.chem ? r.m.chem.duos.map((d) => d.id + ' ' + d.fired).join(', ') : 'none'));
});
ok(replayed > 0, 'no replay on the guest ever had a move in it');
ok(withMo > 0 && withCh > 0 && bigBoth > 0, 'mo and ch were never both sent');
console.log('replays on the guest: ' + replayed + ' frames looked at with a move on the pitch');

// ---- the guest's screen is the host's, when nothing is rounded off on the way
let pictures = 0;
pictures += play('screens, barcelona v madrid: ', crews('barcelona', 'madrid'), { seed: 7, exact: true, fire: 1.5, secs: 45 }).pictures;
pictures += play('screens, maxed v mirror: ', crews('maxed', 'mirror'), { seed: 8, exact: true, fire: 1.5, secs: 45 }).pictures;

// ---- every move there is, one at a time: its player, his side, and six against
const Mv = host.FS.Moves;
const MoveList = host.FS.MoveList;
const keepers = (w) => w.FS.STARS.map((s, i) => i).filter((i) => w.FS.STARS[i].pos === 'gk' && !w.FS.STARS[i].legend);
const field = (w) => w.FS.STARS.map((s, i) => i).filter((i) => w.FS.STARS[i].pos !== 'gk' && !w.FS.STARS[i].legend);
const oneMove = (id) => (w) => {
  const FS = w.FS;
  const q = FS.MoveList.get(id);
  const captain = q.star === 'captain';
  if (captain) {
    const d = w.read(JSON.stringify(w.cx.legend('tito')));
    FS.Legends.enter(FS.Legends.full(d), FS.Legends.full(d));
  }
  const who = captain ? FS.LEGEND : FS.STARS.findIndex((s) => s.id === q.star);
  const star = FS.starAt(who);
  const gk = keepers(w).filter((i) => i !== who);
  const out = field(w).filter((i) => i !== who);
  const mine = star.pos === 'gk' ? [who, out[0], out[1], out[2]] : [gk[0], who, out[0], out[1]];
  const m = new FS.Match(w.read(JSON.stringify({ venue: 'rio', teams: [0, 2], humans: [0, 1], duration: 90, squads: [mine, [gk[1], out[3], out[4], out[5]]], replay: false, ending: 'draw' })));
  const p = m.players[mine.indexOf(who)];
  const armed = FS.Moves.arm(star, id);
  ok(!!armed && !!armed.sig, id + ' could not be armed');
  p.sig = Object.assign({}, armed.sig);
  return m;
};
// Puts the pitch the way a move wants it, one way after another, so that it can go off:
// with the ball, a team mate with it, one of theirs with it, a shot to keep out, a cross.
function stage(id) {
  return (m, n) => {
    if (m.phase !== 'play' || m.fight || m.magic) return;
    const p = m.players.find((q) => q.sig && q.sig.mv === id);
    if (!p || p.state === 'bin') return;
    const mates = m.players.filter((q) => q.team === p.team && q !== p && q.role !== 'gk' && q.state !== 'bin');
    const foes = m.players.filter((q) => q.team !== p.team && q.role !== 'gk' && q.state !== 'bin');
    const mate = mates[0];
    const foe = foes[n % foes.length];
    const dir = p.team === 0 ? 1 : -1;
    const g = m.goal(1 - p.team);
    const put = (q, x, y) => Object.assign(q, { x, y, z: 0, vx: 0, vy: 0, state: 'free', st: 0, trick: 0, dizzy: 0, frozen: 0, cdSlide: 0 });
    const far = [420, 250, 560, 180][Math.floor(n / 5) % 4];
    const way = n % 5;
    if (p.role !== 'gk') put(p, g.x - dir * far, g.cy + 60);
    m.ball.z = 0;
    m.ball.vx = m.ball.vy = m.ball.vz = 0;
    if (way === 0) m.give(p);
    else if (way === 1 && mate) {
      put(mate, p.x - dir * 90, p.y - 190);
      m.give(mate);
    } else if (way === 2) {
      put(foe, p.x + (p.role === 'gk' ? dir * 280 : dir * (id === 'diez.lawyer' ? 80 : -80)), p.y + (n % 2 ? 20 : -20));
      m.give(foe);
    } else if (way === 3) {
      const own = m.goal(p.team);
      put(foe, own.x + dir * 330, own.cy + 40);
      m.give(foe);
      m.meter[p.team] = 1;
      m.shoot(foe, 0.6, n % 2 ? 0.6 : -0.6, 0);
    } else if (mate) {
      put(mate, p.x - dir * 60, p.y - 260);
      m.give(mate);
      m.pass(mate, p);
    }
    m.meter[0] = m.meter[1] = 1;
    if (way !== 3 && m.canSignature(p)) m.signature(p, (n % 3) - 1, ((n % 5) - 2) / 2);
  };
}
// Three effects need one thing to happen and nothing else: a soft shot straight at a keeper who
// is ready for it, or one of theirs standing right in front of a man who has the ball.
function corner(id) {
  return (m, n) => {
    if (m.phase !== 'play' || m.fight || m.magic) return;
    const p = m.players.find((q) => q.sig && q.sig.mv === id);
    if (!p || p.state !== 'free') return;
    const foe = m.players.find((q) => q.team !== p.team && q.role !== 'gk' && q.state !== 'bin');
    const own = m.goal(p.team);
    const dir = p.team === 0 ? 1 : -1;
    const put = (q, x, y) => Object.assign(q, { x, y, z: 0, vx: 0, vy: 0, state: 'free', st: 0, trick: 0, dizzy: 0, frozen: 0, noBallT: 0 });
    m.meter[0] = m.meter[1] = 1;
    p.cdSig = 0;
    if (p.role === 'gk') {
      const far = 200 + (n % 5) * 60;
      put(p, own.x + dir * 40, own.cy);
      put(foe, own.x + dir * far, own.cy + ((n % 3) - 1) * 30);
      m.give(foe);
      m.shoot(foe, 0.45 + (n % 4) * 0.08, 0, 0);
    } else {
      put(p, own.x + dir * 500, own.cy);
      put(foe, p.x + dir * 70, p.y);
      m.give(p);
      if (m.canSignature(p)) m.signature(p, dir, 0);
    }
  };
}
const moves = [];
for (const s of MoveList.STARS) for (const q of MoveList.of(s)) if (Mv.DEFS[q.id]) moves.push(q.id);
for (const q of MoveList.of('captain')) moves.push(q.id);
moves.forEach((id, i) => play(id + ': ', oneMove(id), { seed: 500 + i, fire: 0.9, secs: 24, stage: stage(id) }));
const RARE = { law: 'diez.lawyer', zzz: 'loco.nap', wheel: 'loco.circus' };
Object.values(RARE).forEach((id, i) => {
  const o = { seed: 700 + i, fire: 0.9, secs: 40, stage: corner(id) };
  play(id + ', cornered: ', oneMove(id), o);
  pictures += play('screens, ' + id + ', cornered: ', oneMove(id), Object.assign({ exact: true }, o)).pictures;
});
// And the screens again for every one, briefly.
moves.forEach((id, i) => (pictures += play('screens, ' + id + ': ', oneMove(id), { seed: 900 + i, exact: true, fire: 0.9, secs: 8, stage: stage(id) }).pictures));
const missed = Object.keys(Mv.KINDS).filter((k) => !seenKinds.has(k));
ok(!missed.length, 'effect kinds that never came up, so were never compared: ' + missed.join(' '));
console.log(moves.length + ' moves played on their own; effect kinds seen ' + (Object.keys(Mv.KINDS).length - missed.length) + ' of ' + Object.keys(Mv.KINDS).length + (missed.length ? ', never reached: ' + missed.join(' ') : ''));
console.log(pictures + ' pictures of the two screens compared');
console.log('duos: seen fired ' + duosSeen.fired + ', running ' + duosSeen.on + ', half done ' + duosSeen.hint + ', picture ' + duosSeen.photo);

// ---- tampered with
const JUNK = [undefined, null, -1, -1e9, 1e308, 1.5, 99, '', 'x', '__proto__', 'constructor', true, [], [null], [1, 'a'], {}, { x: 'a' }];
let tried = 0;
function hostile(sample) {
  const G = guest.FS;
  guest.seed(sample.seed);
  const g = sample.build(guest);
  g.net = { side: 1, seat: 1 };
  G.setPitch(g.size);
  G.Net.apply(g, guest.read(sample.wire));
  const feed = (change) => {
    const s = JSON.parse(sample.wire);
    delete s.e;
    change(s);
    tried++;
    try {
      G.Net.apply(g, guest.read(JSON.stringify(s)));
      for (let k = 0; k < 3; k++) G.Net.mirror(g, 0.1);
      const ctx = canvas([]);
      realDraw.get(guest).call(G.Render, ctx, g, {});
      G.ChemFx.draw(ctx, g);
      for (const p of g.players) g.canSignature(p);
      G.Replay.tick(g, 0.02);
    } catch (e) {
      ok(false, 'tampered (' + (s.mo && s.mo[1] && s.mo[1][0] && s.mo[1][0].k) + '): ' + e.message + '  ' + String(e.stack).split('\n')[1] + '  ' + JSON.stringify([s.mo, s.ch]).slice(0, 200));
    }
  };
  return feed;
}
// The values a player's fields may be swapped for.
for (const k of Object.keys(samples)) {
  const feed = hostile(samples[k]);
  const fx = JSON.parse(samples[k].wire).mo[1];
  const n = fx.findIndex((e) => e.k === k);
  for (const field of Object.keys(fx[n])) for (const v of JUNK) feed((s) => (s.mo[1][n][field] = v));
  for (const v of JUNK) feed((s) => (s.mo[1][n] = v));
  for (const pi of [0, 3, 7]) feed((s) => (s.mo[1][n].pi = pi)); // somebody else's
  for (const field of Object.keys(fx[n].plan || {})) for (const v of JUNK) feed((s) => (s.mo[1][n].plan[field] = v));
}
const crewSample = () => {
  for (const s of Object.values(samples)) {
    const q = JSON.parse(s.wire);
    if (q.ch) return s;
  }
  return null;
};
const cs = crewSample();
ok(!!cs, 'no snapshot with duos to tamper with');
if (cs) {
  const feed = hostile(cs);
  const q = JSON.parse(cs.wire);
  for (const v of JUNK) {
    for (let i = 0; i < 4; i++) feed((s) => (s.mo[i] = v));
    for (let i = 0; i < 3; i++) feed((s) => (s.ch[i] = v));
    feed((s) => (s.mo = v));
    feed((s) => (s.ch = v));
    feed((s) => (s.mo[0][0] = v));
    feed((s) => (s.mo[2] = [v]));
    feed((s) => (s.mo[2] = [[v, v]]));
    feed((s) => (s.mo[2] = [[0, [v]]]));
    for (let i = 0; i < 6; i++) feed((s) => (s.mo[3].b[i] = v));
    feed((s) => (s.mo[3].p = [v]));
    feed((s) => (s.mo[3].p = [[0, v, v, v, v, v]]));
    feed((s) => (s.mo[3].mb = v));
    for (let i = 0; i < 6; i++) feed((s) => (s.ch[0][0][i] = v));
    feed((s) => (s.ch[2] = [[v, v, v]]));
  }
  ok(q.ch[0].length > 0, 'the sample has no duos');
  // A kind nobody knows and a player who is not there are never drawn.
  const g = cs.build(guest);
  g.net = { side: 1, seat: 1 };
  const s = JSON.parse(cs.wire);
  s.mo = [['__proto__'].concat(Array(7).fill('')), [{ k: 'nothing', pi: 0 }, { k: 'constructor', pi: 0 }, { k: 'drop', pi: 8 }, { k: 'drop', pi: -1 }, { k: 'drop', pi: '0' }, null], [], null];
  s.ch = [[[1, 1, 1, 1, 1, 1]], 40];
  guest.FS.Net.apply(g, guest.read(JSON.stringify(s)));
  ok(g.mvs.length === 0, 'a bad effect was kept: ' + JSON.stringify(g.mvs));
  ok(g.players.every((p) => p.mvPose === ''), 'a bad pose was kept');
  ok(g.chem.duos.every((d) => !d.fired && !d.on) && !g.chem.photo, 'a list of duos of another length was used');
  // And once the fields are gone, so is what they showed.
  guest.FS.Net.apply(g, guest.read(cs.wire));
  const t = JSON.parse(cs.wire);
  delete t.mo;
  delete t.ch;
  guest.FS.Net.apply(g, guest.read(JSON.stringify(t)));
  ok(g.mvs.length === 0 && g.players.every((p) => !p.mvPose && !p.mvTrail) && !g.mvBall, 'a move stayed on the screen after it was over');
  ok(g.chem.duos.every((d) => !d.on && !d.fired && !d.lit.length), 'a duo stayed on the screen');
}
console.log('tampered snapshots: ' + tried + ' applied and drawn');

// ---- a match with neither sends neither
const plain = new host.FS.Match(host.read('{"venue":"rio","teams":[0,1],"humans":[0,1],"duration":90,"squads":[[0,6,7,8],[1,9,10,11]]}'));
host.FS.Net.watch(plain);
let extra = 0;
for (let i = 0; i < 120 * 60 && !plain.done; i++) {
  plain.update(STEP);
  if (i % 4) continue;
  const s = host.FS.Net.encode(plain, false);
  if ('mo' in s || 'ch' in s) extra++;
}
ok(extra === 0, 'an ordinary match sent mo or ch ' + extra + ' times');

const avg = Math.round(bytes / snaps);
console.log('snapshots with moves and duos: ' + snaps + ', average ' + avg + ' bytes, biggest ' + biggest + ' bytes (' + bigBoth + ' with both mo and ch), about ' + Math.round((avg * 30) / 1024) + ' KB a second');
ok(biggest < 12000, 'a snapshot is over 12 KB: ' + biggest);
console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
