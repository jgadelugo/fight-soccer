'use strict';
// The player graphics in SETTINGS (js/graphics.js), in a real browser on the real page:
// off and not loaded until somebody wants them, on without a reload, remembered, off in the
// middle of a match, a download that fails, no storage, no internet, a phone, a family server with
// its strict rules, and every figure of the game drawn without an error.
//   node tools/graphicscheck.js [folder for pictures]
// Five parts, two at the same time, each with a browser of its own.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { browser, wait } = require('./venezuela-shot.js');

const root = path.join(__dirname, '..');
const PICS = process.argv[2] || '';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let bad = 0;
const ok = (yes, what, more) => {
  if (!yes) bad++;
  console.log((yes ? '  ok   ' : '  FAIL ') + what + (yes || more === undefined ? '' : '   ' + JSON.stringify(more)));
};

// The page as GitHub Pages gives it. broken: files that are not to be had just now. asked: what was.
function site(state) {
  return (port) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(root, url === '/' ? 'index.html' : url);
      state.asked.push(url);
      if (state.broken.some((b) => url.endsWith(b)) || !f.startsWith(root + path.sep) || !TYPE[path.extname(f)] || !fs.existsSync(f)) return res.writeHead(404).end();
      const body = fs.readFileSync(f);
      res.writeHead(200, { 'content-type': TYPE[path.extname(f)], etag: '"' + body.length + '-' + Math.round(fs.statSync(f).mtimeMs) + '"', 'cache-control': 'no-cache' });
      res.end(body);
    });
    state.server = server;
    return new Promise((go) => server.listen(port, '127.0.0.1', () => go(server)));
  };
}
const fresh = () => ({ asked: [], broken: [], server: null });
const OPENED = 0.7; // SETTINGS takes no press in its first 0.4 seconds, against a finger still on its way
const comic = (state) => state.asked.filter((u) => u.startsWith('/js/comic/')).length;
const FILES = (fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<link rel="later"/g) || []).length;
const press = (k) => `(() => { const b = document.querySelector('#settings [data-k="${k}"]'); b && b.click(); return !!b; })()`;
const words = "[...document.querySelectorAll('#settings h3, #settings p, #settings button')].map((e) => e.textContent).join(' | ')";
const start = (o) => `(() => { const m = new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], humans: [null, null], duration: 90, replay: true }, ${o || '{}'})); FS.App.enter(m); return m.players.length; })()`;
const drawn = '(FS.Comic.count.clear(), new Promise((go) => setTimeout(() => go(Object.assign({}, FS.Comic.count)), 500)))';
// Does the match go on? Its own clock has to run for a whole second and its players have to get somewhere,
// in the very same match, with no word from the game's guard. A goal is shown again with the clock standing
// still, so it has some time for it.
async function goesOn(p, secs) {
  const was = await p.run('(() => { const m = (window.sameMatch = FS.App.match); window.wasAt = m.players.map((q) => [q.x, q.y]); return m.time; })()');
  return p.until("(() => { const m = FS.App.match; const far = m.players.reduce((s, q, i) => s + Math.hypot(q.x - wasAt[i][0], q.y - wasAt[i][1]), 0); return m === sameMatch && m.time >= " + was + " + 1 && far > 40 && getComputedStyle(document.getElementById('err')).display === 'none'; })()", secs || 15);
}

