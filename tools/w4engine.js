'use strict';
// Wave 4A, the engine: how matches, shots, keepers and penalties come out at each level,
// and whether one simple trick scores too much. Real matches on the real engine.
//   node tools/w4engine.js <part> [n] [--seeds hold] [--json file] [--only text]
// Parts: levels    computer against computer at each level, crews and stars
//        ladder    a side of each skill against each level
//        shots     where the goals come from: distance and kind of shot
//        finishing one person against the keeper, one way of finishing at a time
//        pens      shootouts, the computer's and a person's
//        exploits  a person who does one simple thing again and again, whole matches
//   node tools/w4engine.js compare before.json after.json     the same seeds, after minus before
// FS_ROOT=folder measures another checkout. docs/legends/wave-4a-method.md
const fs = require('fs');
const B = require('./w4kit.js');

const LEVELS = ['beginner', 'easy', 'normal', 'hard'];
const BANDS = [100, 170, 250, 340, 450];
const band = (d) => {
  const i = BANDS.findIndex((v) => d < v);
  return i < 0 ? '450+' : (i ? BANDS[i - 1] : 0) + '-' + BANDS[i];
};
// Two sides of stars, four of them in turn so no one of them decides it.
const SQUADS = [[[0, 3, 6, 7], [1, 4, 9, 13]], [[2, 5, 8, 10], [0, 11, 12, 14]]];
const hyp = Math.hypot;

// ---------------------------------------------------------------- whole matches
// Every number of a match as [how many, out of how many].
function facts(m0, extra) {
  const f = {};
  const add = (k, v, of) => {
    const q = (f[k] = f[k] || [0, 0]);
    q[0] += v;
    q[1] += of === undefined ? 1 : of;
  };
  const [a, c] = m0.team;
  const sum = (k) => a[k] + c[k];
  const g = m0.score[0] + m0.score[1];
  const margin = Math.abs(m0.score[0] - m0.score[1]);
  add('goals a match', g);
  add('goals by team 0', m0.score[0]);
  add('goals by team 1', m0.score[1]);
  add('margin 4 or more', margin >= 4 ? 1 : 0);
  add('margin 6 or more', margin >= 6 ? 1 : 0);
  add('0-0 after normal time', g === 0 ? 1 : 0);
  add('went to penalties', m0.pens ? 1 : 0);
  add('win share of team 0', m0.won);
  add('never finished', m0.stuck);
  add('not a number', m0.nan);
  add('shots a match', sum('shots'));
  add('on target, of shots', sum('target'), sum('shots'));
  add('goals, of shots', sum('goals'), sum('shots'));
  add('saves a match', sum('saves'));
  add('save share of shots on target', sum('saves'), sum('target'));
  add('smothers a match', sum('smothers'));
  add('blocks a match', sum('blocks'));
  add('passes a match', sum('passes'));
  add('passes that arrive', sum('passed'), sum('passes'));
  add('slides a match', sum('slides'));
  add('slides that win the ball', sum('slidesWon'), sum('slides'));
  add('steals a match', sum('steals'));
  add('fights a match', sum('fightsWon'));
  add('yellow cards a match', sum('yellow'));
  add('red cards a match', sum('red'));
  if (m0.pens) for (let t = 0; t < 2; t++) add('penalty runs scored', m0.pens.n[t], m0.pens.of[t]);
  for (const s of m0.shots) {
    const hit = s.how === 'goal' ? 1 : 0;
    add('kind ' + s.kind, hit);
    add('band ' + band(s.d), hit);
    add('band ' + band(s.d) + ' ' + s.kind, hit);
    if (s.wide > 90 && s.wide > s.d * 0.6) add('from beside the goal ' + (s.kind === 'chip' ? 'chip' : 'other'), hit);
  }
  for (const k of Object.keys(extra || {})) add(k, extra[k][0], extra[k][1]);
  return f;
}

