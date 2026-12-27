'use strict';
// Wave 5B: the whole way, in a real browser: the game, the switch, matches, the file, the report,
// the delete button, and a browser that will not keep anything.
//   node tools/wave5/playcheck.js [folder]      folder: leaves pictures there
// Headless Chrome with a new, empty profile and a free port, so no real save is ever near.
const assert = require('assert');
const path = require('path');
const { browser, wait } = require('../venezuela-shot.js');
const { serve, REPORT } = require('./play.js');
const input = require('./input/input.js');
const metrics = require('./metrics/metrics.js');

const folder = process.argv[2];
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
// game's own tick, his fingers moving by a rule. The same seed is the same match.
const KIT = `window.T5 = {
  seed(n) { let a = n >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; T5.draws++; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  draws: 0,
  real: Math.random,
  clock: 0,
  go(o) {
    const A = FS.App;
    T5.draws = 0;
    T5.seed(o.seed);
    A.toTitle();
    Object.assign(A.cfg, { mode: o.two ? 1 : 0, venue: 0, t1: 0, t2: 1, diff: 2, len: 0, fight: 0, stars: 0, replay: 0, end: o.end || 0 });
    FS.Playtest.frame();
    A.startMatch(null, o.squads);
    FS.Playtest.frame();
    const m = A.match;
    let i = 0;
    for (; i < 20000 && A.state === 'match' && !(o.until && o.until(m, i)); i++) {
      const s = FS.Input.p[0];
      if (m.fight) FS.App.skip = i % 9 === 0;
      A.tick(1 / 30, 1000 + i * 33);
      if (i % 40 === 0) FS.App.skip = m.phase === 'break';
      FS.Playtest.frame();
    }
    Math.random = T5.real;
    return { state: A.state, i, draws: T5.draws, score: m.score, winner: m.winner, stats: m.stats, time: m.time, clock: m.clock, pens: m.pens && m.pens.n, people: m.players.map((p) => [p.x, p.y, p.z, p.state, p.stamina, p.yellow]), ball: [m.ball.x, m.ball.y, m.ball.z, m.ball.kickId] };
  },
  // Lets the store finish what it was given.
  async settle() { await new Promise((r) => setTimeout(r, 300)); return FS.Playtest.status(); },
  store() { return JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]))); },
}; 1`;

