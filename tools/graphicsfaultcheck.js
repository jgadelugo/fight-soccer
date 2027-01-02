'use strict';
// What can go wrong with the new player graphics (js/graphics.js, js/comic/), in a real browser on the
// real page: names out of imported designs, files that do not come or are broken, a worker that takes
// nothing, a drawing that breaks off in the middle on an old Safari, a nervous finger on the switch,
// memory that has to add up, Chipi's copies, which must not give her away, the wind-up of every special
// shot, somebody's own design, which has to look as it was made whatever its name is, the small pictures
// of the maker, figures that are seen through, hats on every hair, and what is left of a match.
// A kept picture is only looked at once the store itself says it is the one it drew.
//   node tools/graphicsfaultcheck.js [part ...]     part: a word of its name, for only that one
//   FS_ROOT=folder: another checkout of the game, to see what it does there
// Two browsers at a time, each with one page after the other. Development only.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { browser, wait } = require('./venezuela-shot.js');

const root = process.env.FS_ROOT ? path.resolve(process.env.FS_ROOT) : path.join(__dirname, '..');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const FILES = (fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<link rel="later" href="[^"?]+/g) || []).map((s) => '/' + s.slice(24));
let bad = 0;
let said = 0;
const say = (yes, what, more) => {
  said++;
  if (!yes) bad++;
  console.log((yes ? '  ok   ' : '  FAIL ') + what + (yes || more === undefined ? '' : '   ' + JSON.stringify(more)));
};

// The page as GitHub Pages gives it, and what is wrong with it. wrong: path -> 'missing' 'cut' (the line
// drops in the middle) 'throws' 'half' (a file that ends too early) 'empty'. slow: path -> ms.
// cpu: every canvas is painted by the processor. The graphics chip rounds a pixel here and there another
// way each time, and two pictures that have to be the same could not be compared exactly.
const CPU = "<script>{ const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return get.call(this, k, k === '2d' ? Object.assign({}, o, { willReadFrequently: true }) : o); }; }</script>";
const state = { wrong: {}, slow: {}, cpu: false, asked: [] };
function site(port) {
  const server = http.createServer(async (req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    // A worker that takes its scripts and then throws at every job, where nothing of its own catches it.
    if (url === '/js/throws.js') return res.writeHead(200, { 'content-type': TYPE['.js'] }).end("self.onmessage = (e) => { if (e.data.job) throw new Error('a job too many'); };");
    // Nothing that is played here is sent anywhere.
    if (url === '/js/shareconfig.js') return res.writeHead(200, { 'content-type': TYPE['.js'] }).end("(window.FS = window.FS || {}).ShareConfig = { url: '', family: false, public: false };");
    if (url === '/js/boom.js') return res.writeHead(200, { 'content-type': TYPE['.js'] }).end("throw new Error('a real one');");
    const f = path.join(root, url === '/' ? 'index.html' : url);
    state.asked.push(url);
    const how = state.wrong[url];
    // No copy for playing offline: it would hand out what the server just refused.
    if (url === '/sw.js' || how === 'missing' || !f.startsWith(root + path.sep) || !TYPE[path.extname(f)] || !fs.existsSync(f)) return res.writeHead(404).end();
    if (state.slow[url]) await wait(state.slow[url] / 1000);
    let body = fs.readFileSync(f);
    if (state.cpu && f.endsWith('index.html')) body = String(body).replace('<head>', () => '<head>' + CPU);
    const head = { 'content-type': TYPE[path.extname(f)], 'cache-control': 'no-store' };
    if (how === 'cut') {
      res.writeHead(200, Object.assign(head, { 'content-length': body.length }));
      res.write(body.subarray(0, body.length >> 1));
      return setTimeout(() => res.destroy(), 30);
    }
    if (how === 'throws') body = "'use strict'; throw new Error('broken file');";
    if (how === 'half') body = body.subarray(0, body.length >> 1);
    if (how === 'empty') body = '';
    res.writeHead(200, head);
    res.end(body);
  });
  return new Promise((go) => server.listen(port, '127.0.0.1', () => go(server)));
}

// ---- in the page
const ON = "FS.Graphics.state === 'on'";
const FROZEN = "getComputedStyle(document.getElementById('err')).display !== 'none'";
const TIME = '[FS.App.match.time, FS.App.match.phaseT, FS.Replay.t].join()'; // a replay has a time of its own
// Things every part may use. still(): the game's own loop stops, and the part draws when it wants to.
const KIT = `(() => {
  window.T = {
    raf: window.requestAnimationFrame.bind(window),
    frames: (n) => new Promise((go) => { const f = () => (n-- > 0 ? T.raf(f) : go()); f(); }),
    wait: (ms) => new Promise((go) => setTimeout(go, ms)),
    match(o) { const m = new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], humans: [null, null], duration: 90, replay: true }, o)); FS.App.enter(m); return m; },
    ids: (...l) => l.map((id) => FS.STARS.findIndex((s) => s.id === id)),
    kit: (i) => Object.assign({}, FS.TEAMS[0], { c1: '#' + (0x102030 + i * 977).toString(16).padStart(6, '0').slice(-6) }),
    // Live and kept show the very same moment: the one the store would keep.
    atCuts() {
      const D = FS.Comic.Director;
      if (D.asRead) return;
      const read = (D.asRead = D.read);
      D.read = (f) => {
        const s = read(f);
        if (s) {
          const F = FS.Comic.Frames;
          s.u = F.cuts(s.clip)[F.nearest(s.clip, s.u)];
        }
        return s;
      };
    },
    // One figure on a clean canvas, its feet at (o.x, o.y), o.k device pixels a unit, which has to be
    // one of the sizes that are kept. kept: wait until it comes out of the store, and make sure of it:
    // a hit counted for this very draw, no other moment standing in, and the canvas that was stamped is
    // the one the store holds for him, in this pose, at this size. Else: a word about what went wrong.
    lost: 0, // pictures that never came: after a few, the rest are not waited for as long
    async figure(g, f, kept, o) {
      const C = FS.Comic;
      const F = C.Frames;
      T.atCuts();
      const who = C.Cast.of(f.look);
      const st = who && C.Director.read(f);
      if (!st) return { wrong: 'there is no drawing for him' };
      const name = (f.look.n || f.look.id || f.look.hair) + ' ' + f.pose + ' (' + st.clip + ' ' + st.u.toFixed(2) + ')';
      const start = performance.now();
      F.on = kept;
      try {
        for (;;) {
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.globalAlpha = 1;
          g.clearRect(0, 0, g.canvas.width, g.canvas.height);
          g.setTransform(o.k, 0, 0, o.k, o.x, o.y);
          g.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
          const s0 = F.stats();
          const was = [C.count.live, C.count.cached, C.count.old];
          const stamped = [];
          const image = g.drawImage;
          g.drawImage = function (img) {
            stamped.push(img);
            return image.apply(this, arguments);
          };
          let yes;
          try {
            yes = C.figure(g, f);
          } finally {
            delete g.drawImage;
          }
          g.globalAlpha = 1;
          const [live, cached, old] = [C.count.live - was[0], C.count.cached - was[1], C.count.old - was[2]];
          if (!yes || old) return { wrong: name + ': drawn the old way' };
          const s1 = F.stats();
          if (!kept) {
            if (live !== 1 || cached) return { wrong: name + ': not drawn live' };
            break;
          }
          if (cached === 1 && s1.hits > s0.hits && s1.stands === s0.stands && s1.near === s0.near) {
            const pal = C.paletteOf(who, f.look, f.kit, f.gk, f.big);
            const held = F.one(who, pal, st.clip, F.nearest(st.clip, st.u), { at: F.STEPS.indexOf(o.k), lod: C.lod(o.k), gk: !!f.gk, face: st.face === 'set' && who.mood === st.clip ? undefined : st.face });
            if (!held || F.stats().made !== s1.made) return { wrong: name + ': the store has no picture of his own in this pose' };
            if (!stamped.includes(held.pic)) return { wrong: name + ': the picture drawn is not the one the store holds for him' };
            break;
          }
          const ms = Math.round(performance.now() - start);
          if (ms > (T.lost > 2 ? 250 : 6000) && ++T.lost) return { wrong: name + ': never came out of the store, after ' + ms + ' ms (hits ' + (s1.hits - s0.hits) + ', stand-ins ' + (s1.stands - s0.stands) + ', live ' + live + ')' };
          F.pump(20);
          await T.wait(2);
        }
      } finally {
        F.on = true;
      }
      return { d: g.getImageData(0, 0, g.canvas.width, g.canvas.height).data };
    },
    // Pixels of two pictures that are not the same, as they show (colours by their own solidness).
    // by: how far apart, of 255, before it counts.
    apart(a, b, by) {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2] && a[i + 3] === b[i + 3]) continue;
        const p = a[i + 3] / 255;
        const q = b[i + 3] / 255;
        if (Math.abs(a[i + 3] - b[i + 3]) > by || Math.abs(a[i] * p - b[i] * q) > by || Math.abs(a[i + 1] * p - b[i + 1] * q) > by || Math.abs(a[i + 2] * p - b[i + 2] * q) > by) n++;
      }
      return n;
    },
    painted(d) {
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
      return n;
    },
    canvas(w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c.getContext('2d', { willReadFrequently: true });
    },
  };
  return true;
})()`;
// A kept picture against the live one of the same moment. A kept one has every colour rounded to every
// fourth step, so BY is far above that. What is left are the slanted edges a browser shades another way
// on another canvas: never more than EDGE pixels of one figure as measured. A missing beard, patch,
// hat or a wrong layer is several hundred.
const BY = 48;
const EDGE = 400;
let b = null;
async function page(o) {
  const p = await b.page('', o || {});
  await p.run(KIT);
  return p;
}
async function fresh(o) {
  const p = await page(o);
  if (await p.run("localStorage.length && localStorage.getItem('fightsoccer.graphics') !== null")) {
    // The page before this one left its choice: this page has begun with it, so another one.
    await p.run('localStorage.clear()');
    await p.close();
    return page(o);
  }
  return p;
}
const alive = async (p) => {
  const t = await p.run(TIME);
  await wait(0.35);
  return !(await p.run(FROZEN)) && (await p.run(TIME)) !== t;
};
async function on(p) {
  await p.run('FS.Graphics.turn(true); 1');
  return p.until(ON, 20);
}
const must = async (p) => say(await on(p), 'the new graphics are on');

