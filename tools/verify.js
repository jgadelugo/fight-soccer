'use strict';
// Every check there is, in one go. The ones that measure real time or drive a browser run
// first and alone: beside simulations they fail for want of a processor, not for a fault.
//   node tools/verify.js                 all of them
//   node tools/verify.js alone           only the ones that need the computer to themselves
//   node tools/verify.js together        only the others
//   node tools/verify.js crew movecheck  only those with one of these words in their name
//   JOBS=8 node ...                      how many at once, of the others (left out: 12 at most)
// A tools/*check.js that is in no list below fails the run, so a new one cannot be forgotten.
// Some need the repository's history, git and tar, and Chrome or Edge. Development only.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { VEN, GAME } = require('./venezuela-verify.js');

const TIMED = ['roomcheck', 'lagcheck', 'netcheck', 'venezuela-joincheck', 'w4d-upgradecheck'];
const SLOW = ['venezuela-smoke']; // whole trips in a browser at the speed of a person: long, but light
const parts = (file, names) => names.map((n) => [file, n]);
const WAVE4 = [
  ['w4kitcheck'], ['w4enginecheck'], ['w4powercheck'], ['w4campaigncheck'], // balance
  ['compat-history'], ['compat-history-damage'], ['compat-history-newer'], ['compat-recovery'], ['compat-recovery-panel'], // saves
  ['compat-togethercheck'], ['compat-oldercheck'], ['compat-progress-cases'], ['compat-progress-size'], ['compat-progress'],
  ['faircheck'], ['peercheck'], ['liveagreecheck'], ['liveviewcheck'], ['peermovecheck'], ['roomfaircheck'], ['friendlycheck'], ['crewhooks'], // among friends
  ['wave4a-preview', 'check'], ['w4d-upgradecheck'], ['w4d-gameplaystarcheck'],
];
const BROWSER = parts('compat-browsercheck', ['eras', 'stop', 'copy', 'demo', 'start', 'back', 'full', 'tabs']);
const LIVEPAIRS = ['rookies', 'classics', 'mixed', 'mixedback', 'level', 'uneven', 'mirror', 'twins', 'captains', 'powers', 'duos'];
const LIVE = parts('livecheck', ['pairs', 'changes', 'refused', 'lines', 'usual']).concat(
  ['crossing', 'made'].flatMap((p) => [['livecheck', p, 'host'], ['livecheck', p, 'guest']]),
  [['livematchcheck', 'rules']],
  [LIVEPAIRS.slice(0, 4), LIVEPAIRS.slice(4, 8), LIVEPAIRS.slice(8)].flatMap((q) => [['livematchcheck'].concat(q), ['livematchcheck'].concat(q.map((n) => 'screens:' + n))])
);
// Two real browsers each, at the speed of a person: long, but light.
const LIVEWEB = [
  ...LIVEPAIRS.map((n) => ['pairs', n]),
  ['whole'], ['changes'], ['refused'], ['lines'],
].map((q) => ['live-browsercheck'].concat(q));
// The new player graphics (js/graphics.js). In a browser: alone.
const GRAPHICS = [['graphicscheck'], ['graphicsfaultcheck'], ['comic/framecheck'], ['stillscheck']];
const COMIC = [['comic/posecheck'], ['comic/matchcheck']];
const all = VEN.concat(GAME, WAVE4, LIVE);
const ALONE = all.filter(([f]) => TIMED.includes(f)).concat(BROWSER, GRAPHICS, [['wave5/verify']]); // analytics: three browsers at a time
const TRIPS = all.filter(([f]) => SLOW.includes(f)).concat(LIVEWEB);
const TOGETHER = all.filter(([f]) => !TIMED.includes(f) && !SLOW.includes(f)).concat([['wave4-playtest', 'check']], COMIC);

const words = process.argv.slice(2);
const pick = (list, name) => (!words.length || words[0] === name ? list : ['alone', 'together'].includes(words[0]) ? [] : list.filter((j) => words.some((w) => j.join(' ').includes(w))));
const alone = pick(ALONE, 'alone');
const trips = pick(TRIPS, 'alone');
const together = pick(TOGETHER, 'together');
const known = new Set(ALONE.concat(TRIPS, TOGETHER).map(([f]) => f));
const missed = fs.readdirSync(__dirname).filter((f) => /check\.js$/.test(f) && !known.has(f.slice(0, -3)));
const LONG = 25 * 60 * 1000; // a check that takes this long is stuck, and says so
const failed = [];
const t0 = Date.now();

function run(job) {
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
      console.log((good ? 'ok   ' : 'FAIL ') + job.join(' ').padEnd(40) + String(Math.round((Date.now() - at) / 1000)).padStart(4) + 's  ' + out.trim().split('\n').pop().slice(0, 100));
      if (!good) failed.push([job.join(' '), out]);
      go();
    });
  });
}
async function lanes(list, n) {
  const queue = list.slice();
  const lane = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await run(job);
  };
  await Promise.all(Array.from({ length: n }, lane));
}
(async () => {
  await lanes(alone, 1);
  await lanes(trips, 3);
  await lanes(together, Number(process.env.JOBS) || Math.max(2, Math.min(12, Math.floor(os.cpus().length / 2))));
  for (const [name, out] of failed) console.log('\n=== ' + name + '\n' + out.trim().split('\n').slice(-25).join('\n'));
  for (const f of missed) console.log('\nin no list: tools/' + f);
  const n = alone.length + trips.length + together.length;
  console.log('\n' + (n - failed.length) + ' of ' + n + ' passed in ' + Math.round((Date.now() - t0) / 1000) + 's');
  process.exitCode = failed.length || missed.length || !n ? 1 : 0;
})();
