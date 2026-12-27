'use strict';
// Wave 5B: checks the simulation adapter. With a stand-in bench and recorder, so it runs anywhere.
// When tools/w4kit.js and js/playlog.js are there, two real pairs as well.
//   node tools/wave5/sim/check.js [--bench FILE]
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const input = require('../input/input.js');
const metrics = require('../metrics/metrics.js');
const S = require('./adapter.js');
const scenarios = require('./scenarios.js');
const builds = require('./builds.js');
const stand = require('./stand/bench.js');

const HERE = path.join(__dirname, '..', '..', '..');
const STAND = path.join(__dirname, 'stand', 'bench.js');
const LOG = path.join(__dirname, 'stand', 'playlog.js');
let failed = 0;
function ok(name, fn) {
  try {
    fn();
    console.log('  ok  ' + name);
  } catch (e) {
    failed++;
    console.log('  NOT OK  ' + name + '\n      ' + (e && e.message));
  }
}

const g = stand.open();
const watch = S.loadRecorder(g, LOG);
const meta = (seed, sides, scenario, build) => ({ build: build || 'v1', scenario: scenario || 'crews', seed, sides: sides || 'normal' });
const one = (seed, sides, scenario, build, w) => S.play(stand, g, scenarios[scenario || 'crews'].q(g.FS, seed, sides || 'normal'), meta(seed, sides, scenario, build), w || watch);
const many = [];
for (const name of Object.keys(scenarios)) {
  for (let i = 0; i < 12; i++) for (const sides of ['normal', 'swapped']) many.push(one(7300000 + i, sides, name));
}

ok('every record passes the validator and the counts agree', () => {
  for (const got of many) {
    assert.strictEqual(got.refused, null);
    assert.deepStrictEqual(input.validateMatch(got.match), []);
    assert.deepStrictEqual(got.differences, []);
    assert.strictEqual(got.match.source, 'cpu-sim');
    assert.strictEqual(got.match.authority, 'bench');
    assert.strictEqual(got.match.setup.mode, 'bench');
  }
});
ok('the scenarios reach extra time and penalties', () => {
  const endings = new Set(many.map((x) => x.match.result.ending));
  for (const e of ['regulation', 'pens', 'extra']) assert.ok(endings.has(e), 'no match ended by ' + e);
});
ok('a match id belongs to build, scenario, seed and sides, and to nothing else', () => {
  const id = S.matchId(meta(1));
  assert.ok(/^sim-[0-9a-f]{32}$/.test(id));
  assert.strictEqual(S.matchId({ build: 'v1', pairing: { scenario: 'crews', seed: 1, sides: 'normal' } }), id);
  for (const other of [meta(2), meta(1, 'swapped'), meta(1, 'normal', 'squads'), meta(1, 'normal', 'crews', 'v2')]) assert.notStrictEqual(S.matchId(other), id);
  assert.strictEqual(one(7300000).match.pairing.pairKey, one(7300000, 'swapped', 'crews', 'v2').match.pairing.pairKey);
});
ok('swapping sides swaps teams and squads, not difficulty', () => {
  const FS = g.FS;
  const a = scenarios.squads.q(FS, 1, 'normal');
  const b = scenarios.squads.q(FS, 1, 'swapped');
  assert.deepStrictEqual(b.options.teams, a.options.teams.slice().reverse());
  assert.deepStrictEqual(b.options.squads, a.options.squads.slice().reverse());
  assert.deepStrictEqual([b.you, b.foe], [a.you, a.foe]);
});
ok('every counter told two ways is reported', () => {
  const got = one(7300001);
  for (const name of ['goals', 'own', 'shots', 'saves', 'fights', 'yellow', 'red']) {
    const lying = (m, about) => {
      const rec = watch(m, about);
      return { record: rec.record, stop: rec.stop, trouble: [], get counts() {
        const c = JSON.parse(JSON.stringify(rec.counts));
        c.credited[name][1]++;
        return c;
      } };
    };
    const d = one(7300001, 'normal', 'crews', 'v1', lying).differences;
    assert.deepStrictEqual(d.map((x) => [x.what, x.side]), [[name, 1]]);
  }
  const wrong = JSON.parse(JSON.stringify(got.match));
  wrong.result.finalScore[0]++;
  assert.strictEqual(S.compare(got.bench, wrong)[0].what, 'score');
  const silent = (m, about) => ({ record: watch(m, about).record });
  assert.ok(one(7300001, 'normal', 'crews', 'v1', silent).differences.length, 'no counts at all passed');
});
ok('a match nobody may watch, or a recorder that throws, is refused', () => {
  assert.ok(one(7300001, 'normal', 'crews', 'v1', () => null).refused);
  assert.ok(one(7300001, 'normal', 'crews', 'v1', () => { throw new Error('boom'); }).refused);
});

