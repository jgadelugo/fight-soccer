'use strict';
// The comic players' prototype: serves the real game with the new drawings put into the page.
// No shipped file is changed. The page keeps its storage in memory (tools/venezuela-sandbox.js),
// has no service worker, and js/render.js is only patched on its way to the browser.
//   node tools/comic/preview.js [port] [--lan]     then open http://localhost:8951
//   --lan: phones on the same Wi-Fi may open it too. Development only.
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css', '.json': 'application/json' };
const tag = (f) => '<script src="' + f + '"></script>';
// In order. A file that is not there yet is left out, so every worker's branch runs.
const COMIC = ['rig', 'art/kit', 'art/heads', 'art/curls', 'art/stars', 'art/plain', 'art/parts', 'art/body', 'art/cast', 'clips', 'director', 'frames', 'comic'].map((n) => 'proto/comic/' + n + '.js');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
// A preview can stay up for hours while files are added: the list is read from this file again for
// every page, or a phone gets players without heads.
const listed = () => /^const COMIC = (\[[^\]]*\])/m.exec(read('tools/comic/preview.js'))[1].match(/[a-z/]+/g).map((n) => 'proto/comic/' + n + '.js');
const comic = () => listed().filter((f) => fs.existsSync(path.join(root, f)));

function put(text, what, by) {
  if (text.split(what).length !== 2) throw new Error('expected exactly one: ' + what);
  return text.replace(what, () => by);
}

function page() {
  let out = read('index.html').replace(/[?]v=[0-9]+"/g, '"');
  out = put(out, '<title>', tag('tools/venezuela-sandbox.js') + '\n<title>Comic players · ');
  out = put(out, tag('js/offline.js'), ''); // a kept copy would hide what was just edited
  const last = tag('js/main.js');
  return put(out, last, comic().concat('proto/comic/clock.js').map(tag).concat(last, tag('proto/comic/host.js')).join('\n'));
}

// Every drawing of a player goes through figure(). One decision there covers the match, the fights,
// the bench and whoever calls FS.Render.figure. drawPlayer also passes on who and which match.
function render() {
  let out = read('js/render.js');
  out = put(out, '  function figure(ctx, f) {', '  function figure(ctx, f) {\n    if (FS.Comic && FS.Comic.figure && FS.Comic.figure(ctx, f)) return;\n    plain(ctx, f);\n  }\n  R.plain = plain;\n  function plain(ctx, f) {');
  out = put(out, "figure(ctx, { look: p.look, kit: kitOf(p, def), pose, a: p.anim, t:", "figure(ctx, { p, m, look: p.look, kit: kitOf(p, def), pose, a: p.anim, t:");
  return out;
}

function body(url) {
  if (url === '/' || url === '/index.html') return page();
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
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const made = body(url);
      if (made !== null) return send(200, url.endsWith('.js') ? TYPE['.js'] : TYPE['.html'], made);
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
      console.log('Comic players: http://localhost:' + port + '    inspector: http://localhost:' + port + '/inspect');
      if (lan) for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) console.log('On a phone:    http://' + a.address + ':' + port);
    },
    (e) => {
      console.error(e.code === 'EADDRINUSE' ? 'Port ' + port + ' is taken. Try: node tools/comic/preview.js ' + (port + 1) : e);
      process.exitCode = 1;
    }
  );
}
