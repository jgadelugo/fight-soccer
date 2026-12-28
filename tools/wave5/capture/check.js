'use strict';
// Wave 5B: the recorder (js/playlog.js) on the real engine. Whole matches played by the
// computer, twice each, with and without it, and small scenes steered by hand.
//   node tools/wave5/capture/check.js
const vm = require('vm');
const nodeCrypto = require('crypto');
const headless = require('../../headless.js');
const K = require('../../w3kit.js');
const powerfixture = require('../../powerfixture.js');
const { validateMatch } = require('../input/input.js');

let bad = 0;
const failed = new Set();
function check(ok, what) {
  if (ok) return true;
  bad++;
  if (!failed.has(what)) console.log('  FAIL ' + what);
  failed.add(what);
  return false;
}
const done = (what, before) => bad === before && console.log('  ok  ' + what);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const scripts = headless.listed().filter((f) => f !== 'js/playlog.js').concat('js/playlog.js');
function open(seed) {
  const w = headless({ scripts, browser: (q) => (q.crypto = nodeCrypto.webcrypto) });
  const g = { w, FS: w.FS, draws: 0 };
  const math = vm.runInContext('Math', w);
  g.dice = (n) => {
    const r = K.seeded(n);
    g.draws = 0;
    math.random = () => {
      g.draws++;
      return r();
    };
  };
  g.dice(seed);
  return g;
}

const meta = (FS, controls, mode) => ({ matchId: FS.PlayLog.newId(), build: 'check', source: 'human-playtest', authority: 'local', pairing: null, mode: mode || 'cpu', controls: controls || ['cpu', 'cpu'] });

let validated = 0;
function valid(record, where) {
  validated++;
  const found = validateMatch(record);
  return check(!found.length, where + ': ' + found.slice(0, 3).map((d) => d.code + ' ' + d.path + ' ' + d.message).join(' | '));
}

// The whole match as text: every number of every player, the ball, the clock, all of it.
function dump(m) {
  const seen = new Map();
  const walk = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : String(v);
    if (v === null || typeof v !== 'object') return v;
    if (seen.has(v)) return { again: seen.get(v) };
    seen.set(v, seen.size);
    if (Object.prototype.toString.call(v) === '[object Set]') return Array.from(v, walk);
    if (Array.isArray(v)) return v.map(walk);
    const out = {};
    for (const k of Object.keys(v)) if (typeof v[k] !== 'function') out[k] = walk(v[k]);
    return out;
  };
  return JSON.stringify(walk(m));
}

// ---------------------------------------------------------------- the matches
const star = (FS, id) => FS.STARS.findIndex((s) => s.id === id);
const SQUADS = [
  [['arana', 'juancho', 'oscar', 'magic'], ['dibu', 'bala', 'rei', 'chipi']],
  [['loco', 'tarzan', 'zizou', 'becks'], ['arana', 'capitano', 'josedelu', 'migue']],
  [['dibu', 'caroloca', 'magic', 'kyky'], ['loco', 'oscar', 'dinho', 'diez']],
  [['arana', 'bala', 'rainha', 'pulga'], ['dibu', 'juancho', 'bicho', 'magic']],
];
const RULES = ['golden', 'extra', 'pens', 'draw'];
const VENUES = ['rio', 'bue', 'par', 'rio'];

function crews(g, i) {
  const m = new g.FS.Match({ venue: 'rio', teams: [i % 4, (i + 1) % 4], difficulty: i % 2 ? 'hard' : 'normal', duration: 60, ending: RULES[i], replay: true });
  g.FS.Tally.watch(m);
  return m;
}
function drafted(g, i) {
  const squads = SQUADS[i].map((s) => s.map((id) => star(g.FS, id)));
  const m = new g.FS.Match({ venue: 'rio', teams: [0, 2], difficulty: 'hard', duration: 90, ending: RULES[i], squads, replay: i % 2 === 0 });
  m.meter = [1, 1]; // specials from the first whistle
  g.FS.Tally.watch(m);
  return m;
}
// A rookie career match with everything the career puts on a match.
const PLANS = [
  { ending: 'pens', level: 9 },
  { ending: 'extra', level: 7 },
  { ending: 'golden', level: 10, start: { score: [1, 1], bin: [[0, 2, 8]], yellow: [[1, 1]], meter: [1, 1] } },
  { ending: 'pens', level: 10, items: true, duo: true },
];
function career(g, i) {
  const o = PLANS[i];
  const FS = g.FS;
  const plan = powerfixture(FS).plan({
    ending: o.ending, duration: 45, difficulty: 'hard', venue: VENUES[i], start: o.start, items: o.items ? FS.ITEM_KEYS.slice() : [],
    sides: [{ level: o.level, gk: 'loco', out: ['oscar', 'becks'] }, { level: o.level, gk: 'dibu', out: ['bala', 'rainha'] }],
  });
  if (o.duo) plan.sides[0].duos = [{ id: 'force', tier: 3, a: 'oscar', b: 'becks' }];
  const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
  if (!m) throw new Error('the career plan would not start');
  K.drive(FS, m, 'normal');
  return m;
}

