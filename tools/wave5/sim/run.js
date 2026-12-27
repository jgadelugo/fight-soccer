'use strict';
// Wave 5B: plays seeded CPU matches on the balance bench and writes them as an analytics file.
//   node tools/wave5/sim/run.js --out FILE [--pairs 6] [--scenario crews] [--build ID]
//        [--root FOLDER] [--bench FILE] [--first-seed N] [--recorder FILE] [--many]
// Each pair is one seed played twice with the sides swapped. --scenario takes a list with commas.
// --root measures another checkout of the game; one process measures one build. A bare --out name
// goes to tools/wave5/exports/. Exit: 0 all well, 1 something was refused or told two ways, 2 not run.
const fs = require('fs');
const os = require('os');
const path = require('path');

const HERE = path.join(__dirname, '..', '..', '..');
const MOST = 40; // matches in one go, unless --many
const FIRST_SEED = 7300000;
const TAKEN = [10000, 5000000]; // Wave 4A tunes from the one and confirms from the other

function stop(why) {
  console.error(why);
  process.exit(2);
}

function parse(argv) {
  const o = { pairs: '6', scenario: 'crews', 'first-seed': String(FIRST_SEED) };
  const known = ['out', 'pairs', 'scenario', 'build', 'root', 'bench', 'first-seed', 'recorder', 'many'];
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].slice(2);
    if (argv[i].slice(0, 2) !== '--' || !known.includes(k)) stop('Unknown option ' + argv[i]);
    if (k === 'many') o.many = true;
    else if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) stop(argv[i] + ' needs a value');
    else o[k] = argv[++i];
  }
  return o;
}

function main() {
  const o = parse(process.argv.slice(2));
  if (!o.out) stop('How: node tools/wave5/sim/run.js --out FILE [--pairs 6] [--scenario crews] [--root FOLDER] [--bench FILE]');
  const S = require('./adapter.js');
  const scenarios = require('./scenarios.js');
  const builds = require('./builds.js');
  const C = require('../contract.js');
  const input = require('../input/input.js');

  const names = [...new Set(o.scenario.split(','))];
  for (const n of names) if (!Object.prototype.hasOwnProperty.call(scenarios, n)) stop('No scenario ' + n + '. There are: ' + Object.keys(scenarios).join(', '));
  const pairs = Number(o.pairs);
  const first = Number(o['first-seed']);
  if (!Number.isInteger(pairs) || pairs < 1) stop('--pairs is a whole number from 1');
  if (!Number.isSafeInteger(first) || first < 0) stop('--first-seed is a whole number');
  if (TAKEN.some((t) => first + pairs > t && first < t + 100000)) stop('Those seeds belong to Wave 4A. Ours start at ' + FIRST_SEED + '.');
  const total = pairs * 2 * names.length;
  if (total > MOST && !o.many) stop(total + ' matches is over ' + MOST + '. Add --many if the computer is free.');

  const benchFile = path.resolve(o.bench || path.join(HERE, 'tools', 'w4kit.js'));
  if (!fs.existsSync(benchFile)) stop('No balance bench at ' + benchFile + '. It comes with Wave 4; until then name one with --bench FILE.');
  const recorder = path.resolve(o.recorder || S.RECORDER);
  if (!fs.existsSync(recorder)) stop('No recorder at ' + recorder + '.');
  const root = path.resolve(o.root || HERE);
  if (!fs.existsSync(path.join(root, 'index.html'))) stop('No game at ' + root);
  // A bench whose loader ignores FS_ROOT would quietly measure its own checkout instead.
  const loader = path.join(path.dirname(benchFile), 'headless.js');
  const own = path.resolve(path.dirname(benchFile), '..');
  if (fs.existsSync(loader) && own !== root && !fs.readFileSync(loader, 'utf8').includes('FS_ROOT')) {
    stop('The bench at ' + benchFile + ' can only measure ' + own + '.');
  }
  const measured = builds.read(root);
  const build = o.build || measured.id;
  if (!build || !C.CODE.test(build) || build.startsWith('syn-')) stop('Give the build a name with --build (a code, not starting syn-).');
  const out = builds.target(o.out);

  try {
    os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); // other work on this computer goes first
  } catch (e) { /* not allowed here: fine */ }
  process.env.FS_ROOT = root; // read when the bench's loader is loaded, so before the bench
  const bench = require(benchFile);
  const g = bench.open();
  const watch = S.loadRecorder(g, recorder);

  const matches = [];
  let bad = 0;
  const trouble = new Set();
  const t0 = Date.now();
  for (const name of names) {
    for (let i = 0; i < pairs; i++) {
      for (const sides of ['normal', 'swapped']) {
        const seed = first + i;
        const at = name + ' seed ' + seed + ' ' + sides;
        const got = S.play(bench, g, scenarios[name].q(g.FS, seed, sides), { build, scenario: name, seed, sides }, watch);
        let why = got.refused;
        if (!why) {
          const errors = input.validateMatch(got.match);
          if (errors.length) why = 'not a valid record: ' + errors.slice(0, 3).map((d) => d.path + ' ' + d.message).join('; ');
        }
        if (why) {
          bad++;
          console.log('  refused  ' + at + ': ' + why);
          continue;
        }
        for (const d of got.differences) {
          bad++;
          console.log('  differs  ' + at + ': ' + d.what + (d.side === null ? '' : ' of side ' + d.side) + ', bench ' + d.bench + ', recorder ' + d.recorded);
        }
        got.trouble.forEach((t) => trouble.add(t));
        matches.push(got.match);
      }
    }
  }

  const notes = { [build]: { game: measured.game, bench: path.basename(benchFile), step: Number(process.env.W3_STEP) || null } };
  builds.write(out, matches, notes);
  console.log('build ' + build + ' (code ' + measured.game + '): ' + matches.length + ' of ' + total + ' matches, ' + names.join(', ') + ', seeds ' + first + ' to ' + (first + pairs - 1) + ', ' + Math.round((Date.now() - t0) / 1000) + ' s');
  const covered = C.FAMILIES.map((f) => {
    const n = matches.filter((m) => m.coverage[f] === 'complete').length;
    return f + ' ' + n + '/' + matches.length;
  });
  console.log('coverage complete: ' + covered.join(', ') + (trouble.size ? ' (trouble: ' + [...trouble].join(', ') + ')' : ''));
  console.log('written: ' + out);
  process.exitCode = bad ? 1 : 0;
}

main();
