'use strict';
// Wave 5A: every check there is. Each lane's own, then the whole way through: files, import, results, command line, preview.
//   node tools/wave5/check.js
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawnSync } = require('child_process');
const here = (f) => path.join(__dirname, f);
const node = (args) => spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

let bad = 0;
let n = 0;
async function ok(what, fn) {
  try {
    await fn();
    n++;
    console.log('  ok  ' + what);
  } catch (e) {
    bad++;
    console.log('  NO  ' + what + '\n      ' + String(e.message).split('\n').slice(0, 12).join('\n      '));
  }
}

async function main() {
  for (const f of ['contract-check.js', 'input/check.js', 'fixtures/check.js', 'metrics/check.js', 'report/check.js']) {
    const r = node([here(f)]);
    if (r.status !== 0) process.stdout.write(r.stdout + r.stderr);
    await ok(f + ' (' + (r.stdout.match(/^ *ok\b/gm) || []).length + ' checks)', () => assert.equal(r.status, 0, 'exit code ' + r.status));
  }

  const C = require('./contract.js');
  const input = require('./input/input.js');
  const fixtures = require('./fixtures/fixtures.js');
  const metrics = require('./metrics/metrics.js');
  const recount = require('./recount.js');
  const { run } = require('./analyze.js');
  const { serve } = require('./preview.js');
  const example = { name: 'example.json', text: fs.readFileSync(here('example.json'), 'utf8') };
  const demo = [example].concat(fixtures.get('demo'));
  const matches = input.importFiles(demo).matches;

  console.log('end to end');
  await ok('the command line gives the answers worked out by hand', () => {
    const r = node([here('analyze.js'), here('example.json')]);
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.deepEqual(out.analysis, JSON.parse(fs.readFileSync(here('expected.json'), 'utf8')));
    assert.deepEqual(out.import.counts, { files: 1, read: 1, accepted: 1, duplicates: 0, conflicts: 0, rejected: 0 });
  });
  await ok('the same command twice prints the same bytes', () => {
    const args = [here('analyze.js'), '--fixture', 'demo', '--compare', 'syn-a,syn-b'];
    const [x, y] = [node(args), node(args)];
    assert.equal(x.status, 0, x.stderr);
    assert.ok(x.stdout.length > 1000 && x.stdout === y.stdout);
  });
  await ok('importing the same files again changes no result', () => {
    const once = input.importFiles(demo);
    const thrice = input.importFiles(demo.concat(demo, demo));
    assert.equal(thrice.counts.accepted, once.counts.accepted);
    assert.equal(thrice.counts.duplicates, once.counts.accepted * 2);
    assert.equal(JSON.stringify(metrics.analyze(thrice.matches, null)), JSON.stringify(metrics.analyze(once.matches, null)));
  });
  await ok('the order of the files changes no result', () => {
    const back = input.importFiles(demo.slice().reverse());
    assert.equal(JSON.stringify(metrics.analyze(back.matches, null)), JSON.stringify(metrics.analyze(matches, null)));
  });
  await ok('every fixture imports as it says', () => {
    for (const f of fixtures.list()) {
      const { accepted, duplicates, conflicts, rejected } = input.importFiles(fixtures.get(f.id)).counts;
      assert.deepEqual({ accepted, duplicates, conflicts, rejected }, f.expect, f.id);
    }
  });
  await ok('bad data is refused, said out loud and out of the results', () => {
    const out = run(fixtures.get('malformed'), null, null);
    assert.ok(out.import.counts.rejected >= 4);
    assert.equal(out.analysis.matchCount, out.import.counts.accepted);
    const r = node([here('analyze.js'), '--fixture', 'malformed']);
    assert.equal(r.status, 1);
    assert.deepEqual(JSON.parse(r.stdout).import.counts, out.import.counts);
    assert.equal(node([here('analyze.js')]).status, 2);
    assert.equal(node([here('analyze.js'), '--fixture', 'nope']).status, 2);
  });
  await ok('a name put into a record is refused, and not repeated', () => {
    const file = JSON.parse(example.text);
    file.matches[0].setup.sides[0].playerName = 'Zebedee Example';
    const got = input.importFiles([{ name: 'x.json', text: JSON.stringify(file) }]);
    assert.equal(got.counts.rejected, 1);
    assert.ok(got.diagnostics.some((d) => d.code === 'unexpected-field'));
    assert.ok(!JSON.stringify(got).includes('Zebedee'));
  });

  await ok('a millisecond-by-millisecond recount agrees with the metrics', () => {
    let seen = 0;
    const total = { ms: {}, goals: {}, shots: {} };
    const add = (o, k, v) => (o[k] = (o[k] || 0) + v);
    const full = matches.filter((m) => C.FAMILIES.every((f) => m.coverage[f] === 'complete'));
    const src = metrics.analyze(full, null).sources[0];
    for (const m of full) {
      const r = recount.match(m);
      const got = src.matches.find((x) => x.matchId === m.matchId);
      assert.equal(got.flow.tiedMs, r.tiedMs, m.matchId);
      assert.deepEqual(got.flow.leadMs, r.leadMs, m.matchId);
      const mine = metrics.analyze([m], null).sources[0].manpower;
      for (const side of [0, 1]) {
        for (const s of mine.sides[side].states) {
          const k = s.own + 'v' + s.opp;
          assert.equal(s.exposureMs, r.states[side][k] || 0, m.matchId + ' ' + k);
          assert.equal(s.goalsFor.num, r.goalsFor[side][k] || 0, m.matchId + ' ' + k);
          assert.equal(s.shotsFor.num, r.shotsFor[side][k] || 0, m.matchId + ' ' + k);
        }
        for (const [k, v] of Object.entries(r.states[side])) add(total.ms, k, v);
        for (const [k, v] of Object.entries(r.goalsFor[side])) add(total.goals, k, v);
        for (const [k, v] of Object.entries(r.shotsFor[side])) add(total.shots, k, v);
      }
      seen++;
    }
    assert.ok(seen >= 50, 'only ' + seen + ' matches');
    for (const s of src.manpower.both.states) {
      const k = s.own + 'v' + s.opp;
      assert.deepEqual([s.exposureMs, s.goalsFor.num, s.shotsFor.num], [total.ms[k], total.goals[k] || 0, total.shots[k] || 0], k);
      delete total.ms[k];
    }
    assert.deepEqual(total.ms, {}, 'states the metrics left out');
  });
  await ok('the known change between two builds, recounted from the events', () => {
    const pair = input.importFiles(fixtures.get('paired-builds').concat(fixtures.get('unmatched'))).matches;
    const c = metrics.compare(pair, null, { a: 'syn-a', b: 'syn-b' });
    const s = c.strata.filter((x) => x.scenario === 'wide-chips');
    assert.equal(s.length, 1);
    assert.deepEqual(s[0].matched, { a: 24, b: 24, units: 12 });
    assert.equal(s[0].unmatched.a.length, 1);
    assert.deepEqual(s[0].unmatched.b, []);
    const by = Object.fromEntries(s[0].measures.map((x) => [x.id, x]));
    for (const [id, want] of [['chipConversion', (e) => e.flags.chip], ['ordinaryConversion', (e) => C.FLAGS.every((f) => e.flags[f] === false)]]) {
      for (const [side, build] of [['a', 'syn-a'], ['b', 'syn-b']]) {
        const r = recount.shots(pair.filter((m) => m.build === build && !s[0].unmatched.a.includes(m.matchId)), want);
        assert.deepEqual([by[id][side].num, by[id][side].den], [r.goals, r.resolved], id + ' ' + build);
      }
    }
    assert.deepEqual([by.chipConversion.a.num, by.chipConversion.b.num, by.chipConversion.a.den], [30, 18, 48]);
    assert.ok(Math.abs(by.chipConversion.diff + 25) < 1e-9);
    assert.deepEqual([by.ordinaryConversion.a.num, by.ordinaryConversion.b.num, by.ordinaryConversion.diff], [24, 24, 0]);
  });
  await ok('two builds can be filtered, and sources never mix', () => {
    const two = metrics.analyze(matches, { builds: ['syn-a', 'syn-b'] });
    assert.deepEqual(two.sources.map((s) => s.source), ['synthetic']);
    assert.deepEqual(two.sources[0].builds, ['syn-a', 'syn-b']);
    // The same match, as if a bench had played it.
    const sim = JSON.parse(JSON.stringify(matches.find((m) => m.build === 'syn-a')));
    Object.assign(sim, { matchId: 'sim-1', source: 'cpu-sim', authority: 'bench', build: 'v37' });
    assert.deepEqual(input.validateMatch(sim), []);
    const mixed = metrics.analyze(matches.concat(sim), null);
    assert.deepEqual(mixed.sources.map((s) => [s.source, s.completion.total]), [['synthetic', matches.length], ['cpu-sim', 1]]);
    assert.equal(JSON.stringify(mixed.sources[0]), JSON.stringify(metrics.analyze(matches, null).sources[0]));
  });
  await ok('a filter that finds nothing gives no sources, not noughts', () => {
    const none = metrics.analyze(matches, { venues: ['nowhere'] });
    assert.deepEqual([none.matchCount, none.sources], [0, []]);
  });

  await ok('the preview gives the report to this computer, and nothing else', async () => {
    const server = await serve(0);
    const port = server.address().port;
    const get = (url, more) =>
      new Promise((go, no) => {
        const q = http.request({ host: '127.0.0.1', port, path: url, ...more }, (res) => {
          let body = '';
          res.setEncoding('utf8').on('data', (d) => (body += d)).on('end', () => go({ code: res.statusCode, headers: res.headers, body }));
        });
        q.on('error', no).end();
      });
    try {
      assert.equal(server.address().address, '127.0.0.1');
      assert.equal((await get('/')).headers.location, '/report/index.html');
      const page = await get('/report/index.html');
      assert.equal(page.code, 200);
      assert.ok(page.headers['content-security-policy'].startsWith("default-src 'none'"));
      // Everything the page asks for is there.
      const asked = [...page.body.matchAll(/(?:src|href)="([^"#]+)"/g)].map((x) => x[1]).filter((u) => !u.startsWith('data:'));
      assert.ok(asked.length >= 6);
      for (const u of asked) assert.equal((await get(new URL(u, 'http://x/report/index.html').pathname)).code, 200, u);
      assert.equal((await get('/example.json')).code, 200);
      for (const u of ['/check.js', '/report/check.js', '/contract.md', '/preview.js', '/../../index.html', '/..%2f..%2findex.html', '/js/game.js', '/input/']) assert.equal((await get(u)).code, 404, u);
      assert.equal((await get('/', { method: 'POST' })).code, 405);
      assert.equal((await get('/', { headers: { host: 'evil.example' } })).code, 403);
    } finally {
      server.close();
    }
  });
  await ok('no file of 5A reaches outside its folder or the network', () => {
    const files = [];
    (function walk(dir) {
      for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
        if (f.isDirectory()) walk(path.join(dir, f.name));
        else if (/\.(js|html|css)$/.test(f.name)) files.push(path.join(dir, f.name));
      }
    })(__dirname);
    for (const f of files) {
      const text = fs.readFileSync(f, 'utf8');
      const rel = path.relative(__dirname, f);
      // 5B and sharing connect this to the game and to the match server, and have checks of their own.
      if (/^(capture|store|sim|share|central|online)[\\/]|^(play(check)?|kit|beta|sharecheck|onlinecheck|central|verify)\.js$/.test(rel)) continue;
      for (const x of text.matchAll(/require\('(\.[^']+)'\)/g)) assert.ok(path.resolve(path.dirname(f), x[1]).startsWith(__dirname + path.sep), rel + ' ' + x[1]);
      if (path.basename(f).includes('check')) continue; // the checks name what they forbid
      assert.ok(!/https?:\/\/(?!127\.0\.0\.1|www\.w3\.org\/2000\/svg|x['/])/.test(text), rel + ' has an address');
      assert.ok(!/Math\.random|Date\.now|localStorage|sessionStorage|indexedDB|sendBeacon|WebSocket|XMLHttpRequest/.test(text), rel);
    }
  });

  console.log(bad ? 'wave5 check: ' + bad + ' FAILED, ' + n + ' passed' : 'wave5 check: all ' + n + ' passed');
  process.exitCode = bad ? 1 : 0;
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