function match(g, job) {
  let poss = [0, 0];
  let last = -1;
  const o = { difficulty: job.foe, teams: [job.seed % 6, (job.seed + 1) % 6] };
  if (job.stars) o.squads = SQUADS[job.seed % SQUADS.length];
  const style = job.style ? job.style : { base: job.you };
  const r = B.match(g, {
    seed: job.seed, foe: job.foe, you: style, options: o,
    each: (m) => {
      const b = m.ball.owner;
      if (b && b.team !== last && m.phase === 'play' && !m.pens) {
        last = b.team;
        poss[last]++;
      }
    },
  });
  return facts(r, { 'goals a possession, team 0': [r.score[0], poss[0]], 'goals a possession, team 1': [r.score[1], poss[1]] });
}

// ---------------------------------------------------------------- a person's hands
const press = () => ({ mx: 0, my: 0, sprint: false, shoot: false, shootP: false, passP: false, punchP: false, jumpP: false, aim: null });
function stick(inp, p, x, y, sprint) {
  const l = hyp(x - p.x, y - p.y) || 1;
  inp.mx = (x - p.x) / l;
  inp.my = (y - p.y) / l;
  inp.sprint = sprint !== false;
}
// Holds the button until the bar is at `power`, then lets go.
function shootAt(inp, p, FS, power, aim) {
  inp.aim = aim;
  if (!p.charging) inp.shoot = inp.shootP = true;
  else inp.shoot = p.charge / FS.Match.SHOT.time < power;
}
const SWEET = 0.79;
const farCorner = (k, g) => (k.y > g.cy ? -1 : 1);

// ---------------------------------------------------------------- one against the keeper
// Where he starts, then what he does every step. st is his memory.
function start(g, job, spot, mate) {
  const { FS } = g;
  const m = new FS.Match({ venue: 'rio', teams: [0, 1], humans: [0, null], duration: 200, difficulty: job.level });
  m.phase = 'play';
  m.itemT = 1e9;
  const k = m.players.find((q) => q.team === 1 && q.role === 'gk');
  const p = m.players[3];
  const other = mate ? m.players[2] : null;
  for (const q of m.players) if (q !== p && q !== k && q !== other) Object.assign(q, { state: 'bin', binT: 1e9 });
  const W = FS.PITCH.w;
  const H = FS.PITCH.h;
  Object.assign(p, { state: 'free', x: W - spot[0], y: H / 2 + spot[1] });
  if (other) Object.assign(other, { state: 'free', x: W - mate[0], y: H / 2 + mate[1] });
  m.give(p);
  return { m, p, k, other, W, H };
}

