'use strict';
// Every check of Wave 5, 5A, 5B and sharing. The match server's goes first and alone, a few seconds:
// it measures time. The others run all at once: they do not depend on each other.
//   node tools/wave5/verify.js [folder]     folder: pictures of the browser part go there
// The browser parts are three headless browsers at a time each, one part after the other.
// They are skipped without Chrome.
const { spawn } = require('child_process');
const path = require('path');

const FIRST = ['the match server', '../../playdata-server/check.js'];
const JOBS = [
  ['5A: format, sums, report', 'check.js'],
  ['the recorder', 'capture/check.js'],
  ['the store', 'store/check.js'],
  ['the family room', 'online/check.js'],
  ['CPU matches', 'sim/check.js'],
  ['the sender', 'share/check.js'],
  ['the dashboard and its door', 'central/check.js'],
];
// Six browsers at once would slow each other down until something runs out of time.
const BROWSER = [
  ['the game in a browser', 'playcheck.js', process.argv[2] || '-'],
  ['from the game to the dashboard', 'sharecheck.js', process.argv[2] || '-'],
  ['matches between devices', 'onlinecheck.js', process.argv[2] || '-'],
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

const inTurn = () => BROWSER.reduce((before, job) => before.then(() => run(job)), Promise.resolve());
run(FIRST).then(() => Promise.all(JOBS.map(run).concat(inTurn()))).then(() => {
  const all = 1 + JOBS.length + BROWSER.length;
  console.log(bad ? 'wave5 verify: ' + bad + ' of ' + all + ' FAILED, ' + secs(t0) : 'wave5 verify: all ' + all + ' passed, ' + secs(t0));
  process.exitCode = bad ? 1 : 0;
});
