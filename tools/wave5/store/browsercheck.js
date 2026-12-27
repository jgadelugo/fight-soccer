'use strict';
// The store in a real browser: headless Chrome with a new, empty profile, and a bare page served here on
// 127.0.0.1 at a free port, so no real save is anywhere near. Development only.
// A full disk is tried only against the stand-in: Chrome does not hold IndexedDB to a lowered quota on request.
//   node tools/wave5/store/browsercheck.js   (check.js runs it too; set CHROME if it is somewhere else)
const assert = require('assert');
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { id, record, halfway } = require('./records.js');
const { importFiles, validateMatch } = require('../input/input.js');

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const wait = (ms) => new Promise((go) => setTimeout(go, ms));

// The page holds the store, a clock it can move, and saves like the game's that must not change.
const PAGE = `<!doctype html><meta charset="utf-8"><title>store check</title><link rel="icon" href="data:,">
<script src="/playstore.js"></script>
<script>
window.skew = 0;
window.open_ = () => (window.s = FS.PlayStore.open({ now: () => Date.now() + window.skew }));
open_();
window.saves = () => JSON.stringify([Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]), Object.keys(sessionStorage), document.cookie]);
</script>`;
// Without allow-same-origin the browser refuses storage, as it does where storage is blocked.
const DENIED = `<!doctype html><meta charset="utf-8"><title>denied</title><link rel="icon" href="data:,">
<script src="/playstore.js"></script>
<script>
const s = FS.PlayStore.open();
window.answers = Promise.all([s.status(), s.setOn(true), s.begin('m-' + '0'.repeat(32)), s.recover(), s.exportFile(), s.erase()]);
</script>`;

// For the sender: the server below takes its requests and never answers them.
const SHARING = PAGE + `<script src="/playshare.js"></script>
<script>
window.both = { family: true, public: false };
window.send = () => (window.h = FS.PlayShare.open({ store: s, url: location.origin, defaults: both }));
</script>`;

function serve(posted) {
  const files = {
    '/': ['text/html', PAGE],
    '/denied': ['text/html', DENIED, { 'Content-Security-Policy': 'sandbox allow-scripts' }],
    '/playstore.js': ['text/javascript', fs.readFileSync(path.join(__dirname, '../../../js/playstore.js'))],
    '/share': ['text/html', SHARING],
    '/playshare.js': ['text/javascript', fs.readFileSync(path.join(__dirname, '../../../js/playshare.js'))],
  };
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/v1/matches') {
      const heard = { body: '', headers: req.headers, gone: false };
      posted.push(heard);
      req.on('data', (d) => (heard.body += d));
      res.on('close', () => (heard.gone = true));
      return;
    }
    const f = files[req.url];
    if (!f) return res.writeHead(404).end();
    res.writeHead(200, Object.assign({ 'Content-Type': f[0] + '; charset=utf-8', 'Cache-Control': 'no-store' }, f[2]));
    res.end(f[1]);
  });
  return new Promise((go) => server.listen(0, '127.0.0.1', () => go(server)));
}

async function socket(url) {
  const ws = new WebSocket(url);
  await new Promise((go, no) => ((ws.onopen = go), (ws.onerror = () => no(new Error('no connection to Chrome')))));
  let n = 0;
  const open = new Map();
  const heard = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (!m.id) return heard.forEach((f) => f(m));
    const [go, no] = open.get(m.id);
    open.delete(m.id);
    if (m.error) no(new Error(m.error.message));
    else go(m.result);
  };
  const say = (method, params) =>
    new Promise((go, no) => {
      open.set(++n, [go, no]);
      ws.send(JSON.stringify({ id: n, method, params: params || {} }));
    });
  return { say, heard };
}