const parts = {
  async 'a Legend with a name out of the language'() {
    const p = await fresh();
    say(await on(p), 'the new graphics are on');
    const r = await p.run(`(() => {
      const code = (n) => FS.Legends.toCode(Object.assign(FS.Legends.fresh(), { n }));
      const l = FS.Legends.fromCode(code('constructor'));
      FS.Legends.enter(null, l);
      const m = T.match({ squads: [T.ids('arana', 'oscar', 'chipi', 'kyky'), T.ids('loco', 'bala', 'rei').concat(FS.LEGEND + 1)] });
      const who = FS.Comic.Cast.of(m.players[7].look);
      return { name: l.n, face: typeof (who.look || {}).face, id: who.id };
    })()`);
    say(r.name === 'constructor', 'the name comes through a code as it was', r);
    say(r.face !== 'function' && !/function|native/.test(r.id), 'and picks no face out of the language', r);
    await wait(4);
    say(!(await p.run(FROZEN)) && (await p.run(ON)), 'the match with him goes on', await p.run("document.getElementById('err').textContent"));
    say(await alive(p), 'and its clock runs');
    const s = await p.run('FS.Comic.Frames.stats()');
    say(s.worker && s.frames > 100, 'his pictures are made by the worker', s);
    // Every other name and value of that kind, everywhere a look is read.
    const odd = await p.run(`(() => {
      const words = ['constructor', '__proto__', 'prototype', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', '__defineGetter__', 'length', 'name'];
      const wrong = [];
      const g = document.createElement('canvas').getContext('2d');
      const fine = (v, d) => v === null || ['string', 'number', 'boolean', 'undefined'].includes(typeof v) || (typeof v === 'object' && d < 9 && Object.values(v).every((q) => fine(q, d + 1)));
      let n = 0;
      for (const w of words) for (const k of ['n', 'name', 'id', 'hair', 'acc', 'ac', 'hc', 'beard', 'pos', 'face', 'emblem', 'skin']) {
        n++;
        const look = Object.assign({ skin: 2, hair: 'short', hc: '#2b1a0e', beard: '', acc: 'none' }, { [k]: w });
        try {
          const who = FS.Comic.Cast.of(look);
          const pal = FS.Comic.paletteOf(who, look, FS.TEAMS[0], false, false);
          structuredClone({ who, pal });
          if (!fine(who, 0) || !fine(pal, 0)) wrong.push(k + ' ' + w + ': something that is no plain data');
          g.setTransform(1, 0, 0, 1, 100, 120);
          if (!FS.Comic.figure(g, { look, kit: FS.TEAMS[0], pose: 'idle', t: 0, a: 0, seed: 0 })) wrong.push(k + ' ' + w + ': not drawn');
          FS.Comic.figure(g, { look, kit: FS.TEAMS[0], pose: w, t: 0, a: 0, seed: 0 });
        } catch (e) { wrong.push(k + ' ' + w + ': ' + e.message); }
      }
      return { n, wrong: [...new Set(wrong)].slice(0, 6) };
    })()`);
    say(!odd.wrong.length, 'none of ' + odd.n + ' odd names and values does anything', odd.wrong);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'a worker that takes nothing'() {
    // One job that cannot be sent; every job; a worker that breaks; an answer that makes no sense.
    const cases = {
      'one job cannot be sent': "const send = Worker.prototype.postMessage; let n = 0; Worker.prototype.postMessage = function (m, t) { if (m.job && ++n === 9) throw new DOMException('no', 'DataCloneError'); return send.call(this, m, t); }",
      'no job can be sent': "const send = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, t) { if (m.job) throw new DOMException('no', 'DataCloneError'); return send.call(this, m, t); }",
      'nothing can be sent': "Worker.prototype.postMessage = function () { throw new Error('no'); }",
      'no worker can be made': "window.Worker = function () { throw new Error('no'); }",
      'the worker is another file': "const W = Worker; window.Worker = function () { return new W('js/boom.js'); }",
      'its answers make no sense': "const W = Worker; window.Worker = function (u) { const w = new W(u); let f = null; Object.defineProperty(w, 'onmessage', { set(v) { f = v; w.addEventListener('message', (e) => f && f({ data: Object.assign({}, e.data, { fresh: null, data: null }) })); }, get: () => f }); return w; }",
    };
    for (const [name, js] of Object.entries(cases)) {
      const p = await fresh();
      await p.run('(() => { ' + js + ' })()');
      const yes = await on(p);
      await p.run('T.match(); 1');
      await wait(3);
      const s = await p.run('FS.Comic.Frames.stats()');
      say(yes && (await alive(p)) && (await p.run(ON)) && s.frames > 5 && s.bytes > 0 && s.bytes <= s.limit, name + ': the match goes on with the new graphics', [s, await p.run("document.getElementById('err').textContent")]);
      if (name === 'one job cannot be sent') {
        await p.until('!FS.Comic.Frames.waiting()', 20);
        const w = await p.run('FS.Comic.Frames.stats()');
        say(w.waiting === 0 && w.worker, '  and no picture is lost', w);
      }
      say(!p.errors.filter((e) => !/a real one/.test(e)).length, '  no error', p.errors);
      await p.close();
    }
    // Several jobs under way, and the page busy while each of them throws: their errors are all on the
    // way when the first one ends the worker, or when the setting is turned off.
    for (const off of [false, true]) {
      const name = 'a worker that throws at every job' + (off ? ', and the setting turned off just then' : '');
      const p = await fresh();
      await p.run(`(() => {
        const W = Worker;
        const send = W.prototype.postMessage;
        window.jobs = 0;
        window.Worker = function () {
          const w = new W('js/throws.js');
          // Off at the very moment: as the first error arrives, before the game's own handler has it.
          let n = 0;
          if (${off}) w.addEventListener('error', () => ++n === 1 && FS.Graphics.turn(false));
          return w;
        };
        W.prototype.postMessage = function (m, t) {
          if (m.job && ++window.jobs === 1) queueMicrotask(() => {
            for (const end = performance.now() + 400; performance.now() < end; );
          });
          return send.call(this, m, t);
        };
      })()`);
      // Turned off under it, the graphics are never seen to be on from here.
      const yes = off ? (await p.run('FS.Graphics.turn(true); 1'), await p.until("window.jobs > 1 && FS.Graphics.state === 'off'", 20)) : await on(p);
      await p.run('T.match(); 1');
      await wait(3);
      const jobs = await p.run('window.jobs');
      say(yes && jobs > 1, name + ': ' + jobs + ' jobs were under way', jobs);
      say(await alive(p), '  the clock of the match goes on, and no banner', await p.run("document.getElementById('err').textContent"));
      const c = await p.run('(FS.Comic.count.clear(), T.wait(400).then(() => ({ old: FS.Comic.count.old, page: FS.Comic.count.live + FS.Comic.count.cached, worker: FS.Comic.Frames.stats().worker, frames: FS.Comic.Frames.stats().frames, artist: FS.Render.artist === null, state: FS.Graphics.state })))');
      if (off) say(c.state === 'off' && c.artist && !c.page && !c.worker && !c.frames, '  the original figures are back, and nothing is kept', c);
      else say(c.state === 'on' && !c.old && c.page > 0 && !c.worker && c.frames > 0, '  the drawing goes on on the page', c);
      say(!p.errors.length, '  no error', p.errors.slice(0, 3));
      // The guard is still there for everything else.
      await p.run("(() => { const s = document.createElement('script'); s.src = 'js/boom.js'; document.body.appendChild(s); })()");
      say(await p.until(FROZEN, 3), '  and a mistake of the game itself is still caught and shown');
      await p.close();
    }
  },

  async 'files that do not come'() {
    say(FILES.length >= 13, 'index.html names ' + FILES.length + ' files for later: 13 at least', FILES);
    for (const f of FILES) {
      const p = await fresh();
      const out = [];
      for (const how of ['missing', 'cut', 'throws', 'half', 'empty']) {
        state.wrong = { [f]: how };
        await p.run('FS.Graphics.turn(true); 1');
        const failed = await p.until("FS.Graphics.state === 'failed'", 8);
        if (!failed || (await p.run(FROZEN)) || !(await p.run('FS.Render.artist === null'))) {
          out.push(how + ': ' + (await p.run("FS.Graphics.state + ' ' + document.getElementById('err').textContent")));
          break;
        }
      }
      state.wrong = {};
      if (!out.length) {
        await p.run('FS.Graphics.turn(true); 1');
        if (!(await p.until(ON, 10))) out.push('trying again: ' + (await p.run('FS.Graphics.state')));
        await p.run('T.match(); 1');
        await wait(1.2);
        const c = await p.run('(FS.Comic.count.clear(), T.wait(300).then(() => [FS.Comic.count.old, FS.Comic.count.live + FS.Comic.count.cached, FS.Comic.Frames.stats().worker, FS.Graphics.state]))');
        if (c[0] || !c[1] || !c[2] || c[3] !== 'on' || !(await alive(p))) out.push('after trying again: ' + c);
        if (p.errors.some((e) => !/Failed to load resource/.test(e))) out.push(p.errors[0]);
      }
      say(!out.length, f.slice(10) + ': missing, cut off, throwing, half or empty, the game plays on, and trying again works', out);
      await p.close();
    }
  },

  async 'a choice that is remembered, and changing it on the way'() {
    for (const [f, how] of [[FILES[0], 'missing'], [FILES[2], 'throws'], [FILES[FILES.length - 1], 'half']]) {
      const p = await fresh();
      await p.run("localStorage.setItem('fightsoccer.graphics', 'new')");
      await p.close();
      state.wrong = { [f]: how };
      const q = await page();
      say((await q.until("FS.Graphics.state === 'failed'", 10)) && (await alive(q)), 'remembered, and ' + f.slice(10) + ' ' + how + ': the game starts with the original', await q.run("FS.Graphics.state + ' ' + document.getElementById('err').textContent"));
      state.wrong = {};
      await q.close();
      const r = await page();
      say((await r.until(ON, 10)) && (await alive(r)), '  and the next visit has the new ones');
      await r.run('localStorage.clear()');
      await r.close();
    }
    const p = await fresh();
    const slow = FILES[4];
    state.slow = { [slow]: 1500 };
    await p.run('FS.Graphics.turn(true); 1');
    await wait(0.6);
    state.asked = [];
    await p.run('FS.Graphics.turn(false); 1');
    say(await p.run("FS.Graphics.state === 'off'"), 'turned off while they are coming: off at once');
    await wait(2);
    say(await p.run("FS.Graphics.state === 'off' && FS.Render.artist === null"), 'and still off when the slow one arrives');
    say(!state.asked.some((u) => FILES.indexOf(u) > 5), 'nothing more is fetched', state.asked);
    state.slow = { [FILES[7]]: 600 };
    const all = p.run("(async () => { const l = []; for (let i = 0; i < 100; i++) l.push(FS.Graphics.turn(i % 2 === 1)); await Promise.all(l); return FS.Graphics.state; })()");
    say((await all) === 'on', 'a hundred presses while they are coming end where they stopped');
    state.slow = {};
    const twice = await p.run("[...document.scripts].map((s) => s.src).filter((s, i, l) => /comic/.test(s) && l.indexOf(s) !== i)");
    say(!twice.length && (await alive(p)), 'no file ran twice', twice);
    // The game's own guard is as strict as ever, also while files are coming.
    await p.run('FS.Graphics.turn(false); 1');
    await p.close();
    const g = await fresh();
    state.slow = { [FILES[1]]: 1500 };
    await g.run('FS.Graphics.turn(true); 1');
    await wait(0.4);
    await g.run("(() => { const s = document.createElement('script'); s.src = 'js/boom.js'; document.body.appendChild(s); })()");
    say(await g.until(FROZEN, 3), 'a mistake of the game itself is still caught and shown, also in the meantime');
    state.slow = {};
    await g.close();
  },

  async 'three Chipis'() {
    const p = await fresh();
    await must(p);
    const r = await p.run(`(async () => {
      const C = FS.Comic;
      const m = T.match({ squads: [T.ids('arana', 'oscar', 'chipi', 'kyky'), T.ids('loco', 'bala', 'rei', 'zizou')], humans: [null, 0] });
      await T.wait(2500);
      window.requestAnimationFrame = () => 0; // from here on this check draws
      await T.wait(100);
      m.phase = 'play';
      m.fight = m.magic = null;
      const c = m.players[2];
      const calm = () => Object.assign(c, { state: 'free', st: 0, vx: 0, vy: 0, vz: 0, z: 0, ix: 0, iy: 0, moving: false, charging: false, charge: 0, trick: 0, frozen: 0, dizzy: 0, fooled: 0, scared: 0 });
      calm();
      Object.assign(c, { x: 500, y: 250, dir: 1 });
      m.ball.owner = c;
      // What is drawn, figure by figure.
      let got = null;
      let cur = null;
      const wide = (ctx) => { const t = ctx.getTransform(); return Math.hypot(t.a, t.b) / Math.hypot(t.c, t.d); };
      const body = C.Body.draw;
      C.Body.draw = function (ctx, J, who, pal, o) {
        if (cur) cur.is = ['live', JSON.stringify(J.pose), o.lod, !!o.gk], (cur.wide = wide(ctx));
        return body.apply(this, arguments);
      };
      const image = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (img) {
        if (cur) cur.is = ['kept', img.width, img.height, String(arguments[1]), String(arguments[2])], (cur.pic = img), (cur.wide = wide(this));
        return image.apply(this, arguments);
      };
      const artist = FS.Render.artist;
      FS.Render.artist = (ctx, f) => {
        const real = f.p && (f.p === f.m.players[2]);
        const copy = f.p && !real && Object.getPrototypeOf(f.p) === f.m.players[2];
        cur = got && (real || copy) ? { real, alpha: ctx.globalAlpha } : null;
        const yes = artist(ctx, f);
        if (cur) got.push(cur);
        cur = null;
        return yes;
      };
      const seen = { turns: 0, least: 1, frames: 0, wrong: [], kept: 0, live: 0, alpha: [], thin: 0 };
      const look = (what, want, draw) => {
        got = [];
        (draw || (() => FS.App.render()))();
        const l = got;
        got = null;
        seen.frames++;
        if (l.length !== want) return seen.wrong.push(what + ': ' + l.length + ' drawn');
        const one = l.find((q) => q.real);
        for (const q of l) {
          if (JSON.stringify(q.is) !== JSON.stringify(one.is) || q.pic !== one.pic) seen.wrong.push(what + ': ' + JSON.stringify([q.is, one.is]).slice(0, 160));
          if (Math.abs(q.wide - one.wide) > 1e-6) seen.wrong.push(what + ': ' + l.map((v) => +v.wide.toFixed(4)));
        }
        if (one.is[0] === 'live') seen.live++; else seen.kept++;
        if (one.wide < 0.999) seen.turns++;
        seen.least = Math.min(seen.least, one.wide);
        seen.alpha.push(...l.map((q) => q.alpha));
        return one;
      };
      const step = (o) => { m.time += 1 / 60; c.anim += c.moving ? 0.3 : 0; Object.assign(c, o); C.Frames.pump(2); };
      const go = () => { c.eff.star = c.sig.time - 0.5; if (!m.trip) m.startTriple(c); m.trip.gone = 0; };
      go();
      const act = (what, o, n, want) => { for (let i = 0; i < n; i++) { step(i ? {} : o); go(); if (what === 'charging') c.charge += 1 / 60; if (i % 5 === 4) await0.push(1); look(what + ' ' + i, want || 3); } };
      const await0 = [];
      act('standing', {}, 20);
      act('starts', { moving: true, ix: 1, vx: 260 }, 25);
      act('turns', { dir: -1, ix: -1, vx: -260 }, 25);
      act('turns back', { dir: 1, ix: 1, vx: 260 }, 4);
      act('and back again', { dir: -1, ix: -1, vx: -260 }, 20);
      act('stops', { moving: false, ix: 0, vx: 0 }, 20);
      act('turns standing', { dir: 1 }, 12);
      act('charging', { charging: true, charge: 0, moving: false }, 40);
      act('charging on the run', { moving: true, ix: 1, vx: 130 }, 20);
      act('is hit', { charging: false, moving: false, dizzy: 1 }, 8);
      act('punches', { state: 'punch', st: 0.36, dizzy: 0 }, 6);
      calm();
      act('stands', {}, 12);
      // The same picture drawn again at the same moment is the same picture.
      const again = [look('once', 3), look('twice', 3)];
      if (JSON.stringify(again[0].is) !== JSON.stringify(again[1].is)) seen.wrong.push('drawing twice moves her on');
      const faces = { alpha: [...new Set(seen.alpha)], least: seen.least };

      // From her own side the copies are faint, and move the same.
      seen.alpha = [];
      m.teams[1].human = null;
      act('her own side', { dir: -1 }, 8);
      const own = [...new Set(seen.alpha)].sort();
      const shot = FS.Match.prototype;
      m.teams[1].human = 0;

      // A replay of it.
      FS.Replay.reset(m);
      for (let i = 0; i < 240; i++) {
        if (i === 60 || i === 150 || i === 175 || i === 185) c.dir = -c.dir;
        step({ moving: i > 30 && i < 200, vx: i > 30 && i < 200 ? 200 * c.dir : 0, ix: i > 30 && i < 200 ? c.dir : 0 });
        go();
        if (i === 170) m.phase = 'goal';
        FS.Replay.tick(m, 1 / 60);
      }
      m.phase = 'replay';
      FS.Replay.tick(m, 1 / 60);
      let shown = 0;
      for (let i = 0; i < 300 && FS.Replay.slow() !== undefined; i++) {
        FS.Replay.tick(m, 1 / 60);
        if (FS.Replay.on && FS.Replay.ok) (shown++, look('replay ' + i, 3));
      }
      m.phase = 'play';
      FS.Replay.reset(m);

      // On the other device: from snapshots, twenty a second, gliding in between.
      const N = FS.Net;
      const far = new FS.Match({ venue: 'rio', teams: [0, 1], squads: [T.ids('arana', 'oscar', 'chipi', 'kyky'), T.ids('loco', 'bala', 'rei', 'zizou')], humans: [null, 0], duration: 90, replay: true });
      far.net = { side: 1, seat: -1 };
      FS.App.enter(far);
      calm();
      let online = 0;
      for (let i = 0; i < 200; i++) {
        if (i % 40 === 39) c.dir = -c.dir;
        step({ moving: i > 40, vx: i > 40 ? 200 * c.dir : 0, ix: i > 40 ? c.dir : 0 });
        go();
        if (i > 120) Object.assign(c, { charging: true, charge: (i - 120) / 60, moving: false, vx: 0, ix: 0 });
        if (i % 3 === 0) N.apply(far, JSON.parse(JSON.stringify(N.encode(m, false))));
        N.mirror(far, 1 / 60);
        if (i > 3) (online++, look('online ' + i, 3));
      }
      // She shoots: the copies go, their balls fly on.
      FS.App.enter(m);
      calm();
      go();
      act('about to', { charging: true, charge: 0.3 }, 3);
      Object.assign(c, { charging: false, state: 'kick', st: 0.22, noBallT: 0.35 });
      m.ball.owner = null;
      Object.assign(m.ball, { vx: 700, shot: true });
      m.tripleShot(c);
      const balls = m.fakeBalls().length;
      for (let i = 0; i < 10; i++) { step({ st: c.st - 1 / 60 }); look('shoots ' + i, 1); }
      return Object.assign(seen, { alpha: 0, faces, own, shown, online, balls, wrong: seen.wrong.length, some: seen.wrong.slice(0, 5) });
    })()`);
    say(r.wrong === 0, r.frames + ' pictures: all three do the same in each', r.some);
    say(r.turns > 40 && r.faces.least < 0.6, 'she did turn round: ' + r.turns + ' pictures, ' + r.faces.least.toFixed(3) + ' wide at the least', r.faces);
    say(r.live > 20 && r.kept > 100, 'gliding (' + r.live + ') and kept pictures (' + r.kept + ')', r);
    say(String(r.faces.alpha) === '1', 'the other side sees three solid ones', r.faces.alpha);
    say(String(r.own) === '0.5,1', 'her own side sees through the copies', r.own);
    say(r.shown > 100, 'in a replay too: ' + r.shown, r.shown);
    say(r.online > 100, 'and on the other device: ' + r.online);
    say(r.balls === 2, 'when she shoots, two more balls fly', r.balls);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'a drawing that breaks off, on a Safari without ctx.reset'() {
    state.cpu = true;
    for (const [where, how] of [['the portrait of the sin bin', 'portrait'], ['a player on the pitch', 'pitch'], ['a kept picture', 'kept'], ['the big figures of a fight', 'fight']]) {
      const p = await fresh({ w: 1000, h: 600, scale: 1.5 });
      await must(p);
      const r = await p.run(`(async () => {
        const how = ${JSON.stringify(how)};
        delete CanvasRenderingContext2D.prototype.reset;
        const m = T.match({ duration: 400 });
        await T.wait(1500);
        const canvas = document.querySelector('canvas#game') || document.querySelector('canvas');
        const ctx = canvas.getContext('2d');
        window.requestAnimationFrame = () => 0;
        await T.wait(100);
        m.phase = 'play';
        m.shake = m.flash = 0;
        m.banner = null;
        if (how === 'portrait') m.bin(m.players[2], 9);
        if (how === 'fight') m.startFight(m.players[2], m.players[6]);
        const C = FS.Comic;
        const body = C.Body.draw;
        let hits = 0;
        // As far into nested saves as a drawing ever is, with everything set to something else.
        const spoil = (x) => {
          x.save();
          x.beginPath(); x.rect(-5, -60, 9, 9); x.clip();
          x.save();
          x.rotate(1); x.scale(3, 0.2); x.globalAlpha = 0.1; x.globalCompositeOperation = 'destination-out'; x.filter = 'none'; x.shadowBlur = 9; x.shadowColor = '#f0f'; x.lineWidth = 33; x.setLineDash([3, 3]);
          x.save();
          x.beginPath(); x.rect(0, 0, 1, 1); x.clip();
          x.save();
          x.beginPath(); x.rect(0, 0, 4000, 4000);
          hits++;
          throw new Error('on purpose');
        };
        const inPortrait = () => { const t = ctx.getTransform(); return t.d < 1.3 * FS.App.k && t.f < 300; };
        let portrait = false;
        const figure = C.figure;
        C.figure = (x, f) => { portrait = !!f.portrait; return figure(x, f); };
        C.Frames.draw = how === 'kept' ? (x) => spoil(x) : () => false;
        if (how !== 'kept') C.Body.draw = function (x) { return how === 'portrait' && !portrait ? body.apply(this, arguments) : spoil(x); };
        const t0 = m.time;
        FS.App.render();
        const now = { hits, state: FS.Graphics.state, artist: FS.Render.artist === null };
        // Without anybody putting the picture right in between: may the whole of it be painted?
        ctx.beginPath();
        const px = () => [...ctx.getImageData(Math.round(canvas.width * 0.52), Math.round(canvas.height * 0.93), 1, 1).data];
        const T0 = ctx.getTransform();
        const as = { a: T0.a / FS.App.k, d: T0.d / FS.App.k, e: T0.e, f: T0.f, alpha: ctx.globalAlpha, op: ctx.globalCompositeOperation, dash: ctx.getLineDash().length, blur: ctx.shadowBlur, off: ctx.lineDashOffset };
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(0, 0, 1280, 720);
        now.pixel = px();
        // The next picture is the one a clean canvas gets.
        // Taken in the same moment of the match, on this canvas and after making it anew.
        const seed = Math.random;
        // The bottom row is covered by a quarter of a pixel less than there is, so what was there before
        // shines through, on every canvas: black under both. A clip that stayed would stop the black too.
        const shot = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height); let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; FS.App.render(); Math.random = seed; return ctx.getImageData(0, 0, canvas.width, canvas.height).data; };
        const one = shot();
        const size = [canvas.width, canvas.height];
        FS.App.fit();
        const two = shot();
        let off = 0;
        const rows = new Set();
        for (let i = 0; i < one.length; i++) if (one[i] !== two[i]) off++, rows.add(Math.floor(i / 4 / canvas.width));
        // And the match goes on.
        for (let i = 0; i < 60; i++) { FS.App.tick(1 / 60, performance.now()); }
        return Object.assign(now, { as, off, rows: [...rows].slice(0, 5), size, same: size.join() === [canvas.width, canvas.height].join(), went: m.time - t0, count: one.length });
      })()`);
      say(r.hits === 1 && r.state === 'failed' && r.artist, where + ' breaks off: the original comes back', r);
      say(String(r.pixel) === '0,255,0,255', '  the whole picture can be painted', r.pixel);
      say(Math.abs(r.as.a - 1) < 1e-6 && Math.abs(r.as.d - 1) < 1e-6 && !r.as.e && !r.as.f && r.as.alpha === 1 && r.as.op === 'source-over' && !r.as.dash && !r.as.blur && !r.as.off, '  size, place, alpha and the rest are as they were', r.as);
      say(r.same && r.off === 0, '  the next picture is the one of a clean canvas, ' + r.size.join(' x '), [r.off, r.count, r.rows]);
      say(r.went > 0.5, '  the match goes on', r.went);
      say(!p.errors.length && !(await p.run(FROZEN)), '  no error', p.errors);
      await p.close();
    }
    state.cpu = false;
  },

  async 'a nervous finger'() {
    const p = await fresh();
    await p.run(`(() => {
      const W = Worker;
      window.made = [];
      window.Worker = function (u) { const w = new W(u); const end = w.terminate.bind(w); w.terminate = () => { w.gone = true; end(); }; made.push(w); return w; };
    })()`);
    await must(p);
    const rate = `(async () => {
      const F = FS.Comic.Frames;
      if (!F.was) { F.was = F.pump; F.n = 0; F.pump = (ms) => { F.n++; return F.was(ms); }; }
      await T.frames(3);
      F.n = 0;
      await T.frames(40);
      return F.n / 40;
    })()`;
    const near = (v, w) => Math.abs(v - w) < 0.08;
    let v = await p.run(rate);
    say(near(v, 1), 'on: one turn a picture', v);
    v = await p.run('(async () => { for (let i = 0; i < 5; i++) { await FS.Graphics.turn(false); await FS.Graphics.turn(true); } })().then(() => ' + rate + ')');
    say(near(v, 1), 'five times off and on: still one', v);
    const moments = {
      'on the title': '1',
      'in a match': 'T.match(); 1',
      'in a fight': "(() => { const m = T.match(); m.phase = 'play'; m.startFight(m.players[2], m.players[6]); return m.fight ? 1 : 0; })()",
      'in a replay': "(async () => { const m = T.match(); m.phase = 'play'; await T.wait(1500); if (m.phase !== 'play' || m.fight) m.fight = null, (m.phase = 'play'); m.scoreGoal(1); for (let i = 0; i < 80 && !FS.Replay.on; i++) await T.wait(100); return FS.Replay.on ? 1 : 0; })()",
      'in a shootout': "(async () => { const m = T.match({ duration: 60 }); m.startPens(); await T.wait(500); return m.pens ? 1 : 0; })()",
    };
    for (const [name, js] of Object.entries(moments)) {
      const there = await p.run(js);
      const r = await p.run("(async () => { for (let i = 0; i < 100; i++) { const q = FS.Graphics.turn(i % 2 === 1); if (i % 3 === 0) await q; if (i % 10 === 9) await T.frames(1); } await T.wait(100); return FS.Graphics.state; })()");
      v = await p.run(rate);
      const w = await p.run('made.filter((q) => !q.gone).length');
      say(there === 1 && r === 'on' && near(v, 1) && w === 1, 'a hundred times ' + name + ': one turn a picture, one worker', [there, r, v, w]);
      say(await alive(p), '  and the game goes on');
    }
    await p.run('FS.Graphics.turn(false); 1');
    v = await p.run(rate);
    say(v === 0, 'off: none', v);
    const left = await p.run('({ workers: made.filter((q) => !q.gone).length, bytes: FS.Comic.Frames.stats().bytes, waiting: FS.Comic.Frames.waiting(), worker: FS.Comic.Frames.stats().worker })');
    say(!left.workers && !left.bytes && !left.waiting && !left.worker, 'and nothing is kept: no worker, no picture', left);
    await p.run('FS.Graphics.turn(true); 1');
    await wait(0.5);
    await p.run("FS.Comic.Body.draw = () => { throw new Error('on purpose'); }; FS.Comic.Frames.draw = () => false; 1");
    await p.until("FS.Graphics.state === 'failed'", 5);
    v = await p.run(rate);
    say(v === 0 && (await p.run('made.filter((q) => !q.gone).length')) === 0, 'failed: none', v);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'special shots are wound up in the new drawings'() {
    // The real thing: a match in play, the meter full, the ball at his feet, and his signature move.
    // Everything the wind-up draws has to be a new figure, up to the shot itself.
    const p = await fresh({ w: 1280, h: 720 });
    await on(p);
    const r = await p.run(`(async () => {
      window.requestAnimationFrame = () => 0;
      await T.wait(50);
      const { SPECIAL } = FS.Match.TRICK;
      const C = FS.Comic;
      const cv = document.createElement('canvas');
      cv.width = 1280;
      cv.height = 720;
      const g = cv.getContext('2d');
      const old = [];
      const asked = { n: 0, him: 0 };
      let now = null;
      const artist = FS.Render.artist;
      FS.Render.artist = (ctx, f) => {
        const yes = artist(ctx, f);
        asked.n++;
        if (f.p && f.p === now.p) asked.him++;
        if (!yes) old.push(now.id + ': ' + f.pose);
        return yes;
      };
      const quiet = (m) => {
        for (let i = 0; m.phase !== 'play' && i < 3000; i++) m.update(1 / 120);
        m.aiOutfield = () => {};
        m.itemT = 1e9;
        m.items.length = 0;
      };
      const out = [];
      // One wind-up, drawn at every step of it.
      const go = (id, m, p) => {
        now = { id, p };
        const line = { id, k: p.sig.mv || p.sig.k, wound: 0, drawn: 0, shot: false, moves: 0 };
        out.push(line);
        quiet(m);
        m.players.filter((o) => o !== p && o.role !== 'gk').forEach((o, i) => Object.assign(o, { x: o.team ? 1150 - i * 45 : 100 + i * 45, y: 560, vx: 0, vy: 0, state: 'free' }));
        Object.assign(p, { x: 760, y: 300, z: 0, vx: 0, vy: 0, state: 'free', trick: 0, noBallT: 0, dizzy: 0, frozen: 0, charging: false });
        m.ball.owner = p;
        Object.assign(m.ball, { x: p.x + 16, y: p.y, z: 0, vx: 0, vy: 0, vz: 0 });
        m.meter = [1, 1];
        line.yes = m.signature(p, 1, 0) !== false;
        if (!line.yes) {
          // Some need a team-mate behind him, or somebody of theirs in front of his feet.
          Object.assign(m.players.find((o) => o.team === 0 && o !== p && o.role !== 'gk'), { x: p.x - 90, y: p.y });
          Object.assign(m.players.find((o) => o.team === 1 && o.role !== 'gk'), { x: p.x + 75, y: p.y });
          line.yes = m.signature(p, 1, 0) !== false;
        }
        const seen = new Set();
        const kick = m.ball.kickId;
        for (let i = 0; i < 240 && p.trick === SPECIAL; i++) {
          line.wound++;
          const him = asked.him;
          FS.Render.match(g, m, {});
          line.drawn += asked.him - him;
          const d = C.Director.read({ p, m, pose: 'cheer', look: p.look, t: m.time, a: p.anim, seed: p.seed });
          if (d) seen.add(d.clip + d.u.toFixed(2));
          m.update(1 / 60);
        }
        line.moves = seen.size;
        line.shot = m.ball.kickId > kick || m.ball.owner !== p || p.state === 'kick';
      };
      // Every star whose own move is a shot, or may be one.
      for (const s of FS.STARS) {
        if (s.pos === 'gk' || !(s.sig.shot || s.sig.k === 'onetime')) continue;
        const rest = ['capitano', 'kyky', 'dinho', 'tarzan'].filter((id) => id !== s.id);
        const m = T.match({ squads: [T.ids('dibu', s.id, rest[0], rest[1]), T.ids('arana', 'juancho', 'chipi', 'oscar')] });
        go(s.id, m, m.players.find((q) => q.team === 0 && q.look.id === s.id));
      }
      const own = out.length;
      // Somebody's own Legend with every size of shot, and one named as Migueldinho is.
      for (const [n, size] of [['Rayo', 1], ['Migueldinho', 2], ['', 3]]) {
        const l = FS.Legends.clean({ n, look: { skin: 2, hair: 'cap', hc: '#d43b2a' }, power: { act: 'shot', fx: 'knock', size, cost: 'none', name: 'BOOT', shout: 'BOOM!', color: '#ffe94a', icon: '\u26a1' } });
        FS.Legends.enter(l, null);
        const m = T.match({ squads: [T.ids('dibu', 'capitano', 'kyky').concat(FS.LEGEND), T.ids('arana', 'juancho', 'chipi', 'oscar')] });
        go('Legend ' + size, m, m.players.find((q) => q.team === 0 && q.look.legend));
      }
      const custom = out.length - own;
      // Every switched move that is wound up (js/moves/): the stars' and a captain's.
      const ids = Object.keys(FS.Moves.DEFS).filter((id) => FS.Moves.DEFS[id].wind);
      for (const id of ids) {
        const star = FS.MoveList.get(id).star;
        const base = star === 'captain' ? FS.Legends.star(FS.Legends.fresh()) : FS.STARS.find((s) => s.id === star);
        const m = T.match({ squads: [T.ids('dibu', 'capitano', 'kyky', 'dinho'), T.ids('arana', 'juancho', 'chipi', 'oscar')] });
        const p = m.players.find((q) => q.team === 0 && q.look.id === 'dinho');
        const armed = FS.Moves.arm(base, id);
        Object.assign(p, { look: armed, sig: armed.sig, perk: armed.perk, name: armed.n });
        go(id, m, p);
      }
      FS.Render.artist = artist;
      return { own, custom, moves: ids.length, out, old: old.length, some: [...new Set(old)], asked, fallen: C.count.missing };
    })()`);
    const flat = r.out.filter((q) => !q.yes || q.wound < 10);
    say(r.own >= 7 && r.custom === 3 && r.moves >= 27 && r.asked.him > 1000 && !flat.length, r.own + ' stars, ' + r.custom + ' Legends and ' + r.moves + ' switched moves wind up a real special', flat);
    say(!r.old, 'nobody is drawn the old way in any of it (' + r.asked.n + ' figures, ' + r.asked.him + ' of whoever winds up)', [r.old, r.some.slice(0, 60)]);
    const gone = r.out.filter((q) => q.drawn < q.wound);
    say(!gone.length, 'whoever winds up is drawn at every step', gone);
    const stiff = r.out.filter((q) => q.moves < 5);
    say(!stiff.length, 'and moves while he does', stiff.map((q) => q.id));
    say(r.out.some((q) => q.id === 'migue' && q.k === 'trueno' && q.shot), 'Migueldinho’s own thunder is one of them, and is shot', r.out.find((q) => q.id === 'migue'));
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'a design of your own keeps its look'() {
    // Pictures, not names: painted by the processor, so that the same is the same to the last value.
    state.cpu = true;
    const p = await fresh();
    await must(p);
    const r = await p.run(`(async () => {
      window.requestAnimationFrame = () => 0;
      await T.wait(50);
      const C = FS.Comic;
      const L = FS.Legends;
      const W = 330;
      const H = 380;
      const g = T.canvas(W, H);
      const AT = { k: 3.2, x: 150, y: 350 };
      const kit = FS.TEAMS[1];
      const wrong = { live: [], kept: [], differ: [] };
      let most = [0, ''];
      let pairs = 0;
      const SHOWN = [['idle', 0], ['run', 1.1], ['cheer', 0.3]];
      // One picture of him in every pose, drawn as he moves or out of a kept frame. null: it failed.
      const pic = async (look, kept) => {
        const all = [];
        for (const [pose, a] of SHOWN) {
          const r = await T.figure(g, { look, kit, pose, t: a, a, seed: 0 }, kept, AT);
          if (r.d && T.painted(r.d) < 1500) r.wrong = (look.n || look.hair) + ' ' + pose + ': blank, ' + T.painted(r.d) + ' pixels';
          if (r.wrong) wrong[kept ? 'kept' : 'live'].push(r.wrong);
          all.push(r.wrong ? null : r.d);
        }
        return all;
      };
      const differ = (a, b) => a.reduce((n, d, i) => n + (d && b[i] ? T.apart(d, b[i], 0) : 1e9), 0);
      // Both, each looked at on its own, and then the one against the other.
      const both = async (look) => {
        const live = await pic(look, false);
        const kept = await pic(look, true);
        live.forEach((d, i) => {
          if (!d || !kept[i]) return;
          const n = T.apart(d, kept[i], ${BY});
          pairs++;
          const name = (look.n || look.hair) + ' ' + look.hair + ' ' + look.acc + ' ' + SHOWN[i][0];
          if (n > most[0]) most = [n, name];
          if (n > ${EDGE}) wrong.differ.push(name + ' (' + n + ')');
        });
        return { live, kept };
      };
      const legend = (n, look, more) => L.star(L.clean(Object.assign({ n, look }, more)));

      // A. Named after every star, and after the crew players who have a drawing or a face by name.
      const DESIGN = { skin: 4, hair: 'cap', hc: '#19e6ff', beard: '#d43b2a', acc: 'chain', ac: '#ff2bd6' };
      const { live: plain, kept: packed } = await both(legend('Nobody', DESIGN));
      const named = [];
      for (const s of FS.STARS.map((q) => q.n).concat('Pipoca', 'Nonna', 'Titi', 'magic juan', 'CHIPI')) {
        const his = legend(s, DESIGN);
        const got = await both(his);
        named.push({ n: s, off: differ(got.live, plain), offKept: differ(got.kept, packed) });
      }
      // The same through a match, as the game makes him, and through the code friends send each other.
      L.enter(L.fromCode(L.toCode(L.clean({ n: 'Chipi', look: DESIGN }))), null);
      const m = T.match({ squads: [T.ids('dibu', 'capitano', 'kyky').concat(FS.LEGEND), T.ids('arana', 'juancho', 'chipi', 'oscar')] });
      const mine = m.players.find((q) => q.look.legend);
      const hers = m.players.find((q) => q.look.id === 'chipi');
      const inMatch = { mine: C.Cast.of(mine.look).id, hers: C.Cast.of(hers.look).id, off: differ(await pic(mine.look, false), plain), apart: differ(await pic(mine.look, false), await pic(hers.look, false)) };
      // And with the very design of a star, he is still himself; the stars and Pipoca are still theirs.
      const stars = FS.STARS.filter((s) => C.Cast.of(s) !== C.Cast.LIST[s.id]).map((s) => s.id);
      const crew = FS.TEAMS.map((t) => t.players).flat().filter((q) => q.n === 'Pipoca');
      const theirs = crew.length && crew.every((q) => C.Cast.of(q) === C.Cast.LIST.pipoca);

      // B. Everything the workshop offers can be told from everything else. On the same face too: the
      // hair decides the face, and two hairs that differ only by it would be one hair.
      const look = (o) => Object.assign({ skin: 1, hair: 'short', hc: '#6b3f1d', beard: '', acc: 'none', ac: '#19e6ff' }, o);
      const twins = async (list, make) => {
        const pics = [];
        for (const q of list) pics.push(await pic(make(q), false));
        const same = [];
        let least = [1e9, ''];
        for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) {
          const d = differ(pics[i], pics[j]);
          if (d < least[0]) least = [d, list[j] + ' and ' + list[i]];
          if (d < 400) same.push(list[j] + ' = ' + list[i] + ' (' + d + ')');
        }
        return { same, least, n: list.length };
      };
      const ACCS = Object.keys(L.ACCS);
      for (const hair of L.HAIRS) for (const acc of ACCS) await both(legend('Nobody', look({ hair, acc, beard: '#d43b2a' })));
      // A person is told from a person: another shirt, another picture out of the store.
      const hairs = await twins(L.HAIRS, (hair) => legend('Nobody', look({ hair })));
      const faces = [];
      for (const face of Object.keys(C.Plain.FACES)) faces.push(...(await twins(L.HAIRS, (hair) => look({ hair, face }))).same.map((s) => face + ': ' + s));
      const bearded = await twins(L.HAIRS, (hair) => legend('Nobody', look({ hair, beard: '#2b1a0e' })));
      const accs = [];
      let least = [1e9, ''];
      const across = (name, q) => {
        accs.push(...q.same.map((s) => name + ': ' + s));
        if (q.least[0] < least[0]) least = [q.least[0], name + ': ' + q.least[1]];
      };
      for (const hair of L.HAIRS) across(hair, await twins(ACCS, (acc) => legend('Nobody', look({ hair, acc }))));
      for (const acc of ACCS) across(acc, await twins(L.HAIRS, (hair) => legend('Nobody', look({ hair, acc }))));
      // Skin, colour of the hair, beard and moustache count as well.
      const base = await pic(legend('Nobody', look({})), false);
      const rest = {};
      for (const [k, v] of Object.entries({ skin: 5, hc: '#ff2bd6', beard: '#2b1a0e', stache: true })) rest[k] = differ(await pic(legend('Nobody', look({ [k]: v })), false), base);

      // C. A cap is a cap: a peak in front of the forehead, in the colour he chose, where nobody
      // else with short hair has anything.
      const peak = {};
      for (const [name, hair, acc] of [['short', 'short', 'none'], ['cap', 'cap', 'none'], ['masked', 'cap', 'mask']]) {
        const [d] = await pic(legend('Nobody', look({ hair, acc, hc: '#ff2bd6' })), false);
        let most = -1;
        let n = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          if (d[i] === 0xff && d[i + 1] === 0x2b && d[i + 2] === 0xd6 && d[i + 3] === 255) { n++; most = Math.max(most, x); }
        }
        peak[name] = { front: most, n };
      }
      return { named, inMatch, stars, theirs, hairs, faces, bearded, accs, least, rest, peak, wrong, most, pairs, shown: SHOWN.length, accN: ACCS.length, starN: FS.STARS.length };
    })()`);
    state.cpu = false;
    say(!r.wrong.live.length, 'every live picture is drawn', [r.wrong.live.length, r.wrong.live.slice(0, 4)]);
    say(!r.wrong.kept.length, 'every kept picture comes out of the store, and is his own', [r.wrong.kept.length, r.wrong.kept.slice(0, 4)]);
    say(!r.wrong.differ.length && r.pairs >= (r.named.length + 1 + 15 * 10) * r.shown, r.pairs + ' kept pictures are the live ones (' + r.most[0] + ' pixels apart at most: ' + r.most[1] + ')', [r.pairs, r.wrong.differ.length, r.wrong.differ.slice(0, 4)]);
    const lost = r.named.filter((q) => q.off || q.offKept);
    say(!lost.length && r.named.length >= r.starN + 5 && r.starN >= 22, r.named.length + ' Legends with the name of a star or of a crew player look as they were designed, to the pixel', lost.map((q) => [q.n, q.off, q.offKept]));
    say(/^generic/.test(r.inMatch.mine) && !r.inMatch.off && r.inMatch.hers === 'chipi' && r.inMatch.apart > 2000, 'a Legend called Chipi, out of a code and in a match with the real one', r.inMatch);
    say(!r.stars.length && r.theirs, 'the stars and Pipoca have their own drawings', [r.stars, r.theirs]);
    say(r.hairs.n === 15 && !r.hairs.same.length, r.hairs.n + ' hairs, no two the same (closest: ' + r.hairs.least.reverse().join(', ') + ' pixels)', r.hairs.same);
    say(!r.bearded.same.length, 'nor with a beard', r.bearded.same);
    say(!r.faces.length, 'nor on one and the same face', r.faces);
    say(r.accN === 10 && !r.accs.length, 'ten things to wear with fifteen hairs: no two of one kind the same (closest: ' + r.least.reverse().join(', ') + ' pixels)', r.accs);
    say(Object.values(r.rest).every((n) => n > 100), 'skin, colour, beard and moustache show', r.rest);
    say(r.peak.cap.front > r.peak.short.front + 12, 'the cap has a peak in front, in the colour he chose', r.peak);
    say(r.peak.masked.front === r.peak.cap.front && r.peak.masked.n > r.peak.cap.n * 0.7, 'and goes on over a mask', r.peak);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'a figure seen through is one figure'() {
    // The parent's opacity counts for the whole of a figure, live or out of a kept frame.
    state.cpu = true;
    const p = await fresh();
    await must(p);
    const r = await p.run(`(async () => {
      window.requestAnimationFrame = () => 0;
      await T.wait(50);
      const C = FS.Comic;
      const L = FS.Legends;
      const g = T.canvas(330, 380);
      const AT = { k: 3.2, x: 150, y: 350 };
      const kit = FS.TEAMS[1];
      const out = { at0: [], differ: [], wrong: [], sides: [], most: {}, n: 0 };
      const look = (hair, more) => Object.assign({ n: 'Nobody', skin: 4, hair, hc: '#19e6ff', beard: '', acc: 'none', ac: '#ff2bd6' }, more);
      for (const hair of L.HAIRS) {
        for (const more of [{}, { beard: '#d43b2a', acc: 'halo' }]) {
          const f = { look: look(hair, more), kit, pose: 'idle', t: 0, a: 0, seed: 0 };
          for (const alpha of [0, 0.35, 0.5, 1]) {
            const o = Object.assign({ alpha }, AT);
            const live = await T.figure(g, f, false, o);
            const kept = await T.figure(g, f, true, o);
            const name = hair + ' ' + f.look.acc + ' at ' + alpha;
            if (live.wrong || kept.wrong) {
              out.wrong.push(live.wrong || kept.wrong);
              continue;
            }
            out.n++;
            if (!alpha) {
              const n = [T.painted(live.d), T.painted(kept.d)];
              if (n[0] || n[1]) out.at0.push(name + ': ' + n[0] + ' pixels live, ' + n[1] + ' kept');
              continue;
            }
            if (T.painted(live.d) < 1500 || T.painted(kept.d) < 1500) out.wrong.push(name + ': blank');
            const d = T.apart(live.d, kept.d, ${BY} * alpha);
            if (!(d <= (out.most[alpha] || [-1])[0])) out.most[alpha] = [d, name];
            if (d > ${EDGE}) out.differ.push(name + ' (' + d + ')');
          }
        }
      }
      // Clipped sides: his skin still shows through them, as much as ever.
      for (const hair of ['short', 'curls', 'quiff', 'mohawk', 'ring']) {
        const f = { look: look(hair), kit, pose: 'idle', t: 0, a: 0, seed: 0 };
        const pal = C.paletteOf(C.Cast.of(f.look), f.look, kit, false, false);
        const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
        const mixed = [pal.skin, pal.skinShade].map((skin) => rgb(skin).map((v, i) => 0.62 * rgb(pal.hairShade)[i] + 0.38 * v));
        for (const kept of [false, true]) {
          const got = await T.figure(g, f, kept, AT);
          if (got.wrong) {
            out.wrong.push(got.wrong);
            continue;
          }
          let n = 0;
          for (let i = 0; i < got.d.length; i += 4) if (got.d[i + 3] === 255 && mixed.some((c) => c.every((v, j) => Math.abs(got.d[i + j] - v) <= 5))) n++;
          out.sides.push([hair, kept ? 'kept' : 'live', n]);
        }
      }
      return out;
    })()`);
    state.cpu = false;
    say(!r.wrong.length && r.n === 15 * 2 * 4, r.n + ' figures drawn live and out of the store', [r.n, r.wrong.length, r.wrong.slice(0, 4)]);
    say(!r.at0.length, 'with an opacity of 0 nothing is painted, live or kept, whatever the hair', [r.at0.length, r.at0.slice(0, 6)]);
    say(!r.differ.length, 'seen through, the live and the kept picture are the same', [r.differ.length, r.differ.slice(0, 6), r.most]);
    // 'ring' has no sides of this kind: it shows that the count is of them and nothing else.
    const thin = r.sides.filter((q) => (q[0] === 'ring' ? q[2] > 20 : q[2] < 60));
    say(r.sides.length === 10 && !thin.length, 'at full opacity the clipped sides of short, curls, quiff and mohawk show skin under the hair', r.sides);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'the small pictures of the maker'() {
    // The real tiles, drawn by the screen's own code, on a canvas with room round them: once as it is
    // and once with the tile's own cut taken away. Whatever of the head is only in the second is lost.
    // Off: the tiles are drawn as the original figures always were.
    state.cpu = true;
    const TILES = `(() => {
      window.requestAnimationFrame = () => 0;
      const L = FS.Legends;
      L.store.accs = [];
      FS.Workshop.makeFor(() => {}, 'classic');
      const S = FS.Workshop.state;
      const find = (id) => FS.Workshop.walk.items().find((b) => b.id === id);
      return { L, S, find };
    })()`;
    let p = await fresh();
    let r = await p.run(`(async () => {
      const { L, S, find } = ${TILES};
      await T.wait(50);
      const g = T.canvas(1280, 720);
      const wrong = [];
      let n = 0;
      const ids = [...L.HAIRS.map((h, i) => 'hair' + i), ...Object.keys(L.ACCS).map((a, i) => 'acc' + i)];
      for (const id of ids) {
        const b = find(id);
        if (!b) {
          wrong.push(id + ': no such tile');
          continue;
        }
        const acc = id.startsWith('acc') ? Object.keys(L.ACCS)[+id.slice(3)] : 'none';
        const whole = ['cape', 'wings', 'chain'].includes(acc);
        const sc = whole ? 0.86 : id.startsWith('acc') ? 1.45 : 1.3;
        const want = whole ? [sc, b.x + b.w / 2 + 6, b.y + b.h + 4] : [sc, b.x + b.w / 2 - 1.5 * sc, b.y + (id.startsWith('acc') ? 4 : 0) + b.h / 2 + 68 * sc];
        const box = whole ? [b.x + 2, b.y + 2, b.w - 4, b.h - 4] : [b.x + 2, b.y + (id.startsWith('acc') ? 4 : 0) + 2, b.w - 4, b.h - 4];
        const figures = [];
        let cut = null;
        const figure = FS.Render.figure;
        FS.Render.figure = function (ctx, f) {
          const t = ctx.getTransform();
          figures.push([t.a, t.e, t.f + (ctx === g && !whole ? 0 : 0)]);
          return figure.apply(this, arguments);
        };
        g.rect = function (x, y, w, h) {
          cut = [x, y, w, h];
          return CanvasRenderingContext2D.prototype.rect.apply(this, arguments);
        };
        g.setTransform(1, 0, 0, 1, 0, 0);
        b.draw(g, b);
        delete g.rect;
        FS.Render.figure = figure;
        n++;
        // The translation of a head tile is from the tile, not from the lowered cut.
        if (figures.length !== 1 || figures[0].some((v, i) => Math.abs(v - want[i]) > 1e-3) || !cut || cut.some((v, i) => Math.abs(v - box[i]) > 1e-3)) wrong.push(id + ': ' + JSON.stringify({ figures, want, cut, box }));
      }
      return { n, wrong, off: FS.Render.artist === null && !FS.Comic };
    })()`);
    say(r.off && r.n === 25 && !r.wrong.length, 'new graphics off: all ' + r.n + ' tiles of hair and wear are framed as the original figures always were', [r.off, r.n, r.wrong.length, r.wrong.slice(0, 3)]);
    await p.close();

    p = await fresh();
    await must(p);
    r = await p.run(`(async () => {
      const { L, S, find } = ${TILES};
      await T.wait(50);
      const C = FS.Comic;
      C.Frames.on = false;
      const K = 3;
      const M = 40; // room round the tile, in the game's units
      const g = T.canvas(200 * K, 200 * K);
      const ACCS = Object.keys(L.ACCS);
      const clip = CanvasRenderingContext2D.prototype.clip;
      const figure = FS.Render.figure;
      const pink = (d, i) => d[i + 3] > 200 && d[i] > 150 && d[i + 2] > 120 && d[i] > d[i + 1] + 80 && d[i + 2] > d[i + 1] + 60;
      const draw = (b, how) => {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, g.canvas.width, g.canvas.height);
        g.setTransform(K, 0, 0, K, (M - b.x) * K, (M - b.y) * K);
        g.clip = how === 'free' ? function (...a) { if (a.length) clip.apply(this, a); } : clip;
        if (how === 'empty') FS.Render.figure = () => {};
        g.save();
        b.draw(g, b);
        g.restore();
        FS.Render.figure = figure;
        delete g.clip;
        return g.getImageData(0, 0, Math.round((b.w + 2 * M) * K), Math.round((b.h + 2 * M) * K));
      };
      // How far the figure reaches beyond the cut of the tile (2 units inside its edge) and how much of it.
      const measure = (b, id, whole) => {
        const empty = draw(b, 'empty').data;
        const free = draw(b, 'free').data;
        const shown = draw(b, 'cut');
        const d = shown.data;
        const W = shown.width;
        const H = shown.height;
        const m = { beyond: 0, side: '', lost: 0, pink: [0, 0], n: 0 };
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          if (pink(d, i) && !pink(empty, i)) m.pink[0]++;
          if (pink(free, i) && !pink(empty, i)) m.pink[1]++;
          if (Math.abs(free[i] - empty[i]) + Math.abs(free[i + 1] - empty[i + 1]) + Math.abs(free[i + 2] - empty[i + 2]) + Math.abs(free[i + 3] - empty[i + 3]) < 40) continue;
          m.n++;
          const ux = x / K - M;
          const uy = y / K - M;
          // The head: above the middle of a head tile. A whole figure is cut at the feet, and its
          // cape and wings are wider than the tile by design: for it only the top counts.
          const head = uy < b.h * 0.6;
          const over = Math.max(2 - uy, !whole && head ? 2 - ux : 0, !whole && head ? ux - (b.w - 2) : 0);
          if (over > 0) m.lost++;
          if (over > m.beyond) (m.beyond = over), (m.side = over === 2 - uy ? 'top' : ux < b.w / 2 ? 'left' : 'right');
        }
        return m;
      };
      // 2 units of allowance are the rim up to the edge of the tile: the ink line of a drawing is 1.5
      // units, times the tile's 1.3 to 1.45. Nothing of the head may reach further.
      const ALLOW = 2;
      const bad = [];
      let tiles = 0;
      let bright = 0;
      let worst = [0, ''];
      const look = (id, times, want) => {
        const b = find(id);
        if (!b) return bad.push(id + ': no such tile');
        const acc = id.startsWith('acc') ? ACCS[+id.slice(3)] : 'none';
        const whole = ['cape', 'wings', 'chain'].includes(acc);
        const got = { beyond: 0, lost: 0, pink: 1, n: 1e9, at: '' };
        for (const t of times) {
          S.t = t;
          const m = measure(b, id, whole);
          got.n = Math.min(got.n, m.n);
          if (m.beyond > got.beyond) (got.beyond = m.beyond), (got.at = m.side + ' at ' + t.toFixed(2) + ' s'), (got.lost = m.lost);
          if (want.colour) {
            bright++;
            if (m.pink[1] < 150) bad.push(want.name + ': what he wears is not to be seen at all (' + m.pink[1] + ' pixels)');
            else got.pink = Math.min(got.pink, m.pink[0] / m.pink[1]);
          }
        }
        tiles++;
        if (got.n < 500) bad.push(want.name + ': nearly nothing drawn (' + got.n + ' pixels)');
        if (got.beyond > worst[0]) worst = [got.beyond, want.name + ' ' + got.at];
        if (got.beyond > ALLOW) bad.push(want.name + ': cut off at the ' + got.at + ', reaching ' + got.beyond.toFixed(1) + ' units past the cut (' + got.lost + ' pixels)');
        if (got.pink < 0.95) bad.push(want.name + ': only ' + Math.round(got.pink * 100) + '% of what he wears is to be seen');
      };
      const over = (n) => Array.from({ length: n }, (_, i) => (i * 3.1) / n);
      const k = S.d.look;
      Object.assign(k, { skin: 2, hc: '#19e6ff', beard: '', stache: false, ac: '#ff2bd6' });
      const H = L.HAIRS;
      // Hair tiles, chosen and not.
      for (const chosen of [true, false]) H.forEach((hair, i) => {
        k.hair = chosen ? hair : H[(i + 1) % H.length];
        k.acc = 'none';
        look('hair' + i, over(12), { name: 'hair ' + hair + (chosen ? ', chosen' : '') });
      });
      // Everything to wear on every hair: won (chosen and not) and not yet won, behind its padlock.
      for (const hair of H) ACCS.forEach((acc, i) => {
        const boss = !!L.ACCS[acc].boss;
        const bright = acc === 'halo' || acc === 'crown';
        k.hair = hair;
        for (const state of boss ? ['won', 'chosen', 'locked'] : ['open', 'chosen']) {
          L.store.accs = state === 'locked' ? [] : ACCS.slice();
          k.acc = state === 'chosen' ? acc : 'none';
          look('acc' + i, over(bright && state !== 'locked' ? 24 : 4), { name: acc + ' on ' + hair + ', ' + state, colour: bright && state !== 'locked' });
        }
      });
      L.store.accs = [];
      // A locked tile is faint. It looks the same while it is still drawn live and out of the store.
      C.Frames.on = true;
      T.atCuts();
      const jumps = [];
      let kept = 0;
      S.t = 0;
      // Where and how big the tile draws him is its own business: asked, so that he lands on a size
      // that is kept and on a whole pixel, as the frames do.
      const placeOf = (b) => {
        let t = null;
        FS.Render.figure = function (ctx) {
          t = ctx.getTransform();
        };
        g.setTransform(1, 0, 0, 1, 0, 0);
        b.draw(g, b);
        FS.Render.figure = figure;
        return t;
      };
      const shoot = (b, at) => {
        const k2 = 3.2 / at.a;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, g.canvas.width, g.canvas.height);
        g.setTransform(k2, 0, 0, k2, Math.round((M - b.x + at.e) * k2) - at.e * k2, Math.round((M - b.y + at.f) * k2) - at.f * k2);
        const was = [C.count.live, C.count.cached];
        b.draw(g, b);
        return { d: g.getImageData(0, 0, 500, 500).data, live: C.count.live - was[0], cached: C.count.cached - was[1] };
      };
      for (const [i, acc] of ACCS.entries()) {
        if (!L.ACCS[acc].boss) continue;
        for (const hair of ['short', 'mohawk', 'afro', 'quiff']) {
          k.hair = hair;
          k.acc = 'none';
          C.Frames.clear();
          const b = find('acc' + i);
          const at = placeOf(b);
          const first = shoot(b, at);
          let then = null;
          for (let n = 0; n < 1500; n++) {
            const s = C.Frames.stats();
            const q = shoot(b, at);
            const t = C.Frames.stats();
            if (q.cached === 1 && t.stands === s.stands) {
              then = q;
              break;
            }
            C.Frames.pump(20);
            await T.wait(2);
          }
          if (!first.live) jumps.push(acc + ' on ' + hair + ': the first picture was not drawn live');
          else if (!then) jumps.push(acc + ' on ' + hair + ': never came out of the store');
          else {
            kept++;
            const d = T.apart(first.d, then.d, ${BY} * 0.35);
            if (d > ${EDGE}) jumps.push(acc + ' on ' + hair + ': ' + d + ' pixels change');
          }
        }
      }
      return { tiles, bright, bad: bad.length, some: bad.slice(0, 12), worst, jumps, kept, colours: bad.filter((s) => /wears/.test(s)).length };
    })()`);
    state.cpu = false;
    say(r.tiles === 15 * 2 + 15 * (5 * 2 + 5 * 3) && r.bright > 1000, r.tiles + ' tiles looked at, halo and crown ' + r.bright + ' times in a bright colour', [r.tiles, r.bright]);
    say(!r.bad, 'no head, hat or halo is cut off at a tile\u2019s edge (furthest ' + r.worst[0].toFixed(1) + ' units past the cut: ' + r.worst[1] + ')', [r.bad, r.worst, r.some]);
    say(!r.jumps.length && r.kept === 20, 'a locked tile does not change when its picture comes out of the store', [r.kept, r.jumps.slice(0, 5)]);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'what is worn clears every hair'() {
    state.cpu = true;
    const p = await fresh();
    await must(p);
    const r = await p.run(`(async () => {
      window.requestAnimationFrame = () => 0;
      await T.wait(50);
      const C = FS.Comic;
      const L = FS.Legends;
      C.Frames.on = false;
      const FACES = ['lanky', 'boxer', 'sharp', 'kid', 'veteran', 'fierce', 'sunny'];
      const g = T.canvas(500, 560);
      const AT = { k: 4, x: 240, y: 500 };
      const pink = (d, i) => d[i + 3] > 200 && d[i] > 150 && d[i + 2] > 120 && d[i] > d[i + 1] + 80 && d[i + 2] > d[i + 1] + 60;
      const W = 500;
      const out = [];
      const wrong = [];
      for (const face of FACES) {
        if (!C.Plain.FACES[face]) wrong.push('no face ' + face);
        for (const hair of L.HAIRS) {
          const look = { n: 'Nobody', skin: 4, hair, hc: '#19e6ff', beard: '', acc: 'none', ac: '#ff2bd6', face };
          const draw = (acc) => T.figure(g, { look: Object.assign({}, look, { acc }), kit: FS.TEAMS[1], pose: 'idle', t: 0, a: 0, seed: 0 }, false, AT);
          const bare = await draw('none');
          for (const acc of ['halo', 'crown']) {
            const worn = await draw(acc);
            if (bare.wrong || worn.wrong) {
              wrong.push(bare.wrong || worn.wrong);
              continue;
            }
            const a = bare.d;
            const b = worn.d;
            let x0 = W, x1 = 0, low = 0, n = 0, on = 0;
            for (let i = 0; i < b.length; i += 4) {
              if (!pink(b, i) || pink(a, i)) continue;
              const x = (i / 4) % W;
              const y = Math.floor(i / 4 / W);
              n++;
              x0 = Math.min(x0, x);
              x1 = Math.max(x1, x);
              low = Math.max(low, y);
              if (a[i + 3] > 200) on++;
            }
            if (n < 300) {
              wrong.push(face + ' ' + hair + ' ' + acc + ': not to be seen (' + n + ' pixels)');
              continue;
            }
            // The top of hair and head under what is worn, without it. A crown sits on what is under its
            // middle; a halo hangs over whatever is highest anywhere under the ring, a tail behind too.
            const mid = (x0 + x1) >> 1;
            const q = (x1 - x0) >> (acc === 'halo' ? 1 : 2);
            let top = 1e9;
            for (let x = mid - q; x <= mid + q; x++) for (let y = 0; y < 560; y++) if (a[(y * W + x) * 4 + 3] > 200) { top = Math.min(top, y); break; }
            // gap: clear air between its lowest point and that top, in units. Below 0 it reaches into the hair.
            out.push({ face, hair, acc, gap: (top - low) / AT.k, on: on / n });
          }
        }
      }
      return { out, wrong };
    })()`);
    state.cpu = false;
    say(!r.wrong.length && r.out.length === 7 * 15 * 2, r.out.length + ' heads with a halo or a crown, on all seven faces', [r.out.length, r.wrong.slice(0, 5)]);
    // Measured on the hairs whose hats were placed by hand: a halo has at most 0.35 of itself in front
    // of head or hair and hovers 1 unit over them at most; a crown sits 5 to 12.5 units down over them.
    const line = (q) => q.face + ' ' + q.hair + ' ' + q.acc + ' (' + q.gap.toFixed(1) + ' units, ' + Math.round(q.on * 100) + '% over the hair)';
    const crossed = r.out.filter((q) => (q.acc === 'halo' ? q.on > 0.45 : -q.gap > 13));
    // The crest of a mohawk is tall and thin: a crown on it may not sit much lower than on short hair.
    const short = (face) => r.out.find((q) => q.face === face && q.hair === 'short' && q.acc === 'crown');
    for (const q of r.out) if (q.hair === 'mohawk' && q.acc === 'crown' && short(q.face) && short(q.face).gap - q.gap > 6 && !crossed.includes(q)) crossed.push(q);
    say(!crossed.length, 'a halo and a crown clear the hair instead of crossing it', [crossed.length, crossed.slice(0, 8).map(line)]);
    const floats = r.out.filter((q) => q.gap > (q.acc === 'halo' ? 3 : 1));
    say(!floats.length, 'and do not float far above it', [floats.length, floats.slice(0, 6).map(line)]);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'a match that is left'() {
    // By the real ways out. Who still has pictures is asked of the store, and found out by asking it to
    // draw: a picture it draws at once is a picture it holds.
    const p = await fresh({ w: 844, h: 390, scale: 3, phone: true });
    await must(p);
    const r = await p.run(`(async () => {
      const C = FS.Comic;
      const F = C.Frames;
      const g = T.canvas(600, 700);
      const drawnSince = new Set();
      const draw = F.draw;
      let probing = false;
      F.draw = function (ctx, who, pal) {
        if (!probing) drawnSince.add(pal.key);
        return draw.apply(this, arguments);
      };
      const people = (m) => m.players.map((q) => {
        const who = C.Cast.of(q.look);
        const gk = q.role === 'gk';
        return { n: q.look.n || q.look.id, who, gk, pal: C.paletteOf(who, q.look, FS.Render.kitOf(q, m.teams[q.team].def), gk, false) };
      });
      // How many pictures of these the store holds, at whatever size.
      const held = (list) => {
        probing = true;
        const before = F.stats().hits;
        const who = [];
        for (const q of list) {
          const was = F.stats().hits;
          for (const clip of [C.Clips.of(q.who, 'idle'), 'sprint', 'dribble']) {
            for (const u of F.cuts(clip)) {
              for (let i = 0; i < F.STEPS.length; i += 1) {
                g.setTransform(F.STEPS[i], 0, 0, F.STEPS[i], 300, 600);
                draw.call(F, g, q.who, q.pal, clip, u, { gk: q.gk });
              }
            }
          }
          if (F.stats().hits > was) who.push(q.n);
        }
        const n = F.stats().hits - before;
        probing = false;
        return { n, who };
      };
      const sums = [];
      const audit = (at) => {
        const a = F.audit();
        if (a.packed !== a.packedNow || a.shown !== a.shownNow) sums.push(at + ': ' + JSON.stringify(a));
        return a;
      };
      // Of the match that was left: what the store has, and what its books say.
      const left = async (old, at, keep) => {
        await T.wait(1500);
        const others = old.filter((q) => !drawnSince.has(q.pal.key) && !(keep || []).some((k) => k.pal.key === q.pal.key));
        const a = audit(at);
        const listed = Array.isArray(a.people) ? others.filter((q) => a.people.includes(q.pal.key)).map((q) => q.n) : 'audit() does not say who has pictures';
        const h = held(others);
        F.clear(); // what asking has put in the queue is not wanted
        return { at, asked: others.length, pictures: h.n, who: h.who, listed, people: Array.isArray(a.people) };
      };
      const squads = (a, b) => ({ squads: [T.ids(...a), T.ids(...b)], humans: [null, null] });
      const ONE = () => squads(['arana', 'oscar', 'chipi', 'kyky'], ['loco', 'bala', 'rei', 'zizou']);
      const TWO = () => squads(['dibu', 'capitano', 'dinho', 'tarzan'], ['becks', 'pulga', 'bicho', 'diez']);
      const play = async (o, secs) => {
        const m = T.match(o);
        await T.wait(secs || 3500);
        return m;
      };
      const title = async () => {
        drawnSince.clear();
        FS.App.toTitle();
      };
      const toResult = async (m) => {
        m.done = true;
        for (let i = 0; i < 100 && FS.App.state !== 'result'; i++) await T.wait(50);
        return FS.App.state === 'result';
      };
      const out = { routes: [], sums, was: {} };
      // 1. To the end, the result, the title.
      let m = await play(ONE());
      let old = people(m);
      out.was.held = held(old).n;
      F.clear();
      await T.wait(2500);
      out.was.result = await toResult(m);
      await T.wait(800);
      const onResult = F.stats();
      out.was.onResult = onResult.frames;
      await title();
      out.routes.push(await left(old, 'finished, then the title'));
      // 2. Left in the middle.
      m = await play(ONE());
      old = people(m);
      drawnSince.clear();
      FS.App.quitMatch();
      out.was.quit = FS.App.state;
      out.routes.push(await left(old, 'left in the middle'));
      // 3. Another squad.
      m = await play(ONE());
      old = people(m);
      drawnSince.clear();
      const next = await play(TWO(), 2500);
      out.routes.push(await left(old, 'another squad plays', people(next)));
      // 4. A slow worker, with its answers still on the way.
      F.clear();
      F.SLOW = 60;
      m = T.match(ONE());
      old = people(m);
      await T.wait(700);
      out.was.waiting = F.waiting();
      await title();
      F.SLOW = 1;
      await T.wait(2500);
      out.routes.push(await left(old, 'left with a slow worker still drawing'));
      // 5. Three matches one after the other.
      const all = [];
      const bytes = [];
      for (const o of [ONE, TWO, ONE]) {
        m = await play(o(), 2500);
        all.push(...people(m));
        await title();
        await T.wait(1500);
        bytes.push(F.stats().bytes);
      }
      out.was.bytes = bytes;
      out.routes.push(await left(all, 'three matches, one after the other'));
      // 6. The same again right away keeps its pictures: nothing much is made twice.
      FS.App.cfg.stars = 0;
      FS.App.cfg.mode = 0;
      FS.App.startMatch();
      // Until everything asked for is made.
      const settle = async () => {
        await T.wait(3000);
        for (let i = 0; i < 300 && F.waiting(); i++) await T.wait(100);
        return !F.waiting();
      };
      out.was.warm = await settle();
      const first = FS.App.match;
      const made = F.stats().made;
      const mine = people(first);
      out.was.finished = await toResult(first);
      await T.wait(1500);
      const before = F.stats().made;
      FS.App.kick(true);
      await settle();
      const second = FS.App.match;
      out.was.rematch = { state: FS.App.state, fresh: second !== first, same: people(second).every((q) => mine.some((k) => k.pal.key === q.pal.key)), first: made, again: F.stats().made - before };
      audit('a rematch');
      // Asked only now: asking for a picture that is not there has it made.
      await toResult(second);
      await T.wait(1500);
      out.was.resultKeeps = held(people(second)).who.length;
      F.clear();
      FS.App.toTitle();
      // 7. Off leaves nothing.
      await play(ONE(), 2000);
      await FS.Graphics.turn(false);
      await T.wait(300);
      const s = F.stats();
      const a = audit('switched off');
      out.was.off = { frames: s.frames, bytes: s.bytes, waiting: s.waiting, people: a.people, pad: a.pad };
      F.draw = draw;
      return out;
    })()`);
    say(r.was.held > 100 && r.was.result && r.was.quit === 'title' && r.was.waiting > 0, 'a match was played, finished and left, with work still waiting', r.was);
    for (const q of r.routes) say(q.asked >= 8 && !q.pictures && q.listed.length === 0, q.at + ': nothing of the ' + q.asked + ' of the match that was left is held', { pictures: q.pictures, of: q.who, audit: q.listed });
    say(r.routes.length === 5 && r.routes.every((q) => q.people), 'audit() says who has pictures', r.routes.map((q) => q.people));
    say(r.was.onResult > 0 && r.was.finished && r.was.resultKeeps >= 4, 'the result screen keeps what it needs', [r.was.onResult, r.was.resultKeeps]);
    const m = r.was.rematch;
    say(m.state === 'match' && m.fresh && m.same && r.was.warm && m.first > 100 && m.again < m.first * 0.1, 'a rematch has its pictures still: ' + m.again + ' made again of ' + m.first, m);
    say(!r.sums.length, 'the sums are what audit() adds up, every time', r.sums);
    const off = r.was.off;
    say(off.frames === 0 && off.bytes === 0 && off.waiting === 0 && Array.isArray(off.people) && !off.people.length && off.pad === 0, 'switched off: no picture, no queue, nobody, no work canvas', off);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'frames that find no room'() {
    // With a worker, and a limit so small that frames on the screen fill it. What is asked for then is
    // refused, and its colours stay in the worker's books all the same. Only letting the oldest frames go
    // brings the total back under the limit.
    const p = await fresh();
    await must(p);
    const r = await p.run(`(async () => {
      window.requestAnimationFrame = () => 0; // nothing else draws, and no frame grows old
      await T.wait(100);
      const C = FS.Comic;
      const F = C.Frames;
      F.clear();
      F.LIMIT = 1048576;
      const g = T.canvas(600, 700);
      const people = ['oscar', 'chipi'].map((id) => {
        const who = C.Cast.LIST[id];
        return { who, pal: C.paletteOf(who, {}, FS.TEAMS[1], false, false) };
      });
      const ids = ['idle', 'sprint', 'jog', 'dribble', 'shoot', 'punch', 'down', 'slide', 'cheer', 'jump', 'pass', 'windup', 'brace', 'flourish', 'storm', 'samba', 'flex', 'groove', 'roar', 'point'];
      const out = { asked: 0, over: [], crowded: [], sums: [], most: 0 };
      const draw = (q, clip, u) => {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.setTransform(2.5, 0, 0, 2.5, 300, 600); // one picture is well under a quarter of the limit
        return F.draw(g, q.who, q.pal, clip, u, {});
      };
      const look = () => {
        const s = F.stats();
        const a = F.audit();
        out.most = Math.max(out.most, s.bytes);
        if (s.bytes > s.limit) out.over.push([s.bytes, s.packed, s.shown, s.canvases]);
        // A quarter of a small limit is left to the pictures on the screen.
        if (s.packed > s.limit - s.limit / 4) out.crowded.push(s.packed);
        if (a.packed !== a.packedNow || a.shown !== a.shownNow) out.sums.push(a);
      };
      for (const clip of ids) {
        for (const u of F.cuts(clip)) {
          for (const q of people) {
            out.asked++;
            draw(q, clip, u);
            for (let n = 0; n < 500 && F.waiting(); n++) await T.wait(2);
            draw(q, clip, u); // seen, so it may not be pushed out by the next
            look();
          }
        }
      }
      const s = F.stats();
      return Object.assign(out, { refused: s.refused, evictions: s.evictions, made: s.made, worker: s.worker, limit: s.limit, over: [out.over.length, out.over[0]], crowded: [out.crowded.length, Math.max(0, ...out.crowded)], sums: [out.sums.length, out.sums[0]] });
    })()`);
    say(r.worker && r.asked > 150 && r.refused > 20, 'with a worker and a limit of 1 MB, ' + 'frames find no room: ' + r.refused + ' refusals over ' + r.asked + ' pictures asked for', r);
    say(!r.over[0], 'never over the limit after an answer (' + (r.most / 1048576).toFixed(2) + ' MB at most)', r.over);
    say(!r.crowded[0], 'and the packed frames never take the room of the pictures on the screen', r.crowded);
    say(r.evictions > 0, 'the oldest were let go: ' + r.evictions, r.evictions);
    say(!r.sums[0], 'the sums are what audit() adds up', r.sums);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();
  },

  async 'memory that adds up'() {
    // A. No worker: fifty palettes, let go one after the other.
    let p = await fresh();
    await p.run('delete window.OffscreenCanvas; 1');
    await on(p);
    let r = await p.run(`(async () => {
      window.requestAnimationFrame = () => 0;
      await T.wait(50);
      const F = FS.Comic.Frames;
      F.clear();
      const g = document.createElement('canvas').getContext('2d');
      const look = FS.STARS[8];
      const who = FS.Comic.Cast.of(look);
      const pals = [];
      let low = 0;
      let off = 0;
      let audits = 0;
      const audit = () => { const a = F.audit(); audits++; if (a.packed !== a.packedNow || a.shown !== a.shownNow) off++; };
      for (let i = 0; i < 50; i++) {
        const pal = FS.Comic.paletteOf(who, look, T.kit(i), false, false);
        pals.push(pal);
        g.setTransform(2, 0, 0, 2, 100, 200);
        F.draw(g, who, pal, 'sprint', 0, {});
        while (F.waiting()) F.pump(20);
        F.draw(g, who, pal, 'sprint', 0, {});
        audit();
      }
      const full = F.stats();
      for (let i = 1; i <= 50; i++) { F.keep(pals.slice(i).map((q) => q.key)); low = Math.min(low, F.stats().bytes); audit(); }
      F.keep([]);
      return { full: [full.frames, full.bytes, full.worker], low, off, audits, end: F.stats() };
    })()`);
    say(r.full[0] === 50 && !r.full[2] && r.full[1] > 0, 'without a worker: fifty shirts, ' + Math.round(r.full[1] / 1024) + ' KB', r.full);
    say(r.end.frames === 0 && r.end.bytes === 0 && r.low >= 0, 'all let go: 0 bytes, and never less on the way', [r.low, r.end.bytes]);
    say(!r.off && r.audits === 100, 'the sum is right at every step', [r.off, r.audits]);
    await p.close();

    // B. With the worker: more colours of hair than fit.
    p = await fresh();
    await on(p);
    r = await p.run(`(async () => {
      window.requestAnimationFrame = () => 0;
      await T.wait(50);
      const F = FS.Comic.Frames;
      F.offThread();
      F.clear();
      F.LIMIT = 40 * 1048576;
      const g = document.createElement('canvas').getContext('2d');
      const kit = FS.TEAMS[0];
      let over = 0;
      let peak = 0;
      let off = 0;
      let audits = 0;
      const see = () => {
        const s = F.stats();
        peak = Math.max(peak, s.bytes);
        if (s.bytes > F.LIMIT || s.bytes < 0) over++;
        audits++;
        const a = F.audit();
        if (a.packed !== a.packedNow || a.shown !== a.shownNow) off++;
      };
      for (let i = 0; i < 1320; i++) {
        const hc = '#' + (0x204060 + i * 7919).toString(16).padStart(6, '0').slice(-6);
        const l = FS.Legends.clean({ n: 'L' + i, look: { skin: 1, hair: 'curls', hc } });
        const who = FS.Comic.Cast.of(FS.Legends.star(l));
        const pal = FS.Comic.paletteOf(who, FS.Legends.star(l), kit, false, false);
        g.setTransform(3.2, 0, 0, 3.2, 200, 300);
        for (let k = 0; k < 3; k++) F.draw(g, who, pal, 'sprint', k / 5, {});
        F.pump(0);
        for (let w = 0; w < 400 && F.waiting() > 4; w++) { await T.wait(1); see(); }
        see();
      }
      for (let w = 0; w < 2000 && F.waiting(); w++) await T.wait(5);
      see();
      const s = F.stats();
      F.keep([]);
      await T.wait(200);
      const end = F.stats();
      F.clear();
      return { s, over, peak, off, audits, end: [end.frames, end.bytes, end.waiting], now: F.stats().bytes };
    })()`);
    say(r.s.worker && r.s.made > 1320, 'with the worker: 1,320 colours of hair, ' + r.s.made + ' pictures made', r.s);
    say(!r.over && r.peak <= 40 * 1048576 && r.s.peak <= 40 * 1048576, 'never over the limit of 40 MB: ' + (r.peak / 1048576).toFixed(1) + ' MB at most', [r.over, r.peak, r.s.peak]);
    say(r.s.frames > 200, 'and the room is used for pictures: ' + r.s.frames + ' kept', r.s);
    say(!r.off && r.audits > 1000, 'the sum is right at every step', [r.off, r.audits]);
    say(String(r.end) === '0,0,0' && r.now === 0, 'all let go: 0 bytes', [r.end, r.now]);
    say(!p.errors.length, 'no error', p.errors);
    await p.close();

    // C. A small store, a mix of everything, for a while.
    for (const worker of [true, false]) {
      p = await fresh();
      if (!worker) await p.run('delete window.OffscreenCanvas; 1');
      await on(p);
      r = await p.run(`(async () => {
        window.requestAnimationFrame = () => 0;
        await T.wait(50);
        const F = FS.Comic.Frames;
        F.offThread();
        F.clear();
        F.LIMIT = 3 * 1048576;
        const g = document.createElement('canvas').getContext('2d');
        let s = 5;
        const luck = (n) => (s = (s * 16807) % 2147483647) % n;
        const clips = Object.keys(FS.Comic.Clips.LIST);
        const all = FS.STARS.map((l, i) => { const who = FS.Comic.Cast.of(l); return { who, pal: FS.Comic.paletteOf(who, l, T.kit(i), false, false) }; });
        let over = 0, off = 0, low = 0, most = 0;
        for (let i = 0; i < 700; i++) {
          for (let k = 0; k < 6; k++) { const a = all[luck(all.length)]; g.setTransform(1.6 + luck(3), 0, 0, 1.6 + luck(3), 200, 300); F.draw(g, a.who, a.pal, clips[luck(clips.length)], luck(100) / 100, { lod: luck(2) }); }
          F.pump(6);
          if (i % 40 === 39) F.keep(all.filter(() => luck(3)).map((a) => a.pal.key));
          if (i % 90 === 89) F.warm([Object.assign({ k: 2 }, all[luck(all.length)])]);
          if (i % 250 === 249) F.clear();
          if (i % 2) await T.wait(1);
          const st = F.stats();
          most = Math.max(most, st.bytes);
          if (st.bytes > F.LIMIT) over++;
          low = Math.min(low, st.bytes, st.packed, st.shown);
          const a = F.audit();
          if (a.packed !== a.packedNow || a.shown !== a.shownNow) off++;
        }
        F.keep([]);
        return { over, off, low, most, end: F.stats().bytes, worker: F.stats().worker };
      })()`);
      say(r.worker === worker && !r.over && !r.off && r.low >= 0 && r.end === 0, (worker ? 'with' : 'without') + ' a worker: 3 MB under pressure, never over (' + (r.most / 1048576).toFixed(2) + '), always right, 0 at the end', r);
      say(!p.errors.length, '  no error', p.errors);
      await p.close();
    }
  },
};

// All of it: two at a time, the longest with the short ones, each a process with one browser.
const LANES = [['files that', 'takes nothing', 'nervous', 'special shots', 'seen through', 'clears every hair', 'find no room'], ['a Legend', 'remembered', 'Chipis', 'Safari', 'memory', 'design of your own', 'small pictures', 'a match that']];
// No part may be left out of both lanes, and no word may pick nothing: either would pass in silence.
for (const name of Object.keys(parts)) if (LANES.flat().filter((w) => name.includes(w)).length !== 1) say(false, 'the part "' + name + '" is not in one lane exactly once');
for (const w of LANES.flat().concat(process.argv.slice(2))) if (!Object.keys(parts).some((name) => name.includes(w))) say(false, 'there is no part with "' + w + '" in its name');
if (bad) process.exit(1);
if (process.argv.length < 3) {
  const { execFile } = require('child_process');
  Promise.all(LANES.map((l) => new Promise((go) => execFile(process.execPath, [__filename, ...l], { maxBuffer: 1e8 }, (e, out) => (console.log(out.replace(/^(All good[.]|\d+ FAILED)\n?$/gm, '').trimEnd()), go(e ? 1 : 0)))))).then((l) => {
    const n = l.filter(Boolean).length;
    console.log(n ? 'SOMETHING FAILED' : 'All good.');
    process.exit(n ? 1 : 0);
  });
} else one(process.argv.slice(2));

async function one(only) {
  b = await browser(site);
  try {
    for (const [name, fn] of Object.entries(parts)) {
      if (only.length && !only.some((w) => name.includes(w))) continue;
      console.log(name);
      state.wrong = {};
      state.slow = {};
      const began = Date.now();
      const were = said;
      try {
        await fn();
        if (said === were) say(false, 'this part said nothing');
      } catch (e) {
        say(false, 'it broke off: ' + ((e && e.stack) || e).toString().slice(0, 700));
      }
      console.log('  (' + Math.round((Date.now() - began) / 1000) + ' s)');
    }
  } finally {
    await b.close();
  }
  console.log(bad ? bad + ' FAILED' : 'All good.');
  process.exit(bad ? 1 : 0);
}
