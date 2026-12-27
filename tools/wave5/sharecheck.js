'use strict';
// Wave 5B.5: the whole way in a real browser: somebody just plays, and the matches are in the
// dashboard. Then everything that can go wrong on that way, and every way to say no.
//   node tools/wave5/sharecheck.js [folder] [part]    folder: leaves pictures there, - for none
// Parts (plays, during, offline, no, before, who, dashboard, phone), each with a headless Chrome, a game server
// and a match server of its own on free ports, three at a time. Nothing leaves this computer.
const assert = require('assert');
const path = require('path');
const { browser, wait } = require('../venezuela-shot.js');
const input = require('./input/input.js');
const metrics = require('./metrics/metrics.js');
const { KIT } = require('./kit.js');
const { start } = require('./beta.js');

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

async function part(name, body) {
  let beta;
  const b = await browser(async () => {
    beta = await start({ game: 0, data: 0, report: 0 });
    // browser() closes what it is given; the other two are closed below.
    return beta.gameServer;
  });
  const { data, game, urls } = beta;
  urls.game = b.base.slice(0, -1); // by the name the browser kit knows it by
  const shot = async (p, name) => folder && p.shot(path.join(folder, name + '.png'));
  const open = async (url, o) => {
    const p = await b.page('', o);
    await p.say('Page.navigate', { url: 'about:blank' });
    await ready(p, url);
    return p;
  };
  const ready = async (p, url) => {
    await p.say('Page.navigate', { url: urls.game + (url || '/') });
    await wait(0.4);
    await p.until("document.readyState === 'complete' && window.FS && FS.App && FS.App.state === 'title' && FS.Playtest", 30);
    assert.equal(await p.run("document.getElementById('err').textContent"), '');
    await p.run(KIT);
    await wait(0.3);
  };
  const rows = () => data.db.rows('SELECT * FROM matches ORDER BY day, id');
  // Until the server has so many, or time is up.
  const arrive = async (count, secs = 12) => {
    for (let i = 0; i < secs * 10 && rows().length < count; i++) await wait(0.1);
    return rows();
  };
  const press = async (p, words) => {
    const at = await p.run(`(() => { const q = [...document.querySelectorAll('#playtest button, #settings button')].find((x) => x.textContent.includes(${JSON.stringify(words)}) && !x.disabled); if (!q) return null; q.scrollIntoView({ block: 'center' }); const r = q.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    assert.ok(at, 'no button ' + words);
    for (const type of ['mousePressed', 'mouseReleased']) await p.say('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
    await wait(0.35);
  };
  const settings = (p) => p.run("FS.Playtest.open(), new Promise((r) => setTimeout(r, 500)).then(() => document.getElementById('settings').innerText)");
  // Mistakes of the page. A request to its own match server is none, nor one that gets no answer.
  const errors = (p) => p.errors.filter((e) => !e.startsWith('asked the network for ' + urls.data + '/v1/matches'));
  const later = (p, ms) => p.say('Page.addScriptToEvaluateOnNewDocument', { source: `{ const real = Date.now; Date.now = () => real() + ${ms}; }` });
  try {
    await body({ b, data, game, urls, shot, open, ready, rows, arrive, press, settings, errors, later });
  } finally {
    beta.close();
    await b.close();
  }
}
const QUIT = 'T5.go({ seed: 74, until: (m) => m.phase === "play" && m.clock < m.duration - 20 }), FS.App.quitMatch(), FS.Playtest.frame()';
const share = (p) => p.run('FS.PlayStore.open().shareStatus({ family: true, public: true })');

const PARTS = {
  async plays({ data, shot, open, ready, rows, arrive, settings, errors }) {
    const p = await open('/');
    let on;
    let saved;
    await ok('he opens the game and plays: the matches are on the server, and he has pressed nothing', async () => {
      assert.ok(await p.until('FS.Playtest.sharing', 10), 'sharing is not on');
      on = await p.run('T5.go({ seed: 71 })');
      assert.equal(on.state, 'result');
      saved = await p.run('T5.store()');
      await arrive(1);
      await p.run('T5.go({ seed: 73, two: true })');
      await arrive(2);
      await p.run(QUIT);
      const got = await arrive(3);
      assert.equal(got.length, 3);
      assert.deepEqual(got.map((r) => r.status).sort(), ['completed', 'completed', 'quit']);
    });
    await ok('what arrived is what the device keeps, passes the importer, and says nothing about anybody', async () => {
      const file = await p.run('FS.PlayStore.open().exportFile()');
      const here = new Map(input.importFiles([{ name: 'x', text: file.text }]).matches.map((m) => [m.matchId, m]));
      assert.equal(here.size, 3);
      for (const r of rows()) {
        assert.deepEqual(JSON.parse(r.record), here.get(r.id));
        assert.deepEqual(input.validateMatch(JSON.parse(r.record)), []);
      }
      assert.equal(new Set(rows().map((r) => r.session)).size, 1, 'one visit, one session');
      const all = JSON.stringify(data.db.rows('SELECT * FROM matches')) + JSON.stringify(data.db.rows('SELECT * FROM days'));
      const names = await p.run("[...new Set(FS.TEAMS.flatMap((t) => [t.name, ...t.players.map((q) => q.n)]).concat(FS.STARS.map((s) => s.name)))].filter((s) => s && s.length > 3)");
      assert.ok(names.length > 20);
      for (const w of names) assert.ok(!all.toLowerCase().includes('"' + w.toLowerCase() + '\\"'), 'a name: ' + w);
      for (const w of ['127.0.0.1', 'localhost', 'Mozilla', 'Chrome', 'career', '::1']) assert.ok(!all.includes(w), w);
      assert.ok(rows().every((r) => /^\d{4}-\d\d-\d\d$/.test(r.day)), 'a day, never an hour');
    });
    await ok('the title and SETTINGS say that it is sent, and not that it stays here', async () => {
      await p.run('FS.App.toTitle()');
      assert.match(await p.run('FS.Playtest.notice()'), /go to the game's maker/);
      await wait(0.3);
      await shot(p, 'share-1-title');
      const words = await settings(p);
      assert.match(words, /Sharing: on[^]*3 matches sent from this device so far\. Nothing is waiting/);
      assert.doesNotMatch(words, /stay on this device|on this device only/);
      await shot(p, 'share-2-settings');
      await p.run("[...document.querySelectorAll('#settings button')].find((b) => b.textContent === 'What is sent?').click()");
      await shot(p, 'share-3-what');
    });
    await ok('a new visit is a new session: nothing ties the two together', async () => {
      await ready(p, '/');
      await p.until('FS.Playtest.sharing', 10);
      await p.run(QUIT);
      await arrive(4);
      assert.equal(new Set(rows().map((r) => r.session)).size, 2);
    });
    await ok('the same match plays out the same with sharing off, and the saves are the same', async () => {
      await p.run('localStorage.clear()');
      await ready(p, '/');
      await p.run('FS.Playtest.share(false)');
      assert.deepEqual(await p.run('T5.go({ seed: 71 })'), on);
      assert.equal(await p.run('T5.store()'), saved);
      await wait(4);
      assert.equal(rows().length, 4);
    });
    assert.deepEqual(errors(p), []);
  },

  // The match comes first, however slow the server is.
  async during({ data, open, rows, arrive, errors }) {
    const p = await open('/');
    await p.until('FS.Playtest.sharing', 10);
    await p.run(`window.asked = []; { const real = window.fetch; window.fetch = (u, o) => { if (String(u).includes('/v1/')) asked.push(FS.App.state); return real(u, o); }; } 1`);
    await ok('during a match nothing is sent, even with matches waiting; after it they go', async () => {
      await p.run(QUIT + ', FS.App.startMatch(), FS.Playtest.frame()'); // straight into the next one
      await wait(5);
      assert.equal(await p.run('FS.App.state'), 'match');
      assert.deepEqual(await p.run('asked'), []);
      assert.equal(rows().length, 0);
      await p.run('FS.App.quitMatch(), FS.Playtest.frame()');
      assert.equal((await arrive(2)).length, 2);
      assert.ok((await p.run('asked')).every((s) => s !== 'match'));
    });
    await ok('a server that never answers holds up nothing: the rematch starts at once', async () => {
      await p.run(`window.asked = 0; window.fetch = (u, o) => new Promise((go, no) => { asked++; o.signal && o.signal.addEventListener('abort', () => no(new DOMException('', 'AbortError'))); }); 1`);
      await p.run('T5.go({ seed: 71 })');
      await wait(3);
      assert.equal(await p.run('asked'), 1, 'nothing was under way');
      const t = await p.run('(() => { const t = performance.now(); FS.App.startMatch(); FS.Playtest.frame(); return performance.now() - t; })()');
      assert.equal(await p.run('FS.App.state'), 'match');
      assert.ok(t < 200, 'the rematch took ' + t + ' ms');
      await wait(1);
      assert.ok(await p.run('FS.App.match.clock < FS.App.match.duration || FS.App.match.phase !== "play"'));
    });
    assert.deepEqual(errors(p), []);
  },

  async offline({ data, open, ready, rows, arrive, settings, errors, later }) {
    const p = await open('/');
    await p.until('FS.Playtest.sharing', 10);
    await ok('no answer from the server: he plays on, the matches wait, and SETTINGS says so', async () => {
      data.setMode('down');
      await p.run('T5.go({ seed: 71 })');
      await p.run(QUIT);
      await wait(4);
      assert.equal(rows().length, 0);
      assert.equal((await share(p)).waiting, 2);
      assert.match(await settings(p), /2 matches waiting to be sent/);
    });
    await ok('they survive a reload, and do not storm the server meanwhile', async () => {
      await ready(p, '/');
      await p.run(`window.asked = 0; { const real = window.fetch; window.fetch = (u, o) => { if (String(u).includes('/v1/')) asked++; return real(u, o); }; } 1`);
      for (let i = 0; i < 5; i++) {
        await p.run("FS.Playtest.share(true).then(() => window.dispatchEvent(new Event('online')))"); // every reason to look again
        await wait(1.2);
      }
      assert.ok((await p.run('asked')) <= 1, 'asked ' + (await p.run('asked')) + ' times');
      assert.equal((await share(p)).waiting, 2);
    });
    await ok('the server is back, some hours later: both arrive, once', async () => {
      data.setMode('ok');
      await later(p, 5 * 3600000);
      await ready(p, '/');
      assert.equal((await arrive(2, 15)).length, 2);
      await wait(0.5);
      const s = await share(p);
      assert.deepEqual([s.waiting, s.sent, s.dropped], [0, 2, 0]);
    });
    await ok('the answer is lost on the way: it is sent again, and the server keeps one', async () => {
      await p.run(`{ const real = window.fetch; let first = true; window.fetch = async (u, o) => { const r = await real(u, o); if (first && String(u).includes('/v1/')) { first = false; throw new TypeError('the line went'); } return r; }; } 1`);
      await p.run(QUIT);
      await arrive(3);
      await wait(0.6);
      assert.equal((await share(p)).waiting, 1);
      await later(p, 10 * 3600000);
      await ready(p, '/');
      for (let i = 0; i < 100 && (await share(p)).waiting; i++) await wait(0.1);
      assert.equal((await share(p)).waiting, 0);
      assert.equal(rows().length, 3);
      assert.equal(data.db.rows('SELECT SUM(matches) AS n FROM days')[0].n, 3);
    });
    await ok('the owner has closed it: the queue is let go, and nothing claims to be shared', async () => {
      data.setMode('closed');
      await p.run(QUIT);
      await wait(4);
      assert.equal((await share(p)).waiting, 0);
      await p.run('FS.App.toTitle()');
      assert.match(await p.run('FS.Playtest.notice()'), /on this device only/);
      assert.match(await settings(p), /not taking matches at the moment/);
      assert.equal(rows().length, 3);
    });
    assert.deepEqual(errors(p), []);
  },

  async no({ data, shot, open, ready, rows, arrive, press, settings, errors, later }) {
    const p = await open('/');
    await p.until('FS.Playtest.sharing', 10);
    await ok('Stop sharing lets go of what waits, for good, and says that nothing is sent', async () => {
      data.setMode('down');
      await p.run(QUIT);
      await wait(3);
      assert.equal((await share(p)).waiting, 1);
      await p.run('FS.App.toTitle()');
      await settings(p);
      await press(p, 'Stop sharing');
      assert.match(await p.run("document.getElementById('settings').innerText"), /Match recording: on[^]*Sharing: off[^]*Nothing is sent/);
      await shot(p, 'share-4-off');
      data.setMode('ok');
      await later(p, 5 * 3600000);
      await ready(p, '/');
      await p.run(QUIT); // recorded, not shared
      await wait(5);
      assert.equal(rows().length, 0);
      assert.equal(await p.run('FS.Playtest.on && !FS.Playtest.sharing'), true);
      assert.match(await p.run('FS.Playtest.notice()'), /on this device only/);
    });
    await ok('on again: only what begins from then on', async () => {
      await settings(p);
      await press(p, 'Share matches');
      await wait(4);
      assert.equal(rows().length, 0);
      await press(p, 'Close');
      await p.run(QUIT);
      assert.equal((await arrive(1)).length, 1);
      assert.equal((await p.run('FS.PlayStore.open().status()')).matches, 3);
    });
    await ok('no in the middle of sending: it is broken off, and the late answer brings nothing back', async () => {
      const aborted = await p.run(`(async () => {
        let cut = false;
        const real = window.fetch;
        window.fetch = (u, o) => new Promise((go, no) => { window.under = true; o.signal.addEventListener('abort', () => { cut = true; no(new DOMException('', 'AbortError')); }); });
        ${QUIT};
        for (let i = 0; i < 80 && !window.under; i++) await new Promise((r) => setTimeout(r, 100));
        if (!window.under) return 'never sent';
        await FS.Playtest.share(false);
        window.fetch = real;
        return cut;
      })()`);
      assert.equal(aborted, true);
      await wait(3);
      assert.equal(rows().length, 1);
      assert.equal((await share(p)).waiting, 0);
    });
    await ok('recording off ends sharing too', async () => {
      await p.run('FS.Playtest.share(true)');
      data.setMode('down');
      await p.run(QUIT);
      await wait(3);
      assert.equal((await share(p)).waiting, 1);
      await p.run('FS.Playtest.turn(false)');
      const s = await share(p);
      assert.deepEqual([s.on, s.waiting], [false, 0]);
      assert.equal(await p.run('FS.Playtest.notice()'), '');
    });
    assert.deepEqual(errors(p), []);
  },

  // Matches from before there was sharing stay where they are.
  async before({ game, urls, open, ready, rows, arrive, errors }) {
    game.share = '';
    const p = await open('/');
    await ok('without an address nothing about sharing is said, and nothing is asked for', async () => {
      await p.until('FS.Playtest.on', 10);
      await p.run('T5.go({ seed: 71 })');
      await p.run(QUIT + ', T5.settle()');
      assert.equal(await p.run('FS.Playtest.notice()'), '● Matches are recorded, on this device only');
      assert.doesNotMatch(await p.run('FS.Playtest.open(), document.getElementById("settings").innerText'), /Sharing/);
      assert.equal((await p.run('FS.PlayStore.open().status()')).matches, 2);
    });
    await ok('then the game learns to share: the old recordings are never sent, the next match is', async () => {
      game.share = urls.data;
      await ready(p, '/');
      await p.until('FS.Playtest.sharing', 10);
      await wait(4);
      assert.equal(rows().length, 0);
      await p.run('FS.Playtest.share(false).then(() => FS.Playtest.share(true))');
      await wait(3);
      assert.equal(rows().length, 0);
      await p.run(QUIT);
      await arrive(1);
      await wait(1);
      assert.equal(rows().length, 1);
      assert.equal((await p.run('FS.PlayStore.open().status()')).matches, 3);
    });
    assert.deepEqual(errors(p), []);
  },

  // Family and everybody else, set apart by js/shareconfig.js.
  async who({ game, open, ready, rows, arrive, errors }) {
    game.public = false;
    const p = await open('/');
    await ok('a stranger is recorded on his device only, and nothing is sent', async () => {
      await p.until('FS.Playtest.on', 10);
      await p.run(QUIT);
      await wait(4);
      assert.equal(rows().length, 0);
      assert.match(await p.run('FS.Playtest.notice()'), /on this device only/);
    });
    await ok('the family link makes it a family device, also the next time without it', async () => {
      await ready(p, '/?family');
      assert.ok(await p.until('FS.Playtest.sharing', 10));
      await ready(p, '/');
      assert.ok(await p.until('FS.Playtest.sharing', 10));
      await p.run(QUIT);
      assert.equal((await arrive(1)).length, 1);
    });
    await ok('his no is stronger than the link', async () => {
      await p.run('FS.Playtest.share(false)');
      await ready(p, '/?family');
      await wait(0.6);
      assert.equal(await p.run('FS.Playtest.sharing'), false);
    });
    assert.deepEqual(errors(p), []);
  },

  async dashboard({ data, urls, shot, open, arrive, errors, b }) {
    const p = await open('/');
    await p.until('FS.Playtest.sharing', 10);
    for (const o of ['{ seed: 71 }', '{ seed: 72 }', '{ seed: 73, two: true }']) await p.run('T5.go(' + o + ')');
    await p.run(QUIT);
    await arrive(4);
    const q = await b.page('', { h: 900 });
    await ok('the dashboard on the same day shows them, with the sums of the command line', async () => {
      await q.say('Page.navigate', { url: urls.report + '/' });
      assert.ok(await q.until("window.W5 && /4 of 4 matches/.test((document.querySelector('#loaded') || {}).textContent || '')", 20), 'they are not there: ' + (await q.run("document.body.innerText.slice(0, 400)")));
      assert.equal(await q.run("document.querySelector('#source').value"), 'human-playtest');
      const text = JSON.stringify({ format: 'fight-soccer-analytics', schemaVersion: 1, matches: data.db.rows('SELECT record FROM matches ORDER BY day, id').map((r) => JSON.parse(r.record)) });
      const want = metrics.analyze(input.importFiles([{ name: 'x', text }]).matches, { sources: ['human-playtest'] });
      assert.equal(want.matchCount, 4);
      const tabs = await q.run("[...document.querySelectorAll('#tabs button')].map((b) => b.id)");
      for (const id of tabs) {
        await q.run(`document.getElementById('${id}').click()`);
        await wait(0.3);
        assert.ok(!(await q.run("document.querySelector('#view').innerText")).includes('could not be drawn'), id);
        await shot(q, 'share-5-' + id.replace('tab-', ''));
      }
    });
    await ok('the token is nowhere in the page', async () => {
      assert.ok(!(await q.run('document.documentElement.outerHTML')).includes(data.token));
      assert.equal((await fetch(urls.data + '/v1/admin/summary?from=2026-01-01&to=2027-12-31')).status, 401);
    });
    assert.deepEqual(q.errors.filter((e) => !e.startsWith('asked the network for ' + urls.report)), []);
    assert.deepEqual(errors(p), []);
  },

  async phone({ shot, open, settings, errors }) {
    const p = await open('/', { w: 740, h: 360, scale: 2, phone: true });
    await ok('on a phone SETTINGS fits, and every button can be reached', async () => {
      await p.until('FS.Playtest.sharing', 10);
      await shot(p, 'share-6-phone-title');
      await settings(p);
      await shot(p, 'share-6-phone-settings');
      const seen = await p.run("(() => { const box = document.querySelector('#settings .in'); return [...box.querySelectorAll('button')].map((b) => { b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && r.height >= 43; }); })()");
      assert.ok(seen.length >= 6 && seen.every(Boolean), String(seen));
      await shot(p, 'share-6-phone-settings-end');
    });
    assert.deepEqual(errors(p), []);
  },
};

(async () => {
  const names = Object.keys(PARTS).filter((k) => !only || k === only);
  if (!names.length) throw new Error('no such part: ' + only);
  try {
    await (await browser(() => new Promise((go) => { const s = require('http').createServer().listen(0, '127.0.0.1', () => go(s)); }))).close();
  } catch (e) {
    if (!/no Chrome found/.test(e.message)) throw e;
    return console.log('  --  skipped: there is no Chrome here');
  }
  const queue = names.slice();
  const one = async () => {
    for (let name; (name = queue.shift()); ) {
      try {
        await part(name, PARTS[name]);
      } catch (e) {
        bad++;
        console.log('  NO  ' + name + '\n      ' + String(e.stack || e).split('\n').slice(0, 9).join('\n      '));
      }
    }
  };
  await Promise.all([one(), one(), one()]);
  console.log(bad ? 'sharecheck: ' + bad + ' FAILED, ' + n + ' fine' : 'sharecheck: all ' + n + ' fine');
  process.exitCode = bad ? 1 : 0;
})();