const rnd = (r, a, b) => a + r() * (b - a);
const either = (r) => (r() < 0.5 ? -1 : 1);
// Each: where (and a team-mate), how long the keeper gets to take position, and the hands.
function run(extra) {
  return (inp, c, st) => {
    const { p, k, FS } = c;
    const l = hyp(c.W + 40 - p.x, c.H / 2 - p.y) || 1;
    Object.assign(inp, { mx: (c.W + 40 - p.x) / l, my: (c.H / 2 - p.y) / l, sprint: true });
    if (extra) extra(inp, c, st, hyp(k.x - p.x, k.y - p.y), FS);
  };
}
// From far out he runs in and shoots from `from` px of the goal.
const running = (from, power) => run((inp, c) => {
  const gl = c.m.goal(1);
  if (hyp(gl.x - c.p.x, gl.cy - c.p.y) < from || c.p.charging) shootAt(inp, c.p, c.FS, power, farCorner(c.k, gl));
});
const standing = (power, aim) => (inp, c, st) => {
  if (st.aim === undefined) st.aim = aim === undefined ? farCorner(c.k, c.m.goal(1)) : aim * either(c.r);
  shootAt(inp, c.p, c.FS, power, st.aim);
};
const skill = (name) => run((inp, c, st, gap) => {
  if (st.used || gap > 60) return;
  st.used = true;
  inp.jumpP = true;
  if (name === 'roulette') Object.assign(inp, { mx: 0, my: c.p.y < c.H / 2 ? -1 : 1 });
  if (name === 'elastico') Object.assign(inp, { mx: 0, my: 0 });
});
// Starts to charge `near` px from the keeper and walks on while the bar fills.
const edge = (near, power) => run((inp, c, st, gap) => {
  if (gap < near || c.p.charging) shootAt(inp, c.p, c.FS, power, farCorner(c.k, c.m.goal(1)));
});
// Holds the ball beside the post, passes into the middle, and the one who gets it shoots.
const cutback = (power) => (inp, c, st) => {
  const owner = c.m.ball.owner;
  if (!st.passed) {
    if (++st.n < 36) return;
    st.passed = true;
    stick(inp, c.p, c.other.x, c.other.y, false);
    inp.passP = true;
    return;
  }
  const q = c.m.teams[0].ctrl;
  if (owner === q && q === c.other) shootAt(inp, q, c.FS, power, farCorner(c.k, c.m.goal(1)));
};
// Runs at the near post until the keeper comes, then passes across.
const squareLate = (power) => (inp, c, st) => {
  const gl = c.m.goal(1);
  if (!st.passed) {
    if (hyp(c.k.x - c.p.x, c.k.y - c.p.y) < 75 || gl.x - c.p.x < 50) {
      st.passed = true;
      stick(inp, c.p, c.other.x, c.other.y, false);
      inp.passP = true;
    } else stick(inp, c.p, gl.x - 40, gl.cy + Math.sign(c.p.y - gl.cy) * 110);
    return;
  }
  const q = c.m.teams[0].ctrl;
  if (c.m.ball.owner === q && q === c.other) shootAt(inp, q, c.FS, power, farCorner(c.k, gl));
};
// Shoots hard, then follows it in for what the keeper pushes away.
const rebound = (inp, c, st) => {
  const b = c.m.ball;
  if (b.owner === c.p) return shootAt(inp, c.p, c.FS, SWEET, farCorner(c.k, c.m.goal(1)));
  if (b.owner === c.k) return undefined;
  stick(inp, c.p, b.x + b.vx * 0.15, b.y + b.vy * 0.15, true);
  if (c.m.canStrike(c.p)) inp.shootP = true;
  return undefined;
};

