'use strict';
// Chapter 2's preview: serves the real game with the chapter's scripts and the dev
// host put into the page. index.html itself is not changed, nothing leaves this
// computer, and the preview keeps its own save. Development only.
//   node tools/buenosaires-preview.js [port]     then open http://localhost:8791
//   ?show=map:mid            a screen filled with sample data, see tools/buenosaires-host.js
const fs = require('fs');
const http = require('http');
const path = require('path');
const { root, GAME, scripts } = require('./buenosaires-load.js');

const PORT = Number(process.argv[2]) || 8791;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const tag = (f) => '<script src="' + f + '"></script>';

function page() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  // No js/offline.js: a kept copy of the game would hide what was just edited.
  const list = scripts().filter((f) => f !== 'js/offline.js').concat('tools/buenosaires-fixture.js', 'tools/buenosaires-host.js');
  const first = html.indexOf(tag(GAME[0]));
  const last = html.indexOf(tag(GAME[GAME.length - 1])) + tag(GAME[GAME.length - 1]).length;
  return html.slice(0, first) + list.map(tag).join('\n') + html.slice(last);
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
  .listen(PORT, '127.0.0.1', () => console.log('Chapter 2 preview: http://localhost:' + PORT));
