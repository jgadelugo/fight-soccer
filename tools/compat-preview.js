'use strict';
// A place to see that saves survive: the real game on made-up devices from old versions,
// with something wrong with each. Nothing leaves this computer. A browser keeps a save for
// each address and port, so this one has its own; if somebody has already played at it, the
// page touches nothing and says so. Development only. docs/legends/wave-4b-compatibility.md
//   node tools/compat-preview.js [port]     then open http://localhost:8893/try
// As a module: const server = await serve(0); for tools/compat-browsercheck.js
const fs = require('fs');
const http = require('http');
const path = require('path');
const K = require('./compatkit.js');
const root = path.join(__dirname, '..');

const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const { FS } = require('./headless.js')();
const ROOKIE = FS.CareerSave.ROOKIE;

// The code SAVE A COPY would give for a device.
const code = (name) => {
  const d = K.device(K.get(name).store);
  return d.FS.Save.toCode(d.FS.Save.collect({ getItem: (k) => (k in d.mem ? d.mem[k] : null) }));
};

// id: { t: title, say: what to do and see, dev: the device, but: changes its storage }
const SHOW = {
  old: { t: 'A save from before Rookie', dev: 'v30/champion', say: ['Open LEGENDS. The Classic career is there, with Paris won.', 'Play a match, or just look around. Come back to this page (/try after the address) and press the green button.'] },
  back: { t: 'Bring back a career that was replaced', dev: 'w1/both', say: ['On the title screen open SAVES. Next to “Kept from before” is the Rookie career that was there before.', 'Press BRING IT BACK. The two change places. Press it again and they change back.'] },
  undo: { t: 'Put a copy back, then change your mind', dev: 'ven/veteran', copy: 'v30/champion', say: ['Copy the code below. Open SAVES on the title screen, paste it, press USE CODE and say yes.', 'Come back to this page (/try after the address): the green button lists what the copy replaced.', 'In SAVES press UNDO LAST RESTORE. Back here, the green button says nothing is missing.'] },
  broken: { t: 'A career that got damaged', dev: 'crew/both', but: (s) => (s[ROOKIE] = s[ROOKIE].slice(0, -200)), say: ['Open LEGENDS. The Classic career still works. The Rookie one says that it cannot be read.', 'It is not thrown away and nothing is written over it.'] },
  full: { t: 'A phone with no room left', dev: 'ven/trip', copy: 'ven/veteran', full: true, say: ['Copy the code below and try to put it back in SAVES. There is no room for it.', 'The game says so, and the career that was there is still there.'] },
};
function made(id) {
  const q = SHOW[id];
  const store = K.get(q.dev).store;
  if (q.but) q.but(store);
  return store;
}

