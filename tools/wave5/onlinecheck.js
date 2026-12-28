'use strict';
// Wave 5: matches between devices, the whole way: two real pages play each other and the match is on
// the server, or is not when one of them does not share. tools/wave5/online.md
//   node tools/wave5/onlinecheck.js [folder] [part]    folder: leaves pictures there, - for none
// Parts (room, friends, live), each with a headless Chrome, a game server and a match server of its own
// on free ports, all at once. The two devices are two addresses of this computer, so each has its
// own storage. Nothing leaves this computer: the real address of the match server is not used.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { browser, wait } = require('../venezuela-shot.js');
const { wire, shim } = require('../peer-preview.js');
const { createServer } = require('../../server/server');
const input = require('./input/input.js');
const { start } = require('./beta.js');

const root = path.join(__dirname, '..', '..');
const folder = process.argv[2] === '-' ? null : process.argv[2];
const only = process.argv[3];
const CODE = 'KTR4WP';
let bad = 0;
let n = 0;
async function ok(what, fn) {
  const t0 = Date.now();
  const took = () => ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)';
  try {
    await fn();
    n++;
    console.log('  ok  ' + what + took());
  } catch (e) {
    bad++;
    console.log('  NO  ' + what + '\n      ' + String(e.stack || e).split('\n').slice(0, 9).join('\n      '));
  }
}

