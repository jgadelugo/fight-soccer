'use strict';
// The installed game being updated: an older published version with its offline copy and
// a career, then this build at the same address, in headless Chrome with an empty profile.
//   node tools/w4d-upgradecheck.js                 v45 (live), v44, v37, v36, an early one and the first
//   node tools/w4d-upgradecheck.js 5b3987a         only those commits; next: only this version to a later one
// For each: the update cut half way, at a script of the page or at one it only names for later, leaves
// the old version working with no internet; a
// server that fails or is slow gives the old copy; the whole update brings one version,
// never a mixture, the old copy goes, the career is untouched, and with no internet the
// new version opens. The files the page only names, for whoever turns the new player graphics on, are
// in the copy too and do not run by themselves; turned on with no internet, every one of them comes from
// the new version. A copy of the saves made in the old version is put back in the new one, undone and
// redone. Needs the repository's history, git, tar and Chrome or Edge.
// And a page that is still open when the next version comes out gets the graphics of its own version,
// for itself and for the worker that draws them.
// Not a phone and not GitHub Pages: a small server that answers the way Pages does.
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { browser, wait } = require('./venezuela-shot.js');
const K = require('./compatkit.js');

const root = path.join(__dirname, '..');
const OLD = [
  { commit: '8573090', save: 'ven/veteran', about: 'v45, what is live' },
  { commit: '5b3987a', save: 'ven/veteran', about: 'v44' },
  { commit: '7da63a3', save: 'ven/veteran', about: 'v37' },
  { commit: '9a3afaa', save: 'ven/veteran', about: 'v36, Venezuela' },
  { commit: '851a279', save: 'v14/veteran', about: 'v14, Buenos Aires' },
  { commit: '7344f17', save: 'legends/veteran', about: 'the first with an offline copy' },
];
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const hash = (b) => crypto.createHash('sha1').update(b).digest('hex');

let bad = 0;
const ok = (yes, name, more) => {
  if (!yes) bad++;
  console.log((yes ? 'ok   ' : 'FAIL ') + name + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 700)));
  return !!yes;
};

// The files of one version, and what index.html asks for: { url path -> hash }.
function manifest(dir) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const paths = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^":]+)"/g)].map((m) => '/' + m[1]);
  paths.push('/icons/icon-512.png');
  const q = { '/': hash(Buffer.from(html)) };
  for (const p of paths) q[p] = hash(fs.readFileSync(path.join(dir, p.split('?')[0])));
  return q;
}
// Of those: the scripts that run when the page opens, and the ones it only names for later.
const tags = (dir, re) => [...fs.readFileSync(path.join(dir, 'index.html'), 'utf8').matchAll(re)].map((m) => '/' + m[1]);
const atOnce = (dir) => tags(dir, /<script\b[^>]*?\bsrc="([^":]+)"/g);
const forLater = (dir) => tags(dir, /<link rel="later" href="([^":]+)"/g);
const alike = (a, b) => a.length === b.length && a.every((k) => b.includes(k));
function checkout(commit) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-upg-'));
  execFileSync('git', ['archive', '-o', path.join(dir, 'game.tar'), commit, 'index.html', 'js', 'sw.js', 'icons', 'manifest.webmanifest'], { cwd: root });
  execFileSync('tar', ['-xf', 'game.tar'], { cwd: dir });
  fs.unlinkSync(path.join(dir, 'game.tar'));
  return dir;
}

