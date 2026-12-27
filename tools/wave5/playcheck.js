'use strict';
// Wave 5B: the whole way, in a real browser: the game, the switch, matches, the file, the report,
// the delete button, and a browser that will not keep anything.
//   node tools/wave5/playcheck.js [folder] [part]    folder: leaves pictures there, - for none
// Parts (same, keep, cut, career, cpu, refused, offline, phone), each in a headless Chrome of its own with a new, empty
// profile and a free port, three at a time. No real save is ever near.
const assert = require('assert');
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { promisify } = require('util');
const { browser, wait } = require('../venezuela-shot.js');
const { serve, SCRIPTS, REPORT } = require('./play.js');
const input = require('./input/input.js');
const metrics = require('./metrics/metrics.js');

const folder = process.argv[2] === '-' ? null : process.argv[2];
const only = process.argv[3];
let bad = 0;
let n = 0;
async function ok(what, fn) {
  try {
    await fn();
    n++;
    console.log('  ok  ' + what);
  } catch (e) {
    bad++;
    console.log('  NO  ' + what + '\n      ' + String(e.stack || e).split('\n').slice(0, 9).join('\n      '));
  }
}

// Runs in the page. A whole match in one go, so nothing else gets a turn: seeded dice, the
// game's own tick, and keys pressed by a rule: he runs, he shoots, he takes his penalties. The
// same seed is the same match. No keys in a fight: how fast he is there goes by the real clock.
// So does the sound, which starts at the first real press and takes numbers from the same dice.
const KIT = `window.T5 = {
  seed(n) { let a = n >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; T5.draws++; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  draws: 0,
  real: Math.random,
  clock: 0,
  // The game keeps the part of a step that its last real frame left over. On a busy computer the
  // very first frame can leave less than nothing, and the match would start a step late. So:
  // always from half a step.
  even() {
    const A = FS.App;
    const t = A.t;
    for (let i = 0; i < 2000 && A.t === t; i++) A.tick(1 / 1920, 0);
    A.tick(1 / 240, 0);
  },
  go(o) {
    const A = FS.App;
    A.toTitle();
    T5.even();
    T5.draws = 0;
    T5.seed(o.seed);
    Object.assign(A.cfg, { mode: o.two ? 1 : 0, venue: 0, t1: 0, t2: 1, diff: 2, len: 0, fight: 0, stars: 0, replay: 0, end: o.end || 0 });
    FS.Playtest.frame();
    if (o.begin) o.begin(A);
    else A.startMatch(null, o.squads);
    FS.Playtest.frame();
    const m = A.match;
    let i = 0;
    const held = new Set();
    const key = (code, yes) => {
      if (yes === held.has(code)) return;
      yes ? held.add(code) : held.delete(code);
      window.dispatchEvent(new KeyboardEvent(yes ? 'keydown' : 'keyup', { code, bubbles: true }));
    };
    for (; i < 20000 && A.state === 'match' && !(o.until && o.until(m, i)); i++) {
      const play = m.phase === 'play' && !m.fight && !m.magic;
      for (const [run, shoot, aim] of o.two ? [['KeyD', 'KeyJ', 'KeyW'], ['ArrowLeft', 'Comma', 'ArrowDown']] : [['KeyD', 'KeyJ', 'KeyW']]) {
        const press = play && i % 60 > 40 && i % 60 < 52;
        key(run, play && (m.pens ? i % 60 < 41 : i % 90 < 50));
        key(shoot, press);
        key(aim, press && !!m.pens && (i / 60 | 0) % 3 === 0); // some into the corner
      }
      if (m.fight) FS.App.skip = i % 9 === 0;
      A.tick(1 / 30, 1000 + i * 33);
      if (i % 40 === 0) FS.App.skip = m.phase === 'break';
      FS.Playtest.frame();
    }
    for (const code of [...held]) key(code, false);
    Math.random = T5.real;
    return { state: A.state, i, draws: T5.draws, score: m.score, winner: m.winner, stats: m.stats, time: m.time, clock: m.clock, pens: m.pens && m.pens.n, people: m.players.map((p) => [p.x, p.y, p.z, p.state, p.stamina, p.yellow]), ball: [m.ball.x, m.ball.y, m.ball.z, m.ball.kickId] };
  },
  // A new Rookie career, from the title to the kick-off of its first match, with Enter alone.
  career(A) {
    FS.Road.open('rookie');
    for (let i = 0; i < 6000 && !(A.state === 'match' && A.match.career); i++) {
      if (i % 24 === 0) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }));
      if (i % 24 === 2) window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', bubbles: true }));
      A.tick(1 / 30, 1000 + i * 33);
      FS.Playtest.frame();
    }
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', bubbles: true }));
    if (!A.match.career) throw new Error('no career match: ' + A.state);
  },
  // Lets the store finish what it was given.
  async settle() { await new Promise((r) => setTimeout(r, 300)); return FS.Playtest.status(); },
  store() { return JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]))); },
};
FS.Audio.unlock = () => {}; 1`;

