'use strict';
// Every check of Wave 5, 5A and 5B, all at once: they do not depend on each other.
//   node tools/wave5/verify.js [folder]     folder: pictures of the browser part go there
// The browser part is three headless browsers at a time. It is skipped without Chrome.
const { spawn } = require('child_process');
const path = require('path');

const JOBS = [
  ['5A: format, sums, report', 'check.js'],
  ['the recorder', 'capture/check.js'],
  ['the store', 'store/check.js'],
  ['CPU matches', 'sim/check.js'],
  ['the game in a browser', 'playcheck.js', process.argv[2] || '-'],
];
const t0 = Date.now();
const secs = (t) => Math.round((Date.now() - t) / 1000) + ' s';
let bad = 0;

const run = ([name, file, ...args]) =>
  new Promise((go) => {
    const at = Date.now();
    let out = '';
    const p = spawn(process.execPath, [path.join(__dirname, file), ...args], { cwd: path.join(__dirname, '..', '..') });
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => {
      if (code !== 0) bad++;
      console.log((code === 0 ? 'ok    ' : 'FAIL  ') + name + ', ' + secs(at));
      // A check left out is said out loud, a failed one shown whole.
      for (const line of code === 0 ? out.split('\n').filter((l) => /skipped/i.test(l)) : out.trim().split('\n')) console.log('      ' + line.trimEnd());
      go();
    });
  });

Promise.all(JOBS.map(run)).then(() => {
  console.log(bad ? 'wave5 verify: ' + bad + ' of ' + JOBS.length + ' FAILED, ' + secs(t0) : 'wave5 verify: all ' + JOBS.length + ' passed, ' + secs(t0));
  process.exitCode = bad ? 1 : 0;
});