const middle = (d) => (r) => [d, rnd(r, -110, 110)];
const beside = (d, y) => (r) => [d + rnd(r, -15, 15), either(r) * (y + rnd(r, -20, 20))];
const FINISH = {
  'walk it in': { at: middle(430), do: run() },
  'roulette at him': { at: middle(430), do: skill('roulette') },
  'elastico at him': { at: middle(430), do: skill('elastico') },
  'run, shoot at 400': { at: middle(470), do: running(400, SWEET) },
  'run, shoot at 340': { at: middle(470), do: running(340, SWEET) },
  'run, shoot at 270': { at: middle(430), do: running(270, SWEET) },
  'run, shoot at 200': { at: middle(430), do: running(200, SWEET) },
  'run, shoot at 150': { at: middle(430), do: running(150, SWEET) },
  'run, shoot at 100': { at: middle(430), do: running(100, SWEET) },
  'run, snap at 340': { at: middle(470), do: running(340, 0.45) },
  'run, snap at 250': { at: middle(430), do: running(250, 0.45) },
  'run, snap at 150': { at: middle(430), do: running(150, 0.45) },
  'run, chip at 300': { at: middle(430), do: running(300, 0.15) },
  'run, chip at 250': { at: middle(430), do: running(250, 0.15) },
  'run, chip at 200': { at: middle(430), do: running(200, 0.15) },
  'run, chip at 150': { at: middle(430), do: running(150, 0.15) },
  'charge near him 130': { at: middle(430), do: edge(130, SWEET) },
  'charge near him 85': { at: middle(430), do: edge(85, SWEET) },
  'charge and walk in 200': { at: middle(430), do: edge(200, 0.99) },
  'set shot 60': { at: middle(60), wait: 60, do: standing(SWEET) },
  'set shot 100': { at: middle(100), wait: 60, do: standing(SWEET) },
  'set shot 150': { at: middle(150), wait: 90, do: standing(SWEET) },
  'set shot 200': { at: middle(200), wait: 90, do: standing(SWEET) },
  'set shot 340': { at: middle(340), wait: 120, do: standing(SWEET) },
  'set shot 450': { at: middle(450), wait: 120, do: standing(SWEET) },
  'chip keeper out 150': { at: middle(150), wait: 120, do: standing(0.15, 0.6) },
  'chip keeper out 250': { at: middle(250), wait: 120, do: standing(0.15, 0.6) },
  'chip keeper out 330': { at: middle(330), wait: 120, do: standing(0.15, 0.6) },
  'tight shot': { at: beside(60, 190), wait: 60, do: standing(SWEET) },
  'tight chip': { at: beside(90, 190), wait: 60, do: standing(0.15, 0.3) },
  'wide shot': { at: beside(200, 220), wait: 90, do: standing(SWEET) },
  'follow the parry 250': { at: middle(250), wait: 90, follow: true, do: rebound },
  'cutback, snap': { at: beside(60, 190), mate: (r) => [rnd(r, 140, 220), rnd(r, -40, 40)], do: cutback(0.45) },
  'cutback, full shot': { at: beside(60, 190), mate: (r) => [rnd(r, 140, 220), rnd(r, -40, 40)], do: cutback(SWEET) },
  'square as he rushes': { at: beside(260, 130), mate: (r) => [rnd(r, 130, 200), rnd(r, -50, 50)], do: squareLate(0.45) },
  'square across the box': { at: beside(150, 150), mate: (r) => [rnd(r, 120, 180), rnd(r, -70, 70)], do: cutback(0.45) },
};

const ARM = 45; // px: nearer than this the keeper takes a chip as it leaves the foot
function finish(g, job) {
  const q = FINISH[job.name];
  g.dice(job.seed);
  const r = B.seeded(job.seed * 31 + 7);
  const c = start(g, job, q.at(r), q.mate && q.mate(r));
  const inp = g.FS.Input.p[0];
  Object.assign(inp, press());
  for (let t = 0; t < (q.wait || 0); t++) c.m.update(1 / 120);
  c.FS = g.FS;
  c.r = r;
  const st = { n: 0 };
  let goal = 0;
  let gap = 0; // how far the keeper was when the ball left his foot
  const id = c.m.ball.kickId;
  for (let t = 0; t < 120 * 7; t++) {
    Object.assign(inp, press());
    q.do(inp, c, st);
    // The ball has gone: he stops pressing shoot, or he would slide after his own shot.
    if (!q.follow && c.m.ball.owner !== c.m.teams[0].ctrl && !inp.passP) inp.shoot = inp.shootP = false;
    c.m.update(1 / 120);
    if (!gap && c.m.ball.kickId !== id) gap = hyp(c.k.x - c.p.x, c.k.y - c.p.y);
    if (c.m.phase === 'goal') goal = c.m.goalInfo.team === 0 ? 1 : 0;
    if (c.m.phase !== 'play' || c.m.ball.owner === c.k) break;
  }
  const out = { [job.name]: [goal, 1] };
  // A chip the keeper misread: all he can do is watch it, so it should never end in his hands.
  // Not one from inside his reach: that ball he takes off the foot, fooled or not.
  if (/chip/.test(job.name) && c.k.ai.caught && gap > ARM) out[job.name + ', fooled and still saved'] = [c.m.ball.owner === c.k ? 1 : 0, 1];
  return out;
}