// The family server's own files, with the address of the local match server in them.
function family(url) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w5-family-'));
  for (const f of ['index.html', 'manifest.webmanifest', 'js', 'icons']) fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
  const file = path.join(dir, 'js', 'shareconfig.js');
  const text = fs.readFileSync(file, 'utf8');
  const mine = text.replace(/url: '[^']*'/, () => "url: '" + url + "'");
  assert.ok(mine.includes(url) && !/https:\/\/[^\s']*workers/.test(mine), 'the real address is still in it');
  fs.writeFileSync(file, mine);
  return dir;
}

async function part(name, body) {
  let beta;
  let app;
  let dir;
  const b = await browser(async () => {
    beta = await start({ game: 0, data: 0, report: 0 }, { game: { public: false } });
    if (name === 'room') {
      dir = family(beta.urls.data);
      // Shorter than any match of the game, so that a whole one fits in here.
      app = createServer({ root: dir, port: 0, code: CODE, match: { duration: 14 }, log: (s) => console.log('      server: ' + s) });
      await app.listen();
      return app.server;
    }
    const [real] = beta.gameServer.listeners('request');
    beta.gameServer.removeAllListeners('request');
    beta.gameServer.on('request', (req, res) => {
      if (!req.url.startsWith('/js/vendor/peerjs')) return real(req, res);
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
      res.end('(' + shim + ')();');
    });
    return wire(beta.gameServer);
  });
  const { data } = beta;
  const places = [b.base, b.base.replace('localhost', '127.0.0.1')];
  // One device of the two. o.query: what its address ends in. o.store: what it has saved.
  const device = async (i, o = {}) => {
    // The kit waits for a game on the first page, so that is one.
    const p = await b.page('', i ? { w: 844, h: 390, scale: 2, phone: true } : {}).catch(() => null);
    assert.ok(p, 'no page');
    await p.say('Page.setBypassCSP', { enabled: true }); // the family server lets its page talk to https only
    const query = o.query || '';
    if (o.store) {
      await go(p, places[i] + 'manifest.webmanifest');
      await p.run('localStorage.clear(); Object.entries(' + JSON.stringify(o.store) + ').forEach(([k, v]) => localStorage.setItem(k, v)); 1');
    }
    await go(p, places[i] + query);
    assert.ok(await p.until("document.readyState === 'complete' && window.FS && FS.App && FS.App.state && FS.Playtest && FS.Playtest.status()", 30), 'the game did not start');
    p.mine = async () => (await p.run('FS.PlayStore.open().status()')).matches;
    return p;
  };
  const go = async (p, url) => {
    await p.say('Page.navigate', { url });
    await wait(0.5);
  };
  const rows = () => data.db.rows('SELECT * FROM matches ORDER BY rowid').map((r) => Object.assign({}, r, { m: JSON.parse(r.record) }));
  const arrive = async (count, secs = 15) => {
    for (let i = 0; i < secs * 10 && rows().length < count; i++) await wait(0.1);
    return rows();
  };
  const both = (list, js, secs, what) => Promise.all(list.map(async (p, i) => assert.ok(await p.until(js, secs || 15), what + ', on ' + (i ? 'the second' : 'the first') + ' device')));
  const errors = (p) => p.errors.filter((e) => !e.startsWith('asked the network for http://127.0.0.1:') && !e.startsWith('asked the network for http://localhost:'));
  const shot = async (p, name) => folder && p.shot(path.join(folder, name + '.png'));
  try {
    await body({ device, rows, arrive, both, errors, shot, places, go });
  } finally {
    await b.close();
    beta.close();
    if (app) await app.close();
    if (dir) fs.rmSync(dir, { recursive: true, force: true }); // made above
  }
}
const valid = (m) => assert.deepEqual(input.validateMatch(m), []);
const kinds = (r) => r.m.setup.sides.map((s) => s.control);

const PARTS = {
  async room({ device, rows, arrive, both, errors, shot, places, go }) {
    const ana = await device(0);
    const ben = await device(1);
    const two = [ana, ben];
    const join = (p, name) => p.run(`FS.Room.name = '${name}', FS.Room.code = '${CODE}', FS.Room.join(), 1`);
    const inside = async () => {
      await join(ana, 'ANAMARIA');
      await both([ana], "FS.Room.status === 'in'", 10, 'not in the room');
      await join(ben, 'BENJAMIN');
      await both([ben], "FS.Room.status === 'in'", 10, 'not in the room');
      await wait(0.4);
    };
    const kick = async () => {
      await ana.run("FS.Room.send({ t: 'set', k: 'end', v: 3 }), FS.Room.send({ t: 'go' }), 1");
      await both(two, "FS.App.state === 'match' && FS.App.match.room", 10, 'no match');
    };
    const lobby = async () => {
      await ana.run("FS.Room.send({ t: 'lobby' }), 1");
      await both(two, "FS.App.state === 'room'", 10, 'no lobby');
    };
    await both(two, 'FS.Playtest.sharing', 10, 'a family device does not share');
    await ok('two phones on the family server play a match: it is on the match server, once, and nobody pressed anything', async () => {
      await inside();
      await kick();
      await wait(1);
      await ana.key('KeyD', 300);
      await ben.touch(600, 200, 200);
      await wait(0.5);
      await both(two, "FS.App.state === 'result'", 60, 'no result');
      await arrive(1);
      for (const p of two) assert.ok(await p.until("FS.PlayStore.open().shareStatus({ family: true, public: false }).then((s) => s.sent === 1 && s.waiting === 0)", 20), 'one of them has not sent it');
      const all = rows();
      assert.equal(all.length, 1);
      const r = all[0];
      valid(r.m);
      assert.deepEqual([r.mode, r.m.authority, r.status, r.m.result.ending !== null], ['room', 'server', 'completed', true]);
      assert.deepEqual(kinds(r).sort(), ['keyboard', 'touch']);
      assert.equal(r.build, await ana.run("'v' + /v=(\\w+)/.exec(document.querySelector('script[src*=\"js/game.js\"]').src)[1]"));
      assert.deepEqual([await ana.mine(), await ben.mine()], [1, 1]);
      assert.ok(!/ANAMARIA|BENJAMIN|KTR4WP|127\.0/.test(JSON.stringify(all)), 'a name');
      assert.deepEqual(await ana.run('FS.App.match.score'), r.m.result.finalScore);
    });
    await ok('one of them stops sharing: nothing is recorded, for neither', async () => {
      await lobby();
      await ben.run('FS.Playtest.share(false).then(() => 1)');
      await wait(0.4);
      await kick();
      await wait(3);
      await lobby();
      await wait(4);
      assert.equal(rows().length, 1);
      assert.deepEqual([await ana.mine(), await ben.mine()], [1, 1]);
    });
    await ok('sharing again, a page loaded again in the middle, and the captain ends it: kept as a quit', async () => {
      await ben.run('FS.Playtest.share(true).then(() => 1)');
      await wait(0.4);
      await kick();
      await wait(1.5);
      await go(ben, places[1]); // his phone loads the page again and is back in his seat
      await both([ben], "window.FS && FS.App && FS.App.state === 'match' && FS.Playtest.sharing", 20, 'not back');
      await wait(1);
      await lobby();
      const all = await arrive(2);
      assert.equal(all.length, 2);
      valid(all[1].m);
      assert.equal(all[1].status, 'quit');
      await wait(3);
      assert.equal(rows().length, 2);
      assert.deepEqual([await ana.mine(), await ben.mine()], [2, 2]);
    });
    await ok('SETTINGS says when such a match is recorded, and that others may send it', async () => {
      await ana.run('FS.App.toTitle(), 1');
      const words = await ana.run("FS.Playtest.open(), new Promise((r) => setTimeout(r, 500)).then(() => { [...document.querySelectorAll('#settings button')].find((b) => b.textContent === 'What is sent?').click(); return document.getElementById('settings').innerText; })");
      assert.match(words, /recorded only when everybody who plays shares/);
      assert.match(words, /can still be sent by them after you stop/);
      assert.doesNotMatch(words, /never recorded/);
      await shot(ana, 'online-1-settings');
    });
    for (const p of two) assert.deepEqual(errors(p), []);
  },

  async friends({ device, rows, arrive, both, errors }) {
    const host = await device(0, { query: '?family' });
    const guest = await device(1, { query: '?family' });
    const two = [host, guest];
    await both(two, 'FS.Playtest.sharing', 10, 'a family device does not share');
    const meet = async () => {
      await host.run("FS.App.toTitle(), FS.App.cfg.mode = 2, FS.Net.host(), 1");
      assert.ok(await host.until("FS.Net.status === 'waiting'", 10), 'no code');
      const code = await host.run('FS.Net.code');
      await guest.run(`FS.App.toTitle(), FS.App.cfg.mode = 2, FS.Net.join('${code}'), 1`);
      await both(two, "FS.Net.status === 'connected' && FS.App.state === 'setup'", 10, 'not connected');
      await wait(0.6);
    };
    const kick = async () => {
      await host.run('Object.assign(FS.App.cfg, { venue: 0, t1: 0, t2: 1, stars: 0, fight: 0, len: 0, end: 3 }), FS.App.startMatch(), 1');
      await both(two, "FS.App.state === 'match' && FS.App.match.net", 10, 'no match');
      await wait(0.5);
    };
    const over = async () => {
      assert.ok(await host.until("FS.App.match.phase === 'play' && FS.App.match.clock < FS.App.match.duration", 30), 'it does not begin');
      // To the last second, without the break of half time: the room's match has one.
      await host.run('FS.App.match.half = 2, FS.App.match.clock = Math.min(FS.App.match.clock, 1), 1');
      await both(two, "FS.App.state === 'result'", 40, 'no result');
    };
    const recording = () => host.run('FS.Playtest.playing()');
    await ok('two friends online who both share: the host records it, once, and says what each played with', async () => {
      await meet();
      await kick();
      assert.equal(await recording(), true);
      assert.equal(await guest.run('FS.Playtest.playing()'), false);
      await host.key('KeyD', 200);
      await guest.touch(600, 200, 200);
      await over();
      const all = await arrive(1);
      assert.equal(all.length, 1);
      valid(all[0].m);
      assert.deepEqual([all[0].mode, all[0].m.authority, all[0].status], ['online', 'host', 'completed']);
      assert.deepEqual(kinds(all[0]), ['keyboard', 'touch']);
      assert.deepEqual(all[0].m.result.finalScore, await guest.run('FS.App.match.score'));
      assert.deepEqual([await host.mine(), await guest.mine()], [1, 0]);
    });
    await ok('the rematch is a match of its own, and what they used before is not said of it', async () => {
      await kick();
      assert.equal(await recording(), true);
      await over();
      const all = await arrive(2);
      assert.equal(all.length, 2);
      assert.deepEqual(kinds(all[1]), ['unknown', 'unknown']);
    });
    await ok('the friend goes home: a quit. The line falls: a disconnect', async () => {
      await kick();
      await wait(1);
      await guest.run('FS.App.toTitle(), 1');
      assert.equal((await arrive(3))[2].status, 'quit');
      await meet();
      await kick();
      await wait(1);
      await guest.run('FS.Net.conn.close(), 1');
      const all = await arrive(4);
      assert.equal(all[3].status, 'disconnect');
      all.forEach((r) => valid(r.m));
    });
    await ok('the friend says no in the middle: the match is forgotten and plays on', async () => {
      await meet();
      await kick();
      assert.equal(await recording(), true);
      await guest.run('FS.Playtest.share(false).then(() => 1)');
      assert.ok(await host.until('!FS.Playtest.playing()', 5), 'still recording');
      await over();
      await wait(3);
      assert.equal(rows().length, 4);
      assert.equal(await host.mine(), 4);
    });
    await ok('he still does not share: the next one is not recorded either. Nor when the host is the one', async () => {
      await kick();
      assert.equal(await recording(), false);
      await wait(1);
      await guest.run('FS.App.toTitle(), FS.Playtest.share(true).then(() => 1)');
      await host.run('FS.Playtest.share(false).then(() => 1)');
      await meet();
      await kick();
      assert.equal(await recording(), false);
      await wait(1);
      await host.run('FS.Playtest.share(true).then(() => 1)');
      await wait(3);
      assert.equal(rows().length, 4);
    });
    await ok('a game from before this, which says nothing about it: played as ever, and not recorded', async () => {
      await guest.run("{ const send = FS.Net.send; FS.Net.send = (m) => (m.t === 'rec' ? undefined : send(m)); } 1");
      await meet();
      await kick();
      assert.equal(await recording(), false);
      await over();
      await wait(3);
      assert.equal(rows().length, 4);
    });
    for (const p of two) assert.deepEqual(errors(p), []);
  },

  async live({ device, rows, arrive, both, errors }) {
    const lx = require('../livefixture.js')(require('../headless.js')().FS);
    const has = Object.keys(lx.CAREERS || {});
    const host = await device(0, { query: '?family', store: lx.store(has[0] || 'maxed') });
    const guest = await device(1, { query: '?family', store: lx.store(has[1] || 'madrid') });
    const two = [host, guest];
    await both(two, 'FS.Playtest.sharing', 10, 'a family device does not share');
    const ask = (p, q) => p.run('FS.LiveView.on(' + JSON.stringify(q) + '), 1');
    await ok('two crews in Play Live: recorded as a friendly of two people, with nothing of their careers', async () => {
      for (const p of two) await p.run("FS.Live.open(null, 'title'), 1");
      await both(two, "FS.Live.peek().stage === 'start'", 10, 'no crew here');
      const saved = await Promise.all(two.map((p) => p.run('JSON.stringify(localStorage)')));
      await ask(host, { a: 'host' });
      assert.ok(await host.until("FS.Net.status === 'waiting'", 10), 'no code');
      const code = await host.run('FS.Net.code');
      await ask(guest, { a: 'join' });
      await guest.run(`FS.Net.join('${code}'), 1`);
      await both(two, 'FS.Live.on', 10, 'they do not meet');
      for (const p of two) await ask(p, { a: 'bring' });
      await both(two, "FS.LiveView.screen === 'lobby'", 10, 'no lobby');
      await wait(0.5);
      for (const p of two) await ask(p, { a: 'ready', on: true });
      await both(two, "FS.App.state === 'match' && FS.App.match.live", 10, 'no match');
      await wait(0.5);
      assert.equal(await host.run('FS.Playtest.playing()'), true);
      assert.ok(await host.until("FS.App.match.phase === 'play' && FS.App.match.clock < FS.App.match.duration", 30), 'it does not begin');
      const names = await host.run('FS.App.match.players.map((p) => p.name)');
      await host.run('FS.App.match.score[0] = 1, FS.App.match.half = 2, FS.App.match.clock = 1, 1'); // no shootout, which waits for a person
      await both(two, "FS.LiveView.screen === 'result'", 40, 'no result');
      const all = await arrive(1);
      assert.equal(all.length, 1);
      const m = all[0].m;
      valid(m);
      assert.deepEqual([all[0].mode, m.authority, m.result.status, m.result.winner], ['friendly', 'host', 'completed', 0]);
      assert.deepEqual(m.setup.sides.map((s) => s.humans), [1, 1]);
      for (const w of names) assert.ok(!all[0].record.includes('"' + w + '"'), 'a name: ' + w);
      assert.ok(!('context' in m) && !m.setup.sides.some((s) => 'roster' in s));
      assert.deepEqual(await Promise.all(two.map((p) => p.run('JSON.stringify(localStorage)'))), saved, 'something was saved');
      assert.deepEqual([await host.mine(), await guest.mine()], [1, 0]);
    });
    for (const p of two) assert.deepEqual(errors(p), []);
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
  await Promise.all(names.map((name) => part(name, PARTS[name]).catch((e) => {
    bad++;
    console.log('  NO  ' + name + '\n      ' + String(e.stack || e).split('\n').slice(0, 9).join('\n      '));
  })));
  console.log(bad ? 'onlinecheck: ' + bad + ' FAILED, ' + n + ' fine' : 'onlinecheck: all ' + n + ' fine');
  process.exitCode = bad ? 1 : 0;
})();