const setupOf = (name) => {
  const s = scenarios[name];
  return { venue: s.venue, difficulty: s.difficulty, ruleset: s.ending, durationMs: s.duration * 1000, etPart: 0.4 };
};
ok('a record without a recorder gives the result and claims nothing else', () => {
  let made = 0;
  for (const name of Object.keys(scenarios)) {
    for (let i = 0; i < 12; i++) {
      const got = one(7300000 + i, 'normal', name);
      const f = S.fromBench(got.bench, Object.assign(meta(7300000 + i, 'normal', name), { setup: setupOf(name) }));
      if (!f.match) {
        assert.strictEqual(scenarios[name].ending, 'extra'); // only there is the length unknown
        continue;
      }
      made++;
      assert.deepStrictEqual(input.validateMatch(f.match), []);
      assert.ok(Object.values(f.match.coverage).every((v) => v === 'absent'));
      assert.strictEqual(f.match.events.length, 0);
      assert.strictEqual(f.match.matchId, got.match.matchId);
      assert.deepStrictEqual(S.compare(got.bench, f.match), []);
    }
  }
  assert.ok(made > 20);
});
ok('it refuses what it would have to make up', () => {
  const base = { seed: 5, score: [1, 1], pens: { n: [3, 2] }, won: 1, stuck: 0, nan: 0 };
  const of = (r, ruleset) => S.fromBench(Object.assign({}, base, r), Object.assign(meta(5), { setup: Object.assign(setupOf('crews'), { ruleset }) }));
  const x = of({}, 'extra').match;
  assert.deepStrictEqual(x.periods.map((p) => p.toMs), [90000, 108000, 126000]);
  assert.deepStrictEqual(input.validateMatch(x), []);
  assert.ok(of({ score: [2, 1], pens: null }, 'golden').refused.includes('golden'));
  assert.ok(of({ score: [3, 1], pens: null }, 'golden').match);
  assert.ok(of({ score: [2, 1], pens: null }, 'extra').refused);
  assert.ok(of({ stuck: 1 }, 'pens').refused);
  assert.ok(of({ nan: 1 }, 'pens').refused);
  assert.ok(of({ won: 0 }, 'pens').refused);
  assert.ok(S.fromBench(base, meta(5)).refused);
});

// ---- the command line, with two made-up games ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w5sim-'));
const folder = (name, strength) => {
  const dir = path.join(tmp, name);
  fs.mkdirSync(path.join(dir, 'js'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), '<script src="js/game.js?v=37"></script>\n');
  fs.writeFileSync(path.join(dir, 'js', 'game.js'), '// ' + name + '\n');
  fs.writeFileSync(path.join(dir, 'strength'), String(strength));
  return dir;
};
const node = (file, args) => spawnSync(process.execPath, [path.join(__dirname, file), ...args], { encoding: 'utf8' });
const at = (n) => path.join(tmp, n + '.json');
const run = (out, root, more) => node('run.js', ['--out', at(out), '--root', root, '--bench', STAND, '--recorder', LOG, ...(more || [])]);
const matchesOf = (file) => input.importFiles([{ name: 'x', text: fs.readFileSync(at(file), 'utf8') }]);
const before = folder('before', 0);
const after = folder('after', 0.2);

