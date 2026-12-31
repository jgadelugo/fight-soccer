'use strict';
// What can go wrong with the new player graphics (js/graphics.js, js/comic/), in a real browser on the
// real page: names out of imported designs, files that do not come or are broken, a worker that takes
// nothing, a drawing that breaks off in the middle on an old Safari, a nervous finger on the switch,
// memory that has to add up, Chipi's copies, which must not give her away, the wind-up of every special
// shot, and somebody's own design, which has to look as it was made whatever its name is.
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
const say = (yes, what, more) => {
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
  };
  return true;
})()`;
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
  },

  async 'files that do not come'() {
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
    await on(p);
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
      await on(p);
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
    await on(p);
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
    say(r.own >= 6 && r.custom === 3 && r.moves > 20 && !flat.length, r.own + ' stars, ' + r.custom + ' Legends and ' + r.moves + ' switched moves wind up a real special', flat);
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
    await on(p);
    const r = await p.run(`(async () => {
      window.requestAnimationFrame = () => 0;
      await T.wait(50);
      const C = FS.Comic;
      const L = FS.Legends;
      const W = 330;
      const H = 380;
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const g = cv.getContext('2d', { willReadFrequently: true });
      const kit = FS.TEAMS[1];
      const wrong = { live: [], kept: [], old: 0 };
      const SHOWN = [['idle', 0], ['run', 1.1], ['cheer', 0.3]];
      // One picture of him in every pose, drawn as he moves or out of a kept frame.
      const pic = async (look, kept) => {
        C.Frames.on = kept;
        const all = [];
        for (const [pose, a] of SHOWN) {
          const f = { look, kit, pose, t: a, a, seed: 0 };
          for (let i = 0; i < 400; i++) {
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.clearRect(0, 0, W, H);
            g.setTransform(3, 0, 0, 3, 150, 350);
            const was = C.count.cached;
            if (!C.figure(g, f)) wrong.old++;
            if (!kept || C.count.cached > was) break;
            C.Frames.pump(20);
            await T.wait(2);
          }
          all.push(g.getImageData(0, 0, W, H).data);
        }
        return all;
      };
      const differ = (a, b) => a.reduce((n, d, i) => { const e = b[i]; for (let j = 0; j < d.length; j += 4) if (d[j] !== e[j] || d[j + 1] !== e[j + 1] || d[j + 2] !== e[j + 2] || d[j + 3] !== e[j + 3]) n++; return n; }, 0);
      const legend = (n, look, more) => L.star(L.clean(Object.assign({ n, look }, more)));

      // A. Named after every star, and after the crew players who have a drawing or a face by name.
      const DESIGN = { skin: 4, hair: 'cap', hc: '#19e6ff', beard: '#d43b2a', acc: 'chain', ac: '#ff2bd6' };
      const plain = await pic(legend('Nobody', DESIGN), false);
      const packed = await pic(legend('Nobody', DESIGN), true);
      const named = [];
      for (const s of FS.STARS.map((q) => q.n).concat('Pipoca', 'Nonna', 'Titi', 'magic juan', 'CHIPI')) {
        const his = legend(s, DESIGN);
        const line = { n: s, kept: his.n, off: differ(await pic(his, false), plain), offKept: differ(await pic(his, true), packed) };
        named.push(line);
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
      C.Frames.on = true;
      return { named, inMatch, stars, theirs, hairs, faces, bearded, accs, least, rest, peak, old: wrong.old, accN: ACCS.length };
    })()`);
    state.cpu = false;
    const lost = r.named.filter((q) => q.off || q.offKept);
    say(!lost.length, r.named.length + ' Legends with the name of a star or of a crew player look as they were designed, to the pixel', lost.map((q) => [q.n, q.off, q.offKept]));
    say(/^generic/.test(r.inMatch.mine) && !r.inMatch.off && r.inMatch.hers === 'chipi' && r.inMatch.apart > 2000, 'a Legend called Chipi, out of a code and in a match with the real one', r.inMatch);
    say(!r.stars.length && r.theirs, 'the stars and Pipoca have their own drawings', [r.stars, r.theirs]);
    say(r.hairs.n === 15 && !r.hairs.same.length, r.hairs.n + ' hairs, no two the same (closest: ' + r.hairs.least.reverse().join(', ') + ' pixels)', r.hairs.same);
    say(!r.bearded.same.length, 'nor with a beard', r.bearded.same);
    say(!r.faces.length, 'nor on one and the same face', r.faces);
    say(r.accN === 10 && !r.accs.length, 'ten things to wear with fifteen hairs: no two of one kind the same (closest: ' + r.least.reverse().join(', ') + ' pixels)', r.accs);
    say(Object.values(r.rest).every((n) => n > 100), 'skin, colour, beard and moustache show', r.rest);
    say(r.peak.cap.front > r.peak.short.front + 12, 'the cap has a peak in front, in the colour he chose', r.peak);
    say(r.peak.masked.front === r.peak.cap.front && r.peak.masked.n > r.peak.cap.n * 0.7, 'and goes on over a mask', r.peak);
    say(!r.old, 'nobody of them is drawn the old way', r.old);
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
      const audit = () => { if (!F.audit) return; const a = F.audit(); if (a.packed !== a.packedNow || a.shown !== a.shownNow) off++; };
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
      return { full: [full.frames, full.bytes, full.worker], low, off, end: F.stats() };
    })()`);
    say(r.full[0] === 50 && !r.full[2] && r.full[1] > 0, 'without a worker: fifty shirts, ' + Math.round(r.full[1] / 1024) + ' KB', r.full);
    say(r.end.frames === 0 && r.end.bytes === 0 && r.low >= 0, 'all let go: 0 bytes, and never less on the way', [r.low, r.end.bytes]);
    say(!r.off, 'the sum is right at every step', r.off);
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
        if (F.audit) { audits++; const a = F.audit(); if (a.packed !== a.packedNow || a.shown !== a.shownNow) off++; }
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
          if (F.audit) { const a = F.audit(); if (a.packed !== a.packedNow || a.shown !== a.shownNow) off++; }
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
const LANES = [['files that', 'takes nothing', 'nervous', 'special shots'], ['a Legend', 'remembered', 'Chipis', 'Safari', 'memory', 'design of your own']];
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
      try {
        await fn();
      } catch (e) {
        say(false, 'it broke off: ' + ((e && e.stack) || e).toString().slice(0, 700));
      }
    }
  } finally {
    await b.close();
  }
  console.log(bad ? bad + ' FAILED' : 'All good.');
  process.exit(bad ? 1 : 0);
}
