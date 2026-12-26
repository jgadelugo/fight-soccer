'use strict';
// World Tour, Venezuela: serves the real game with the preview put into the page.
// index.html itself is not changed, nothing leaves this computer, and the page keeps its
// storage in memory (tools/venezuela-sandbox.js). Development only.
//   node tools/venezuela-preview.js [port]     then open http://localhost:8941
//   docs/legends/venezuela-interface.md lists what may go in the address.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { root, extra } = require('./venezuela-load.js');

const PORT = Number(process.argv[2]) || 8941;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const tag = (f) => '<script src="' + f + '"></script>';
const HOST = ['tools/buenosaires-fixture.js', 'tools/paris-fixture.js', 'tools/venezuela-fixture.js', 'tools/venezuela-career.js', 'tools/venezuela-host.js'];

function page() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/[?]v=[0-9]+"/g, '"');
  const touch = tag('js/touch.js');
  const last = tag('js/main.js');
  const put = (text, what, by) => {
    if (!text.includes(what)) throw new Error('index.html has no ' + what);
    return text.replace(what, by);
  };
  let out = put(html, '<title>', '<script src="tools/venezuela-sandbox.js"></script>\n<title>Venezuela preview · ');
  out = put(out, touch, extra().map(tag).concat(touch).join('\n'));
  // No js/offline.js: a kept copy of the game would hide what was just edited.
  out = put(out, tag('js/offline.js'), '');
  return put(out, last, [last].concat(HOST.map(tag)).join('\n'));
}

function serve(port) {
  const server = http.createServer((req, res) => {
    const send = (code, type, body) => {
      res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    try {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], page());
      const file = path.join(root, url);
      if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
      send(200, TYPE[path.extname(file)], fs.readFileSync(file));
    } catch (e) {
      send(500, 'text/plain', String(e));
    }
  });
  return new Promise((go, no) => server.on('error', no).listen(port, '127.0.0.1', () => go(server)));
}
module.exports = { page, serve };
if (require.main === module) {
  serve(PORT).then(
    () => console.log('Venezuela preview: http://localhost:' + PORT),
    (e) => {
      console.error(e.code === 'EADDRINUSE' ? 'Port ' + PORT + ' is taken. Try: node tools/venezuela-preview.js ' + (PORT + 1) : e);
      process.exitCode = 1;
    }
  );
}
