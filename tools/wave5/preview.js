'use strict';
// Wave 5A: serves the report, and only the report, to this computer.
//   node tools/wave5/preview.js [port]      no port: a free one is picked and printed
// Listens on 127.0.0.1 only, reads files, writes nothing. Stop it with Ctrl+C.
const fs = require('fs');
const http = require('http');
const path = require('path');

const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};

// The files the page may ask for. Looked up by exact name, so no path can climb out.
function assets() {
  const out = new Map();
  for (const f of ['contract.js', 'example.json']) out.set('/' + f, path.join(__dirname, f));
  // The game's own store, for the button that reads this device's matches. At this address there are none.
  out.set('/js/playstore.js', path.join(__dirname, '..', '..', 'js', 'playstore.js'));
  for (const dir of ['input', 'fixtures', 'metrics', 'report']) {
    for (const f of fs.readdirSync(path.join(__dirname, dir))) {
      if (f !== 'check.js' && TYPE[path.extname(f)]) out.set('/' + dir + '/' + f, path.join(__dirname, dir, f));
    }
  }
  return out;
}

function serve(port) {
  const server = http.createServer((req, res) => {
    const send = (code, type, body, more) => {
      res.writeHead(code, { ...HEADERS, 'content-type': type, ...more });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    try {
      // Another site that points its own name at this computer gets nothing.
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '')) return send(403, 'text/plain', 'only from this computer');
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain', 'read only');
      const url = req.url.split('?')[0];
      if (url === '/' || url === '/report' || url === '/report/') return send(302, 'text/plain', '', { location: '/report/index.html' });
      const file = assets().get(url);
      if (!file) return send(404, 'text/plain', 'not here');
      send(200, TYPE[path.extname(file)], fs.readFileSync(file));
    } catch (e) {
      send(500, 'text/plain', 'could not read that');
    }
  });
  return new Promise((go, no) => server.on('error', no).listen(port || 0, '127.0.0.1', () => go(server)));
}

module.exports = { serve };
if (require.main === module) {
  const arg = process.argv[2];
  const port = arg === undefined ? 0 : Number(arg);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error('Not a port. How: node tools/wave5/preview.js [port]');
    process.exitCode = 2;
  } else {
    serve(port).then(
      (s) => console.log('Match report (starts with synthetic data): http://127.0.0.1:' + s.address().port + '/\nStop with Ctrl+C.'),
      (e) => {
        console.error(e.code === 'EADDRINUSE' ? 'Port ' + port + ' is taken. Without a number a free one is picked: node tools/wave5/preview.js' : String(e));
        process.exitCode = 1;
      }
    );
  }
}
