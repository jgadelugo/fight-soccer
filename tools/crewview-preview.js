'use strict';
// A gallery of the Bring Your Crew screens with made-up crews, to look at them.
//   node tools/crewview-preview.js [port]      then http://127.0.0.1:8893/
//   /?case=poster            one screen, live: taps and keys work, the act sent shows in the corner
//   /?case=poster&t=3        that moment, standing still (for screenshots), &keys=1 with the focus ring
const http = require('http');
const fs = require('fs');
const path = require('path');
const { listed } = require('./crewgame.js');

const root = path.join(__dirname, '..');
const port = Number(process.argv[2]) || 8893;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' };

// The game's own scripts in index.html's order, then the fixtures.
function page() {
  const tag = (f) => '<script src="/' + f + '"></script>';
  const scripts = listed(true).filter((f) => f !== 'js/touch.js' && f !== 'js/main.js').map(tag).join('\n');
  return `<!DOCTYPE html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bring Your Crew screens</title>
<style>html,body{margin:0;background:#000;overflow:hidden;font:14px Arial;color:#fff}canvas{display:block;margin:auto}
  #said{position:fixed;left:4px;bottom:2px;opacity:.6;font:11px Consolas,monospace}a{color:#19e6ff;display:inline-block;width:240px;padding:8px}</style>
<canvas id="game" width="1280" height="720"></canvas>
<div id="said"></div>
<script>window.onerror = (m, f, l) => (document.getElementById('said').textContent += m + ' ' + f + ':' + l + ' ');</script>
${scripts}
<script>window.module = {};</script>
${tag('tools/rookiefixture.js')}
<script>window.rookieFixture = module.exports; module.exports = null;</script>
<script>window.require = () => window.rookieFixture;</script>
${tag('tools/crewfixture.js')}
<script>window.crewFixture = module.exports; delete window.module;</script>
${tag('tools/crewviewfixture.js')}
<script>
  const FS = window.FS;
  const fx = window.crewViewFixture(FS, window.crewFixture(FS));
  const V = FS.CrewView;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const IDLE = { up: false, down: false, left: false, right: false, ok: false, back: false };
  const q = new URLSearchParams(location.search);
  function fit() {
    const k = Math.min(innerWidth / 1280, innerHeight / 720);
    canvas.style.width = 1280 * k + 'px';
    canvas.style.height = 720 * k + 'px';
  }
  addEventListener('resize', () => { fit(); if (q.has('t')) { V.step(IDLE, 0); V.draw(ctx); } });
  V.on = (a) => (document.getElementById('said').textContent = JSON.stringify(a));
  const step = (sec) => { for (let i = 0; i < sec * 60; i++) V.step(IDLE, 1 / 60); };
  function show(name) {
    fit();
    const [screen, vm] = fx.cases[name]();
    V.open(screen, vm);
    if (q.has('t')) {
      step(+q.get('t'));
      if (q.get('keys')) V.step(Object.assign({}, IDLE, { right: true }), 1 / 60);
      for (const id of (q.get('taps') || '').split(',').filter(Boolean)) {
        const b = V.items().find((i) => i.id === id);
        V.tap(b.x + b.w / 2, b.y + b.h / 2);
        step(1);
      }
      V.draw(ctx);
      return;
    }
    const at = (e) => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 1280, ((e.clientY - r.top) / r.height) * 720];
    };
    canvas.addEventListener('pointerdown', (e) => V.tap(...at(e)));
    canvas.addEventListener('click', (e) => V.click(...at(e)));
    addEventListener('keydown', (e) => {
      const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'back' }[e.key];
      if (!k) return;
      e.preventDefault();
      V.step(Object.assign({}, IDLE, { [k]: true }), 1 / 60);
    });
    let last = 0;
    const frame = (now) => {
      V.step(IDLE, Math.min(0.05, (now - last) / 1000 || 0));
      last = now;
      V.draw(ctx);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  if (q.get('case')) show(q.get('case'));
  else {
    canvas.remove();
    document.body.style.overflow = 'auto';
    document.body.innerHTML = Object.keys(fx.cases).map((c) => '<a href="?case=' + c + '">' + c + '</a>').join('');
  }
</script>
`;
}

http
  .createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/') {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      return res.end(page());
    }
    const file = path.join(root, path.normalize(decodeURIComponent(url)));
    // Scripts only, and no sw.js: a kept copy of the game would hide what was just edited.
    if (!file.startsWith(root + path.sep) || !TYPES[path.extname(file)] || path.basename(file) === 'sw.js') return res.writeHead(404).end();
    fs.readFile(file, (err, data) => {
      if (err) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-store' });
      res.end(data);
    });
  })
  .listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'));