// One address whose contents can be swapped. state: { dir, down, slow (ms), break (RegExp), status,
// cut (RegExp): never given to the worker while it makes its copy, only to the page }
function host(state) {
  return (port) => {
    const server = http.createServer((req, res) => {
      const url = req.url.split('?')[0];
      if (state.down || (state.break && state.break.test(url))) return req.socket.destroy();
      if (state.status) return res.writeHead(state.status).end('no');
      // The worker asks for its copy with no-cache (sw.js, get), and the browser says so.
      if (state.cut && state.cut.test(url) && req.headers['cache-control']) return (state.lost = (state.lost || 0) + 1), req.socket.destroy();
      // What the page itself is given from here, and not for the copy.
      if (state.given && !req.headers['cache-control']) state.given.push(url);
      const send = () => {
        const file = path.join(state.dir, url === '/' ? 'index.html' : url);
        if (!file.startsWith(state.dir + path.sep) || !TYPE[path.extname(file)] || !fs.existsSync(file)) return res.writeHead(404).end();
        const body = fs.readFileSync(file);
        const tag = '"' + hash(body) + '"';
        const head = { 'content-type': TYPE[path.extname(file)], etag: tag, 'cache-control': 'max-age=600' };
        if (req.headers['if-none-match'] === tag) return res.writeHead(304, head).end();
        res.writeHead(200, head);
        res.end(body);
      };
      if (state.slow) setTimeout(send, state.slow);
      else send();
    });
    return new Promise((go) => server.listen(port, '127.0.0.1', () => go(server)));
  };
}

// What every offline copy holds: [{ name, whole, files: { path: sha1 } }]
const CACHES = `(async () => {
  const out = [];
  for (const name of (await caches.keys()).sort()) {
    const c = await caches.open(name);
    const files = {};
    for (const q of await c.keys()) {
      const u = new URL(q.url);
      const d = await crypto.subtle.digest('SHA-1', await (await c.match(q)).arrayBuffer());
      files[u.pathname + u.search] = [...new Uint8Array(d)].map((n) => n.toString(16).padStart(2, '0')).join('');
    }
    out.push({ name, whole: '/' in files, files });
  }
  return out;
})()`;
// The files the open page was made of, asked for again the way it asked: through the worker.
const RUNNING = `(async () => {
  const out = {};
  for (const s of document.querySelectorAll('script[src]')) {
    const u = new URL(s.src);
    if (u.pathname.includes('/vendor/')) continue;
    const d = await crypto.subtle.digest('SHA-1', await (await fetch(s.src)).arrayBuffer());
    out[u.pathname + u.search] = [...new Uint8Array(d)].map((n) => n.toString(16).padStart(2, '0')).join('');
  }
  return out;
})()`;
// Every script the page has fetched, run or not.
const ASKED = "performance.getEntriesByType('resource').map((q) => new URL(q.name)).map((u) => u.pathname + u.search).filter((n) => n.startsWith('/js/'))";
// A match between the computer and itself: its clock runs, and all eight players are new ones.
async function drawsNew(p) {
  if (!(await p.run("FS.Graphics.state === 'on'"))) return false;
  await p.run("(() => { FS.App.enter(new FS.Match({ venue: 'rio', teams: [0, 1], humans: [null, null], duration: 90, replay: true })); FS.Comic.count.clear(); return 1; })()");
  const went = await p.until('FS.App.match.time > 1.5 && FS.Comic.count.cached > 200', 30);
  return went && (await p.run("FS.Comic.count.old === 0 && FS.Graphics.state === 'on'"));
}
// What an open page was made of, for when it does not work.
const MADE = `(() => {
  const own = performance.getEntriesByType('resource').filter((q) => q.name.includes('/js/'));
  return { url: location.href, going: window.goingAway, up: !!(window.FS && FS.App), versions: [...new Set([...document.querySelectorAll('script[src]')].map((q) => q.src.split('?')[1]))], from: performance.getEntriesByType('navigation').map((q) => [q.transferSize, q.workerStart > 0]), lost: own.filter((q) => !q.decodedBodySize).map((q) => q.name).slice(0, 5) };
})()`;
const wrong = (got, want) => Object.keys(got).filter((k) => got[k] !== want[k]);
const missing = (got, want) => Object.keys(want).filter((k) => !(k in got));

async function open(p, b, warm) {
  // The browser's own short-term memory is emptied, as on the next day, so that what answers
  // without the server is the offline copy. warm: it is left as it is, as a minute later.
  if (!warm) await p.say('Network.clearBrowserCache');
  await p.run('window.goingAway = 1').catch(() => {});
  await p.say('Page.navigate', { url: b.base });
  return p.until("!window.goingAway && document.readyState === 'complete' && window.FS && FS.App", 30);
}
// Waits for one whole copy holding what `want` holds, and returns all the copies.
async function copied(p, want, secs) {
  let all = [];
  for (let i = 0; i < (secs || 40) * 2; i++) {
    all = await p.run(CACHES).catch(() => []);
    if (all.length === 1 && all[0].whole && !wrong(all[0].files, want).length && !missing(all[0].files, want).length) break;
    await wait(0.5);
  }
  return all;
}
const storage = (p) => p.run('Object.assign({}, localStorage)');