// ---------------------------------------------------------------- whole matches by hand
// Defending is the same for every trick: go to the ball, slide when close. What differs
// is what he does with it. mate: where the receiver of a pass is aimed.
function defend(inp, c) {
  const { m, me } = c;
  const b = m.ball;
  const o = b.owner;
  if (o && o.team === 0) return; // a team-mate has it
  if (!o && m.canStrike(me)) {
    inp.shootP = true;
    return;
  }
  const d = hyp(b.x - me.x, b.y - me.y);
  stick(inp, me, b.x + b.vx * 0.2, b.y + b.vy * 0.2, d > 60);
  if (o && o.role !== 'gk' && d < 70 && d > 24 && me.cdSlide <= 0 && c.r() < 0.02) inp.shootP = true;
  if (d > 260 && c.r() < 0.02) inp.passP = true;
}
function attack(with_) {
  return (inp, c, st) => {
    const { m, me } = c;
    if (m.ball.owner !== me) return defend(inp, c);
    const gl = m.goal(1);
    c.gl = gl;
    c.dG = hyp(gl.x - me.x, gl.cy - me.y);
    c.k = m.players.find((q) => q.team === 1 && q.role === 'gk');
    c.gap = hyp(c.k.x - me.x, c.k.y - me.y);
    if (st.had !== m.ball.kickId) {
      st.had = m.ball.kickId;
      st.side = either(c.r);
    }
    return with_(inp, c, st);
  };
}
const goTo = (inp, c, x, y) => stick(inp, c.me, x, y, true);
// To the spot, then the shot.
const spot = (dx, dy, power) => (inp, c, st) => {
  const x = c.gl.x - dx;
  const y = c.gl.cy + st.side * dy;
  if (c.me.charging || hyp(x - c.me.x, y - c.me.y) < 45 || c.me.x > x) shootAt(inp, c.me, c.FS, power, farCorner(c.k, c.gl));
  else goTo(inp, c, x, y);
};
const shootFrom = (d, power) => (inp, c) => {
  if (c.me.charging || c.dG < d) shootAt(inp, c.me, c.FS, power, farCorner(c.k, c.gl));
  else goTo(inp, c, c.gl.x, c.gl.cy);
};
const TRICKS = {
  'sensible: in to 300, full shot': attack(shootFrom(300, SWEET)),
  'shoot from 200': attack(shootFrom(200, SWEET)),
  'shoot from 450': attack(shootFrom(450, SWEET)),
  'shoot from anywhere': attack(shootFrom(700, SWEET)),
  'snap shot from 300': attack(shootFrom(300, 0.45)),
  'chip from 250': attack(shootFrom(250, 0.15)),
  'walk it in': attack((inp, c) => goTo(inp, c, c.gl.x + 40, c.gl.cy)),
  'same spot, the corner of the box': attack(spot(230, 150, SWEET)),
  'from beside the goal': attack(spot(110, 190, SWEET)),
  'chip from beside the goal': attack(spot(110, 190, 0.15)),
  'charge near the keeper': attack((inp, c) => {
    if (c.me.charging || c.gap < 110) shootAt(inp, c.me, c.FS, SWEET, farCorner(c.k, c.gl));
    else goTo(inp, c, c.gl.x, c.gl.cy);
  }),
  'square pass and shoot': attack((inp, c, st) => {
    // Out to one side first, then across to whoever is free, who shoots at once.
    const got = c.m.ball.lastKicker === c.me && st.square === c.m.ball.kickId;
    if (c.me.charging || (st.after && c.m.time - st.after < 1.5 && c.dG < 400)) return shootAt(inp, c.me, c.FS, 0.45, farCorner(c.k, c.gl));
    if (c.dG < 330 && Math.abs(c.me.y - c.gl.cy) > 110 && !got) {
      stick(inp, c.me, c.me.x + 60, c.gl.cy, false);
      inp.passP = true;
      st.after = c.m.time;
      return undefined;
    }
    if (c.dG < 250) return shootAt(inp, c.me, c.FS, SWEET, farCorner(c.k, c.gl));
    return goTo(inp, c, c.gl.x - 150, c.gl.cy + st.side * 200);
  }),
  'slide at everything': (() => {
    const base = attack(shootFrom(300, SWEET));
    return (inp, c, st) => {
      base(inp, c, st);
      const o = c.m.ball.owner;
      if (o && o.team === 1 && o.role !== 'gk' && hyp(o.x - c.me.x, o.y - c.me.y) < 110 && c.me.cdSlide <= 0) inp.shootP = true;
    };
  })(),
  'punch at everything': (() => {
    const base = attack(shootFrom(300, SWEET));
    return (inp, c, st) => {
      base(inp, c, st);
      const o = c.m.ball.owner;
      if (o && o.team === 1 && o.role !== 'gk' && hyp(o.x - c.me.x, o.y - c.me.y) < 60 && c.me.cdPunch <= 0) {
        inp.shootP = false;
        inp.punchP = true;
      }
    };
  })(),
  'wait by their keeper': (() => {
    const base = attack(shootFrom(300, SWEET));
    return (inp, c, st) => {
      base(inp, c, st);
      const o = c.m.ball.owner;
      if (!o || o.team !== 1 || o.role !== 'gk') return;
      Object.assign(inp, press());
      const out = c.m.goal(1).x - 175;
      stick(inp, c.me, out, c.H / 2, hyp(out - c.me.x, c.H / 2 - c.me.y) > 60);
    };
  })(),
};