ok('run.js names the build from the game it measured and writes a file the importer takes', () => {
  const r = run('a', before, ['--pairs', '12']);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const got = matchesOf('a');
  assert.strictEqual(got.counts.accepted, 24);
  assert.ok(got.matches.every((m) => m.build === 'v37'));
  assert.strictEqual(builds.note(at('a')).v37.game, builds.read(before).game);
  const again = run('a2', before, ['--pairs', '12']);
  assert.strictEqual(again.status, 0);
  assert.strictEqual(fs.readFileSync(at('a2'), 'utf8'), fs.readFileSync(at('a'), 'utf8'), 'the same seeds gave another file');
});
ok('join.js puts two builds together and the dashboard compares them pair by pair', () => {
  assert.strictEqual(run('b', after, ['--pairs', '12', '--build', 'v38']).status, 0);
  const r = node('join.js', [at('a'), at('b'), '--out', at('ab')]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes('12 pairs match (24 matches each), unmatched 0 and 0'), r.stdout);
  const c = metrics.compare(matchesOf('ab').matches, {}, { a: 'v37', b: 'v38' });
  assert.ok(c.strata.length && c.strata[0].paired && c.strata[0].comparable);
  const goals = c.strata[0].measures.find((m) => m.id === 'goalsPerMinute');
  assert.ok(goals.diff > 0 && goals.interval);
});
ok('the same build against itself shows no difference at all', () => {
  assert.strictEqual(run('same', before, ['--pairs', '12', '--build', 'v37b']).status, 0);
  const r = node('join.js', [at('a'), at('same'), '--out', at('aa')]);
  assert.ok(r.stdout.includes('no difference at all'), r.stdout);
  const c = metrics.compare(matchesOf('aa').matches, {}, { a: 'v37', b: 'v37b' });
  for (const s of c.strata) for (const m of s.measures) assert.ok(m.diff === null || m.diff === 0, m.id);
});
ok('join.js refuses one name for two games, even on different seeds', () => {
  assert.strictEqual(run('c', after, ['--pairs', '2', '--first-seed', '7301000']).status, 0);
  const r = node('join.js', [at('a'), at('c'), '--out', at('no')]);
  assert.strictEqual(r.status, 2);
  assert.ok(r.stderr.includes('different game code'), r.stderr);
  assert.ok(!fs.existsSync(at('no')));
  // Without the note beside it nothing shows the two are one game.
  fs.unlinkSync(builds.noteFile(at('c')));
  assert.strictEqual(node('join.js', [at('a'), at('c'), '--out', at('no')]).status, 2);
});
ok('run.js keeps to its limits', () => {
  assert.strictEqual(run('x', before, ['--pairs', '21']).status, 2);
  assert.strictEqual(run('x', before, ['--first-seed', '10000']).status, 2);
  assert.strictEqual(run('x', before, ['--first-seed', '5000000']).status, 2);
  const r = node('run.js', ['--out', at('x'), '--bench', path.join(tmp, 'none.js')]);
  assert.strictEqual(r.status, 2);
  assert.ok(r.stderr.includes('No balance bench'), r.stderr);
  assert.ok(!fs.existsSync(at('x')));
});

// ---- the real pair, when both are here ----
const i = process.argv.indexOf('--bench');
const bench = path.resolve(i > 0 ? process.argv[i + 1] : path.join(HERE, 'tools', 'w4kit.js'));
const missing = [!fs.existsSync(bench) && 'the balance bench (tools/w4kit.js)', !fs.existsSync(S.RECORDER) && 'the recorder (js/playlog.js)'].filter(Boolean);
if (missing.length) console.log('  SKIPPED  two real pairs: not here yet: ' + missing.join(' and '));
else {
  ok('two real pairs: valid, counted alike by bench and recorder', () => {
    const r = node('run.js', ['--out', at('real'), '--bench', bench, '--pairs', '1', '--scenario', 'squads,tight']);
    assert.strictEqual(r.status, 0, r.stdout + r.stderr);
    const got = matchesOf('real');
    assert.strictEqual(got.counts.accepted, 4);
    console.log(r.stdout.split('\n').filter(Boolean).slice(0, 2).map((l) => '      ' + l).join('\n'));
  });
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed ? failed + ' failed' : 'all well');
process.exitCode = failed ? 1 : 0;
