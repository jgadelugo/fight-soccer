'use strict';
// The whole balance suite, to run again after any change to how the game plays.
// How it measures: docs/legends/wave-4a-method.md
//   node tools/balance.js                 the checks: is anything out of bounds? (about a minute)
//   node tools/balance.js report          the checks, then every table into a folder in the temp folder
//   node tools/balance.js report --against <another checkout>     the same tables for it, on the same seeds
//   --out <folder>    --only powers,engine,campaign    --seeds hold
// One table at a time, 4 threads at low priority (W4_THREADS). Exit 1 when a check fails.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const B = require('./w4kit.js');

// Every table: [tool, part, matches or seeds]. The tools say what each number counts.
const PARTS = {
  engine: ['levels', 'ladder', 'shots', 'finishing', 'pens', 'exploits'],
  powers: ['stars', 'versus', 'moves', 'legends', 'keepers', 'tackle'],
  campaign: ['cities', 'plans', 'weakness', 'salsa', 'final', 'venezuela', 'titles', 'bike', 'pace'],
};
// These read the careers another table has just played, instead of playing them again.
const FROM = { plans: 'cities', titles: 'cities' };
const CHECKS = ['w4kitcheck', 'w4enginecheck', 'w4powercheck', 'w4campaigncheck'];

const o = B.args();
const root = path.join(__dirname, '..');
const only = typeof o.only === 'string' ? o.only.split(',') : Object.keys(PARTS);

function run(file, args, env) {
  const t0 = Date.now();
  return new Promise((done) => {
    let out = '';
    const p = spawn(process.execPath, [path.join(__dirname, file + '.js')].concat(args), { cwd: root, env: Object.assign({}, process.env, env) });
    try {
      os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
    } catch (e) { /* not allowed here: fine */ }
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => done({ code, out, secs: Math.round((Date.now() - t0) / 1000) }));
  });
}

async function main() {
  let bad = 0;
  const lanes = CHECKS.slice();
  const lane = async () => {
    for (let f = lanes.shift(); f; f = lanes.shift()) {
      const r = await run(f, []);
      if (r.code) bad++;
      console.log((r.code ? 'FAIL ' : 'ok   ') + f.padEnd(18) + String(r.secs).padStart(4) + ' s  ' + (r.code ? '\n' + r.out.trim().split('\n').filter((l) => /FAIL|Error/.test(l)).join('\n') : r.out.trim().split('\n').pop()));
    }
  };
  await Promise.all(CHECKS.map(lane)); // one thread each, all at once
  if (o._[0] !== 'report') return bad;

  const out = typeof o.out === 'string' ? path.resolve(o.out) : path.join(os.tmpdir(), 'fight-soccer-balance');
  const sides = [['now', {}]];
  if (typeof o.against === 'string') sides.push(['before', { FS_ROOT: path.resolve(o.against) }]);
  for (const [name, env] of sides) {
    const dir = path.join(out, name);
    fs.mkdirSync(dir, { recursive: true });
    for (const area of only) {
      for (const part of PARTS[area] || []) {
        const file = path.join(dir, area + '-' + part);
        const played = FROM[part] && path.join(dir, area + '-' + FROM[part] + '.json');
        const extra = played ? ['--from', played] : ['--json', file + '.json'].concat(o.seeds ? ['--seeds', String(o.seeds)] : []);
        const r = await run('w4' + area, [part].concat(extra), env);
        fs.writeFileSync(file + '.txt', r.out);
        if (r.code) bad++;
        console.log((r.code ? 'FAIL ' : 'ok   ') + (name + ' ' + area + ' ' + part).padEnd(30) + String(r.secs).padStart(4) + ' s  ' + file + '.txt');
      }
    }
  }
  return bad;
}
main().then((bad) => {
  console.log(bad ? 'FAILED (' + bad + ')' : 'OK');
  process.exitCode = bad ? 1 : 0;
});