const phases = new Set();
const stateOf = (m) => [m.phase, m.fight && m.fight.phase, m.magic && m.magic.phase, m.brk, m.pens ? 'pens' : m.period].join(' ');

const seen = { outcomes: {}, types: {}, moves: new Set(), endings: {}, deflected: 0, rebounds: 0, departs: {} };
let cost = [0, 0];
let steps = 0;
let outside = 0; // shots counted while the ball was not in play
let matches = 0;

function tallyUp(record) {
  for (const e of record.events) {
    seen.types[e.type] = (seen.types[e.type] || 0) + 1;
    if (e.type === 'shot') {
      seen.outcomes[e.outcome] = (seen.outcomes[e.outcome] || 0) + 1;
      if (e.move) seen.moves.add(e.move);
      if (e.deflected) seen.deflected++;
      if (e.reboundOf) seen.rebounds++;
    }
    if (e.type === 'depart') seen.departs[e.reason] = (seen.departs[e.reason] || 0) + 1;
  }
  if (record.result.ending) seen.endings[record.result.ending] = (seen.endings[record.result.ending] || 0) + 1;
}

function pair(name, make, seed) {
  const out = [];
  let rec = null;
  let record = null;
  let early = null;
  let outsideHere = 0;
  for (const listening of [false, true]) {
    const g = open(seed);
    const m = make(g);
    matches++;
    if (listening) {
      rec = g.FS.PlayLog.watch(m, meta(g.FS));
      check(!!rec, name + ': may not be watched');
      if (!rec) return;
      check(g.FS.PlayLog.watch(m, meta(g.FS)) === null, name + ': watched twice');
      const credit = m.credit;
      m.credit = function (p, what, info) {
        if (what === 'shot' && !this.pens && this.phase !== 'play') outsideHere++;
        return credit.call(this, p, what, info);
      };
    }
    let was = '';
    let spent = 0n;
    for (let i = 0; i < 60000 && !m.done; i++) {
      const at = process.hrtime.bigint();
      m.update(1 / 60);
      spent += process.hrtime.bigint() - at;
      if (!listening) continue;
      steps++;
      const now = stateOf(m);
      if (now === was) continue;
      was = now;
      phases.add(now);
      // Leaving at this very moment gives a record that holds together.
      const draws = g.draws;
      const q = rec.record('quit');
      check(g.draws === draws, name + ': record() drew a random number');
      valid(q, name + ' quit at ' + now);
      check(rec.over ? q.result.status === 'completed' : q.result.status === 'quit' && q.result.winner === null, name + ': wrong status at ' + now);
      if (!early && q.events.length > 3) early = q;
    }
    check(m.done, name + ': never finished');
    cost[listening ? 1 : 0] += Number(spent) / 1e6;
    out.push({ draws: g.draws, state: dump(m) });
    if (!listening) continue;

    record = rec.record('quit');
    valid(record, name);
    check(rec.over && record.result.status === 'completed', name + ': not completed');
    // A fixture that begins with somebody in the bin can only say part of who was on.
    const short = record.setup.sides.some((q) => q.activeSlots.length < 4);
    check(same(rec.trouble, short ? ['started-short'] : []), name + ': trouble ' + rec.trouble);
    check(Object.entries(record.coverage).every(([f, v]) => v === (short && f === 'presence' ? 'partial' : 'complete')), name + ': coverage ' + JSON.stringify(record.coverage));
    if (early) check(early.events.every((e, i) => e.id === record.events[i].id && e.t === record.events[i].t && e.type === record.events[i].type), name + ': a record taken mid-play is not the start of the last one');
    outside += outsideHere;
    compare(name, m, rec, record, outsideHere);
    tallyUp(record);
  }
  if (out.length === 2) {
    check(out[0].draws === out[1].draws, name + ': ' + out[0].draws + ' random draws without the recorder, ' + out[1].draws + ' with');
    check(out[0].state === out[1].state, name + ': the match ended differently with the recorder');
  }
}

