'use strict';
// Chapter 3's preview: serves the real game with the preview's helper put into
// the page. index.html itself is not changed, nothing leaves this
// computer, and the preview keeps its own save. Development only.
//   node tools/paris-preview.js [port]     then open http://localhost:8792
//   ?show=map:mid            a screen filled with sample data, see tools/paris-host.js
const fs = require('fs');
const http = require('http');
const path = require('path');
const { root, GAME, CHAPTER } = require('./paris-load.js');

const PORT = Number(process.argv[2]) || 8792;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const tag = (f) => '<script src="' + f + '"></script>';

function page() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/[?]v=[0-9]+"/g, '"');
  // Chapter files index.html does not name yet come before js/touch.js.
  const extra = CHAPTER.filter((f) => !GAME.includes(f) && fs.existsSync(path.join(root, f)));
  const touch = tag('js/touch.js');
  // No js/offline.js: a kept copy of the game would hide what was just edited.
  const last = tag('js/main.js');
  return html.replace(touch, extra.map(tag).concat(touch).join('\n')).replace(tag('js/offline.js'), '').replace(last, [last].concat(['tools/buenosaires-fixture.js', 'tools/paris-fixture.js', 'tools/paris-host.js'].map(tag)).join('\n'));
}

http
  .createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const send = (code, type, body) => {
      res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    try {
      if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], page());
      const file = path.join(root, url);
      if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
      send(200, TYPE[path.extname(file)], fs.readFileSync(file));
    } catch (e) {
      send(500, 'text/plain', String(e));
    }
  })
  .listen(PORT, '127.0.0.1', () => console.log('Chapter 3 preview: http://localhost:' + PORT));