const parts = {
  async 'the switch'(say) {
    const s = fresh();
    const b = await browser(site(s));
    try {
      let p = await b.page('', {});
      await wait(1);
      say(await p.run("FS.Graphics.state === 'off' && !FS.Graphics.on && !FS.Comic && FS.Render.artist === null"), 'off for everybody who has not chosen');
      const got = await p.run("performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /js[/]comic[/]/.test(n))");
      say(got.length === 0 && (await p.run('document.scripts.length')) < 200, 'and the page neither fetches nor runs any of it', got);
      await p.run('FS.Playtest.open()');
      await wait(OPENED);
      say(/Player graphics: original/.test(await p.run(words)), 'SETTINGS says so');
      if (PICS) await p.shot(path.join(PICS, 'settings-off.png'));
      say(await p.run(press('graphics')), 'the button is there');
      say(await p.until("FS.Graphics.state === 'on'", 20), 'one press turns them on, with no reload');
      say(/Player graphics: new/.test(await p.run(words)), 'SETTINGS says so');
      if (PICS) await p.shot(path.join(PICS, 'settings-on.png'));
      say(comic(s) >= FILES && FILES > 10, 'the files came', [comic(s), FILES]);
      await p.run(press('close'));
      let c = await p.run(drawn);
      say(c.live + c.cached > 0 && c.old === 0, 'the match behind the title has them at once', c);
      // Without one more word: a match.
      await p.run(start());
      await wait(6);
      c = await p.run(drawn);
      const st = await p.run('FS.Comic.Frames.stats()');
      say(c.cached > c.live && c.old === 0, 'a match is drawn from kept frames', c);
      say(st.worker && st.frames > 100 && st.bytes < st.limit, 'made by the worker, inside the limit', st);
      if (PICS) await p.shot(path.join(PICS, 'match.png'));
      await p.run('FS.Graphics.turn(false)');
      await wait(0.3);
      say(await p.run("FS.Render.artist === null && FS.Graphics.state === 'off' && FS.Comic.Frames.stats().frames === 0 && localStorage.getItem('fightsoccer.graphics') === null"), 'off again in the middle of it: the memory is free');
      c = await p.run(drawn);
      say(c.live + c.cached === 0 && (await goesOn(p)), 'and the original is back, in a match that goes on', c);
      await p.run('FS.Graphics.turn(true)');
      say(await p.until("FS.Graphics.state === 'on'", 5), 'and on again');
      await wait(1);
      say((await p.run(drawn)).cached > 0 && (await goesOn(p)), 'with frames, and it goes on');
      await p.run('FS.Graphics.turn(true); FS.Graphics.turn(false); FS.Graphics.turn(true); FS.Graphics.turn(false)');
      await wait(0.5);
      say(await p.run("FS.Graphics.state === 'off' && FS.Render.artist === null"), 'a nervous finger ends where it stopped');
      await p.run('FS.Graphics.turn(true)');
      say(!p.errors.length, 'no error', p.errors);
      await p.close();
      p = await b.page('', {});
      say(await p.until("FS.Graphics.state === 'on'", 20), 'the next visit remembers it');
      // Broken in the middle of drawing: the game goes on with the old ones.
      await p.run(start());
      await wait(0.5);
      await p.run("FS.Comic.Body.draw = () => { throw new Error('on purpose'); }; FS.Comic.Frames.draw = () => false; 1");
      await wait(0.6);
      say(await p.run("FS.Graphics.state === 'failed' && FS.Render.artist === null"), 'a fault in them brings the original back');
      const at = await p.run('FS.App.match.time');
      say(await goesOn(p), 'and the game plays on: the clock, and the players', [at, await p.run('[FS.App.match.time, FS.App.match.phase]')]);
      // Would a match that stands still be noticed?
      await p.run('FS.App.match.update = () => {}; 1');
      say(!(await goesOn(p, 2)), '(one that stands still is noticed)');
      await p.run('delete FS.App.match.update');
      say(await goesOn(p), '(and that it goes on again)');
      say(!p.errors.length, 'no error reaches the game', p.errors);
    } finally {
      await b.close();
    }
  },

  async 'no download, no storage, no internet'(say) {
    const s = fresh();
    s.broken = ['/js/comic/art/body.js'];
    const b = await browser(site(s));
    try {
      const p = await b.page('', {});
      await p.run('FS.Playtest.open()');
      await wait(OPENED);
      await p.run(press('graphics'));
      say(await p.until("FS.Graphics.state === 'failed'", 20), 'a file is missing: it says it failed');
      say(/could not be loaded/.test(await p.run(words)) && (await p.run('FS.Render.artist === null')), 'the original is drawn, and he is told');
      s.broken = [];
      await p.run(press('graphics'));
      say(await p.until("FS.Graphics.state === 'on'", 20), 'trying again works');
      await p.run(press('close'));
      const c = await p.run(drawn);
      say(c.live + c.cached > 0, 'and they are drawn', c);
      // The browser's own copy of the game (sw.js) has them too.
      say(await p.until("caches.keys().then((k) => Promise.all(k.map((n) => caches.open(n).then((c) => c.keys())))).then((l) => l.flat().filter((r) => /js[/]comic[/]/.test(r.url)).length >= " + FILES + ')', 30), 'the copy for playing offline holds every file');
      s.server.close();
      s.server.closeAllConnections();
      const q = await b.page('', {});
      say(await q.until("FS.Graphics.state === 'on'", 30), 'with no internet at all they are there');
      await q.run(start());
      await wait(3);
      const d = await q.run(drawn);
      say(d.live + d.cached > 0 && d.old === 0 && (await goesOn(q)), 'in a match too, and it goes on', d);
      await q.run("Storage.prototype.setItem = Storage.prototype.removeItem = () => { throw new Error('full'); }; FS.Graphics.turn(false); 1");
      say(await q.run('!FS.Graphics.kept && FS.Render.artist === null'), 'a browser that keeps nothing still switches, for now');
      say(!q.errors.filter((e) => !/Failed to load|network/i.test(e)).length, 'no error', q.errors);
    } finally {
      await b.close();
    }
  },

  async 'a family server'(say) {
    const { handler } = require('../server/http.js');
    const s = fresh();
    const b = await browser((port) => {
      // A family server sends what is played to the statistics server: from here nothing leaves.
      const serve = handler(root);
      const server = http.createServer((req, res) => {
        if (!req.url.startsWith('/js/shareconfig.js')) return serve(req, res);
        res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }).end("(window.FS = window.FS || {}).ShareConfig = { url: '', family: false, public: false };");
      });
      s.server = server;
      return new Promise((go) => server.listen(port, '127.0.0.1', () => go(server)));
    });
    try {
      const p = await b.page('', {});
      await p.run('FS.Graphics.turn(true)');
      say(await p.until("FS.Graphics.state === 'on'", 20), 'its strict rules let them in');
      await p.run(start());
      await wait(5);
      const st = await p.run('FS.Comic.Frames.stats()');
      say(st.worker && st.frames > 60, 'the worker too', st);
      say(!p.errors.length && !p.logs.some((l) => /made on the page/.test(l)), 'no error', p.errors.concat(p.logs));
    } finally {
      await b.close();
    }
  },

  async 'a phone'(say) {
    const b = await browser(site(fresh()));
    try {
      const p = await b.page('', { w: 844, h: 390, scale: 3, phone: true });
      await p.run('FS.Playtest.open()');
      await wait(OPENED);
      const r = await p.run("(() => { const q = document.querySelector('#settings [data-k=\"graphics\"]').getBoundingClientRect(); return { h: q.height, top: q.top, bottom: q.bottom, w: innerHeight }; })()");
      say(r.h >= 44 && r.top >= 0 && r.bottom <= r.w, 'the button is big enough and on the screen without scrolling', r);
      if (PICS) await p.shot(path.join(PICS, 'settings-phone.png'));
      await p.run(press('graphics'));
      say(await p.until("FS.Graphics.state === 'on'", 20), 'on');
      await p.run(press('close'));
      await p.run(start());
      await wait(8);
      const st = await p.run('FS.Comic.Frames.stats()');
      say(st.worker && st.frames > 100 && st.bytes > 1048576 && st.bytes < 40 * 1048576 && st.evictions === 0, 'eight players fit into a phone: ' + (st.bytes / 1048576).toFixed(1) + ' MB', st);
      if (PICS) await p.shot(path.join(PICS, 'match-phone.png'));
      const q = await b.page('', { w: 844, h: 390, scale: 3, phone: true, reduce: true });
      say(await q.until("FS.Graphics.state === 'on'", 20), 'also for whoever asks for less movement');
      await q.run(start());
      await wait(1);
      say((await q.run(drawn)).old === 0 && !q.errors.length && !p.errors.length, 'no error', p.errors.concat(q.errors));
    } finally {
      await b.close();
    }
  },

  async 'everybody, in everything'(say) {
    const b = await browser(site(fresh()));
    try {
      const p = await b.page('', {});
      await p.run('FS.Graphics.turn(true)');
      await p.until("FS.Graphics.state === 'on'", 20);
      // Every look there is anywhere in the game, in every pose the game can ask for.
      const r = await p.run(`(() => {
        const looks = new Map();
        const been = new Set();
        const go = (o, d) => {
          if (!o || typeof o !== 'object' || been.has(o) || d > 9 || o instanceof Node || o === window) return;
          been.add(o);
          if (typeof o.hair === 'string' && typeof o.skin === 'number') looks.set(JSON.stringify([o.n, o.skin, o.hair, o.hc, o.beard, o.stache, o.acc, o.ac]), o);
          for (const k in o) { try { go(o[k], d + 1); } catch (e) {} }
        };
        go(FS, 0);
        for (const hair of FS.Legends.HAIRS) for (const acc of Object.keys(FS.Legends.ACCS)) looks.set(hair + acc, { skin: 2, hair, hc: '#2b1a0e', beard: '', acc, ac: '#ff4b4b', emblem: 'tour' });
        const poses = ['run', 'idle', 'kick', 'charge', 'punch', 'guard', 'slide', 'down', 'dive', 'cheer', 'jump', 'tuck', 'flick', 'spin', 'feint', 'hold', ...Object.keys(FS.PersonaArt.POSES)];
        // Small, and read back after every figure: what is counted as drawn has to be on it.
        const g = Object.assign(document.createElement('canvas'), { width: 200, height: 200 }).getContext('2d', { willReadFrequently: true });
        const wrong = [];
        let n = 0;
        let drew = 0; // and how many were really drawn, which the drawing counts itself
        const count = FS.Comic.count;
        for (const look of looks.values()) for (const pose of poses) {
          n++; // how many were tried
          g.setTransform(1.2, 0, 0, 1.2, 100, 140);
          const f = { look, kit: FS.TEAMS[n % FS.TEAMS.length], pose, t: n * 0.37, a: n * 0.7, seed: 1, gk: n % 7 === 0, ext: true, mane: n % 11 ? 0 : 0.6, big: n % 13 === 0 };
          let yes = false;
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.clearRect(0, 0, 200, 200);
          g.setTransform(1.2, 0, 0, 1.2, 100, 140);
          const before = count.live + count.cached;
          try { yes = FS.Comic.figure(g, f); } catch (e) { wrong.push(pose + ': ' + e.message); }
          if (count.live + count.cached > before) drew++;
          else yes = false;
          const d = g.getImageData(0, 0, 200, 200).data;
          let ink = 0;
          for (let i = 3; i < d.length && ink < 200; i += 4) if (d[i] > 127) ink++;
          if (yes && ink < 200) (yes = false), drew--;
          if (!yes) wrong.push((look.n || look.hair) + ' ' + pose);
        }
        return { looks: looks.size, poses: poses.length, n, drew, wrong: wrong.length, some: [...new Set(wrong)].slice(0, 8) };
      })()`);
      say(r.wrong === 0 && r.looks > 200 && r.poses > 50 && r.drew === r.looks * r.poses && r.n === r.drew, r.looks + ' looks in ' + r.poses + ' poses: ' + r.drew + ' figures, every one drawn and to be seen', r);
      // Practice with big heads, and a match with the whole team celebrating.
      await p.run(start("{ practice: { heads: true } }"));
      await wait(1.5);
      const c = await p.run(drawn);
      say(c.old === 0 && c.live + c.cached > 0, 'big heads', c);
      say(!p.errors.length, 'no error', p.errors);
    } finally {
      await b.close();
    }
  },
};

(async () => {
  const left = Object.entries(parts);
  const lane = async () => {
    for (let next = left.shift(); next; next = left.shift()) {
      const [name, fn] = next;
      const lines = [];
      const say = (yes, what, more) => lines.push([yes, what, more]);
      try {
        await fn(say);
      } catch (e) {
        lines.push([false, 'it broke off: ' + ((e && e.stack) || e)]);
      }
      console.log(name);
      if (!lines.length) lines.push([false, 'this part said nothing']);
      for (const l of lines) ok(...l);
    }
  };
  await Promise.all([lane(), lane()]);
  console.log(bad ? bad + ' FAILED' : 'All good.');
  process.exit(bad ? 1 : 0);
})();