// What the recorder heard against what the engine kept itself.
function compare(name, m, rec, record, outsideHere) {
  const c = rec.counts.credited;
  for (const k of ['shots', 'saves', 'fights', 'yellow', 'red']) check(same(c[k], m.stats.map((s) => s[k])), name + ': ' + k + ' ' + c[k] + ' against stats ' + m.stats.map((s) => s[k]));
  const tally = [0, 1].map((t) => m.tally.lines.filter((q) => q.team === t));
  for (const k of ['shots', 'saves', 'fights', 'yellow', 'red', 'goals', 'own']) {
    const theirs = tally.map((l) => l.reduce((a, q) => a + q[k], 0));
    check(same(c[k], theirs), name + ': ' + k + ' ' + c[k] + ' against the tally ' + theirs);
  }
  const by = (type, f) => [0, 1].map((t) => record.events.filter((e) => e.type === type && e.side === t && (!f || f(e))).length);
  const shots = by('shot');
  check(shots[0] + shots[1] + outsideHere === c.shots[0] + c.shots[1], name + ': shot events ' + shots + ', counted ' + c.shots);
  check(same(by('card'), c.yellow.map((y, t) => y)) && same(by('card', (e) => e.color === 'red'), c.red), name + ': card events');
  check(same(record.result.finalScore, m.score) && same(record.result.pens, m.pens && m.pens.n), name + ': score');
  const goals = record.events.filter((e) => e.type === 'goal').map((e) => [e.side, e.ownGoal]);
  check(same(goals, m.tally.goals.map((q) => [q.team, q.own])), name + ': goals ' + JSON.stringify(goals));
  const fights = record.events.filter((e) => e.type === 'fight');
  check(fights.length === m.fightCount, name + ': ' + fights.length + ' fights listed, ' + m.fightCount + ' fought');
  const won = [0, 1].map((t) => fights.filter((e) => e.winnerSide === t).length);
  check(same(won, c.fights), name + ': fight winners ' + won + ' against ' + c.fights);
  const text = JSON.stringify(record);
  const names = m.players.map((p) => p.name).concat(m.teams.map((t) => t.def.name), m.teams.map((t) => t.def.full));
  check(!names.some((n) => n && n.length > 3 && text.includes('"' + n)), name + ': a name in the record');
  check(text.length < 200000, name + ': record of ' + text.length + ' characters');
}

// ---------------------------------------------------------------- scenes by hand
// A match where only the people named are about: the rest stand frozen in a corner.
function scene(o) {
  o = o || {};
  const g = open(o.seed || 5);
  const FS = g.FS;
  const squads = o.squads && SQUADS[0].map((s) => s.map((id) => star(FS, id)));
  const m = new FS.Match({ venue: 'rio', teams: [0, 1], humans: [0, null], duration: o.duration || 90, ending: o.ending || 'golden', squads, halfTime: false });
  if (o.score) m.score = o.score.slice();
  FS.Tally.watch(m);
  const rec = FS.PlayLog.watch(m, meta(FS, ['keyboard', 'cpu']));
  const W = FS.PITCH.w;
  const H = FS.PITCH.h;
  m.phase = 'play';
  m.itemT = 1e9;
  m.ball.owner = null;
  const s = {
    g, FS, m, rec, W, H,
    p: (t, i) => m.players[t * 4 + i],
    park(p, i) {
      p.frozen = 1e9;
      p.x = W / 2 + (p.team ? 1 : -1) * 30 * ((i % 4) + 1);
      p.y = i % 2 ? 20 : H - 20;
    },
    at(p, x, y) {
      p.frozen = 0;
      p.state = 'free';
      p.noBallT = 0;
      p.x = x;
      p.y = y;
      p.vx = p.vy = 0;
      return p;
    },
    step(secs, until) {
      for (let i = 0; i < secs * 120; i++) {
        m.update(1 / 120);
        if (until && until()) return true;
      }
      return false;
    },
    record() {
      const r = rec.record('quit');
      valid(r, 'scene');
      return r;
    },
    shots: () => s.record().events.filter((e) => e.type === 'shot'),
    goals: () => s.record().events.filter((e) => e.type === 'goal'),
    // Shooter p, 250 from the goal he attacks, lets go. y: how far off the middle of
    // the goal the ball is sent, when given.
    shoot(p, q) {
      q = q || {};
      const dir = p.team ? -1 : 1;
      const gx = p.team ? 0 : W;
      s.at(p, gx - dir * (q.from || 250), q.y0 === undefined ? H / 2 : q.y0);
      m.give(p);
      m.ball.x = p.x;
      m.ball.y = p.y;
      m.shoot(p, q.power === undefined ? 0.8 : q.power, 0, 0, !!q.strike);
      const b = m.ball;
      if (q.y !== undefined) b.vy = (H / 2 + q.y - b.y) / ((gx - b.x) / b.vx);
      if (q.speed) {
        b.vy *= q.speed / Math.abs(b.vx);
        b.vx = dir * q.speed;
        b.vz = 0;
      }
    },
  };
  m.players.forEach(s.park);
  return s;
}
const outcome = (s) => s.shots().map((e) => e.outcome).join();

