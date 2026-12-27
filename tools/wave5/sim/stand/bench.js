'use strict';
// A stand-in for the balance bench, for check.js: no game, a match made up from its seed. It takes
// the same calls as tools/w4kit.js. A file 'strength' in the game folder (FS_ROOT) changes how often
// side 0 of the made-up game scores, so that two folders can differ.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const seeded = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

function strength() {
  try {
    return Number(fs.readFileSync(path.join(process.env.FS_ROOT || '.', 'strength'), 'utf8'));
  } catch (e) {
    return 0;
  }
}

function open() {
  const stars = ['dibu', 'loco', 'bala', 'oscar', 'pulga', 'kyky', 'bicho', 'rainha'];
  const FS = { Match: { ET: { part: 0.4 } }, STARS: stars.map((id) => ({ id })), squadsOk: () => true };
  const w = { FS };
  w.window = w;
  vm.createContext(w);
  return { w, FS };
}

function match(g, q) {
  const dice = seeded(q.seed);
  const o = q.options;
  const m = {
    duration: o.duration, clock: o.duration, ending: o.ending, venueKey: o.venue, diffKey: o.difficulty,
    score: [0, 0], period: 0, golden: false, pens: null, done: false, winner: -1, credit() {},
  };
  const side = () => ({ goals: 0, own: 0, shots: 0, saves: 0, fightsWon: 0, yellow: 0, red: 0 });
  const team = [side(), side()];
  const names = { shot: 'shots', save: 'saves', fight: 'fightsWon' };
  const real = m.credit;
  m.credit = function (p, what, info) {
    if (!m.pens) {
      const s = team[p.team];
      if (names[what]) s[names[what]]++;
      else if (what === 'goal') s[info.own ? 'own' : 'goals']++;
      else if (what === 'card') {
        s.yellow++;
        if (info && info.red) s.red++;
      }
    }
    return real.apply(this, arguments);
  };
  if (q.setup) q.setup(m, g);
  const man = (t) => ({ team: t, slot: 'fwdA' });
  const stretch = (seconds) => {
    for (let at = 0; at < 6; at++) {
      m.clock = seconds * (1 - (at + 0.5) / 6);
      const t = dice() < 0.5 ? 0 : 1;
      m.credit(man(t), 'shot', {});
      const r = dice();
      const odds = 0.12 + (t === 0 ? strength() : 0);
      if (r < odds) {
        const own = dice() < 0.15;
        m.score[t]++;
        m.credit(man(own ? 1 - t : t), 'goal', { team: t, own });
      } else if (r < 0.6) m.credit(man(1 - t), 'save');
      else if (r > 0.95) {
        m.credit(man(t), 'fight');
        m.credit(man(t), 'card', { red: r > 0.98 });
      }
    }
    m.clock = 0;
  };
  stretch(m.duration);
  if (m.score[0] === m.score[1] && m.ending === 'extra') {
    for (m.period = 1; m.period <= 2; m.period++) stretch((m.duration * 0.4) / 2);
    m.period = 2;
  }
  if (m.score[0] === m.score[1] && m.ending !== 'draw') {
    const n = dice() < 0.5 ? [3, 2] : [2, 3];
    m.pens = { n, m: [[1, 1, 1], [1, 1, 1]] };
  }
  const decider = m.pens ? m.pens.n : m.score;
  m.winner = decider[0] === decider[1] ? -1 : decider[0] > decider[1] ? 0 : 1;
  m.done = true;
  return {
    seed: q.seed, won: m.winner === 0 ? 1 : m.winner === 1 ? 0 : 0.5, score: m.score.slice(),
    pens: m.pens ? { n: m.pens.n.slice(), of: [3, 3] } : null, secs: Math.round(m.duration), team, stuck: 0, nan: 0,
  };
}

module.exports = { open, match };
