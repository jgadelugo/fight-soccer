'use strict';
// Play Live on one computer, or on two phones in the same house: the real game, made-up careers,
// and a pretend PeerJS that passes the messages through this program. The public matchmaker is
// never asked and nothing leaves the house. Development only. docs/legends/play-live.md
//   node tools/live-preview.js [port]          two friends on this computer:
//                                              http://localhost:8941/both, or /try on 8941 and 8942
//   node tools/live-preview.js --house [port]  for real phones on this Wi-Fi as well. Both open
//                                              the address it prints: each phone has its own save.
//                                              It works until this window is closed, for anybody
//                                              on the Wi-Fi, so only at home.
// If somebody has already played at one of these addresses, the page touches nothing.
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { shim, wire } = require('./peer-preview.js');
const Crew = require('./crew-preview.js');
const root = path.join(__dirname, '..');

const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
// Two at a time, so that each pair shows something else.
const TRY = [
  ['Rookie against Rookie', 'barcelona', 'madrid'],
  ['Classic against Classic', 'classic', 'classictwo'],
  ['Classic against Rookie: only Level Field', 'classic', 'barcelona'],
  ['A veteran and a beginner: try both ways to play', 'maxed', 'fresh'],
  ['The same four and the same shirt on both sides', 'barcelona', 'mirror'],
  ['Switched powers, keeper moves and duos everywhere', 'maxed', 'madrid'],
  ['Two careers on one device, and none on the other', 'both', 'none'],
];
const nameOf = (id) => (id === 'none' ? 'No career at all' : Crew.DEVICES.find((d) => d[0] === id)[1]);

// No js/offline.js: a kept copy of the game would hide what was just edited.
const page = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/[?]v=[0-9]+"/g, '"').replace('<script src="js/offline.js"></script>', '');

const door = (who, other) => `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Play Live</title>
<style>body{font:20px/1.45 system-ui,sans-serif;background:${who === 1 ? '#33185c' : '#0d3b4c'};color:#fff;max-width:820px;margin:0 auto;padding:20px}h1{color:#ffe600;margin:0}h2{margin:22px 0 2px;font-size:20px}
button{font:inherit;display:block;box-sizing:border-box;width:100%;min-height:56px;margin:8px 0;text-align:left;padding:10px 16px;border-radius:10px;border:0;background:#3d3670;color:#fff;cursor:pointer}button:hover,button:focus{background:#5a50a0}b{color:#ffe600}a{color:#9fe8ff}li{margin:4px 0}</style>
<h1>Play Live${who === undefined ? '' : ', friend ' + 'AB'[who]}</h1>
<p>Made-up careers, only for trying it out. ${other ? 'This address is one device. <a href="' + other + '" target="_blank">The other one is here</a>.' : 'Open this same address on both phones.'}</p>
<ol><li>Pick who has this device. One of you takes <b>A</b>, the other <b>B</b> of the same pair.</li><li>LEGENDS, the career, MY CREW, then <b>PLAY LIVE</b>.</li><li>One presses HOST and reads out the code. The other presses JOIN.</li></ol>
<p id="taken" hidden>Somebody has already played the game at this address, so nothing here will touch it. Use another port.</p>
<div id="doors">${TRY.map(([what, a, b]) => '<h2>' + what + '</h2>' + [a, b].map((d, i) => (who === undefined || who === i ? '<button data-d="' + d + '"><b>' + 'AB'[i] + '</b> · ' + nameOf(d) + '</button>' : '')).join('')).join('')}
<h2>Go on</h2><button id="go">With the career that is already here</button></div>
<script>
const $ = (id) => document.getElementById(id);
const MARK = 'fightsoccer.preview.live';
const free = () => localStorage.getItem(MARK) || !Object.keys(localStorage).some((k) => /^fight-?soccer/i.test(k));
if (!free()) { $('taken').hidden = false; $('doors').remove(); }
for (const b of document.querySelectorAll('[data-d]')) b.onclick = async () => {
  const all = await (await fetch('/device?d=' + b.dataset.d)).json();
  if (!free()) return location.reload();
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(MARK, '1');
  for (const k of Object.keys(all)) localStorage.setItem(k, all[k]);
  location.href = '/';
};
if ($('go')) $('go').onclick = () => { location.href = '/'; };
</script></html>`;
const both = (a, b) => `<!DOCTYPE html><meta charset="utf-8"><title>Two friends</title><style>body{margin:0;background:#000;display:flex;height:100vh}iframe{flex:1;border:0;border-right:2px solid #ffe600}</style>
<iframe src="${a}" allow="autoplay; clipboard-write"></iframe><iframe src="${b}" allow="autoplay; clipboard-write"></iframe>`;

// who: 0 or 1, one of the two on this computer, or left out for phones. ports: of the two.
function serve(who, ports) {
  return wire(http.createServer((req, res) => {
    const send = (n, type, body) => {
      res.writeHead(n, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    try {
      const at = new URL(req.url, 'http://x');
      const url = decodeURIComponent(at.pathname);
      const place = (i) => 'http://localhost:' + ports[i] + '/try';
      if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], page());
      if (url === '/try') return send(200, TYPE['.html'], door(who, ports && place(1 - who)));
      if (url === '/both' && ports) return send(200, TYPE['.html'], both(place(0), place(1)));
      if (url === '/device') return send(200, 'application/json', JSON.stringify(at.searchParams.get('d') === 'none' ? {} : Crew.device(at.searchParams.get('d'))));
      if (url === '/js/vendor/peerjs.min.js') return send(200, TYPE['.js'], '(' + shim + ')();');
      // Only what the game itself needs: phones in the house can ask here too.
      if (!/^\/(js|icons)\/[\w./-]+$|^\/manifest\.webmanifest$/.test(url) || url.includes('..')) return send(404, 'text/plain', 'not here');
      const file = path.join(root, url);
      if (!TYPE[path.extname(file)] || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
      send(200, TYPE[path.extname(file)], fs.readFileSync(file));
    } catch (e) {
      send(500, 'text/plain', 'that did not work');
    }
  }));
}
module.exports = { serve, TRY };

if (require.main === module) {
  const args = process.argv.slice(2);
  const house = args.includes('--house');
  const PORT = Number(args.find((a) => /^\d+$/.test(a))) || 8941;
  if ([8786, 8787, 8795, 8796, 4746, 4747].some((p) => p === PORT || p === PORT + 1)) throw new Error('real games are kept at that port');
  if (house) {
    serve().listen(PORT, '0.0.0.0', () => {
      const all = Object.values(os.networkInterfaces()).flat().filter((q) => q.family === 'IPv4' && !q.internal);
      console.log('On both phones, on the same Wi-Fi as this computer, open:');
      for (const q of all) console.log('  http://' + q.address + ':' + PORT + '/try');
      console.log('More than one line: try the first, then the next. Ctrl C stops it.');
    });
  } else {
    const ports = [PORT, PORT + 1];
    ports.forEach((p, i) => serve(i, ports).listen(p, '127.0.0.1'));
    console.log('Both side by side: http://localhost:' + PORT + '/both');
    console.log('Friend A: http://localhost:' + PORT + '/try   Friend B: http://localhost:' + (PORT + 1) + '/try');
  }
}
