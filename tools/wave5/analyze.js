'use strict';
// Wave 5A: reads analytics files and prints the results as JSON. Reads only the files it is given, sends nothing.
//   node tools/wave5/analyze.js tools/wave5/example.json
//   node tools/wave5/analyze.js --fixture paired-builds --compare syn-a,syn-b
//   node tools/wave5/analyze.js mine.json --build syn-a --build syn-b --status completed
// Filters may be repeated: --source --build --mode --ruleset --difficulty --control --venue --status --scenario --match
// Exit code: 0 all well, 1 something was refused or in conflict (the rest is still analyzed), 2 not a usable command.
const fs = require('fs');
const path = require('path');
const C = require('./contract.js');
const input = require('./input/input.js');
const fixtures = require('./fixtures/fixtures.js');
const metrics = require('./metrics/metrics.js');

const FLAGS = { source: 'sources', build: 'builds', mode: 'modes', ruleset: 'rulesets', difficulty: 'difficulties', control: 'controls', venue: 'venues', status: 'statuses', scenario: 'scenarios', match: 'matchIds' };

// The whole result for some files: the same calls in the same order as the page.
function run(files, filter, pair) {
  const got = input.importFiles(files);
  return {
    format: 'fight-soccer-analytics-result',
    resultVersion: C.RESULT_VERSION,
    files: files.map((f) => f.name),
    import: { counts: got.counts, diagnostics: got.diagnostics },
    analysis: metrics.analyze(got.matches, filter),
    comparison: pair ? metrics.compare(got.matches, filter, pair) : null,
  };
}

function parse(argv) {
  const o = { files: [], filter: {}, pair: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      // Only the file's own name goes into the result, not the folders of this computer.
      o.files.push({ name: path.basename(a), text: fs.readFileSync(a, 'utf8') });
      continue;
    }
    const k = a.slice(2);
    const v = argv[++i];
    if (v === undefined || v.startsWith('--')) throw new Error(a + ' needs a value');
    if (k === 'fixture') {
      if (!fixtures.list().some((f) => f.id === v)) throw new Error('No fixture ' + v + '. There are: ' + fixtures.list().map((f) => f.id).join(', '));
      o.files.push(...fixtures.get(v));
    } else if (k === 'compare') {
      const two = v.split(',');
      if (two.length !== 2 || !two[0] || !two[1] || two[0] === two[1]) throw new Error('--compare takes two different builds: --compare syn-a,syn-b');
      o.pair = { a: two[0], b: two[1] };
    } else if (Object.prototype.hasOwnProperty.call(FLAGS, k)) {
      (o.filter[FLAGS[k]] = o.filter[FLAGS[k]] || []).push(v);
    } else throw new Error('Unknown option ' + a);
  }
  if (!o.files.length) throw new Error('Name a file, or --fixture <id>');
  return o;
}

module.exports = { run, parse };
if (require.main === module) {
  let o = null;
  try {
    o = parse(process.argv.slice(2));
  } catch (e) {
    console.error(e.message + '\nHow: node tools/wave5/analyze.js <file.json …> [--fixture id] [--build b] [--compare a,b]');
    process.exitCode = 2;
  }
  if (o) {
    const out = run(o.files, o.filter, o.pair);
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
    if (out.import.diagnostics.some((d) => d.severity === 'error')) {
      console.error('Some of it was refused: ' + JSON.stringify(out.import.counts));
      process.exitCode = 1;
    }
  }
}