function scenes() {
  let was = bad;
  let s = scene();
  s.shoot(s.p(0, 3));
  s.step(2);
  let shot = s.shots()[0];
  let goal = s.goals()[0];
  check(shot.outcome === 'goal' && goal.shotId === shot.id && !goal.ownGoal && goal.side === 0 && goal.slot === 'fwdB', 'a plain goal');
  check(shot.flags.timed && !shot.flags.chip && !shot.flags.volley && !shot.flags.special && shot.move === null, 'flags of a shot in the green');
  check(shot.keeper && shot.keeper.x > 0.5 && shot.origin.x > 0.79 && shot.origin.x < 0.83, 'places of a shot');

  // The other side sees the pitch turned half round.
  const a = scene();
  a.shoot(a.p(0, 3), { y0: a.H / 2 - 60 });
  const b = scene();
  b.shoot(b.p(1, 3), { y0: b.H / 2 + 60 });
  check(same(a.shots()[0].origin, b.shots()[0].origin), 'side 1 turned half round: ' + JSON.stringify([a.shots()[0].origin, b.shots()[0].origin]));

  for (const [name, q, want] of [['post', { y: -76 }, 'post'], ['wide', { y: -150 }, 'off'], ['died on the pitch', { speed: 130, from: 500 }, 'off']]) {
    s = scene();
    s.shoot(s.p(0, 3), q);
    s.step(6);
    check(outcome(s) === want, name + ': ' + outcome(s));
  }
  s = scene();
  s.shoot(s.p(0, 3));
  s.m.ball.vz = 600;
  s.step(3);
  check(outcome(s) === 'post', 'crossbar: ' + outcome(s));
  s = scene();
  s.shoot(s.p(0, 3), { power: 0.1 });
  check(s.shots()[0].flags.chip && !s.shots()[0].flags.timed, 'a chip');
  s = scene();
  s.shoot(s.p(0, 3), { strike: true });
  check(s.shots()[0].flags.volley && !s.shots()[0].flags.chip, 'a volley');
  done('goals, post, bar, wide, dead ball, flags and both sides of the pitch', was);

  was = bad;
  s = scene();
  s.at(s.p(1, 0), s.W - 25, s.H / 2);
  s.shoot(s.p(0, 3), { power: 0.5, y: 0 });
  s.step(2);
  check(outcome(s) === 'save' && s.rec.counts.credited.saves[1] === 1, 'a save: ' + outcome(s));
  s = scene();
  s.at(s.p(1, 0), s.W - 25, s.H / 2);
  s.shoot(s.p(0, 3), { speed: 340, y: 0 });
  s.step(3, () => s.m.ball.owner === s.p(1, 0));
  check(s.m.ball.owner === s.p(1, 0) && outcome(s) === 'save' && s.rec.counts.credited.saves[1] === 0, 'a slow ball gathered: a save without a credit, ' + outcome(s));
  for (const speed of [900, 450]) {
    s = scene();
    s.shoot(s.p(0, 3), { speed, y: 0 });
    s.at(s.p(1, 1), s.W - 120, s.H / 2);
    s.step(0.4);
    const e = s.shots()[0];
    check(e.outcome === 'block' && !e.deflected, 'a block at ' + speed + ': ' + e.outcome + ' ' + e.deflected);
  }
  s = scene();
  s.shoot(s.p(0, 3), { speed: 450, y: 0 });
  s.at(s.p(0, 2), s.W - 120, s.H / 2);
  s.step(0.4);
  check(outcome(s) === 'off', 'a team-mate in the way: ' + outcome(s));
  s = scene();
  s.shoot(s.p(0, 3));
  check(outcome(s) === 'unknown', 'a shot still on its way');
  s.m.startBreak('ht');
  check(outcome(s) === 'unknown', 'play stopped with it in the air');
  done('saves with and without a credit, blocks, a team-mate, a shot cut off', was);

  // A keeper's parry that still goes in.
  was = bad;
  let parried = false;
  for (let seed = 1; seed < 30 && !parried; seed++) {
    s = scene({ seed });
    const k = s.at(s.p(1, 0), s.W - 25, s.H / 2);
    s.shoot(s.p(0, 3), { y: 0 });
    s.step(1, () => s.m.stats[1].saves > 0);
    if (!s.m.stats[1].saves || s.m.ball.owner) continue;
    parried = true;
    check(outcome(s) === 'save' && !s.shots()[0].deflected, 'a parry');
    s.park(k, 0);
    Object.assign(s.m.ball, { vx: 700, vy: 0, vz: 0, x: s.W - 40, y: s.H / 2, z: 0 });
    s.step(0.5);
    const e = s.shots()[0];
    check(e.outcome === 'goal' && e.deflected && s.goals()[0].shotId === e.id, 'a parry that goes in: ' + e.outcome + ' ' + e.deflected);
  }
  check(parried, 'no seed gave a parry');

  // Rebounds.
  const again = (between, wait) => {
    const q = scene();
    q.shoot(q.p(0, 3), { y: -76 });
    q.step(1, () => q.shots()[0].outcome === 'post');
    if (wait) {
      Object.assign(q.m.ball, { vx: 0, vy: 0, vz: 0 });
      q.step(wait);
    }
    if (between) q.m.give(q.at(q.p(1, 1), q.W / 2, 60));
    q.shoot(q.p(0, 2));
    q.step(1);
    return q.shots();
  };
  let list = again(false);
  check(list.length === 2 && list[1].reboundOf === list[0].id && list[1].outcome === 'goal', 'a rebound off the post');
  check(again(true)[1].reboundOf === null, 'no rebound once the other side had it');
  check(again(false, 3.5)[1].reboundOf === null, 'no rebound after three seconds');

  // Own goals and balls walked in.
  const walk = (q, p) => {
    q.at(p, p.team ? 40 : q.W - 40, q.H / 2);
    q.m.give(p);
    p.x = p.team ? 8 : q.W - 8;
    p.faceX = p.team ? -1 : 1;
    q.step(0.2);
  };
  // Knocked loose off one of theirs and over his own line.
  const intoOwn = (q, p) => {
    q.park(p, 0);
    Object.assign(q.m.ball, { owner: null, x: q.W - 30, y: q.H / 2, z: 0, vx: 700, vy: 0, vz: 0, lastKicker: p, lastTeam: p.team });
    q.m.phase = 'play';
    q.step(0.3);
  };
  s = scene();
  intoOwn(s, s.p(1, 1));
  goal = s.goals()[0];
  check(goal && goal.ownGoal && goal.side === 0 && goal.slot === 'def' && goal.shotId === null && s.rec.counts.credited.own[1] === 1, 'an own goal: ' + JSON.stringify(goal));
  s = scene();
  s.shoot(s.p(0, 3), { y: -150 });
  s.step(0.1);
  walk(s, s.p(0, 2));
  check(outcome(s) === 'off' && s.goals()[0].shotId === null && !s.goals()[0].ownGoal, 'walked in after a shot: ' + outcome(s));
  s = scene();
  s.shoot(s.p(0, 3), { speed: 340, y: 0 });
  const keeper = s.at(s.p(1, 0), s.W - 25, s.H / 2);
  s.step(3, () => s.m.ball.owner === keeper);
  intoOwn(s, keeper);
  check(outcome(s) === 'save' && s.goals()[0].ownGoal && s.goals()[0].shotId === null, 'caught, then an own goal: ' + outcome(s));
  done('a parry that goes in, rebounds, own goals, balls walked in', was);

  // Fights, cards and who is really off.
  was = bad;
  s = scene({ duration: 150 });
  const fight = (a, d) => {
    s.at(a, 400, 280);
    s.at(d, 440, 280);
    s.m.startFight(a, d);
    s.m.fight.bar = 1;
    s.m.decideFight();
    s.step(3, () => !s.m.fight);
    for (const p of [a, d]) if (p.state !== 'bin') s.park(p, p.num);
  };
  const of = (type) => s.record().events.filter((e) => e.type === type);
  fight(s.p(0, 3), s.p(1, 1));
  fight(s.p(0, 3), s.p(1, 2));
  let cards = of('card');
  let departs = of('depart');
  let fights = of('fight');
  check(fights.length === 2 && fights[0].winnerSide === 0 && fights[0].slot === 'fwdB' && fights[0].foeSlot === 'def', 'two fights listed');
  check(cards.map((e) => e.color).join() === 'yellow,red' && cards[1].fightId === fights[1].id, 'a second yellow is one red card');
  check(departs.map((e) => e.reason).join() === 'fight-loss,fight-loss,second-yellow' && departs[2].slot === 'fwdB' && departs[2].fightId === fights[1].id, 'who left: ' + departs.map((e) => e.reason));
  // The bench of side 1 is full: the loser stays on.
  fight(s.p(0, 2), s.p(1, 3));
  check(of('depart').length === 3 && s.p(1, 3).state !== 'bin' && s.rec.counts.credited.fights[0] === 3, 'a full bench keeps the loser on');
  s.at(s.p(0, 1), 100, 100);
  s.step(90, () => !s.m.players.some((p) => p.state === 'bin'));
  const back = of('return');
  departs = of('depart');
  check(back.length >= 3 && back.length === departs.length && back.every((e) => departs.some((d) => d.id === e.departId && d.slot === e.slot && d.side === e.side)), 'everybody came back');
  s.m.sawHand(Object.assign(s.p(0, 1), { sig: {} }));
  s.m.sawHand(s.p(0, 1));
  cards = of('card').slice(-2);
  departs = of('depart').slice(-1);
  check(cards.map((e) => e.color + ' ' + e.fightId).join() === 'yellow null,red null' && departs[0].reason === 'second-yellow' && departs[0].fightId === null, 'cards outside a fight');
  s.m.injure(s.p(0, 2));
  check(of('depart').pop().reason === 'other', 'an injury is neither');
  check(!s.rec.trouble.length, 'sin bin scene: ' + s.rec.trouble);
  done('double yellow, full bench, cards outside fights, injury, returns', was);

  // Already in the bin when the recorder comes.
  was = bad;
  s = (() => {
    const g = open(9);
    const m = new g.FS.Match({ venue: 'rio', duration: 90 });
    m.bin(m.players[2], 2);
    const rec = g.FS.PlayLog.watch(m, meta(g.FS));
    return { g, m, rec };
  })();
  for (let i = 0; i < 1200; i++) s.m.update(1 / 120);
  let r = s.rec.record('quit');
  valid(r, 'started short');
  check(r.coverage.presence === 'partial' && s.rec.trouble.includes('started-short') && r.setup.sides[0].activeSlots.length === 3 && !r.events.some((e) => e.type === 'return'), 'started short');

  // Golden goal on the very last step of the clock.
  s = scene({ duration: 30, score: [1, 1] });
  s.m.clock = 0.004;
  Object.assign(s.m.ball, { x: s.W - 2, y: s.H / 2, z: 0, vx: 900, vy: 0, vz: 0, lastKicker: s.p(0, 3), lastTeam: 0 });
  s.step(1 / 120);
  r = s.record();
  check(r.events.length === 1 && r.events[0].period === 'golden' && r.events[0].t === 30000 && r.periods.length === 2, 'a goal on the last step: ' + JSON.stringify(r.periods));
  s.step(8, () => s.m.done);
  r = s.record();
  check(r.result.status === 'completed' && r.result.ending === 'golden' && same(r.result.startScore, [1, 1]) && same(r.result.finalScore, [2, 1]), 'won by golden goal');

  // Golden goal time runs on with the clock stopped.
  s = scene({ duration: 30 });
  s.step(32);
  r = s.record();
  check(r.periods.length === 2 && r.periods[1].toMs > 31500 && r.periods[1].toMs <= 32100 && r.result.liveMs === r.periods[1].toMs, 'golden goal time: ' + JSON.stringify(r.periods));

  // A shot in the middle of a special, and Magic Juan's eyes.
  s = scene({ squads: true });
  const oscar = s.p(0, 1);
  oscar.eff.star = 3;
  oscar.sig = { k: 'warp', name: 'ENERGY RUSH' };
  s.shoot(oscar);
  let e = s.shots()[0];
  check(e.flags.special && e.flags.timed && e.move === 'warp', 'a shot marked after it was counted: ' + JSON.stringify(e.flags));
  s = scene({ squads: true, duration: 60 });
  const juan = s.p(0, 3);
  s.at(juan, s.W - 300, s.H / 2);
  s.m.give(juan);
  s.m.startMagic(juan);
  const states = new Set();
  s.step(20, () => {
    if (s.m.magic && !states.has(s.m.magic.phase)) {
      states.add(s.m.magic.phase);
      s.record();
    }
    return !s.m.magic;
  });
  s.step(3);
  e = s.shots()[0];
  check(states.size === 4 && e && e.flags.special && e.move === 'magic' && e.outcome !== 'unknown', 'a magic shot: ' + JSON.stringify(e) + ' ' + [...states]);
  done('started short, golden goal on the last step, golden time, special and magic shots', was);
}

