'use strict';
// Two friends online on one computer: the real game at two addresses, each with its own save,
// and a pretend PeerJS that passes their messages through this program. Nothing leaves this
// computer, and the public matchmaker is never asked. Development only.
//   node tools/peer-preview.js [port]        then open http://localhost:8911/try
// The friend is one port up. http://localhost:8911/both has the two next to each other, which
// is best: a page behind another tab goes to sleep, and the game then waits for it.
// Then PLAY A FRIEND ONLINE, HOST on one, JOIN on the other.
// The door page also has a look at what Play Live will need: two crews on both screens, with
// their switched moves and duos (docs/legends/play-live-interface.md). It is not that feature.
// If somebody has already played at one of these addresses, the page touches nothing.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { handshake, Socket } = require('../server/ws');
const root = path.join(__dirname, '..');

const PORT = Number(process.argv[2]) || 8911;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const { FS } = require('./headless.js')();
const cx = require('./crewfixture.js')(FS);
const fx = require('./fairfixture.js')(FS);

const DEVICES = [
  ['fresh', 'A new rookie, nothing earned', () => fx.shelf(['rookie'])],
  ['veteran', 'A veteran: a level 10 career and an old Legend with two 99s', () => fx.device('maxed', ['spiky'])],
  ['none', 'Nothing saved at all', () => ({})],
];
// Host's crew against guest's crew.
const PAIRS = [['maxed', 'barcelona'], ['madrid', 'mirror'], ['barcelona', 'barcelona']];

// ---------------------------------------------------------------- the pretend matchmaker
const peers = new Map(); // id -> socket
const lines = new Map(); // line number -> [socket, socket]
let ids = 0;
function talk(sock, q) {
  const tell = (s, o) => s && s.send(JSON.stringify(o));
  if (q.op === 'peer') {
    const id = String(q.id || 'joiner-' + ++ids);
    if (peers.has(id)) return tell(sock, { op: 'taken' });
    peers.set(id, sock);
    sock.id = id;
    return tell(sock, { op: 'open', id });
  }
  if (q.op === 'connect') {
    const to = peers.get(String(q.to));
    if (!to) return tell(sock, { op: 'none', me: q.me });
    const n = ++ids;
    lines.set(n, [sock, to]);
    tell(to, { op: 'line', n });
    return tell(sock, { op: 'linked', n, me: q.me });
  }
  const two = lines.get(q.n);
  if (!two || !two.includes(sock)) return;
  tell(two[0] === sock ? two[1] : two[0], q);
  if (q.op === 'close') lines.delete(q.n);
}
function gone(sock) {
  if (peers.get(sock.id) === sock) peers.delete(sock.id);
  for (const [n, two] of lines) if (two.includes(sock)) talk(sock, { op: 'close', n });
}

// What stands in for js/vendor/peerjs.min.js on the page.
function shim() {
  window.Peer = class {
    constructor(id) {
      this.fns = {};
      this.lines = {};
      this.asked = {};
      this.n = 0;
      this.ws = new WebSocket('ws://' + location.host + '/peer');
      this.ws.onopen = () => this.tell({ op: 'peer', id });
      this.ws.onmessage = (e) => this.got(JSON.parse(e.data));
    }
    on(e, fn) { this.fns[e] = fn; }
    fire(e, x) { if (this.fns[e]) this.fns[e](x); }
    tell(o) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
    line(n) {
      const peer = this;
      return {
        n, open: false, fns: {},
        on(e, fn) { this.fns[e] = fn; },
        fire(e, x) { if (this.fns[e]) this.fns[e](x); },
        send(m) { peer.tell({ op: 'd', n: this.n, m }); },
        close() { if (this.open) { this.open = false; peer.tell({ op: 'close', n: this.n }); } },
      };
    }
    start(c, n) {
      c.n = n;
      c.open = true;
      this.lines[n] = c;
      setTimeout(() => c.fire('open'), 0);
    }
    got(q) {
      if (q.op === 'open') this.fire('open', q.id);
      else if (q.op === 'taken') this.fire('error', { type: 'unavailable-id' });
      else if (q.op === 'none') this.fire('error', { type: 'peer-unavailable' });
      else if (q.op === 'line') {
        const c = this.line(q.n);
        this.fire('connection', c);
        this.start(c, q.n);
      } else if (q.op === 'linked') this.start(this.asked[q.me], q.n);
      else {
        const c = this.lines[q.n];
        if (!c) return;
        if (q.op === 'd') return c.fire('data', q.m);
        c.open = false;
        c.fire('close');
      }
    }
    connect(to) {
      const c = this.line(0);
      this.asked[++this.n] = c;
      this.tell({ op: 'connect', to, me: this.n });
      return c;
    }
    reconnect() {}
    destroy() { this.destroyed = true; this.ws.close(); }
  };
}

// Two crews on both screens, once the two are connected. Only here: the game has no such button.
function crews(pair) {
  const FS = window.FS;
  const wait = setInterval(() => {
    const N = FS.Net;
    if (N.status !== 'connected' || FS.App.state !== 'setup') return;
    clearInterval(wait);
    const m = FS.CrewMatch.start({ you: pair[0], them: pair[1], format: 'trained', venue: 'bue', attempt: 'look' }, { humans: [0, 1] });
    m.net = { side: N.side, seat: N.side };
    FS.Input.solo = true;
    m.meter = [1, 1]; // the specials can be tried at once
    if (N.role === 'host') N.watch(m);
    FS.App.enter(m);
  }, 200);
}