const tag = (f) => '<script src="' + f + '"></script>';
// No js/offline.js: a kept copy of the game would hide what was just edited.
const page = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/[?]v=[0-9]+"/g, '"').replace(tag('js/offline.js'), '');
const door = () => `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Saves that last</title>
<style>body{font:19px/1.45 system-ui,sans-serif;background:#1b1530;color:#fff;max-width:760px;margin:0 auto;padding:24px}h1{color:#ffe600;margin:0 0 8px}h2{font-size:20px;margin:0}
button{font:inherit;padding:12px 16px;border-radius:10px;border:0;display:block;width:100%;margin:10px 0;text-align:left;background:#3d3670;color:#fff;cursor:pointer}button:hover,button:focus{background:#5a50a0}
.go{background:#ffe600;color:#111}.check{background:#1d7a45}.quiet{background:#2c2a46}textarea{width:100%;height:60px;box-sizing:border-box;font:13px Consolas,monospace}#now{border:2px solid #ffe600;border-radius:12px;padding:14px 18px;margin:0 0 20px}pre{white-space:pre-wrap;font:15px/1.4 Consolas,monospace}</style>
<h1>Saves that last</h1>
<p id="taken" hidden>Somebody has already played the game at this address, so nothing here will touch it. Start this on another port: node tools/compat-preview.js 8894</p>
<div id="doors">
<div id="now" hidden><h2 id="t"></h2><ol id="say"></ol><div id="copy" hidden><p>The code to use:</p><textarea readonly id="code"></textarea></div>
<button class="go" id="play">Open the game</button><button class="check" id="check">Is anything missing now?</button><pre id="told"></pre></div>
<p>Made-up players only, at this address only. Pick one. It takes the place of the one before.</p>
${Object.keys(SHOW).map((id) => '<button data-id="' + id + '">' + SHOW[id].t + '</button>').join('')}
<button class="quiet" id="clear">Empty this preview</button>
</div>
<script>
const $ = (id) => document.getElementById(id);
// Only a store this page has marked as its own, or an empty one, is written to.
const MARK = 'fightsoccer.preview.saves';
const FILL = 'fightsoccer.preview.fill';
const mark = () => localStorage.getItem(MARK);
const free = () => mark() || !Object.keys(localStorage).some((k) => k.startsWith('fightsoccer'));
const SHOW = ${JSON.stringify(Object.fromEntries(Object.entries(SHOW).map(([id, q]) => [id, { t: q.t, say: q.say, copy: !!q.copy }])))};
// Fills what is left of the storage, but for a little.
function fill() {
  let text = 'x'.repeat(4096);
  let kept = '';
  while (text.length >= 64) {
    try { localStorage.setItem(FILL, kept + text); kept += text; text += text; } catch (e) { text = text.slice(0, text.length >> 1); }
  }
  localStorage.setItem(FILL, kept.slice(0, -6000));
}
async function show() {
  const q = SHOW[mark()];
  $('now').hidden = !q;
  if (!q) return;
  $('t').textContent = q.t;
  $('say').replaceChildren(...q.say.map((s) => Object.assign(document.createElement('li'), { textContent: s })));
  $('copy').hidden = !q.copy;
  if (q.copy) $('code').value = await (await fetch('/code?id=' + mark())).text();
}
if (!free()) { $('taken').hidden = false; $('doors').remove(); }
else show();
for (const b of document.querySelectorAll('[data-id]')) b.onclick = async () => {
  const s = await (await fetch('/made?id=' + b.dataset.id)).json();
  if (!free()) return location.reload();
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(MARK, b.dataset.id);
  for (const k in s.store) localStorage.setItem(k, s.store[k]);
  if (s.full) fill();
  $('told').textContent = '';
  await show();
  scrollTo(0, 0);
};
if ($('play')) $('play').onclick = () => { location.href = '/'; };
if ($('check')) $('check').onclick = async () => {
  const s = {};
  for (const k of Object.keys(localStorage)) if (k !== FILL) s[k] = localStorage.getItem(k);
  $('told').textContent = await (await fetch('/check?id=' + mark(), { method: 'POST', body: JSON.stringify(s) })).text();
};
if ($('clear')) $('clear').onclick = () => { if (!free()) return location.reload(); localStorage.clear(); sessionStorage.clear(); $('now').hidden = true; $('clear').textContent = 'Empty now.'; };
</script>`;

// What the made-up player had at the start and does not have now, in words.
function told(id, store) {
  const lost = K.lost(K.ledger(made(id)), K.ledger(store));
  return lost.length ? 'Not here now, of what was here at the start:\n' + lost.map((q) => '  ' + q).join('\n') : 'Nothing is missing. Everything this player had at the start is here.';
}

function answer(req, res, body) {
  const at = new URL(req.url, 'http://x');
  const url = decodeURIComponent(at.pathname);
  const id = at.searchParams.get('id');
  const send = (status, type, text) => {
    res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(text);
  };
  if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], page());
  if (url === '/try') return send(200, TYPE['.html'], door());
  if (url === '/blank') return send(200, TYPE['.html'], '<!DOCTYPE html><title>blank</title>');
  if (Object.hasOwn(SHOW, id || '')) {
    if (url === '/made') return send(200, 'application/json', JSON.stringify({ store: made(id), full: !!SHOW[id].full }));
    if (url === '/code' && SHOW[id].copy) return send(200, 'text/plain; charset=utf-8', code(SHOW[id].copy));
    if (url === '/check') return send(200, 'text/plain; charset=utf-8', told(id, JSON.parse(body)));
  }
  const file = path.join(root, url);
  if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
  send(200, TYPE[path.extname(file)], fs.readFileSync(file));
}
function serve(port) {
  const server = http.createServer((req, res) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (t) => (body += t));
    req.on('end', () => {
      try {
        answer(req, res, body);
      } catch (e) {
        res.writeHead(500, { 'content-type': 'text/plain' });
        res.end(String(e));
      }
    });
  });
  return new Promise((go, no) => server.on('error', no).listen(port, '127.0.0.1', () => go(server)));
}
module.exports = { serve, code, SHOW, made, told };

if (require.main === module)
  serve(Number(process.argv[2]) || 8893).then(
    (s) => console.log('Saves that last: http://localhost:' + s.address().port + '/try'),
    (e) => {
      console.error(e.code === 'EADDRINUSE' ? 'That port is taken: name another one.' : e);
      process.exit(1);
    }
  );