// The endings the matches above may not come to.
function endings() {
  const was = bad;
  let s = scene({ duration: 10, ending: 'draw' });
  s.step(20, () => s.m.done);
  let r = s.record();
  check(r.result.ending === 'draw' && r.result.winner === null && r.periods.length === 1 && r.result.liveMs === 10000, 'a draw: ' + JSON.stringify(r.result));
  s = scene({ duration: 30, ending: 'extra' });
  s.step(60, () => s.m.period === 1 && s.m.phase === 'play');
  s.m.players.forEach(s.park); // a kick-off thaws everybody
  s.shoot(s.p(0, 3));
  // Nobody moves for the rest of it.
  s.step(60, () => {
    if (s.m.phase === 'kickoff') s.m.players.forEach(s.park);
    return s.m.done;
  });
  r = s.record();
  const goal = r.events.find((e) => e.type === 'goal');
  check(r.result.ending === 'extra' && r.periods.map((q) => q.period).join() === 'reg,et1,et2' && goal.period === 'et1' && r.result.liveMs === 42000, 'won in extra time: ' + JSON.stringify([r.periods, r.result]));
  // A shot in the air when the whistle goes.
  s = scene({ duration: 10, ending: 'pens', score: [1, 0] });
  s.m.clock = 0.05;
  s.shoot(s.p(0, 3));
  s.step(20, () => s.m.done);
  r = s.record();
  check(r.result.ending === 'regulation' && r.events.length === 1 && r.events[0].outcome === 'unknown' && r.result.winner === 0, 'cut off by the whistle: ' + JSON.stringify(r.events));
  done('draw, extra time, a shot cut off by the final whistle', was);
}