async function main() {
  let b;
  try {
    b = await browser(serve);
  } catch (e) {
    if (/no Chrome/.test(String(e))) return console.log('  --  skipped: there is no Chrome on this computer');
    throw e;
  }
  const shot = async (p, name) => folder && p.shot(path.join(folder, name + '.png'));
  const go = async (p, url) => {
    await p.say('Page.navigate', { url: b.base + url.replace(/^\//, '') });
    await wait(0.4);
  };
  const ready = async (p, url) => {
    if (url !== undefined) await go(p, url);
    assert.ok(await p.until("document.readyState === 'complete' && window.FS && FS.App && FS.App.state === 'title' && FS.Playtest", 30), 'the game did not start');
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
    await ok('extra time, a golden goal, two on one device and a match he leaves', async () => {
      await p.run('T5.go({ seed: 72, end: 0 })');
      await p.run('T5.settle()');
      await p.run('T5.go({ seed: 73, two: true })');
      await p.run('T5.settle()');
      await p.run('T5.go({ seed: 74, until: (m) => m.phase === "play" && m.clock < m.duration - 20 }), FS.App.quitMatch(), FS.Playtest.frame()');
      const s = await p.run('T5.settle()');
      assert.equal(s.matches, 4);
    });
    let file;
    await ok('practice, the title screen and anything online are never recorded', async () => {
      await p.run('FS.App.startPractice(), FS.Playtest.frame()');
      assert.equal(await p.run('FS.Playtest.playing()'), false);
      await p.run('FS.App.toTitle(), FS.Playtest.frame()');
      assert.equal(await p.run('FS.Playtest.playing()'), false);
      await p.run('FS.App.cfg.mode = 0, FS.App.startMatch(), FS.App.match.net = { side: 0, seat: 0 }, FS.Playtest.frame()');
      assert.equal(await p.run('FS.Playtest.playing()'), false);
      await p.run('delete FS.App.match.net, FS.App.toTitle()');
      assert.equal((await p.run('T5.settle()')).matches, 4);
    });
    await ok('the file passes the importer whole, and holds nothing about anybody', async () => {
      file = await p.run('FS.PlayStore.open().exportFile()');
      assert.equal(file.ok, true);
      const got = input.importFiles([{ name: file.name, text: file.text }]);
      assert.deepEqual(got.diagnostics, []);
      assert.equal(got.counts.accepted, 4);
      assert.deepEqual(got.matches.map((m) => m.result.status).sort(), ['completed', 'completed', 'completed', 'quit']);
      assert.ok(got.matches.every((m) => m.source === 'human-playtest' && /^v\d+$/.test(m.build)));
      // Every name the game shows, looked for in the file.
      const names = await p.run("[...new Set(FS.TEAMS.flatMap((t) => [t.name, ...t.players.map((q) => q.n)]).concat(FS.STARS.map((s) => s.name)))].filter((s) => s && s.length > 3)");
      assert.ok(names.length > 20);
      for (const w of names) assert.ok(!file.text.toLowerCase().includes('"' + w.toLowerCase() + '"'), 'a name: ' + w);
      for (const w of ['fightsoccer', 'career', '127.0.0.1', 'localhost', 'Mozilla']) assert.ok(!file.text.includes(w), w);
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
      file = await p.run('FS.PlayStore.open().exportFile()');
    });

    await ok('the report opens them, and shows what the command line works out', async () => {
      await go(p, REPORT + '?device');
      assert.ok(await p.until("window.W5 && document.querySelector('#source').value === 'human-playtest'", 15), 'the report shows no playtest');
      assert.match(await p.run("document.querySelector('#loaded').textContent"), /showing 5 of 5 matches/);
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
      assert.equal((await p.run('T5.settle()')).matches, 5);
      await press(p, 'Really delete');
      const s = await p.run('T5.settle()');
      assert.deepEqual([s.matches, s.on], [0, true]);
    });
    await ok('switched off in the middle of a match, that match is forgotten', async () => {
      await p.run('T5.go({ seed: 76, until: (m, i) => i > 400 })');
      assert.equal(await p.run('FS.Playtest.playing()'), true);
      await p.run('FS.Playtest.turn(false)');
      await p.run('FS.App.toTitle(), FS.Playtest.frame()');
      const s = await p.run('T5.settle()');
      assert.deepEqual([s.matches, s.on, s.playing], [0, false, 0]);
    });
    assert.deepEqual(p.errors, []);
    await p.close();

    // ---- browsers that will not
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
      await q.close();
    }

    const phone = await b.page('?playtest', { w: 844, h: 390, scale: 2, phone: true });
    await ok('on a phone the panel fits, and it is out of the way during play', async () => {
      await ready(phone);
      await phone.run('T5.settle()');
      await phone.run("document.querySelector('#playtest button').click()");
      await wait(0.3);
      const r = await phone.run("(() => { const r = document.querySelector('#playtest .in').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom]; })()");
      assert.ok(r.every((x) => x >= 0), String(r));
      await shot(phone, '5-phone-panel');
      await phone.run('T5.go({ seed: 77, until: (m, i) => i > 200 })');
      assert.equal(await phone.run("getComputedStyle(document.getElementById('playtest')).pointerEvents"), 'none');
      assert.equal(await phone.run("!!document.querySelector('#playtest .in')"), false);
      await wait(0.2);
      await shot(phone, '6-phone-play');
      assert.deepEqual(phone.errors, []);
    });
  } finally {
    await b.close();
  }
  console.log(bad ? 'wave5 playcheck: ' + bad + ' FAILED, ' + n + ' passed' : 'wave5 playcheck: all ' + n + ' passed');
  process.exitCode = bad ? 1 : 0;
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
