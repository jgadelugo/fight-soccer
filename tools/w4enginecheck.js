'use strict';
// Wave 4A, the engine: seeded checks that the game still plays as it should, and that
// what was fixed stays fixed. Real matches; the bounds are wide, so only a real change
// breaks one. The numbers behind them: node tools/w4engine.js
//   node tools/w4enginecheck.js
// FS_ROOT=folder checks another checkout: the chip checks fail on the game before the fix.
const path = require('path');
const B = require('./w4kit.js');
const { LEVELS } = require('./w4engine.js');

const RUNNER = path.join(__dirname, 'w4engine.js');
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const pc = (v) => Math.round(v * 100) + '%';

const jobs = [];
const groups = {};
function ask(name, n, job) {
  groups[name] = [jobs.length, n];
  for (const seed of B.seeds('tune', n)) jobs.push(Object.assign({ seed }, job));
}
const SHOTS = {
  'chip keeper out 150': 80, 'chip keeper out 250': 60, 'set shot 340': 40, 'cutback, full shot': 40, 'square across the box': 40,
  'walk it in': 60, 'roulette at him': 40, 'run, shoot at 150': 40, 'tight shot': 40,
};
for (const d of LEVELS) {
  ask('mirror ' + d, 16, { kind: 'match', you: d, foe: d });
  ask('normal v ' + d, 16, { kind: 'match', style: 'normal', foe: d });
}
for (const d of ['normal', 'hard']) for (const name of Object.keys(SHOTS)) ask(d + ' ' + name, SHOTS[name], { kind: 'finish', level: d, name });
for (const d of LEVELS) ask('pens ' + d, 60, { kind: 'shootout', level: d, name: 'full shot from 340' });

B.pool(RUNNER, jobs).then((got) => {
  const of = (name) => got.slice(groups[name][0], groups[name][0] + groups[name][1]);
  const share = (name, key) => {
    let k = 0;
    let n = 0;
    for (const f of of(name)) if (f[key]) (k += f[key][0]), (n += f[key][1]);
    return { v: n ? k / n : 0, n };
  };
  const a = (name, key) => share(name, key).v;

  console.log('computer against computer:');
  const GOALS = { beginner: [0.4, 2.2], easy: [1.5, 3.6], normal: [2.1, 4.4], hard: [1.2, 3.1] };
  for (const d of LEVELS) {
    const m = 'mirror ' + d;
    const g = a(m, 'goals a match');
    check(g > GOALS[d][0] && g < GOALS[d][1], d.padEnd(9) + 'goals a match ' + g.toFixed(2));
    check(a(m, 'never finished') === 0 && a(m, 'not a number') === 0 && a(m, 'margin 6 or more') === 0, d.padEnd(9) + 'every match ends, nothing is broken, nobody wins by six');
  }
  console.log('the levels are in order, a normal side against each:');
  const lead = LEVELS.map((d) => a('normal v ' + d, 'goals by team 0') - a('normal v ' + d, 'goals by team 1'));
  check(lead.every((v, i) => !i || lead[i - 1] - v > 0.4), 'goals ahead: ' + LEVELS.map((d, i) => d + ' ' + lead[i].toFixed(2)).join(', '));

  console.log('one against the keeper:');
  for (const d of ['normal', 'hard']) {
    const s = (name) => a(d + ' ' + name, name);
    const fooled = ['chip keeper out 150', 'chip keeper out 250'].map((name) => share(d + ' ' + name, name + ', fooled and still saved'));
    check(fooled.every((q) => q.n > 8 && q.v === 0), d.padEnd(9) + 'a chip that fooled him is never saved: ' + fooled.map((q) => pc(q.v) + ' of ' + q.n).join(', '));
    check(s('chip keeper out 150') > 0.1 && s('chip keeper out 250') > 0.1, d.padEnd(9) + 'chips go in: from 150 ' + pc(s('chip keeper out 150')) + ', from 250 ' + pc(s('chip keeper out 250')));
    const live = ['set shot 340', 'cutback, full shot', 'square across the box'];
    check(live.every((x) => s(x) > 0.2 && s(x) < 0.95), d.padEnd(9) + 'no way in is dead or sure: ' + live.map((x) => x + ' ' + pc(s(x))).join(', '));
    const shut = ['walk it in', 'roulette at him', 'run, shoot at 150', 'tight shot'];
    check(shut.every((x) => s(x) < 0.12), d.padEnd(9) + 'the keeper still takes it off your feet: ' + shut.map((x) => x + ' ' + pc(s(x))).join(', '));
  }

  console.log('shootouts:');
  const you = LEVELS.map((d) => a('pens ' + d, 'full shot from 340'));
  check(you.every((v, i) => (!i || you[i - 1] > v) && v > 0.3 && v < 0.98), 'a person from 340: ' + LEVELS.map((d, i) => d + ' ' + pc(you[i])).join(', '));
  const cpu = LEVELS.map((d) => a('pens ' + d, "computer's runs at a person's keeper"));
  check(cpu[0] < cpu[1] && cpu[1] < cpu[2] && cpu[1] < cpu[3] && cpu.every((v) => v > 0.1 && v < 0.8), 'the computer:      ' + LEVELS.map((d, i) => d + ' ' + pc(cpu[i])).join(', '));

  console.log(bad ? 'FAILED (' + bad + ')' : 'OK');
  process.exit(bad ? 1 : 0);
});