function refusals() {
  const was = bad;
  const g = open(3);
  const FS = g.FS;
  const fresh = (o) => new FS.Match(Object.assign({ venue: 'rio', duration: 60 }, o));
  const draws = g.draws;
  const ids = [FS.PlayLog.newId(), FS.PlayLog.newId()];
  check(ids.every((id) => /^m-[0-9a-f]{32}$/.test(id)) && ids[0] !== ids[1] && g.draws === draws, 'new ids');
  const no = (m, about, why) => check(FS.PlayLog.watch(m, about || meta(FS)) === null, 'watched: ' + why);
  no(fresh({ practice: {} }), null, 'practice');
  no(fresh({ attract: true }), null, 'the attract match');
  no(Object.assign(fresh(), { net: { side: 0 } }), null, 'online');
  no(Object.assign(fresh(), { room: true }), null, 'a room');
  no(fresh(), meta(FS, null, 'online'), 'mode online');
  no(fresh(), meta(FS, null, 'room'), 'mode room');
  // Between devices: only where the match runs, and only as what it is.
  const by = (authority, mode) => Object.assign(meta(FS, ['unknown', 'unknown'], mode), { authority });
  const net = (side) => Object.assign(fresh({ humans: [0, 1] }), { net: { side, seat: side } });
  no(fresh(), by('host', 'online'), 'a host without a line');
  no(net(1), by('host', 'online'), 'a guest, who only draws it');
  no(net(-1), by('host', 'online'), 'the server as a host');
  no(net(0), by('server', 'room'), 'a host as the server');
  no(Object.assign(net(0), { room: true }), by('server', 'room'), 'a phone in the family room');
  for (const [a, mode] of [['host', 'room'], ['host', 'two'], ['server', 'online'], ['server', 'friendly']]) no(net(a === 'host' ? 0 : -1), by(a, mode), a + ' ' + mode);
  for (const [a, side, mode] of [['host', 0, 'online'], ['host', 0, 'friendly'], ['server', -1, 'room']]) {
    const rec = FS.PlayLog.watch(net(side), by(a, mode));
    check(!!rec, 'not watched: ' + a + ' ' + mode);
    if (rec) valid(rec.record('quit'), a + ' ' + mode);
  }
  no(fresh(), Object.assign(meta(FS), { matchId: 'Jose' }), 'a bad id');
  no(fresh(), Object.assign(meta(FS), { source: 'cpu-sim' }), 'a simulation without its pairing');
  no(fresh(), Object.assign(meta(FS), { controls: ['cpu'] }), 'one control');
  check(FS.PlayLog.watch(fresh()) === null, 'watched: no meta');
  const late = fresh();
  for (let i = 0; i < 600; i++) late.update(1 / 120);
  no(late, null, 'a match already running');
  const counting = fresh();
  for (let i = 0; i < 60; i++) counting.update(1 / 120);
  check(counting.phase === 'kickoff' && !!FS.PlayLog.watch(counting, meta(FS)), 'the countdown may have begun');
  const m = fresh();
  const extra = Object.assign(meta(FS), { name: 'Jose' });
  const rec = FS.PlayLog.watch(m, extra);
  for (let i = 0; i < 2400; i++) m.update(1 / 120);
  rec.stop();
  const then = JSON.stringify(rec.record('interrupted'));
  for (let i = 0; i < 2400; i++) m.update(1 / 120);
  check(JSON.stringify(rec.record('interrupted')) === then && !then.includes('Jose') && !rec.over, 'stop() hears nothing more');
  valid(JSON.parse(then), 'stopped');
  done('refusals, ids, stop()', was);
}

