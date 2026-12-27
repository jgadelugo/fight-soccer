'use strict';
// Two cousins on one computer: the real game twice, each at its own address with its own
// save, and made-up careers to start from. Nothing leaves this computer and nobody's real save
// is here. If somebody has already played at one of these addresses, the page touches nothing
// and says so. Development only.
//   node tools/crew-preview.js [port]     then open http://localhost:8891/try
// The second cousin is one port up. The lines of tools/crewhooks.js are put into the shared
// files on the way, so this works before those files have them, and after.
const fs = require('fs');
const http = require('http');
const path = require('path');
const root = path.join(__dirname, '..');
const hooks = require('./crewhooks.js');

const PORT = Number(process.argv[2]) || 8891;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const { FS } = require('./crewgame.js')({ only: true });
const cx = require('./crewfixture.js')(FS);

// What a device may start with. Two names: a career of each kind.
const DEVICES = [
  ['barcelona', 'Barcelona, trained: levels 7 to 9, Abuela is captain', ['barcelona']],
  ['madrid', 'Madrid, trained: levels 6 to 9, Tito Trapo is captain', ['madrid']],
  ['mirror', 'The same four as Barcelona, trained another way', ['mirror']],
  ['maxed', 'Brazil: everybody at level 10, legendary moves', ['maxed']],
  ['fresh', 'Colombia: a new career, everybody at level 1', ['fresh']],
  ['home', 'Azotea: a home of their own, the longest names there are', ['home']],
  ['classic', 'London: a Classic career', ['classic']],
  ['classictwo', 'Venezuela: another Classic career', ['classictwo']],
  ['both', 'Madrid and London: one career of each kind', ['madrid', 'classic']],
];
const device = (id) => cx.store(...(DEVICES.find((d) => d[0] === id) || DEVICES[0])[2]);
const code = (name, format, venue) => FS.CrewCode.encode(cx.challenge(name, { format, venue }));
// Challenges that are already waiting, good ones and bad ones.
function links() {
  const good = [['barcelona', 'trained', 'rio'], ['madrid', 'trained', 'par'], ['mirror', 'trained', 'bue'], ['maxed', 'trained', 'bue'], ['fresh', 'level', 'rio'], ['home', 'trained', 'par'], ['classic', 'trained', 'bue'], ['classictwo', 'level', 'rio']];
  const all = good.map(([name, format, venue]) => [DEVICES.find((d) => d[0] === name)[1].split(':')[0].split(',')[0] + (format === 'level' ? ', Level Field' : ', As Trained'), code(name, format, venue)]);
  const one = all[0][1];
  return all.concat([['Bad: cut off half way', one.slice(0, 90)], ['Bad: one letter changed', one.slice(0, 40) + (one[40] === 'A' ? 'B' : 'A') + one.slice(41)], ['Bad: from an older game', one.replace('FS-C1-', 'FS-C0-')], ['Bad: from a newer game', one.replace('FS-C1-', 'FS-C9-')]]);
}

