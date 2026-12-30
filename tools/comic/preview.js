'use strict';
// The comic players' prototype: serves the real game with the new drawings put into the page.
// The game's own setting (js/graphics.js) is left out: here the panel chooses. The page keeps its
// storage in memory (tools/venezuela-sandbox.js), has no service worker, and js/render.js is only
// patched on its way to the browser. /game/ is the whole game as players would get it, with the
// setting under SETTINGS: also in memory only, so it forgets the choice when the page closes.
//   node tools/comic/preview.js [port] [--lan]     then open http://localhost:8951
//   --lan: phones on the same Wi-Fi may open it too. Development only.
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css', '.json': 'application/json' };
const tag = (f) => '<script src="' + f + '"></script>';
// In order, as index.html lists them for js/graphics.js.
function later(html) {
  return (html.match(/<link rel="later" href="[^"?]+/g) || []).map((s) => s.slice(24));
}
const COMIC = later(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
// A preview can stay up for hours while files are added: the list is read from this file again for
// every page, or a phone gets players without heads.
const listed = () => later(read('index.html'));
const comic = () => listed().filter((f) => fs.existsSync(path.join(root, f)));

function put(text, what, by) {
  if (text.split(what).length !== 2) throw new Error('expected exactly one: ' + what);
  return text.replace(what, () => by);
}

function page() {
  let out = read('index.html').replace(/[?]v=[0-9]+"/g, '"');
  out = put(out, '<title>', tag('tools/venezuela-sandbox.js') + '\n<title>Comic players · ');
  out = put(out, tag('js/offline.js'), ''); // a kept copy would hide what was just edited
  out = put(out, tag('js/graphics.js'), '');
  const last = tag('js/main.js');
  return put(out, last, comic().concat('proto/comic/clock.js').map(tag).concat(last, tag('proto/comic/host.js')).join('\n'));
}

// The real page and its own files, only without the service worker and with a storage of its own.
function game() {
  let out = read('index.html').replace(/[?]v=[0-9]+"/g, '"');
  out = put(out, '<title>', tag('tools/venezuela-sandbox.js') + '\n<title>Try it · ');
  return put(out, tag('js/offline.js'), '');
}

// Here the new drawings are always on call: the panel (Comic.set.on) decides, not the setting of the game.
function render() {
  return put(read('js/render.js'), '  R.artist = null;', '  R.artist = (ctx, f) => !!(FS.Comic && FS.Comic.figure) && FS.Comic.figure(ctx, f);');
}

function body(url) {
  if (url === '/' || url === '/index.html') return page();
  if (url === '/game/' || url === '/game/index.html') return game();
  if (url === '/stage') return put(read('proto/comic/stage.html'), '<!--COMIC-->', comic().map(tag).join('\n'));
  if (url === '/inspect') return put(read('proto/comic/inspect.html'), '<!--COMIC-->', comic().map(tag).join('\n'));
  if (url === '/js/render.js') return render();
  return null;
}

function serve(port, host) {
  const server = http.createServer((req, res) => {
    const send = (code, type, b) => {
      res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(b);
    };
    try {
      let url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (url === '/game') return res.writeHead(302, { location: '/game/' }).end();
      const made = body(url);
      if (made !== null) return send(200, url.endsWith('.js') ? TYPE['.js'] : TYPE['.html'], made);
      if (url.startsWith('/game/')) url = url.slice(5);
      const file = path.join(root, url);
      if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
      send(200, TYPE[path.extname(file)], fs.readFileSync(file));
    } catch (e) {
      send(500, 'text/plain', String(e));
    }
  });
  return new Promise((go, no) => server.on('error', no).listen(port, host || '127.0.0.1', () => go(server)));
}
module.exports = { root, COMIC, page, render, serve };
if (require.main === module) {
  const lan = process.argv.includes('--lan');
  const port = Number(process.argv.find((a) => /^\d+$/.test(a))) || 8951;
  serve(port, lan ? '0.0.0.0' : undefined).then(
    () => {
      console.log('Comic players: http://localhost:' + port + '    inspector: http://localhost:' + port + '/inspect    the game with its setting: http://localhost:' + port + '/game/');
      if (lan) for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) console.log('On a phone:    http://' + a.address + ':' + port);
    },
    (e) => {
      console.error(e.code === 'EADDRINUSE' ? 'Port ' + port + ' is taken. Try: node tools/comic/preview.js ' + (port + 1) : e);
      process.exitCode = 1;
    }
  );
}