// A recorder that fails inside must leave the match alone and say so.
function broken() {
  const was = bad;
  const out = [];
  for (const listening of [false, true]) {
    const g = open(77);
    const m = crews(g, 0);
    matches++;
    let rec = null;
    if (listening) {
      rec = g.FS.PlayLog.watch(m, meta(g.FS));
      g.FS.PlayLog.point = () => {
        throw new Error('broken on purpose');
      };
    }
    K.play(m);
    out.push([g.draws, dump(m)]);
    if (!listening) continue;
    const r = rec.record('quit');
    valid(r, 'broken');
    check(rec.trouble.includes('hook-error') && r.coverage.shots === 'partial' && r.coverage.cards === 'complete' && !r.events.some((e) => e.type === 'shot'), 'a failing hook: ' + rec.trouble + ' ' + JSON.stringify(r.coverage));
  }
  check(same(out[0], out[1]), 'a failing hook changed the match');
  done('a hook that throws leaves the match as it was', was);
}

const started = Date.now();
let was = bad;
for (let i = 0; i < 4; i++) pair('crews ' + RULES[i], (g) => crews(g, i), 100 + i);
done('crews, all four rulesets', was);
was = bad;
for (let i = 0; i < 4; i++) pair('drafted ' + RULES[i], (g) => drafted(g, i), 210 + i);
done('drafted squads with specials, all four rulesets', was);
was = bad;
for (let i = 0; i < 4; i++) pair('rookie career ' + i, (g) => career(g, i), 300 + i);
done('rookie career plans with every listener on', was);
scenes();
endings();
refusals();
broken();

