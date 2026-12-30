'use strict';
// Runs the Venezuela checks and the game's own, many at a time, the slow ones first.
//   node tools/venezuela-verify.js            all of them
//   node tools/venezuela-verify.js ven        only Venezuela's
//   node tools/venezuela-verify.js game       only the game's own
//   JOBS=8 node ...                           how many at once (left out: up to 14)
// Development only.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

// The parts of the rules check stand on their own, too. Together they are all of it.
const RULES = ['survive', 'distinct', 'leak', 'neutral', 'words', 'rookie', 'facts', 'salto', 'towns', 'viento', 'foto', 'pase', 'cabina', 'rayo', 'patio'].map((n) => ['venezuela-rulescheck', n]);
const VEN = [['venezuela-joincheck'], ['venezuela-smoke', 'keys'], ['venezuela-smoke', 'touch'], ['venezuela-smoke', 'saves'], ['venezuela-check', 'career'], ...RULES, ['venezuela-viewcheck'], ['venezuela-check', 'state'], ['venezuela-check', 'words']];
// The long one, in eighths: the same moves and matches as in one go.
const MOVES = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ['movematchcheck', '8', i + '/8']);
// Every part has a server of its own.
const ROOM = [['match'], ['load'], ['program'], ['web', 'room alone', 'places', 'games'], ['lists', 'small parts', 'hostile sockets', 'crowd', 'cloud', 'codes']].map((q) => ['roomcheck'].concat(q));
const GAME = ['careercheck', 'rookiekeepercheck'].map((n) => [n]).concat(ROOM, MOVES, ['citycheck', 'tacticcheck', 'tacticroadcheck', 'tourcheck', 'tourroadcheck', 'tourviewcheck', 'rivaltalkcheck', 'rookierostercheck', 'rookieslotcheck', 'legendcheck', 'movecheck', 'itemcheck', 'powercheck', 'collectioncheck', 'chemmatchcheck', 'laddercheck', 'buenosaires-check', 'careermatchcheck', 'paris-check', 'legend21check', 'passportcheck', 'roadcheck', 'paris-viewcheck', 'careersavecheck', 'poweralbumcheck', 'legenddraftcheck', 'lagcheck', 'shotcheck', 'starcheck', 'seatcheck', 'powerviewcheck', 'forgecheck', 'workshopcheck', 'familycheck', 'draftcheck', 'chemviewcheck', 'specialcheck', 'practicecheck', 'cardcheck', 'careershowcheck', 'personacheck', 'titlecheck', 'titleviewcheck', 'rookiecreatorcheck', 'tallycheck', 'rookieroadcheck', 'paris-matchcheck', 'paris-rulescheck', 'passportroadcheck', 'rookiecareercheck', 'paris-chemcheck',
  'powersavecheck', 'growthcheck', 'rookiegrowthcheck', 'rivalcheck', 'scoutcheck', 'passportviewcheck', 'legacyviewcheck', 'careerviewcheck', 'pitchcheck', 'smoke', 'buenosaires-viewcheck', 'buenosaires-rulescheck', 'buenosaires-matchcheck', 'paris-castcheck', 'chemistrycheck', 'chaptercheck', 'tripcheck', 'crewcheck', 'crewcodecheck', 'crewmatchcheck', 'crewviewcheck', 'savecheck', 'replaycheck', 'passcheck', 'keepercheck', 'runcheck', 'endcheck', 'netcheck'].map((n) => [n]));
module.exports = { VEN, GAME };
if (require.main !== module) return; // tools/verify.js only wants the lists
const what = process.argv[2] || '';
const list = (what === 'game' ? [] : VEN).concat(what === 'ven' ? [] : GAME).filter(([f]) => fs.existsSync(path.join(__dirname, f + '.js')));
const jobs = Number(process.env.JOBS) || Math.max(2, Math.min(14, Math.floor(os.cpus().length / 2)));
const queue = list.slice();
const failed = [];
const t0 = Date.now();
const last = (s) => s.trim().split('\n').pop().slice(0, 110);

function next() {
  const job = queue.shift();
  if (!job) return Promise.resolve();
  const [file, ...args] = job;
  const at = Date.now();
  return new Promise((go) => {
    let out = '';
    const p = spawn(process.execPath, [path.join(__dirname, file + '.js')].concat(args), { cwd: path.join(__dirname, '..') });
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => {
      const name = job.join(' ');
      console.log((code ? 'FAIL ' : 'ok   ') + name.padEnd(28) + String(Math.round((Date.now() - at) / 1000)).padStart(4) + 's  ' + last(out));
      if (code) failed.push([name, out]);
      go();
    });
  }).then(next);
}
Promise.all(Array.from({ length: jobs }, next)).then(() => {
  for (const [name, out] of failed) console.log('\n=== ' + name + '\n' + out.trim().split('\n').slice(-25).join('\n'));
  console.log('\n' + (list.length - failed.length) + ' of ' + list.length + ' passed in ' + Math.round((Date.now() - t0) / 1000) + 's');
  process.exitCode = failed.length ? 1 : 0;
});