async function upgrade(q, newDir, NEW) {
  const t = q.commit + ' (' + q.about + '): ';
  const oldDir = checkout(q.commit);
  const OLDF = manifest(oldDir);
  const LATER = forLater(newDir);
  const state = { dir: oldDir };
  const b = await browser(host(state));
  try {
    const p = await b.page('');
    ok(await p.until('navigator.serviceWorker.controller', 30), t + 'the worker takes the page');
    let all = await copied(p, OLDF);
    ok(all.length === 1 && all[0].whole && !missing(all[0].files, OLDF).length, t + 'the old version has its whole copy', all.map((c) => [c.name, c.whole, missing(c.files, OLDF).slice(0, 3)]));
    const first = all[0].name;
    const store = K.get(q.save).store;
    await p.run(Object.keys(store).map((k) => 'localStorage.setItem(' + JSON.stringify(k) + ',' + JSON.stringify(store[k]) + ')').join(';'));
    ok(await open(p, b), t + 'the old version opens its save');
    const before = await storage(p);
    // A copy of it, as somebody keeps one before an update: a file, or the code alone before there were files.
    const kept = await p.run('(() => { const all = FS.Save.collect(localStorage); return FS.Save.fileOf ? FS.Save.fileOf(all) : FS.Save.toCode(all); })()');
    ok(!!kept && kept.length > 500, t + 'a copy of the saves is made in the old version');

    // ---- the update is cut half way: one script of the new version never arrives
    // Cut before the new version is there: on a slow computer the copy may begin before the
    // page is seen to be open, and would be whole. Then the same with a file that is only named for
    // later: the page opens without it, so nobody would notice until the day he wants it.
    for (const [cut, name] of [[/\/js\/stars\.js$/, 'a script of the page'], [/\/js\/comic\/art\/plain\.js$/, 'a script for later']]) {
      const c = t + 'cut half way at ' + name + ': ';
      state.cut = cut;
      state.lost = 0;
      state.dir = newDir;
      ok(await open(p, b), c + 'the new page opens with internet');
      await p.run("navigator.serviceWorker.ready.then((r) => r.active.postMessage('keep'))");
      await wait(7);
      ok(state.lost > 0, c + 'it was asked for, and lost');
      all = await p.run(CACHES);
      const whole = all.filter((q) => q.whole);
      ok(whole.length === 1 && whole[0].name === first && !wrong(whole[0].files, OLDF).length && !missing(whole[0].files, OLDF).length, c + 'the old copy is as it was, and alone', all.map((q) => [q.name, q.whole, wrong(q.files, OLDF).slice(0, 3)]));
      // a copy left without its page, as a browser closed while writing would leave it
      await p.run("caches.open('fightsoccer-game-999999999999999').then((c) => c.put('js/core.js?v=99', new Response('broken')))");
      state.cut = null;
      state.down = true;
      ok(await open(p, b), c + 'with no internet the game opens', await p.run(MADE).catch(String));
      const ran = await p.run(RUNNING);
      ok(!wrong(ran, OLDF).length && alike(Object.keys(ran), atOnce(oldDir)), c + 'and it is the old version, every script', wrong(ran, OLDF).slice(0, 4));
      const held = K.lost(K.ledger(before), K.ledger(await storage(p)));
      ok(!held.length, c + 'the save is as it was', held.slice(0, 4));
      state.down = false;
    }
    let got;

    // ---- a server that answers with errors, and one that is too slow
    state.status = 503;
    ok(await open(p, b), t + 'the server fails: the game opens');
    got = await p.run(RUNNING);
    ok(!wrong(got, OLDF).length, t + 'the server fails: from the old copy', wrong(got, OLDF).slice(0, 4));
    state.status = 0;
    state.slow = 6000;
    ok(await open(p, b), t + 'the server is slow: the game opens', await p.run(MADE).catch(String));
    got = await p.run(RUNNING);
    ok(!wrong(got, OLDF).length, t + 'the server is slow: from the old copy, not a mixture', wrong(got, OLDF).slice(0, 4));
    state.slow = 0;
    // What the slow server still owes holds the browser's few connections; a page asked for
    // behind them would rightly come from the copy again.
    await wait(10);

    // ---- the whole update
    ok(await open(p, b), t + 'internet again');
    got = await p.run(RUNNING);
    ok(!wrong(got, NEW).length, t + 'the page and every script are the new version', wrong(got, NEW).slice(0, 4));
    all = await copied(p, NEW);
    ok(all.length === 1 && all[0].name !== first && !wrong(all[0].files, NEW).length && !missing(all[0].files, NEW).length, t + 'the new copy is whole and the old one gone', all.map((c) => [c.name, c.whole, wrong(c.files, NEW).slice(0, 3), missing(c.files, NEW).slice(0, 3)]));

    // ---- and with no internet
    state.down = true;
    ok(await open(p, b), t + 'offline after the update: it opens');
    got = await p.run(RUNNING);
    ok(!wrong(got, NEW).length && alike(Object.keys(got), atOnce(newDir)), t + 'offline after the update: ' + Object.keys(got).length + ' scripts, all new', wrong(got, NEW).slice(0, 4));
    // The new graphics are in the copy, and only run for whoever turns them on.
    const early = await p.run(ASKED);
    ok(LATER.length > 10 && LATER.every((k) => k in NEW) && !LATER.some((k) => k in got || early.includes(k)) && (await p.run("!FS.Comic && FS.Graphics.state === 'off'")), t + 'the ' + LATER.length + ' files for later have not run', early.filter((k) => LATER.includes(k)));
    let lost = K.lost(K.ledger(before), K.ledger(await storage(p)));
    ok(!lost.length, t + 'the save lost nothing by opening', lost.slice(0, 4));

    // Offline, through the game itself: both careers, a career match, Venezuela, a Legend,
    // and CHALLENGE A FRIEND.
    const went = await p.run(`(async () => {
      const out = {};
      const frame = () => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(go)));
      for (const slot of ['classic', 'rookie']) {
        const c = FS.Career.create({ slot, storage: localStorage });
        out[slot] = c.load();
      }
      FS.Road.open(Object.keys(localStorage).includes(FS.CareerSave.keyOf('rookie')) ? 'rookie' : 'classic');
      await frame();
      out.road = FS.App.state;
      out.ven = !!FS.CareerChapters.get('ven') && !!FS.VenezuelaView;
      out.crew = typeof FS.Crew;
      out.legends = FS.Legends.store.list.length;
      return out;
    })()`).catch((e) => String(e));
    ok(typeof went === 'object' && went.road === 'career' && went.ven && went.crew !== 'undefined', t + 'offline: careers, Venezuela, Legends and CHALLENGE A FRIEND are there', went);
    lost = K.lost(K.ledger(before), K.ledger(await storage(p)));
    ok(!lost.length, t + 'the save still has all it had', lost.slice(0, 4));

    // Still no internet: the new player graphics, for the first time on this device, then a match.
    await p.run('FS.Graphics.turn(true); 1');
    ok(await p.until("FS.Graphics.state === 'on'", 30), t + 'offline: the new player graphics turn on', await p.run('FS.Graphics.state'));
    got = await p.run(RUNNING);
    const extra = Object.keys(got).filter((k) => !atOnce(newDir).includes(k));
    ok(alike(extra, LATER) && !wrong(got, NEW).length, t + 'offline: all ' + LATER.length + ' of their files run, every one of the new version', [missing(got, NEW).filter((k) => LATER.includes(k)), wrong(got, NEW)]);
    ok(await drawsNew(p), t + 'offline: and a match is drawn with them, nobody the old way', await p.run('FS.Comic && FS.Comic.count'));
    ok(await open(p, b) && (await p.until("FS.Graphics.state === 'on'", 30)), t + 'offline: opened again, they are on by themselves');
    got = await p.run(RUNNING);
    ok(alike(Object.keys(got), atOnce(newDir).concat(LATER)) && !wrong(got, NEW).length && (await drawsNew(p)), t + 'offline: from the same files, and drawn', wrong(got, NEW));
    await p.run('FS.Graphics.turn(false); 1');
    ok(await p.run("FS.Graphics.state === 'off' && FS.Render.artist === null"), t + 'offline: and off again');
    lost = K.lost(K.ledger(before), K.ledger(await storage(p)));
    ok(!lost.length, t + 'and the save has lost nothing by it', lost.slice(0, 4));

    // ---- the copy from the old version, on a device that has lost everything, still with no internet
    {
      const back = async (js) => {
        const done = await p.run(js);
        return [done, K.lost(own, K.ledger(await storage(p))).filter((w) => !/^aside/.test(w))]; // a copy has no career that was put aside
      };
      const own = K.ledger(before);
      await p.run('localStorage.clear()');
      ok((await open(p, b)) && (await p.run('FS.Graphics.state')) === 'off', t + 'the copy: an empty device opens, with the original graphics');
      let [done, gone] = await back('(() => { window.theCopy = FS.Save.fromText(' + JSON.stringify(kept) + ').data; return !!theCopy && FS.Save.restore(localStorage, theCopy); })()');
      ok(done === true && !gone.length, t + 'the copy: put back, nothing missing', [done, gone.slice(0, 4)]);
      [done, gone] = await back('FS.Save.undo(localStorage)');
      ok(done === true && gone.length > 0, t + 'the copy: undone, it is gone again', [done, gone.length]);
      [done, gone] = await back('FS.Save.undo(localStorage)');
      ok(done === true && !gone.length, t + 'the copy: and redone, all there', [done, gone.slice(0, 4)]);
      ok(await open(p, b), t + 'the copy: the game opens with it');
      gone = K.lost(own, K.ledger(await storage(p))).filter((w) => !/^aside/.test(w));
      ok(!gone.length, t + 'the copy: and has lost nothing by opening', gone.slice(0, 4));
    }
    ok(!p.errors.filter((e) => !/Failed to load resource|ERR_|asked the network/.test(e)).length, t + 'no errors in the page', p.errors.slice(0, 3));
    await p.close();
  } finally {
    await b.close();
    fs.rmSync(oldDir, { recursive: true, force: true });
  }
}