const line = { offline: true, down: false }; // the offline part's own server
async function part(name, body) {
  const b = await browser(name === 'offline' ? (port) => serve(port, line) : serve);
  const shot = async (p, name) => folder && p.shot(path.join(folder, name + '.png'));
  const go = async (p, url) => {
    await p.say('Page.navigate', { url: b.base + url.replace(/^\//, '') });
    await wait(0.4);
  };
  const ready = async (p, url) => {
    if (url !== undefined) await go(p, url);
    for (let i = 0; ; i++) {
      await p.until("document.readyState === 'complete' && window.FS && FS.App && FS.App.state === 'title' && FS.Playtest", 30);
      const lost = await p.run("performance.getEntriesByType('resource').filter((e) => e.initiatorType === 'script' && !e.decodedBodySize).map((e) => e.name.split('/').pop())");
      if (!lost.length) break;
      assert.ok(i < 2, 'files of the game do not arrive: ' + lost);
      console.log('      loaded again: ' + lost + ' did not arrive');
      await p.say('Page.reload');
      await wait(0.4);
    }
    assert.equal(await p.run("window.FS && FS.App && FS.Playtest ? FS.App.state + document.getElementById('err').textContent : 'no game'"), 'title', 'the game did not start');
    await p.run(KIT);
  };
  // A real press in the middle of one of the panel's buttons.
  const press = async (p, words) => {
    const at = await p.run(`(() => { const q = [...document.querySelectorAll('#playtest button')].find((x) => x.textContent.includes(${JSON.stringify(words)}) && !x.disabled); if (!q) return null; const r = q.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    assert.ok(at, 'no button ' + words);
    for (const type of ['mousePressed', 'mouseReleased']) await p.say('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
    await wait(0.35);
  };

  try {
    await body({ b, shot, go, ready, press });
  } finally {
    await b.close();
  }
}

// The longest first.
const PARTS = {
  async same({ b, shot, ready, press }) {
    const p = await b.page('');
    await ready(p);
    let plain;
    let saved;
    await ok('somebody who never asked gets no panel, no recording and no database', async () => {
      plain = await p.run('T5.go({ seed: 71 })');
      assert.equal(plain.state, 'result');
      saved = await p.run('T5.store()');
      assert.deepEqual(await p.run("[FS.Playtest.on, !!document.getElementById('playtest')]"), [false, false]);
      assert.equal(await p.run('indexedDB.databases().then((d) => d.length)'), 0);
    });

    await p.run('localStorage.clear()');
    await ready(p, '/?playtest');
    await ok('with ?playtest the panel is there, and recording is still off', async () => {
      assert.equal(await p.run('FS.Playtest.on'), false);
      await press(p, 'playtest recording: off');
      assert.match(await p.run("document.getElementById('playtest').innerText"), /Nothing is recorded/);
      await shot(p, '1-panel-off');
      await p.run('T5.go({ seed: 71 })');
      assert.equal((await p.run('T5.settle()')).matches, 0);
    });
    await p.run('localStorage.clear()');
    await ready(p, '/?playtest');
    await ok('switched on with a press, the same match plays out exactly the same, and the saves too', async () => {
      await press(p, 'playtest recording: off');
      await press(p, 'Turn on');
      assert.equal(await p.run('FS.Playtest.on'), true);
      await shot(p, '2-panel-on');
      const same = await p.run('T5.go({ seed: 71 })');
      assert.deepEqual(same, plain);
      assert.equal(await p.run('T5.store()'), saved);
      assert.equal((await p.run('T5.settle()')).matches, 1);
    });
    assert.deepEqual(p.errors, []);
  },

  async keep({ b, shot, go, ready, press }) {
    const p = await b.page('?playtest');
    await ready(p);
    await p.run('FS.Playtest.turn(true)');
    await ok('two whole matches, two on one device up to the last penalty, and a match he leaves', async () => {
      for (const o of ['{ seed: 71 }', '{ seed: 72 }', '{ seed: 73, two: true }']) {
        assert.equal((await p.run('T5.go(' + o + ')')).state, 'result', o);
        await p.run('T5.settle()');
      }
      await p.run('T5.go({ seed: 74, until: (m) => m.phase === "play" && m.clock < m.duration - 20 }), FS.App.quitMatch(), FS.Playtest.frame()');
      const s = await p.run('T5.settle()');
      assert.equal(s.matches, 4);
    });
    let file;
    await ok('the file passes the importer whole, and holds nothing about anybody', async () => {
      file = await p.run('FS.PlayStore.open().exportFile()');
      assert.equal(file.ok, true);
      const got = input.importFiles([{ name: file.name, text: file.text }]);
      assert.deepEqual(got.diagnostics, []);
      assert.equal(got.counts.accepted, 4);
      assert.deepEqual(got.matches.map((m) => m.result.status).sort(), ['completed', 'completed', 'completed', 'quit']);
      assert.ok(got.matches.every((m) => m.source === 'human-playtest' && /^v\d+$/.test(m.build)));
      assert.ok(got.matches.every((m) => m.setup.sides[0].control === 'keyboard' && m.setup.sides[1].control === (m.setup.mode === 'two' ? 'keyboard' : 'cpu')));
      const two = got.matches.find((m) => m.setup.mode === 'two');
      console.log('      ' + got.matches.map((m) => m.setup.mode + ' ' + m.result.finalScore.join('-') + (m.result.pens ? ' (' + m.result.pens.join('-') + ')' : '') + ' ' + (m.result.ending || m.result.status) + ', ' + m.events.length + ' events').join('; '));
      assert.equal(two.result.ending, 'pens');
      assert.deepEqual(two.periods.map((q) => q.period), ['reg', 'et1', 'et2']);
      // Every name the game shows, looked for in the file.
      const names = await p.run("[...new Set(FS.TEAMS.flatMap((t) => [t.name, ...t.players.map((q) => q.n)]).concat(FS.STARS.map((s) => s.name)))].filter((s) => s && s.length > 3)");
      assert.ok(names.length > 20);
      for (const w of names) assert.ok(!file.text.toLowerCase().includes('"' + w.toLowerCase() + '"'), 'a name: ' + w);
      for (const w of ['fightsoccer', 'career', '127.0.0.1', 'localhost', 'Mozilla']) assert.ok(!file.text.includes(w), w);
    });
    await ok('the report opens them, and shows what the command line works out', async () => {
      await go(p, REPORT + '?device');
      assert.ok(await p.until("window.W5 && document.querySelector('#source').value === 'human-playtest'", 15), 'the report shows no playtest');
      assert.match(await p.run("document.querySelector('#loaded').textContent"), /showing 4 of 4 matches/);
      assert.match(await p.run("document.querySelector('#banner').textContent"), /./);
      const matches = input.importFiles([{ name: 'x', text: file.text }]).matches;
      const want = metrics.analyze(matches, { sources: ['human-playtest'] });
      const here = await p.run(`JSON.stringify(W5.metrics.analyze(W5.input.importFiles([{ name: 'x', text: ${JSON.stringify(file.text)} }]).matches, { sources: ['human-playtest'] }))`);
      assert.equal(here, JSON.stringify(want));
      await shot(p, '3-report-overview');
      for (const tab of ['matches', 'shots', 'fights', 'builds', 'data']) {
        await p.run(`document.getElementById('tab-${tab}').click()`);
        await wait(0.2);
        assert.ok(!(await p.run("document.querySelector('#view').innerText")).includes('could not be drawn'), tab);
        await shot(p, '4-report-' + tab);
      }
    });

    await ready(p, '/?playtest');
    await ok('deleting asks once more, then takes everything, and stays switched on', async () => {
      await p.run('T5.settle()');
      await press(p, 'recording matches');
      await press(p, 'Delete all');
      assert.equal((await p.run('T5.settle()')).matches, 4);
      await press(p, 'Really delete');
      const s = await p.run('T5.settle()');
      assert.deepEqual([s.matches, s.on], [0, true]);
    });
    assert.deepEqual(p.errors, []);
  },

  async cut({ b, ready }) {
    const p = await b.page('?playtest');
    await ready(p);
    await p.run('FS.Playtest.turn(true)');
    await ok('practice, the title screen and anything online are never recorded', async () => {
      await p.run('FS.App.startPractice(), FS.Playtest.frame()');
      assert.equal(await p.run('FS.Playtest.playing()'), false);
      await p.run('FS.App.toTitle(), FS.Playtest.frame()');
      assert.equal(await p.run('FS.Playtest.playing()'), false);
      await p.run('FS.App.cfg.mode = 0, FS.App.startMatch(), FS.App.match.net = { side: 0, seat: 0 }, FS.Playtest.frame()');
      assert.equal(await p.run('FS.Playtest.playing()'), false);
      await p.run('delete FS.App.match.net, FS.App.toTitle()');
      assert.equal((await p.run('T5.settle()')).matches, 0);
    });
    await ok('the page that closes in the middle: kept as interrupted, never as a loss', async () => {
      await p.run('T5.go({ seed: 75, until: (m) => m.score[0] + m.score[1] > 0 && m.phase === "goal" }), T5.settle()');
      await ready(p, '/?playtest');
      await p.run('T5.settle()');
      assert.equal(await p.run('FS.Playtest.on'), true, 'the switch did not stay on');
      const r = await p.run('FS.PlayStore.open({ now: () => Date.now() + 11 * 60000 }).recover()');
      assert.equal(r.recovered, 1);
      const all = input.importFiles([{ name: 'x', text: (await p.run('FS.PlayStore.open().exportFile()')).text }]);
      assert.deepEqual(all.diagnostics, []);
      const cut = all.matches.filter((m) => m.result.status === 'interrupted');
      assert.equal(cut.length, 1);
      assert.equal(cut[0].result.winner, null);
      assert.equal(cut[0].coverage.goals, 'partial');
    });
    await ok('switched off in the middle of a match, that match is forgotten', async () => {
      await p.run('T5.go({ seed: 76, until: (m, i) => i > 400 })');
      assert.equal(await p.run('FS.Playtest.playing()'), true);
      await p.run('FS.Playtest.turn(false)');
      await p.run('FS.App.toTitle(), FS.Playtest.frame()');
      const s = await p.run('T5.settle()');
      assert.deepEqual([s.matches, s.on, s.playing], [1, false, 0]);
    });
    assert.deepEqual(p.errors, []);
  },

  // A career writes its save at full time: the same bytes, whether anybody records or not.
  async career({ b, ready }) {
    const p = await b.page('?playtest');
    await ready(p);
    await ok('a career match and its save come out the same, and a rematch is a match of its own', async () => {
      const plain = await p.run('T5.go({ seed: 81, begin: T5.career })');
      const saved = JSON.parse(await p.run('T5.store()'));
      assert.equal(plain.state, 'result');
      assert.ok(Object.keys(saved).some((k) => /career/i.test(k)), 'no career was saved: ' + Object.keys(saved));
      await p.run('localStorage.clear()');
      await ready(p, '/?playtest');
      await p.run('FS.Playtest.turn(true)');
      assert.deepEqual(await p.run('T5.go({ seed: 81, begin: T5.career })'), plain);
      assert.deepEqual(JSON.parse(await p.run('T5.store()')), saved);
      assert.equal((await p.run('T5.settle()')).matches, 1);
      await p.run('T5.go({ seed: 82 }), T5.settle()');
      await p.run('T5.go({ seed: 83, begin: (A) => { A.startMatch(); FS.Playtest.frame(); A.kick(true); } }), T5.settle()');
      const file = await p.run('FS.PlayStore.open().exportFile()');
      const got = input.importFiles([{ name: file.name, text: file.text }]);
      assert.deepEqual(got.diagnostics, []);
      assert.deepEqual(got.matches.map((m) => m.setup.mode + ' ' + m.result.status).sort(), ['career completed', 'cpu completed', 'cpu completed', 'cpu quit']);
      assert.equal(new Set(got.matches.map((m) => m.matchId)).size, 4);
      // Nothing of the career itself: no word of its save in the file.
      for (const w of ['attempt', 'fixture', 'xp', 'roster', 'context', 'name']) assert.ok(!file.text.includes('"' + w + '"'), w);
    });
    assert.deepEqual(p.errors, []);
  },

  // Matches of the balance bench next to one he played. The bench comes with Wave 4: until it is
  // here, W5_SIM names a file that tools/wave5/sim/run.js or join.js has written.
  async cpu({ b, shot, go, ready }) {
    const own = path.join(__dirname, '..', 'w4kit.js');
    if (!process.env.W5_SIM && !fs.existsSync(own)) return console.log('  --  CPU matches in the report: skipped, there is no tools/w4kit.js yet and W5_SIM names no file');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w5-play-'));
    try {
      let sim = process.env.W5_SIM && path.resolve(process.env.W5_SIM);
      if (!sim) {
        sim = path.join(dir, 'sim.json');
        await promisify(execFile)(process.execPath, [path.join(__dirname, 'sim', 'run.js'), '--out', sim, '--pairs', '4', '--scenario', 'crews,squads']);
      }
      const p = await b.page('?playtest');
      await ready(p);
      await p.run('FS.Playtest.turn(true)');
      await ok('real CPU matches and a played one in the same report, never mixed', async () => {
        await p.run('T5.go({ seed: 74, until: (m) => m.phase === "play" && m.clock < m.duration - 20 }), FS.App.quitMatch(), FS.Playtest.frame(), T5.settle()');
        await go(p, REPORT + '?device');
        assert.ok(await p.until("window.W5 && document.querySelector('#source').value === 'human-playtest'", 15), 'no playtest');
        const text = fs.readFileSync(sim, 'utf8');
        const matches = input.importFiles([{ name: 'sim.json', text }]).matches;
        await p.run("document.getElementById('tab-data').click()");
        const root = (await p.say('DOM.getDocument')).root.nodeId;
        const { nodeId } = await p.say('DOM.querySelector', { nodeId: root, selector: 'input[type=file]' });
        await p.say('DOM.setFileInputFiles', { nodeId, files: [sim] });
        assert.ok(await p.until("[...document.querySelectorAll('#source option')].some((o) => o.value === 'cpu-sim')", 10), 'the file did not go in');
        for (const [source, n] of [['human-playtest', 1], ['cpu-sim', matches.length]]) {
          await p.run("(() => { const s = document.querySelector('#source'); s.value = '" + source + "'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
          await wait(0.3);
          assert.match(await p.run("document.querySelector('#loaded').textContent"), new RegExp('showing ' + n + ' of ' + n + ' match'));
        }
        const want = metrics.analyze(matches, { sources: ['cpu-sim'] });
        const here = await p.run(`JSON.stringify(W5.metrics.analyze(W5.input.importFiles([{ name: 'sim.json', text: ${JSON.stringify(text)} }]).matches, { sources: ['cpu-sim'] }))`);
        assert.equal(here, JSON.stringify(want));
        for (const tab of ['overview', 'matches', 'shots', 'fights', 'builds', 'data']) {
          await p.run(`document.getElementById('tab-${tab}').click()`);
          await wait(0.2);
          assert.ok(!(await p.run("document.querySelector('#view').innerText")).includes('could not be drawn'), tab);
          await shot(p, '7-cpu-' + tab);
        }
      });
      assert.deepEqual(p.errors, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  },

  // Browsers that will not keep anything.
  async refused({ b, ready }) {
    const p = await b.page('');
    await ready(p);
    const plain = await p.run('T5.go({ seed: 71 })');
    const saved = await p.run('T5.store()');
    await Promise.race([p.close(), wait(2)]); // now and then a browser does not answer that
    for (const [what, js] of [
      ['a browser without storage of this kind', "Object.defineProperty(window, 'indexedDB', { value: undefined })"],
      ['a browser that refuses it', "IDBFactory.prototype.open = () => { throw new DOMException('no', 'SecurityError'); }"],
      ['a browser with no room left', "IDBObjectStore.prototype.put = IDBObjectStore.prototype.add = () => { throw new DOMException('full', 'QuotaExceededError'); }"],
    ]) {
      const q = await b.page('');
      await ok(what + ': the match plays out all the same', async () => {
        await q.say('Page.addScriptToEvaluateOnNewDocument', { source: js });
        await q.run('localStorage.clear()');
        await ready(q, '/?playtest');
        await q.run('FS.Playtest.turn(true)');
        await q.run('FS.Playtest.on = true'); // as if it had been on and then gone wrong
        assert.deepEqual(await q.run('T5.go({ seed: 71 })'), plain);
        await wait(0.4);
        assert.equal(await q.run('T5.store()'), saved);
        assert.deepEqual(q.errors, []);
      });
      await Promise.race([q.close(), wait(2)]);
    }
  },

  // The game's own sw.js and js/offline.js, and then a server that answers nobody.
  async offline({ b, ready }) {
    const p = await b.page('?playtest');
    await ready(p);
    await ok('with no internet the kept copy of the game records all the same', async () => {
      const kept = "caches.keys().then(async (names) => { const n = names.filter((x) => x.startsWith('fightsoccer-game-')); if (!n.length) return null; const c = await caches.open(n[n.length - 1]); return (await c.match(new URL('./', location.href).href)) ? (await c.keys()).map((r) => new URL(r.url).pathname) : null; })";
      let files = null;
      for (let i = 0; i < 150 && !files; i++) files = (await p.run(kept)) || (await wait(0.1));
      assert.ok(files, 'no copy was kept');
      for (const f of SCRIPTS) assert.ok(files.includes('/' + f), f + ' is not in the copy');
      line.down = true;
      await ready(p, '/?playtest');
      await p.run('FS.Playtest.turn(true)');
      assert.equal((await p.run('T5.go({ seed: 71 })')).state, 'result');
      assert.equal((await p.run('T5.settle()')).matches, 1);
      const file = await p.run('FS.PlayStore.open().exportFile()');
      assert.equal(input.importFiles([{ name: file.name, text: file.text }]).counts.accepted, 1);
      // Nothing recorded goes into the game's copy.
      assert.deepEqual((await p.run(kept)).sort(), files.sort());
      assert.deepEqual(p.errors, []);
    });
  },

  async phone({ b, shot, ready }) {
    const phone = await b.page('?playtest', { w: 844, h: 390, scale: 2, phone: true });
    await ok('on a phone the panel fits, and during play there is only a small mark under the pitch', async () => {
      await ready(phone);
      await phone.run('T5.settle()');
      await phone.run("document.querySelector('#playtest button').click()");
      await wait(0.3);
      const r = await phone.run("(() => { const r = document.querySelector('#playtest .in').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom]; })()");
      assert.ok(r.every((x) => x >= 0), String(r));
      await shot(phone, '5-phone-panel');
      await phone.run('T5.go({ seed: 77, until: (m, i) => i > 200 })');
      assert.equal(await phone.run("getComputedStyle(document.getElementById('playtest')).display"), 'none');
      await phone.run('FS.App.toTitle(), FS.Playtest.turn(true)');
      await phone.run('T5.go({ seed: 77, until: (m, i) => i > 200 })');
      const mark = await phone.run("(() => { const r = document.getElementById('playtest').getBoundingClientRect(); return [r.top, innerHeight - r.bottom, r.height]; })()");
      assert.ok(mark[0] > 355 && mark[1] >= 0 && mark[2] > 0, 'the mark is in the way: ' + mark);
      assert.equal(await phone.run("getComputedStyle(document.getElementById('playtest')).pointerEvents"), 'none');
      assert.equal(await phone.run("!!document.querySelector('#playtest .in')"), false);
      await wait(0.2);
      await shot(phone, '6-phone-play');
      assert.deepEqual(phone.errors, []);
    });
  },
};

async function main() {
  if (only && !Object.prototype.hasOwnProperty.call(PARTS, only)) throw new Error('No part ' + only + '. There are: ' + Object.keys(PARTS).join(', '));
  const names = only ? [only] : Object.keys(PARTS);
  // More than three browsers drawing at once only wait for each other.
  const ends = [];
  const queue = names.map((name, i) => [name, i]);
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) [ends[job[1]]] = await Promise.allSettled([part(job[0], PARTS[job[0]])]);
  };
  await Promise.all([worker(), worker(), worker()]);
  if (ends.every((e) => e.status === 'rejected' && /no Chrome/.test(String(e.reason)))) return console.log('  --  skipped: there is no Chrome on this computer');
  ends.forEach((e, i) => {
    if (e.status === 'fulfilled') return;
    bad++;
    console.log('  NO  the part ' + names[i] + ' stopped\n      ' + String(e.reason.stack || e.reason));
  });
  console.log(bad ? 'wave5 playcheck: ' + bad + ' FAILED, ' + n + ' passed' : 'wave5 playcheck: all ' + n + ' passed');
  process.exitCode = bad ? 1 : 0;
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
