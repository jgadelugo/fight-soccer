'use strict';
// Pictures that are painted once and kept (js/stills.js), when the phone throws them away: the stadium,
// the chapters' scenes, small lights, card shapes, the cat's face, the new players. In a real browser on
// the real page. Each has to come back as it was, and nothing may leave a trail while one is gone.
//   node tools/stillscheck.js [part ...]     part: a word of its name, for only that one
// The one that measures time comes last, alone.
//   SHOTS=folder keeps pictures of the crash. FS_ROOT=folder: another checkout of the game
// Every part has a browser of its own, three at a time. Development only.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { browser, wait } = require('./venezuela-shot.js');

const root = process.env.FS_ROOT ? path.resolve(process.env.FS_ROOT) : path.join(__dirname, '..');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let bad = 0;
const failed = [];
const lines = (name) => {
  const out = [name];
  return {
    say(yes, what, more) {
      if (!yes) bad++, failed.push(name + ': ' + what);
      out.push((yes ? '  ok   ' : '  FAIL ') + what + (yes || more === undefined ? '' : '   ' + JSON.stringify(more)));
    },
    print: () => console.log(out.join('\n')),
  };
};

// Runs before the game: every canvas that is made is known here, and a check can hold the game's loop.
// CPU: painted by the processor, so that two pictures can be compared to the last bit.
const HEAD = `<script>(() => {
  const made = [], raf = window.requestAnimationFrame.bind(window), waiting = [];
  const make = document.createElement.bind(document);
  document.createElement = (n, o) => { const e = make(n, o); if (n === 'canvas') made.push(e); return e; };
  if (window.OffscreenCanvas) window.OffscreenCanvas = class extends OffscreenCanvas { constructor(w, h) { super(w, h); made.push(this); } };
  if (/cpu/.test(location.search)) { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return get.call(this, k, k === '2d' ? Object.assign({}, o, { willReadFrequently: true }) : o); }; }
  const T = (window.T = {
    made, hold: false, raf,
    wait: (ms) => new Promise((go) => setTimeout(go, ms)),
    // As Safari does it: empty, and not a word.
    wipe() { let n = 0; for (const c of made) { if (!c.width || !c.height) continue; const g = c.getContext('2d'); if (!g) continue; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); n++; } return n; },
    back: () => document.dispatchEvent(new Event('visibilitychange')),
    filled(c) { const g = Object.assign(make('canvas'), { width: 8, height: 8 }).getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n; },
    // The same luck and the same clock for every picture, or nothing could be compared.
    draw(f) { const luck = Math.random; let a = 7; Math.random = () => (a = (a * 16807) % 2147483647) / 2147483647; try { return f(); } finally { Math.random = luck; } },
    bytes: (g) => g.getImageData(0, 0, g.canvas.width, g.canvas.height).data,
    differ(a, b) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; },
    some: (a) => { for (let i = 3; i < a.length; i += 4) if (a[i]) return true; return false; },
  });
  window.requestAnimationFrame = (f) => (T.hold ? (waiting.push(f), 0) : raf(f));
})();</script>`;
function site(port) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    // Nothing that is played here is sent anywhere.
    if (url === '/js/shareconfig.js') return res.writeHead(200, { 'content-type': TYPE['.js'] }).end("(window.FS = window.FS || {}).ShareConfig = { url: '', family: false, public: false };");
    const f = path.join(root, url === '/' ? 'index.html' : url);
    if (url === '/sw.js' || !f.startsWith(root + path.sep) || !TYPE[path.extname(f)] || !fs.existsSync(f)) return res.writeHead(404).end();
    let body = fs.readFileSync(f);
    if (f.endsWith('index.html')) body = String(body).replace('<head>', () => '<head>' + HEAD);
    res.writeHead(200, { 'content-type': TYPE[path.extname(f)], 'cache-control': 'no-store' });
    res.end(body);
  });
  return new Promise((go) => server.listen(port, '127.0.0.1', () => go(server)));
}
const PHONE = { w: 874, h: 402, scale: 2, phone: true };
const match = (venue) => `FS.App.enter(new FS.Match({ venue: '${venue}', teams: [0, 1], humans: [null, null], duration: 150, replay: false }))`;

