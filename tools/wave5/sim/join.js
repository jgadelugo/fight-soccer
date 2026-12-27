'use strict';
// Wave 5B: puts the files of two or more builds into one for the dashboard, and says how many pairs match.
//   node tools/wave5/sim/join.js A.json B.json --out FILE
// Refuses two builds under one name: it would compare a mixture. Exit: 0 written, 2 refused.
const fs = require('fs');
const path = require('path');
const C = require('../contract.js');
const input = require('../input/input.js');
const metrics = require('../metrics/metrics.js');
const builds = require('./builds.js');

function stop(why) {
  console.error(why);
  process.exit(2);
}

const argv = process.argv.slice(2);
const at = argv.indexOf('--out');
const out = at < 0 ? null : argv[at + 1];
const names = at < 0 ? argv : argv.slice(0, at).concat(argv.slice(at + 2));
if (!out || out.startsWith('--') || names.length < 2 || names.some((n) => n.startsWith('--'))) stop('How: node tools/wave5/sim/join.js A.json B.json --out FILE');

const files = names.map((n) => {
  const file = builds.target(n); // a bare name is where run.js put it
  const use = path.basename(n) === n && fs.existsSync(n) ? path.resolve(n) : file;
  if (!fs.existsSync(use)) stop('No file ' + use);
  return { file: use, name: path.basename(use), text: fs.readFileSync(use, 'utf8'), note: builds.note(use) };
});

const notes = {};
const held = new Map(); // build -> the first file that had it
for (const f of files) {
  const got = input.importFiles([f]);
  const errors = got.diagnostics.filter((d) => d.severity === 'error');
  if (errors.length) stop(f.name + ' has records the importer refuses: ' + errors[0].path + ' ' + errors[0].message);
  for (const build of new Set(got.matches.map((m) => m.build))) {
    const mine = f.note[build];
    if (held.has(build)) {
      const theirs = notes[build];
      if (!mine || !theirs || mine.game !== theirs.game) {
        stop('Build ' + build + ' is in ' + held.get(build) + ' and in ' + f.name + (mine && theirs ? ' with different game code.' : ', and nothing shows it is the same game code (no .build.json).') + ' Run one of them again with another --build.');
      }
    } else {
      held.set(build, f.name);
      if (mine) notes[build] = mine;
    }
  }
}

const all = input.importFiles(files);
if (all.counts.conflicts) stop('The same match is told two ways in these files, so they are not one build. Nothing written.');
const target = builds.target(out);
if (files.some((f) => f.file === target)) stop('--out is one of the files to read.');
builds.write(target, all.matches, notes);

const ids = [...new Set(all.matches.map((m) => m.build))].sort();
console.log('written: ' + target + ', ' + all.matches.length + ' matches, ' + (ids.length) + ' build(s): ' + ids.map((b) => b + ' ' + all.matches.filter((m) => m.build === b).length).join(', '));
if (ids.length < 2) console.log('One build only: there is nothing to compare.');
// Two matches say the same when all but their build and id does.
const bare = (m) => C.canonical(Object.assign({}, m, { build: 'x', matchId: 'x' }));
for (let i = 0; i < ids.length; i++) {
  for (let j = i + 1; j < ids.length; j++) {
    const [a, b] = [ids[i], ids[j]];
    const c = metrics.compare(all.matches, {}, { a, b });
    const sum = (f) => c.strata.reduce((n, s) => n + f(s), 0);
    console.log(a + ' against ' + b + ': ' + sum((s) => s.matched.units) + ' pairs match (' + sum((s) => s.matched.a) + ' matches each), unmatched ' + sum((s) => s.unmatched.a.length) + ' and ' + sum((s) => s.unmatched.b.length));
    if (notes[a] && notes[b] && notes[a].game === notes[b].game) console.log('  The game code is the same under both names, so any difference is a fault.');
    if (notes[a] && notes[b] && (notes[a].step !== notes[b].step || notes[a].bench !== notes[b].bench)) console.log('  Careful: they were not measured the same way (bench or steps a second).');
    const keys = new Map(all.matches.filter((m) => m.build === a && m.pairing).map((m) => [m.pairing.pairKey + m.pairing.sides, bare(m)]));
    const both = all.matches.filter((m) => m.build === b && m.pairing && keys.has(m.pairing.pairKey + m.pairing.sides));
    if (both.length) {
      const same = both.filter((m) => bare(m) === keys.get(m.pairing.pairKey + m.pairing.sides)).length;
      console.log('  ' + same + ' of ' + both.length + ' matched matches are the same record' + (same === both.length ? ': no difference at all.' : '.'));
    }
  }
}