const door = (me) => `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Friend ${me}</title>
<style>body{font:20px/1.45 system-ui,sans-serif;background:${me === 'A' ? '#0d3b4c' : '#33185c'};color:#fff;max-width:820px;margin:0 auto;padding:24px}h1{color:#ffe600;margin:0}button,a.b{font:inherit;display:block;box-sizing:border-box;width:100%;margin:8px 0;text-align:left;padding:12px 16px;border-radius:10px;border:0;background:#3d3670;color:#fff;cursor:pointer;text-decoration:none}a{color:#9fe8ff}</style>
<h1>Friend ${me}</h1><p>This address is one device. <a href="http://localhost:${me === 'A' ? PORT + 1 : PORT}/try" target="_blank">Friend ${me === 'A' ? 'B' : 'A'} is here</a>.</p>
<p id="taken" hidden>Somebody has already played the game at this address, so nothing here will touch it. Use another port: node tools/peer-preview.js 8921</p>
<div id="doors"><h2>Who has this device</h2>${DEVICES.map((d) => '<button data-d="' + d[0] + '">' + d[1] + '</button>').join('')}
<h2>Two crews, moves and duos on both screens</h2><p>Open the same line on both, then HOST and JOIN.</p>
${PAIRS.map((p, i) => '<button data-d="none" data-p="' + i + '">' + p.join(' v ') + '</button>').join('')}</div>
<script>
const MARK = 'fightsoccer.preview.peer';
const free = () => localStorage.getItem(MARK) || !Object.keys(localStorage).some((k) => /^fight-?soccer/i.test(k));
if (!free()) { document.getElementById('taken').hidden = false; document.getElementById('doors').remove(); }
for (const b of document.querySelectorAll('[data-d]')) b.onclick = async () => {
  const all = await (await fetch('/device?d=' + b.dataset.d)).json();
  if (!free()) return location.reload();
  localStorage.clear();
  localStorage.setItem(MARK, '1');
  for (const k of Object.keys(all)) localStorage.setItem(k, all[k]);
  location.href = b.dataset.p ? '/?crews=' + b.dataset.p : '/';
};
</script>`;

const both = () => `<!DOCTYPE html><meta charset="utf-8"><title>Two friends</title><style>body{margin:0;background:#000;display:flex;height:100vh}iframe{flex:1;border:0;border-right:2px solid #ffe600}</style>
<iframe src="http://localhost:${PORT}/try" allow="autoplay"></iframe><iframe src="http://localhost:${PORT + 1}/try" allow="autoplay"></iframe>`;

// No js/offline.js: a kept copy of the game would hide what was just edited.
function page(at) {
  const text = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/[?]v=[0-9]+"/g, '"').replace('<script src="js/offline.js"></script>', '');
  const pair = PAIRS[at.searchParams.get('crews')];
  return pair ? text.replace('</body>', () => '<script>(' + crews + ')(' + JSON.stringify(pair.map((n) => cx.crew(n))).replace(/</g, '\\u003c') + ')</script></body>') : text;
}

function serve(me) {
  const app = http.createServer((req, res) => {
    const at = new URL(req.url, 'http://x');
    const send = (n, type, body) => {
      res.writeHead(n, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    try {
      const url = decodeURIComponent(at.pathname);
      if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], page(at));
      if (url === '/try') return send(200, TYPE['.html'], door(me));
      if (url === '/both') return send(200, TYPE['.html'], both());
      if (url === '/device') return send(200, 'application/json', JSON.stringify((DEVICES.find((d) => d[0] === at.searchParams.get('d')) || DEVICES[2])[2]()));
      if (url === '/js/vendor/peerjs.min.js') return send(200, TYPE['.js'], '(' + shim + ')();');
      const file = path.join(root, url);
      if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
      send(200, TYPE[path.extname(file)], fs.readFileSync(file));
    } catch (e) {
      send(500, 'text/plain', String(e));
    }
  });
  return wire(app);
}
// The pretend matchmaker, at /peer of a server.
function wire(app) {
  app.on('upgrade', (req, socket) => {
    const yes = req.url === '/peer' && req.headers.origin === 'http://' + req.headers.host ? handshake(req) : null;
    if (!yes) return socket.destroy();
    socket.write(yes);
    const s = new Socket(socket, {
      text(t) {
        try {
          talk(s, JSON.parse(t));
        } catch (e) {
          s.close(1008);
        }
      },
      ping() {},
      close: () => gone(s),
    }, 60000);
  });
  return app;
}
if (require.main === module) {
  if ([8786, 8787, 8795, 8796, 4746, 4747].includes(PORT)) throw new Error('real games are kept at that port');
  serve('A').listen(PORT, '127.0.0.1', () => console.log('Friend A: http://localhost:' + PORT + '/try'));
  serve('B').listen(PORT + 1, '127.0.0.1', () => console.log('Friend B: http://localhost:' + (PORT + 1) + '/try'));
}
module.exports = { serve, shim, wire };