function exploit(g, job) {
  const { FS } = g;
  g.dice(job.seed);
  const r = B.seeded(job.seed * 31 + 11);
  const m = new FS.Match({ venue: 'rio', teams: [job.seed % 6, (job.seed + 1) % 6], humans: [0, null], duration: 90, ending: 'draw', difficulty: job.level, halfTime: false });
  const inp = FS.Input.p[0];
  const st = {};
  let last = -1;
  let mine = 0;
  for (let i = 0; i < 120 * 900 && !m.done; i++) {
    Object.assign(inp, press());
    const me = m.teams[0].ctrl;
    if (m.fight) {
      // A fight is tapped by the computer's rules, the same for every trick.
      if (r() < 0.02) inp.shootP = true;
    } else if (me && m.phase === 'play') TRICKS[job.name](inp, { m, me, FS, r, W: FS.PITCH.w, H: FS.PITCH.h }, st);
    m.update(1 / 120);
    const o = m.ball.owner;
    if (o && o.team !== last && m.phase === 'play') {
      last = o.team;
      if (last === 0) mine++;
    }
  }
  const won = m.winner === 0 ? 1 : m.winner === 1 ? 0 : 0.5;
  return { 'goals a possession': [m.score[0], mine], 'goals for': [m.score[0], 1], 'goals against': [m.score[1], 1], 'win share': [won, 1], 'shots': [m.stats[0].shots, 1] };
}