const tag = (f) => '<script src="' + f + '"></script>';
// No js/offline.js: a kept copy of the game would hide what was just edited.
const page = () => hooks.apply('index.html', fs.readFileSync(path.join(root, 'index.html'), 'utf8')).replace(/[?]v=[0-9]+"/g, '"').replace(tag('js/offline.js'), '');
const door = (me) => `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Cousin ${me}: Bring Your Crew</title>
<style>body{font:20px/1.45 system-ui,sans-serif;background:${me === 'A' ? '#0d3b4c' : '#33185c'};color:#fff;max-width:820px;margin:0 auto;padding:24px}h1{color:#ffe600;margin:0 0 8px}h2{margin:28px 0 4px}
button,a.b{font:inherit;display:block;box-sizing:border-box;width:100%;margin:8px 0;text-align:left;padding:12px 16px;border-radius:10px;border:0;background:#3d3670;color:#fff;cursor:pointer;text-decoration:none}button:hover,a.b:hover,button:focus,a.b:focus{background:#5a50a0}.quiet{background:#2c2a46}a{color:#9fe8ff}textarea{font:16px monospace;width:100%;height:90px;box-sizing:border-box}</style>
<h1>Cousin ${me}</h1>
<p>This address is one device. <a href="http://localhost:${me === 'A' ? PORT + 1 : PORT}/try" target="_blank">Cousin ${me === 'A' ? 'B' : 'A'} is here</a>, with another save.</p>
<p id="taken" hidden>Somebody has already played the game at this address, so nothing here will touch it. Start the preview on another port: node tools/crew-preview.js 8901</p>
<div id="doors">
<h2>1. Whose career is on this device</h2>
${DEVICES.map((d) => '<button data-d="' + d[0] + '">' + d[1] + '</button>').join('')}
<button class="quiet" id="none">No career at all</button>
<button class="quiet" id="go">Carry on with what is here</button>
</div>
<h2>2. Send a challenge</h2>
<p>In the game: LEGENDS, the career, MY CREW, then CHALLENGE A FRIEND. SHARE LINK or COPY CODE.</p>
<h2>3. Open one that was sent to you</h2>
<p>A link from the other cousin has the other address in it. Paste it here to open it on this device, or in the game: CHALLENGE A FRIEND, then I HAVE A CODE.</p>
<textarea id="link" aria-label="The link or code"></textarea><button id="open">Open it here</button>
<h2>Or one that is waiting</h2>
${links().map(([name, c]) => '<a class="b" href="/#crew=' + c + '">' + name + '</a>').join('')}
<script>
const $ = (id) => document.getElementById(id);
// Only a store this page has marked as its own, or an empty one, is written to.
const MARK = 'fightsoccer.preview.crew';
const free = () => localStorage.getItem(MARK) || !Object.keys(localStorage).some((k) => k.startsWith('fightsoccer'));
if (!free()) { $('taken').hidden = false; $('doors').remove(); }
const start = (all) => {
  if (!free()) return location.reload();
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(MARK, '1');
  for (const k of Object.keys(all)) localStorage.setItem(k, all[k]);
  location.href = '/';
};
for (const b of document.querySelectorAll('[data-d]')) b.onclick = async () => start(await (await fetch('/device?d=' + b.dataset.d)).json());
if ($('none')) $('none').onclick = () => start({});
if ($('go')) $('go').onclick = () => { location.href = '/'; };
$('open').onclick = () => { const m = $('link').value.replace(/\\s+/g, '').match(/FS-C\\d+-[\\w-]+/i); if (m) location.href = '/#crew=' + m[0]; else $('link').focus(); };
</script>`;

function serve(me) {
  return (req, res) => {
    const at = new URL(req.url, 'http://x');
    const send = (n, type, body) => {
      res.writeHead(n, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    try {
      const url = decodeURIComponent(at.pathname);
      if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], page());
      if (url === '/try') return send(200, TYPE['.html'], door(me));
      if (url === '/device') return send(200, 'application/json', JSON.stringify(device(at.searchParams.get('d'))));
      const file = path.join(root, url);
      if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
      const body = fs.readFileSync(file);
      const name = url.slice(1);
      send(200, TYPE[path.extname(file)], hooks.FILES.includes(name) ? hooks.apply(name, body.toString('utf8')) : body);
    } catch (e) {
      send(500, 'text/plain', String(e));
    }
  };
}
if (require.main === module) {
  if (PORT === 8787 || PORT === 8786) throw new Error('that port is the family server’s');
  http.createServer(serve('A')).listen(PORT, '127.0.0.1', () => console.log('Cousin A: http://localhost:' + PORT + '/try'));
  http.createServer(serve('B')).listen(PORT + 1, '127.0.0.1', () => console.log('Cousin B: http://localhost:' + (PORT + 1) + '/try'));
}
module.exports = { serve, page, DEVICES, device, links };
