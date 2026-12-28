'use strict';
// Wave 5B: the real game with the match recorder in it, and the report on the same address,
// so the report can read what was just played. Development only.
//   node tools/wave5/play.js [port]      then open http://127.0.0.1:8985/?playtest
// The game's files are not changed on disk: the scripts are put into the page here, when
// index.html does not have them yet. A browser keeps storage for each address and port, so no
// family save is near this one. Nothing leaves this computer: the pages may only talk to it.
const fs = require('fs');
const http = require('http');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const PORT = 8985;
const SCRIPTS = ['js/playlog.js', 'js/playstore.js', 'js/shareconfig.js', 'js/playshare.js', 'js/playtest.js'];
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
// The folders the two pages need. Nothing else of the checkout is served.
const OPEN = ['js/', 'icons/', 'tools/wave5/report/', 'tools/wave5/input/', 'tools/wave5/fixtures/', 'tools/wave5/metrics/'];
const FILES = ['manifest.webmanifest', 'tools/wave5/contract.js', 'tools/wave5/example.json'];
const REPORT = '/tools/wave5/report/index.html';

const HEADERS = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const GAME = "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'";
const PAGE = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

// js/shareconfig.js for a try on this computer: the address of a local server or none, never the
// real one, and who shares without being asked. The file on disk is not touched.
function config(o) {
  const c = { url: o.share || '', family: o.family !== false, public: !!o.public };
  return "'use strict';\n(function () {\n  window.FS.ShareConfig = " + JSON.stringify(c) + ';\n})();\n';
}

// index.html with the recorder's scripts, whether or not it has them itself. copy: leave in what
// keeps the game for offline play.
function game(copy) {
  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const main = /<script src="js\/main\.js(\?v=[^"]*)?"><\/script>/.exec(html);
  if (!main) throw new Error('index.html has no js/main.js');
  const missing = SCRIPTS.filter((f) => !html.includes('src="' + f));
  html = html.replace(main[0], main[0] + missing.map((f) => '\n<script src="' + f + (main[1] || '') + '"></script>').join(''));
  if (copy) return html;
  // No kept copy here: it would hide what was just edited.
  return html.replace(/<script src="js\/offline\.js[^"]*"><\/script>/, '').replace('<title>', '<title>Playtest · ');
}

// o, for beta.js and the checks: { offline: true } with the kept copy of the game, { down: true }
// answers nobody, { share: 'http://127.0.0.1:8792', family, public } sends matches to a local server.
function serve(port, o = {}) {
  const server = http.createServer((req, res) => {
    const send = (code, type, body, more) => {
      res.writeHead(code, { ...HEADERS, 'content-type': type, ...more });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (o.down) return req.socket.destroy();
    try {
      // Another site that points its own name at this computer gets nothing.
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '')) return send(403, 'text/plain', 'only from this computer');
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain', 'read only');
      const url = decodeURIComponent(req.url.split('?')[0]);
      if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], game(o.offline), { 'content-security-policy': o.share ? GAME.replace("connect-src 'self'", "connect-src 'self' " + o.share) : GAME });
      if (url === '/report' || url === '/report/') return send(302, 'text/plain', '', { location: REPORT + '?device' });
      if (url === '/sw.js' && o.offline) return send(200, TYPE['.js'], fs.readFileSync(path.join(root, 'sw.js')));
      if (url === '/js/shareconfig.js') return send(200, TYPE['.js'], config(o));
      const rel = path.posix.normalize(url).slice(1);
      const type = TYPE[path.extname(rel)];
      const file = path.join(root, rel);
      if (!type || rel.includes('..') || rel.includes('\\') || path.basename(rel) === 'check.js' || !(FILES.includes(rel) || OPEN.some((d) => rel.startsWith(d))) || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
      send(200, type, fs.readFileSync(file), rel.endsWith('.html') ? { 'content-security-policy': PAGE } : {});
    } catch (e) {
      send(500, 'text/plain', 'could not read that');
    }
  });
  return new Promise((go, no) => server.on('error', no).listen(port, '127.0.0.1', () => go(server)));
}

module.exports = { serve, game, SCRIPTS, REPORT };
if (require.main === module) {
  const arg = process.argv[2];
  const port = arg === undefined ? PORT : Number(arg);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error('Not a port. How: node tools/wave5/play.js [port]');
    process.exitCode = 2;
  } else {
    serve(port).then(
      (s) => {
        const at = 'http://127.0.0.1:' + s.address().port;
        console.log('The game, with recording to turn on:  ' + at + '/?playtest\nThe report on what was recorded:       ' + at + '/report\nStop with Ctrl+C. Recordings stay in the browser, for this address only.');
      },
      (e) => {
        console.error(e.code === 'EADDRINUSE' ? 'Port ' + port + ' is taken. Try another: node tools/wave5/play.js ' + (port + 1) + '. Each port has recordings of its own.' : String(e));
        process.exitCode = 1;
      }
    );
  }
}