async function start(exe, dir) {
  const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--mute-audio', '--disable-background-networking', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
  try {
    const note = path.join(dir, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !(fs.existsSync(note) && fs.readFileSync(note, 'utf8').includes('\n')); i++) await wait(100);
    const [port, door] = fs.readFileSync(note, 'utf8').trim().split('\n');
    const boss = await socket('ws://127.0.0.1:' + port + door);
    return { proc, port, boss };
  } catch (e) {
    proc.kill();
    throw e;
  }
}

async function run() {
  const exe = CHROME.find((f) => fs.existsSync(f));
  if (!exe) {
    console.log('SKIPPED the real browser checks: no Chrome found (set CHROME)');
    return { failed: 0, skipped: true };
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w5store-'));
  let server = null;
  let chrome = null;
  const asked = []; // every address any tab asked for
  const errors = [];
  const posted = []; // what the sender sent here
  let passed = 0;
  let failed = 0;
  try {
    server = await serve(posted);
    const base = 'http://127.0.0.1:' + server.address().port;
    chrome = await start(exe, dir);

    async function tab(where) {
      const { targetId } = await chrome.boss.say('Target.createTarget', { url: 'about:blank', newWindow: true });
      const t = await socket('ws://127.0.0.1:' + chrome.port + '/devtools/page/' + targetId);
      t.heard.push((m) => {
        if (m.method === 'Network.requestWillBeSent') asked.push(m.params.request.url);
        if (m.method === 'Runtime.exceptionThrown') errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 400));
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(JSON.stringify(m.params.args).slice(0, 400));
      });
      await t.say('Page.enable');
      await t.say('Runtime.enable');
      await t.say('Network.enable');
      t.run = async (js) => {
        const r = await t.say('Runtime.evaluate', { expression: js, returnByValue: true, awaitPromise: true });
        if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text);
        return r.result.value;
      };
      t.load = async (at) => {
        if (at) await t.say('Page.navigate', { url: base + at });
        else await t.say('Page.reload');
        await wait(100);
        for (let i = 0; i < 100; i++) {
          if (await t.run("document.readyState === 'complete' && !!window.FS").catch(() => false)) return;
          await wait(100);
        }
        throw new Error('the page did not load');
      };
      await t.load(where);
      return t;
    }
    const check = async (name, work) => {
      try {
        await work();
        passed++;
        console.log('  ok  browser: ' + name);
      } catch (e) {
        failed++;
        console.log('FAIL  browser: ' + name + '\n      ' + String(e.stack || e).split('\n').slice(0, 12).join('\n      '));
      }
    };
    const json = JSON.stringify;

    const a = await tab('/');
    await a.run("localStorage.setItem('fightsoccer.legends', '{\"é\":1}'); localStorage.setItem('fightsoccer.career.v2', 'x\\u0000y')");
    const before = await a.run('saves()');
    const requests = asked.length;

    await check('on at first; on and off survive a reload', async () => {
      assert.strictEqual((await a.run('s.status()')).on, true);
      await a.run('s.setOn(false)');
      assert.deepStrictEqual(await a.run('s.begin(' + json(id(1)) + ')'), { ok: false, reason: 'off' });
      await a.run('s.setOn(true)');
      await a.load();
      assert.strictEqual((await a.run('s.status()')).on, true);
      await a.run('s.setOn(false)');
      await a.load();
      assert.strictEqual((await a.run('s.status()')).on, false);
      await a.run('s.setOn(true)');
    });

    await check('begin, checkpoint, finish and export, and the file imports cleanly', async () => {
      assert.deepStrictEqual(await a.run('s.begin(' + json(id(1)) + ')'), { ok: true });
      assert.deepStrictEqual(await a.run('s.checkpoint(' + json(halfway(1)) + ')'), { ok: true });
      assert.deepStrictEqual(await a.run('s.finish(' + json(record(1)) + ')'), { ok: true, stored: 'new', evicted: 0 });
      await a.load();
      const r = await a.run('s.exportFile()');
      const got = importFiles([{ name: r.name, text: r.text }]);
      assert.deepStrictEqual([got.counts.accepted, got.diagnostics], [1, []]);
      assert.deepStrictEqual(got.matches[0], record(1));
      const st = await a.run('s.status()');
      assert.deepStrictEqual([st.matches, st.bytes, st.playing, typeof st.durable], [1, Buffer.byteLength(json(record(1))), 0, 'boolean']);
    });

    await check('a page that closed in the middle is recovered as interrupted, and a late finish replaces it', async () => {
      await a.run('s.begin(' + json(id(2)) + ').then(() => s.checkpoint(' + json(halfway(2)) + '))');
      await a.run('s.begin(' + json(id(3)) + ')');
      await a.load();
      assert.deepStrictEqual(await a.run('s.recover()'), { ok: true, recovered: 0, lost: 0, evicted: 0 });
      assert.deepStrictEqual(await a.run('(skew = 11 * 60000, s.recover())'), { ok: true, recovered: 1, lost: 1, evicted: 0 });
      const m = JSON.parse((await a.run('s.exportFile()')).text).matches[1];
      assert.deepStrictEqual([m.result.status, validateMatch(m)], ['interrupted', []]);
      assert.strictEqual((await a.run('s.finish(' + json(record(2)) + ')')).stored, 'replaced');
    });

    await check('remove and erase', async () => {
      assert.deepStrictEqual(await a.run('s.remove(' + json(id(1)) + ')'), { ok: true, removed: true });
      assert.deepStrictEqual(await a.run('s.erase()'), { ok: true });
      await a.load();
      const st = await a.run('s.status()');
      assert.deepStrictEqual([st.on, st.matches, st.bytes, st.playing], [true, 0, 0, 0]);
    });

    await check('the 101st match pushes out the first', async () => {
      const last = await a.run(`(async () => {
        const proto = ${json(record(0))};
        let r;
        for (let n = 1; n <= 101; n++) {
          const matchId = 'm-' + n.toString(16).padStart(32, '0');
          await s.begin(matchId);
          r = await s.finish(Object.assign(proto, { matchId }));
        }
        return r;
      })()`);
      assert.deepStrictEqual(last, { ok: true, stored: 'new', evicted: 1 });
      const r = await a.run('s.exportFile()');
      const got = JSON.parse(r.text).matches.map((m) => m.matchId);
      assert.deepStrictEqual([r.matches, got[0], got[99]], [100, id(2), id(101)]);
      assert.strictEqual(importFiles([{ name: r.name, text: r.text }]).counts.accepted, 100);
    });

    await check('two tabs: kept once, and erase reaches a match the other is playing', async () => {
      const b = await tab('/');
      await a.run('s.begin(' + json(id(200)) + ')');
      const both = await Promise.all([a.run('s.finish(' + json(record(200)) + ')'), b.run('s.finish(' + json(record(200)) + ')')]);
      assert.deepStrictEqual(both.map((r) => r.stored).sort(), ['duplicate', 'new']);
      await b.run('s.begin(' + json(id(201)) + ')');
      await a.run('s.erase()');
      assert.deepStrictEqual(await b.run('s.finish(' + json(record(201)) + ')'), { ok: false, reason: 'not-started' });
      assert.strictEqual((await b.run('s.status()')).matches, 0);
    });

    await check('another tab can delete the database: nobody holds it up', async () => {
      const r = await a.run(`new Promise((go) => {
        const q = indexedDB.deleteDatabase('fightsoccer-playtests');
        q.onsuccess = () => go('deleted');
        q.onblocked = () => go('blocked');
      })`);
      assert.strictEqual(r, 'deleted');
      assert.strictEqual((await a.run('s.status()')).matches, 0);
    });

    await check('a database left by a later version is unavailable and not destroyed', async () => {
      await a.run(`s.close(), new Promise((go) => {
        const q = indexedDB.deleteDatabase('fightsoccer-playtests');
        q.onsuccess = () => {
          const up = indexedDB.open('fightsoccer-playtests', 7);
          up.onupgradeneeded = () => up.result.createObjectStore('later').put('kept', 1);
          up.onsuccess = () => go(up.result.close());
        };
      })`);
      assert.deepStrictEqual(await a.run('open_().setOn(true)'), { ok: false, reason: 'unavailable' });
      assert.deepStrictEqual(await a.run('s.erase()'), { ok: false, reason: 'unavailable' });
      const kept = await a.run(`new Promise((go) => {
        const q = indexedDB.open('fightsoccer-playtests');
        q.onsuccess = () => {
          const g = q.result.transaction('later').objectStore('later').get(1);
          g.onsuccess = () => go([q.result.version, g.result, q.result.close()].slice(0, 2));
        };
      })`);
      assert.deepStrictEqual(kept, [7, 'kept']);
    });

    await check('storage denied: every call gives a reason', async () => {
      const d = await tab('/denied');
      const got = await d.run('answers');
      assert.deepStrictEqual(got, Array(6).fill({ ok: false, reason: 'unavailable' }));
    });

    await check('localStorage byte for byte the same, nothing in the caches, no requests but the page itself', async () => {
      assert.strictEqual(await a.run('saves()'), before);
      assert.deepStrictEqual(await a.run('caches.keys()'), []);
      const later = asked.slice(requests);
      assert.deepStrictEqual(later.filter((u) => !u.startsWith('data:') && ![base + '/', base + '/denied', base + '/playstore.js'].includes(u)), []);
      assert.deepStrictEqual(errors, []);
    });

    await check('sharing: a no in one tab gives up the request the other has under way, and empties the queue', async () => {
      await a.run(`s.close(), new Promise((go) => (indexedDB.deleteDatabase('fightsoccer-playtests').onsuccess = () => go()))`);
      const one = await tab('/share');
      const two = await tab('/share');
      const session = 's-' + '2'.repeat(32);
      await one.run('s.setFamily().then(() => s.shareStatus(both))');
      await one.run('s.begin(' + json(id(1)) + ', ' + json({ session }) + ').then(() => s.finish(' + json(record(1)) + '))');
      await one.run('void send()');
      for (let i = 0; i < 100 && !(posted[0] && posted[0].body); i++) await wait(100);
      assert.deepStrictEqual(JSON.parse(posted[0].body), { v: 1, session, matches: [record(1)] });
      const h = posted[0].headers;
      assert.deepStrictEqual([h['content-type'], h.cookie, h.referer, posted[0].gone], ['application/json', undefined, undefined, false]);
      assert.strictEqual((await one.run('h.state()')).sending, true);
      await two.run('void send()'); // it has nothing to do: the match is taken
      assert.deepStrictEqual(await two.run('s.setShare(false)'), { ok: true, choice: false });
      for (let i = 0; i < 50 && !posted[0].gone; i++) await wait(100);
      assert.strictEqual(posted[0].gone, true);
      await wait(3000);
      const st = await one.run('s.shareStatus(both)');
      assert.deepStrictEqual([st.on, st.waiting, st.sent, posted.length], [false, 0, 0, 1]);
      assert.strictEqual((await one.run('h.state()')).sending, false);
      assert.deepStrictEqual(errors, []);
    });
  } catch (e) {
    failed++;
    console.log('FAIL  browser: ' + String(e.stack || e));
  } finally {
    if (chrome) {
      await Promise.race([chrome.boss.say('Browser.close').catch(() => {}), wait(2000)]);
      chrome.proc.kill();
    }
    if (server) {
      server.closeAllConnections();
      server.close();
    }
    await wait(500);
    // Its own profile folder in the temporary folder, made above.
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (e) {
      // Windows still holds a file: the temporary folder gets cleaned some day
    }
  }
  console.log(passed + ' of ' + (passed + failed) + ' checks in a real browser passed');
  return { failed, skipped: false };
}

module.exports = { run };
if (require.main === module) run().then((r) => (process.exitCode = r.failed ? 1 : 0));