// ---------------------------------------------------------------- shootouts
const RUNS = { 'full shot from 380': [380, 0.79], 'full shot from 340': [340, 0.79], 'full shot from 300': [300, 0.79], 'full shot from 220': [220, 0.79], 'chip from 330': [330, 0.15], 'run at him and elastico': [0, 0] };
function shootout(g, job) {
  const { FS } = g;
  g.dice(job.seed);
  const o = { venue: 'rio', teams: [0, 1], humans: [job.name ? 0 : null, null], duration: 90, ending: 'pens', difficulty: job.level };
  if (job.stars) o.squads = SQUADS[job.seed % SQUADS.length];
  const m = new FS.Match(o);
  const inp = FS.Input.p[0];
  Object.assign(inp, press());
  m.startPens();
  let run = -1;
  let used = false;
  const W = FS.PITCH.w;
  for (let t = 0; t < 120 * 400 && !m.done; t++) {
    Object.assign(inp, press());
    const q = m.pens;
    if (job.name && m.phase === 'play' && q.team === 0 && m.ball.owner === q.p) {
      const p = q.p;
      const k = m.players.find((x) => x.team === 1 && x.role === 'gk');
      const [from, power] = RUNS[job.name];
      if (run !== q.m[0].length) {
        run = q.m[0].length;
        used = false;
      }
      if (power && W - p.x <= from) shootAt(inp, p, FS, power, run % 2 ? 1 : -1);
      else {
        stick(inp, p, W + 40, FS.PITCH.h / 2, true);
        if (!power && !used && hyp(k.x - p.x, k.y - p.y) < 60) {
          used = true;
          Object.assign(inp, { mx: 0, my: 0, jumpP: true });
        }
      }
    }
    m.update(1 / 120);
  }
  // Theirs, in these, are against a person's keeper: he always plays at normal.
  if (job.name) return { [job.name]: [m.pens.n[0], m.pens.m[0].length], "computer's runs at a person's keeper": [m.pens.n[1], m.pens.m[1].length] };
  return { "computer's runs at a keeper of its own level": [m.pens.n[0] + m.pens.n[1], m.pens.m[0].length + m.pens.m[1].length] };
}

const DO = { match, finish, exploit, shootout };
let game = null;

// ---------------------------------------------------------------- the parts
// -> cells: [name, job without a seed]
function cells(part) {
  const out = [];
  if (part === 'levels' || part === 'shots') {
    for (const d of LEVELS) out.push([d, { kind: 'match', you: d, foe: d }]);
    if (part === 'levels') for (const d of LEVELS) out.push(['stars ' + d, { kind: 'match', you: d, foe: d, stars: true }]);
  } else if (part === 'ladder') {
    for (const who of ['beginner', 'easy', 'normal', 'strong']) for (const d of LEVELS) out.push([who + ' side v ' + d, { kind: 'match', style: who, foe: d }]);
  } else if (part === 'finishing') {
    for (const d of LEVELS) for (const name of Object.keys(FINISH)) out.push([d, { kind: 'finish', level: d, name }]);
  } else if (part === 'exploits') {
    for (const d of LEVELS) for (const name of Object.keys(TRICKS)) out.push([d + ' · ' + name, { kind: 'exploit', level: d, name }]);
  } else if (part === 'pens') {
    for (const d of LEVELS) {
      out.push([d, { kind: 'shootout', level: d }]);
      out.push(['stars ' + d, { kind: 'shootout', level: d, stars: true }]);
      for (const name of Object.keys(RUNS)) out.push([d, { kind: 'shootout', level: d, name }]);
    }
  } else throw new Error('no part called ' + part);
  return out;
}
// How many seeds answer in about a minute, or a little more.
const QUICK = { levels: 16, ladder: 8, shots: 32, finishing: 50, pens: 30, exploits: 3 };

// A share is shown with Wilson's interval; anything else as a number a seed.
const shares = /(share|of shots|that arrive|win the ball|margin|0-0|went to|never|not a|penalty runs|kind |band |beside|runs|possession)/;
function show(key, list) {
  const k = list.reduce((a, q) => a + q[0], 0);
  const n = list.reduce((a, q) => a + q[1], 0);
  if (shares.test(key) || /^(finishing|pens)$/.test(part)) return B.pct(B.rate(k, n)) + ' of ' + n;
  return B.num(B.mean(list.map((q) => q[0] / (q[1] || 1))));
}
let part = '';