was = bad;
const needed = [/^kickoff/, /^play/, / intro /, / duel /, / outro /, /^goal/, /^replay/, /^break.* ht /, /^break.* extra /, /^break.* half /, /^break.* pens /, /^kickoff.* pens$/, /^play.* pens$/, /^miss.* pens$/, /^goal.* pens$/, /^fulltime/];
for (const q of needed) check([...phases].some((p) => q.test(p)), 'no match was left during ' + q);
for (const k of ['goal', 'save', 'block', 'off']) check(seen.outcomes[k] > 0, 'no shot ended in ' + k);
done('quit in every phase of real matches', was);

console.log('');
console.log('  ' + matches + ' matches and ' + validated + ' records validated in ' + ((Date.now() - started) / 1000).toFixed(1) + ' s');
console.log('  events ' + JSON.stringify(seen.types) + ', shot outcomes ' + JSON.stringify(seen.outcomes));
console.log('  ' + seen.rebounds + ' rebounds, ' + seen.deflected + ' deflected, ' + outside + ' shots out of play, departures ' + JSON.stringify(seen.departs) + ', endings ' + JSON.stringify(seen.endings));
console.log('  special moves seen: ' + [...seen.moves].sort().join(' '));
console.log('  update() for the 12 matches: ' + cost[0].toFixed(0) + ' ms without, ' + cost[1].toFixed(0) + ' ms with (' + ((cost[1] - cost[0]) / 12).toFixed(1) + ' ms a match, ' + (steps / 12).toFixed(0) + ' steps each)');
console.log(bad ? 'FAILED (' + bad + ')' : 'OK');
process.exit(bad ? 1 : 0);