const PARTS = {
  // Everything that is kept, one after the other: painted, wiped, painted again.
  async 'every kept picture comes back'(b, say) {
    const p = await b.page('?cpu', PHONE);
    const r = await p.run(`(async () => {
      T.hold = true;
      await T.wait(200);
      const g = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }).getContext('2d');
      T.made.splice(T.made.indexOf(g.canvas), 1); // the check's own paper
      const A = FS.BueArt, P = FS.ParisArt, V = FS.VenezuelaArt;
      const things = {
        'the stadium of Rio': () => g.drawImage(FS.Venues.get('rio'), 0, 0, 1280, 720),
        'the stadium of Buenos Aires': () => g.drawImage(FS.Venues.get('bue'), 0, 0, 1280, 720),
        'the stadium of Paris': () => g.drawImage(FS.Venues.get('par'), 0, 0, 1280, 720),
        "the cat's face": () => FS.Render.itemIcon(g, 'chocochita', 300, 300, 200),
        'a layer of Buenos Aires': () => A.layer(g, 'check', 'x', (c) => { c.fillStyle = '#c33'; c.fillRect(300, 200, 400, 300); }),
        'a layer of Paris': () => P.layer(g, 'check', 'x', (c) => { c.fillStyle = '#3c3'; c.fillRect(300, 200, 400, 300); }),
        'a light of Paris': () => P.glow(g, 400, 300, 200, '#ffcc66', 0.8),
        'the table of Venezuela': () => V.table(g),
        'a court of Venezuela': () => V.court(g, 'ccn', 100, 100, 800, 450),
        'a scene of Venezuela': () => V.scene(g, 'rayo', 100, 100, 800, 430),
      };
      for (const key of Object.keys(FS.VENUES)) if (!['rio', 'bue', 'par'].includes(key)) things['the court ' + key] = () => g.drawImage(FS.Venues.get(key), 0, 0, 1280, 720);
      things['the shape of a card'] = () => FS.CareerCards.silhouette(g, { id: 'check', star: FS.STARS[0], num: 1, pos: 'fw' }, 500, 500, 3);
      const out = [];
      const one = (f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1280, 720); T.draw(f); return T.bytes(g); };
      for (const [name, f] of Object.entries(things)) {
        one(f);
        const was = one(f);
        const wiped = T.wipe();
        T.back();
        const now = one(f);
        out.push({ name, drawn: T.some(was), wiped, off: T.differ(was, now) });
      }
      return out;
    })()`);
    for (const t of r) say(t.drawn && t.wiped > 0 && t.off === 0, t.name + ': the same to the last bit', t);
    say(!p.errors.length, 'no error', p.errors);
  },

  // A whole match, both ways of drawing the players.
  async 'a match goes on'(b, say) {
    for (const fresh of [false, true]) {
      const how = fresh ? 'new players: ' : 'old players: ';
      const p = await b.page('?cpu', PHONE);
      if (fresh) {
        await p.run('FS.Graphics.turn(true); 1');
        say(await p.until("FS.Graphics.state === 'on'"), how + 'they came');
      }
      await p.run(match('rio') + '; 1');
      await p.wait(3);
      const r = await p.run(`(async () => {
        T.hold = true;
        await T.wait(300);
        const m = FS.App.match, game = document.getElementById('game'), g = game.getContext('2d');
        const one = () => { T.draw(() => FS.App.render()); return T.bytes(g); };
        for (let i = 0; i < 3; i++) one();
        const was = one(), steady = T.differ(was, one());
        const old = FS.Venues.get('rio');
        T.wipe();
        const gone = T.differ(was, one()); // before anybody knows
        T.back();
        const now = T.differ(was, one());
        // Nobody says a word: found out all the same, a little later.
        T.wipe();
        const t0 = performance.now();
        let silent = 0;
        while (performance.now() - t0 < 5000 && !T.filled(FS.Venues.get('rio'))) await T.wait(30);
        silent = performance.now() - t0;
        return { steady, gone, now, silent: Math.round(silent), after: T.differ(was, one()), another: old !== FS.Venues.get('rio') };
      })()`);
      say(r.steady === 0, how + 'the same moment twice is the same picture', r);
      say(r.gone > 10000, how + 'without its pictures it is another one', r);
      say(r.now === 0 && r.another, how + 'back from another app: as it was, at once', r);
      say(r.silent < 3500 && r.after === 0, how + 'lost without a word: back after ' + r.silent + ' ms', r);
      say(!p.errors.length, how + 'no error', p.errors);
      await p.close();
    }
  },

  // The stadium stays away for good. Dark, but each picture is wiped.
  async 'no trails without a stadium'(b, say) {
    const p = await b.page('?cpu', PHONE);
    await p.run(match('rio') + '; 1');
    await p.wait(3);
    const r = await p.run(`(async () => {
      T.hold = true;
      await T.wait(300);
      const none = Object.assign(document.createElement('canvas'), { width: 2560, height: 1440 });
      FS.Venues.get = () => none;
      const m = FS.App.match, game = document.getElementById('game'), g = game.getContext('2d');
      const one = () => { T.draw(() => FS.App.render()); return T.bytes(g); };
      m.phase = 'play'; m.fight = null;
      FS.App.paused = true; one(); one();
      FS.App.paused = false;
      for (let i = 0; i < 20; i++) { for (const q of m.players) q.x += 6; one(); }
      const trail = one();
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, game.width, game.height); g.restore();
      return T.differ(trail, one());
    })()`);
    say(r === 0, 'nothing is left of the pause or of where they were', r);
    say(!p.errors.length, 'no error', p.errors);
  },

  // While the phone cannot paint at all, the game may not spend its time painting stadiums.
  async 'nothing can be painted'(b, say) {
    const p = await b.page('?cpu', PHONE);
    await p.run(match('rio') + '; 1');
    await p.wait(1);
    const r = await p.run(`(async () => {
      const big = () => T.made.filter((c) => c.width === 2560).length;
      let painted = 0;
      const fill = CanvasRenderingContext2D.prototype.fillRect, draw = CanvasRenderingContext2D.prototype.drawImage;
      const make = document.createElement;
      document.createElement = (n, o) => { const e = make(n, o); if (n === 'canvas') { const get = e.getContext; e.getContext = function (k, q) { const g = get.call(this, k, q); if (this.width > 1 && !this.dead) { painted++; this.dead = 1; g.beginPath(); g.rect(-9, -9, 1, 1); g.clip(); } return g; }; } return e; };
      const two = () => { FS.Venues.get('bue'); T.raf(two); }; // a second kept picture in use
      two();
      T.wipe(); T.back();
      const t0 = performance.now();
      await T.wait(4000);
      const during = painted;
      document.createElement = make;
      const t1 = performance.now();
      while (performance.now() - t1 < 15000 && !(T.filled(FS.Venues.get('rio')) && T.filled(FS.Venues.get('bue')))) await T.wait(50);
      return { during, back: Math.round(performance.now() - t1), error: getComputedStyle(document.getElementById('err')).display };
    })()`);
    say(r.during >= 2 && r.during <= 12, 'painted ' + r.during + ' times in 4 seconds, for two stadiums', r);
    say(r.back < 12000, 'and when it can again, they are back after ' + r.back + ' ms', r);
    say(r.error === 'none' && !p.errors.length, 'no error', p.errors);
  },

  async 'what looking costs'(b, say) {
    const p = await b.page('', PHONE);
    await p.run(match('rio') + '; 1');
    await p.wait(1);
    const r = await p.run(`(async () => {
      const ms = [];
      for (let i = 0; i < 60; i++) { await new Promise((go) => T.raf(go)); FS.Stills.doubt(); const t = performance.now(); FS.Venues.get('rio'); ms.push(performance.now() - t); }
      ms.sort((x, y) => x - y);
      return { median: ms[30], most: ms[57], lost: FS.Stills.lost };
    })()`);
    say(r.median < 4, 'a look at the stadium: ' + r.median.toFixed(1) + ' ms, 95 of 100 under ' + r.most.toFixed(1), r);
    say(r.lost === 0, 'and none that was there is taken for lost', r);
    say(!p.errors.length, 'no error', p.errors);
  },
};
// The real thing: the graphics process dies during a pause.
for (const [name, fresh] of [['old', false], ['new', true]]) {
  PARTS['the graphics process dies, ' + name + ' players'] = async (b, say) => {
    const p = await b.page('', PHONE);
    if (fresh) {
      await p.run('FS.Graphics.turn(true); 1');
      say(await p.until("FS.Graphics.state === 'on'"), 'the new players came');
    }
    await p.run(match('rio') + '; 1');
    await p.wait(3);
    await p.run("window.was = FS.Venues.get('rio'); window.heard = 0; was.addEventListener('contextlost', () => heard++); FS.App.togglePause(); 1");
    await p.wait(0.5);
    b.crash();
    await p.wait(3);
    await p.run('FS.App.togglePause(); 1');
    await p.wait(1);
    const r = await p.run("({ heard, filled: T.filled(FS.Venues.get('rio')), another: was !== FS.Venues.get('rio'), state: FS.Graphics.state, error: getComputedStyle(document.getElementById('err')).display })");
    if (process.env.SHOTS) await p.shot(path.join(process.env.SHOTS, 'crash-' + name + '.png'));
    if (!r.heard) say(true, 'left out: this computer paints without a graphics process, so nothing was lost');
    else say(r.another && r.filled === 64, 'the stadium was lost and is back', r);
    say(r.error === 'none' && !p.errors.length && r.state === (fresh ? 'on' : 'off'), 'no error, and the players are drawn as before', [r, p.errors]);
  };
}

(async () => {
  const words = process.argv.slice(2);
  const all = Object.entries(PARTS).filter(([n]) => !words.length || words.some((w) => n.includes(w)));
  const last = all.filter(([n]) => n.includes('costs'));
  let queue = all.filter((j) => !last.includes(j));
  if (!all.length) throw new Error('no such part');
  const lane = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const l = lines(job[0]);
      const b = await browser(site);
      try {
        await job[1](b, l.say);
      } catch (e) {
        l.say(false, 'it ran to the end', String((e && e.stack) || e).slice(0, 600));
      }
      await b.close();
      l.print();
    }
  };
  await Promise.all([lane(), lane(), lane()]);
  queue = last;
  await lane();
  console.log(bad ? bad + ' FAILED: ' + failed.join('; ') : 'all good'); // the suite shows only the end
  process.exit(bad ? 1 : 0);
})();
