'use strict';
// A picture of anything the game can draw, for looking at it: a real browser without a
// window, an empty profile, nothing saved. Development only, not a check.
//   node tools/w3bshot.js out.png draw.js [width height]
// draw.js runs in the page once the whole game is loaded. It has FS, ctx (a clean canvas of
// 1280 by 720), SAVES (tools/w3careers.json) and SCENES (the texts of tools/w3bfixture.js,
// one step before each scene), and may be async. Text it returns is printed.
//   e.g.  FS.CareerCards.front(ctx, FS.Career.create({ slot: 'rookie' }).cards([])[0], 40, 40, 324, 462, {});
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const root = path.join(__dirname, '..');
const TYPE = { '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];

module.exports = function shot(out, code, o) {
  o = Object.assign({ w: 1280, h: 720 }, o);
  const B = require('./w3bfixture.js');
  const scenes = {};
  for (const n of o.scenes || B.NAMES) scenes[n] = B.start(n);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script src="js\/(offline|main)\.js[^>]*><\/script>/g, '').replace(/[?]v=[0-9]+"/g, '"')
    .replace('</body>', `<style>#shot{position:fixed;inset:0;width:100vw;height:100vh;z-index:99999;background:#1b1530;object-fit:contain}</style><canvas id="shot" width="1280" height="720"></canvas>
<script>const SAVES=${JSON.stringify(require('./w3careers.js').read()).replace(/</g, '\\u003c')};const SCENES=${JSON.stringify(scenes).replace(/</g, '\\u003c')};</script>
<script>(async()=>{let said='';try{const ctx=document.getElementById('shot').getContext('2d');said=await (async()=>{${code}\n})();}catch(e){said='ERROR '+(e.stack||e)}
await fetch('/done',{method:'POST',body:String(said===undefined?'':said)})})()</script></body>`);
  let said = '';
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (url === '/done') {
      req.on('data', (d) => (said += d)).on('end', () => res.end());
      return;
    }
    if (url === '/') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }), res.end(html);
    const file = path.join(root, url);
    if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || !fs.existsSync(file)) return res.writeHead(404), res.end();
    res.writeHead(200, { 'content-type': TYPE[path.extname(file)] });
    res.end(fs.readFileSync(file));
  });
  return new Promise((done, fail) => server.listen(0, '127.0.0.1', () => {
    const exe = BROWSERS.find((b) => fs.existsSync(b));
    if (!exe) return server.close(), fail(new Error('no browser found'));
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'w3bshot-'));
    const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--user-data-dir=' + profile, '--window-size=' + o.w + ',' + o.h, '--virtual-time-budget=15000', '--screenshot=' + path.resolve(out)];
    if (o.calm) args.push('--force-prefers-reduced-motion');
    const p = spawn(exe, args.concat('http://127.0.0.1:' + server.address().port + '/'), { stdio: 'ignore' });
    const stop = setTimeout(() => p.kill(), 60000);
    p.on('exit', () => {
      clearTimeout(stop);
      server.close();
      server.closeAllConnections();
      try {
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
      } catch (e) {
        // the browser is still letting go of it: it is in the temporary folder
      }
      if (!fs.existsSync(out)) return fail(new Error('no picture'));
      done(said);
    });
  }));
};
if (require.main === module) {
  const [out, file, w, h] = process.argv.slice(2);
  module.exports(out, fs.readFileSync(file, 'utf8'), w ? { w: +w, h: +h } : {}).then((t) => {
    console.log(t || 'ok');
    if (t.startsWith('ERROR')) process.exitCode = 1;
  }, (e) => { console.error(e.message); process.exitCode = 1; });
}