// The update after this one: a page of the next version whose script gets lost on the way must
// not be given this version's script instead. The worker that decides is this version's own.
async function next(NEW) {
  const t = 'the next version: ';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-upg-'));
  for (const f of ['js', 'icons', 'index.html', 'sw.js', 'manifest.webmanifest']) fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  fs.writeFileSync(path.join(dir, 'index.html'), html.replace(/[?]v=(\d+)"/g, (all, n) => '?v=' + (Number(n) + 1) + '"'));
  // Its graphics are others: a mixture would show in what the server was asked for.
  const GRAPHICS = forLater(root).map((k) => k.split('?')[0]).concat('/js/personaart.js');
  for (const f of GRAPHICS) fs.appendFileSync(path.join(dir, f), '\n// the next version\n');
  const state = { dir: root };
  const b = await browser(host(state));
  try {
    const p = await b.page('');
    await p.until('navigator.serviceWorker.controller', 30);
    const all = await copied(p, NEW);
    ok(all.length === 1 && !missing(all[0].files, NEW).length, t + 'this version has its whole copy');
    // It comes out while a page of this version is open, and only then somebody turns the graphics on.
    // The worker of the copy has been stopped by then, as browsers do after half a minute.
    for (const how of ['from the web', 'from the copy']) {
      const c = t + 'graphics turned on late, on a page ' + how + ': ';
      state.dir = dir;
      state.cut = /\/js\/stars\.js$/; // the copy stays this version's
      if (how === 'from the copy') {
        state.slow = 6000;
        ok(await open(p, b), c + 'it opens');
        state.slow = 0;
        await wait(8); // what the slow server still owes
        ok(!wrong(await p.run(RUNNING), NEW).length, c + 'and is this version');
      }
      await p.say('Network.clearBrowserCache');
      await p.say('ServiceWorker.enable');
      await p.say('ServiceWorker.stopAllWorkers');
      state.given = [];
      await p.run('FS.Graphics.turn(true); 1');
      ok((await p.until("FS.Graphics.state === 'on'", 30)) && (await drawsNew(p)) && (await p.run('FS.Comic.Frames.stats().worker')), c + 'they draw a match, with their worker', await p.run('[FS.Graphics.state, FS.Comic && FS.Comic.count]'));
      const theirs = state.given.filter((u) => GRAPHICS.includes(u));
      ok(!theirs.length, c + 'and none of them is the next version', theirs);
      state.given = null;
      await p.run('FS.Graphics.turn(false); 1');
    }
    state.cut = null;
    // It is published while the game is open, and the internet goes while it is being copied.
    // The browser then holds the new page and most of its scripts for some minutes.
    state.dir = dir;
    state.cut = /\/js\/stars\.js$/;
    await p.run("navigator.serviceWorker.ready.then((r) => r.active.postMessage('keep'))");
    await wait(3);
    state.down = true;
    ok(await open(p, b, true), t + 'cut off while copied, and opened at once with no internet: the game opens');
    const had = await p.run(RUNNING).catch(String);
    ok(typeof had === 'object' && Object.keys(had).length > 100 && !wrong(had, NEW).length, t + 'and it is this version, every script', typeof had === 'object' ? wrong(had, NEW).slice(0, 4) : had);
    state.down = false;
    state.cut = null;
    state.break = /\/js\/save\.js$/;
    // On a very busy computer the page can take longer than the worker waits, and then it is
    // rightly this version's, from the copy. That says nothing about a lost script: once more.
    for (let i = 0; i < 4; i++) {
      await p.say('Network.clearBrowserCache');
      await p.run('window.goingAway = 1');
      await p.say('Page.navigate', { url: b.base });
      await p.until("!window.goingAway && document.readyState === 'complete'", 30);
      const [mine, ms] = await p.run("[[...document.querySelectorAll('script[src]')].some((q) => '/js/save.js' + new URL(q.src).search in " + JSON.stringify(NEW) + "), Math.round(performance.getEntriesByType('navigation')[0].responseStart)]");
      if (!mine) break;
      console.log('     ' + t + 'the page came from the copy after ' + ms + ' ms; opened again');
      await wait(2);
    }
    const got = await p.run("(async () => { const s = [...document.querySelectorAll('script[src]')].map((q) => q.src).find((q) => q.includes('/save.js')); return [s.split('?')[1], await fetch(s).then(() => 'an old one', () => 'none')]; })()");
    ok(got[1] === 'none', t + 'a lost script is missing, not taken from this version', got);
    // This version's own page, on the same bad line, still gets it from the copy.
    state.dir = root;
    ok(await open(p, b), t + 'a lost script of this version comes from the copy, and the game opens');
    state.down = true;
    ok(await open(p, b), t + 'and it still opens with no internet');
  } finally {
    await b.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

(async () => {
  const only = process.argv.slice(2);
  const list = only.length ? only.filter((c) => c !== 'next').map((c) => OLD.find((q) => q.commit === c) || { commit: c, save: 'ven/veteran', about: 'asked for' }) : OLD;
  const NEW = manifest(root);
  const jobs = list.map((q) => () => upgrade(q, root, NEW).catch((e) => ok(false, q.commit + ' stopped', String(e.stack || e))));
  if (!only.length || only.includes('next')) jobs.push(() => next(NEW).catch((e) => ok(false, 'the next version stopped', String(e.stack || e))));
  // Each has a browser of its own: two at a time.
  const lane = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await job();
  };
  await Promise.all([lane(), lane()]);
  console.log(bad ? bad + ' FAILED' : 'The update goes through from ' + (list.map((q) => q.commit).join(', ') || 'this version to the next'));
  process.exitCode = bad ? 1 : 0;
})();