function main() {
  const o = B.args();
  part = o._[0];
  if (part === 'compare') return compare(o._[1], o._[2]);
  if (!part || !QUICK[part]) {
    console.log('node tools/w4engine.js ' + Object.keys(QUICK).join('|') + '|compare [n] [--seeds hold] [--json file] [--only text]');
    process.exit(1);
  }
  const n = Number(o._[1]) || QUICK[part];
  const block = o.seeds || 'tune';
  const seeds = B.seeds(block, n);
  const list = cells(part).filter(([name, job]) => !o.only || String(o.only).split(',').some((t) => (name + ' ' + (job.name || '')).includes(t)));
  const jobs = [];
  for (const [, job] of list) for (const seed of seeds) jobs.push(Object.assign({ seed }, job));
  return B.pool(__filename, jobs).then((got) => {
    const data = {};
    let i = 0;
    for (const [name] of list) {
      const cell = (data[name] = data[name] || {});
      for (let s = 0; s < n; s++) {
        const f = got[i++];
        for (const key of Object.keys(f)) (cell[key] = cell[key] || []).push(f[key]);
      }
    }
    console.log(part + ', ' + n + ' seeds (' + block + ') a cell\n');
    const all = Object.keys(data);
    if (part === 'shots') table(data, all, (k) => /^(kind|band|from beside)/.test(k));
    else if (part === 'exploits') for (const name of all) console.log(name.padEnd(48) + Object.keys(data[name]).map((k) => k + ' ' + short(k, data[name][k])).join('  '));
    else if (part === 'ladder') for (const name of all) console.log(name.padEnd(26) + ['win share of team 0', 'goals by team 0', 'goals by team 1', 'margin 4 or more', 'margin 6 or more'].map((k) => k.replace(' of team 0', '') + ' ' + show(k, data[name][k])).join('  '));
    else if (part === 'levels') table(data, all, (k) => !/^(kind|band|from beside)/.test(k));
    else table(data, all, () => true);
    B.done('w4engine ' + part, { n, block, cells: data }, o);
  });
}
function short(key, list) {
  const k = list.reduce((a, q) => a + q[0], 0);
  const n = list.reduce((a, q) => a + q[1], 0);
  return /possession|share/.test(key) ? B.pct(B.rate(k, n)) : (k / (n || 1)).toFixed(2);
}
// One block a number, one line a cell.
function table(data, names, want) {
  const keys = [];
  for (const name of names) for (const k of Object.keys(data[name])) if (want(k) && !keys.includes(k)) keys.push(k);
  for (const k of part === 'finishing' || part === 'pens' ? keys : keys.sort()) {
    console.log(k);
    for (const name of names) if (data[name][k]) console.log('    ' + name.padEnd(18) + show(k, data[name][k]));
  }
}
// The same seeds in two files: after minus before, with * where the interval leaves 0 out.
function compare(a, b) {
  const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')).data;
  const before = read(a);
  const after = read(b);
  if (before.n !== after.n || before.block !== after.block) throw new Error('not the same seeds');
  for (const name of Object.keys(after.cells)) {
    for (const key of Object.keys(after.cells[name])) {
      const x = before.cells[name] && before.cells[name][key];
      const y = after.cells[name][key];
      if (!x || x.length !== y.length) continue;
      // Seed by seed, where every seed has something to divide by.
      const rates = x.map((q, i) => (q[1] && y[i][1] ? [q[0] / q[1], y[i][0] / y[i][1]] : null)).filter(Boolean);
      const d = B.diff(rates.map((q) => q[1]), rates.map((q) => q[0]));
      if (!B.sure(d)) continue;
      console.log(name.padEnd(30) + key.padEnd(32) + (d.v >= 0 ? '+' : '') + d.v.toFixed(3) + ' [' + d.lo.toFixed(3) + ', ' + d.hi.toFixed(3) + '] n=' + d.n);
    }
  }
  console.log('(only what is shown to differ is listed)');
  return undefined;
}

module.exports = { FINISH, TRICKS, LEVELS };
if (!B.serve((job) => DO[job.kind](game || (game = B.open()), job)) && require.main === module) main();
