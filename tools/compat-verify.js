'use strict';
// Every check that saves last, a few at a time. docs/legends/wave-4b-compatibility.md
//   node tools/compat-verify.js              all of them
//   node tools/compat-verify.js headless     without a browser
//   node tools/compat-verify.js browser      only in headless Chrome, with empty profiles
//   JOBS=4 node ...                          how many at once
// Every check of the game: node tools/venezuela-verify.js. Development only.
const { spawn } = require('child_process');
const os = require('os');
const path = require('path');

// The last one runs three at once itself.
const HEADLESS = [['compat-history'], ['compat-history-damage'], ['compat-history-newer'], ['compat-recovery'], ['compat-recovery-panel'], ['compat-togethercheck'], ['compat-oldercheck'], ['compat-progress-cases'], ['compat-progress-size'], ['compat-progress']];
const BROWSER = ['eras', 'stop', 'copy', 'demo', 'start', 'back', 'full', 'tabs'].map((part) => ['compat-browsercheck', part]);
const what = process.argv[2] || '';
const list = (what === 'browser' ? [] : HEADLESS).concat(what === 'headless' ? [] : BROWSER);
const jobs = Number(process.env.JOBS) || Math.max(2, Math.min(6, Math.floor(os.cpus().length / 4)));
const LONG = 10 * 60 * 1000; // a check that takes this long is stuck, and says so
const queue = list.slice();
const failed = [];
const t0 = Date.now();

function next() {
  const job = queue.shift();
  if (!job) return Promise.resolve();
  const [file, ...args] = job;
  const at = Date.now();
  return new Promise((go) => {
    let out = '';
    const p = spawn(process.execPath, [path.join(__dirname, file + '.js')].concat(args), { cwd: path.join(__dirname, '..') });
    const stuck = setTimeout(() => {
      out += '\nstopped: it took too long';
      p.kill();
    }, LONG);
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => {
      clearTimeout(stuck);
      const good = code === 0 && !/^\s*FAIL/m.test(out);
      const n = (out.match(/^\s*ok\b/gm) || []).length;
      console.log((good ? 'ok   ' : 'FAIL ') + job.join(' ').padEnd(30) + String(Math.round((Date.now() - at) / 1000)).padStart(4) + 's  ' + n + ' ok');
      if (!good) failed.push([job.join(' '), out]);
      go();
    });
  }).then(next);
}
Promise.all(Array.from({ length: jobs }, next)).then(() => {
  for (const [name, out] of failed) console.log('\n=== ' + name + '\n' + out.trim().split('\n').slice(-25).join('\n'));
  console.log('\n' + (list.length - failed.length) + ' of ' + list.length + ' passed in ' + Math.round((Date.now() - t0) / 1000) + 's');
  process.exitCode = failed.length ? 1 : 0;
});
