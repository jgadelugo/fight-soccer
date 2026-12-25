'use strict';
// Headless check of the family server: real clients over WebSocket, hostile ones
// over raw sockets, and the room on its own with pretend connections where time
// has to be skipped. Takes about two minutes.
//   node tools/roomcheck.js
const fs = require('fs');
const net = require('net');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { createServer, args, addresses, caller } = require('../server/server');
const { Room } = require('../server/room');
const { Rooms, LETTERS } = require('../server/rooms');
const { cleanName } = require('../server/msg');
const sim = require('../server/sim');

const FS = sim.FS;
const CODE = '3141592653';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
let checks = 0;
const ok = (cond, what) => {
  checks++;
  if (!cond && bad++ < 25) console.log('  FAIL ' + what);
  return !!cond;
};
const until = async (fn, what, ms = 5000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = fn();
    if (v) return v;
    await sleep(10);
  }
  ok(false, 'timed out: ' + what);
  return null;
};

let nextIp = 1;
const freshIp = () => '203.0.' + Math.floor(nextIp / 250) + '.' + (nextIp++ % 250 + 1);

// ------------------------------------------------------------------ a real phone
class Phone {
  constructor(port, o = {}) {
    this.msgs = {};
    this.log = [];
    this.snaps = 0;
    this.bytes = 0;
    this.code = null;
    this.ws = new WebSocket('ws://127.0.0.1:' + port + '/ws', { headers: { origin: 'http://127.0.0.1:' + port, 'x-forwarded-for': o.ip || freshIp() } });
    this.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      this.msgs[m.t] = m;
      if (m.t === 's') {
        this.snaps++;
        this.bytes += e.data.length + 4;
      } else if (m.t !== 'k') this.log.push(m);
      if (this.on) this.on(m);
    };
    this.ws.onclose = (e) => (this.code = e.code);
    this.ws.onerror = () => {};
    this.opened = new Promise((r) => {
      this.ws.onopen = r;
      this.ws.addEventListener('close', r);
    });
  }

  send(m) {
    if (this.ws.readyState === 1) this.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  }

  async join(name, key, code, v) {
    await this.opened;
    this.send({ t: 'join', v: v || FS.ROOM_V, code: code || CODE, name, key: key || '' });
    await until(() => this.msgs.hi || this.msgs.no, 'answer to join');
    if (this.msgs.hi) {
      this.id = this.msgs.hi.id;
      this.key = this.msgs.hi.key;
      await until(() => this.msgs.room, 'room after hi');
      this.beat = setInterval(() => !this.quiet && this.send({ t: 'k', a: this.msgs.s ? this.msgs.s.n : 0 }), 300);
    }
    return this;
  }

  me() {
    return this.msgs.room && this.msgs.room.p.find((p) => p.id === this.id);
  }

  close() {
    clearInterval(this.beat);
    this.ws.close();
  }
}

// Plays the seat: runs at the ball, shoots when it has it, punches when close,
// and taps in fights a little before or after the gold.
function play(ph) {
  let tapped = 0;
  let held = 0;
  return setInterval(() => {
    const s = ph.msgs.s;
    const st = ph.msgs.start;
    if (!s || !st || st.you < 0 || ph.quiet) return;
    const you = st.you;
    if (s.f && s.f[13].includes(you) && s.f[10] && s.f[10].length === 7 && s.f[10][0] !== tapped) {
      tapped = s.f[10][0];
      ph.send({ t: 'h', x: tapped, at: s.f[10][3] + (you % 3) * 0.02, mv: ['punch', 'block', 'dodge'][you % 3] });
      ph.taps = (ph.taps || 0) + 1;
    }
    const i = s.c[you];
    if (i < 0) return;
    const p = s.p[i];
    const dx = s.b[0] - p[0];
    const dy = s.b[1] - p[1];
    const d = Math.hypot(dx, dy) || 1;
    const mine = s.b[7] === i;
    let mx = dx / d;
    let my = dy / d;
    if (mine) {
      mx = st.seats[you].team ? -1 : 1;
      my = 0;
    }
    let bits = 16;
    let edges = 0;
    if (mine && ++held > 12) {
      if (held < 20) {
        bits |= 1;
        if (held === 13) edges |= 1;
      } else held = 0;
    }
    if (!mine && d < 70 && Math.random() < 0.15) edges |= 4;
    if (!mine && Math.random() < 0.01) edges |= 2;
    ph.send({ t: 'i', d: [mx, my, bits, edges, null, -1], a: s.n });
  }, 33);
}

// ------------------------------------------------------------------ hostile sockets
function raw(port, bytes, ms = 1500) {
  return new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1');
    let out = Buffer.alloc(0);
    const done = () => {
      clearTimeout(t);
      s.destroy();
      resolve(out);
    };
    const t = setTimeout(done, ms);
    s.on('data', (d) => (out = Buffer.concat([out, d])));
    s.on('close', done);
    s.on('error', () => {});
    s.on('connect', () => s.write(bytes));
  });
}
const get = (port, target, extra = '', method = 'GET') =>
  raw(port, method + ' ' + target + ' HTTP/1.1\r\nHost: 127.0.0.1:' + port + '\r\nConnection: close\r\n' + extra + '\r\n').then((b) => b.toString());
const status = (text) => Number((/^HTTP\/1\.1 (\d+)/.exec(text) || [])[1] || 0);

function frame(op, payload, o = {}) {
  const body = Buffer.from(payload);
  const len = o.claim === undefined ? body.length : o.claim;
  const head = [(o.fin === false ? 0 : 0x80) | (o.rsv || 0) | op];
  const m = o.unmasked ? 0 : 0x80;
  if (len < 126) head.push(m | len);
  else if (len < 65536) head.push(m | 126, len >> 8, len & 255);
  else {
    const n = Buffer.alloc(8);
    n.writeBigUInt64BE(BigInt(len));
    head.push(m | 127, ...n);
  }
  if (o.unmasked) return Buffer.concat([Buffer.from(head), body]);
  const mask = crypto.randomBytes(4);
  const hidden = Buffer.from(body);
  for (let i = 0; i < hidden.length; i++) hidden[i] ^= mask[i & 3];
  return Buffer.concat([Buffer.from(head), mask, hidden]);
}

function socket(port, ip = freshIp(), origin) {
  return new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1');
    const c = { s, code: null, closed: false, texts: [], head: '' };
    let buf = Buffer.alloc(0);
    s.on('error', () => {});
    s.on('close', () => {
      c.closed = true;
      resolve(c);
    });
    s.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      if (!c.head) {
        const end = buf.indexOf('\r\n\r\n');
        if (end < 0) return;
        c.head = buf.subarray(0, end).toString();
        buf = buf.subarray(end + 4);
        resolve(c);
      }
      for (;;) {
        if (buf.length < 2) return;
        let len = buf[1] & 127;
        let at = 2;
        if (len === 126) {
          len = buf.readUInt16BE(2);
          at = 4;
        }
        if (buf.length < at + len) return;
        const body = buf.subarray(at, at + len);
        if ((buf[0] & 15) === 8) c.code = body.readUInt16BE(0);
        if ((buf[0] & 15) === 1) c.texts.push(body.toString());
        buf = buf.subarray(at + len);
      }
    });
    s.write('GET /ws HTTP/1.1\r\nHost: 127.0.0.1:' + port + '\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\n' +
      'Sec-WebSocket-Key: ' + crypto.randomBytes(16).toString('base64') + '\r\nOrigin: ' + (origin || 'http://127.0.0.1:' + port) + '\r\nX-Forwarded-For: ' + ip + '\r\n\r\n');
  });
}
const joinText = (name = 'RAW', code = CODE, key = '') => JSON.stringify({ t: 'join', v: FS.ROOM_V, code, name, key });

async function server(o = {}) {
  const logs = [];
  const app = createServer(Object.assign({ code: CODE, port: 0, log: (s) => logs.push(s) }, o));
  const port = await app.listen();
  return { app, port, logs, room: app.room };
}

// ------------------------------------------------------------------ the checks
function lists() {
  const ui = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui.js'), 'utf8');
  const block = (name) => (new RegExp('UI\\.' + name + ' = \\[([\\s\\S]*?)\\];').exec(ui) || ['', ''])[1];
  const quoted = (s) => [...s.matchAll(/'([^']*)'/g)].map((m) => m[1]);
  ok(block('LENS').split(',').map(Number).join() === sim.LENS.join(), 'match lengths differ from js/ui.js');
  ok(quoted(block('DIFFS')).join() === sim.DIFFS.join(), 'difficulties differ from js/ui.js');
  ok(quoted(block('PLAYERS')).length === sim.PLAYERS, 'player choices differ from js/ui.js');
  const fights = [...block('FIGHTS').matchAll(/style: '(\w+)', wide: (\w+)/g)].map((m) => m[1] + m[2]);
  ok(fights.join() === sim.FIGHTS.map((f) => f.style + f.wide).join(), 'fight styles differ from js/ui.js');
  ok([...block('ENDS').matchAll(/key: '(\w+)'/g)].map((m) => m[1]).join() === sim.ENDS.join(), 'endings differ from js/ui.js');
}

function small() {
  ok(cleanName('  Ana\u202e\u0000 Mar\u200fia  ') === 'Ana Maria', 'name not cleaned: ' + JSON.stringify(cleanName('  Ana\u202e\u0000 Mar\u200fia  ')));
  ok([...cleanName('ABCDEFGHIJKLMNOP')].length === 12, 'long name not cut');
  ok(cleanName('\u200d\u200d') === '' && cleanName('\n\t ') === '', 'invisible name kept');
  ok(cleanName('e' + '\u0301'.repeat(100)).length <= 3, 'stacked accents kept');
  ok(args(['--lan', '--port', '5000', '--cloud']).port === 5000 && !args(['--port', 'x']) && !args(['--evil']) && !args([]).lan, 'arguments');
  const list = addresses({
    'vEthernet (WSL)': [{ address: '172.20.0.1', family: 'IPv4', internal: false }],
    'Ethernet': [{ address: '10.0.0.5', family: 'IPv4', internal: false }],
    'Wi-Fi': [{ address: '192.168.1.20', family: 'IPv4', internal: false }],
    'Loopback': [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
    'Tailscale': [{ address: '100.101.1.1', family: 'IPv4', internal: false }],
  });
  ok(list.map((a) => a.address).join() === '192.168.1.20,10.0.0.5,100.101.1.1', 'addresses: ' + list.map((a) => a.address));
  const req = (ra, xff) => caller({ socket: { remoteAddress: ra }, headers: xff ? { 'x-forwarded-for': xff } : {} });
  ok(req('::ffff:192.168.1.9', '1.2.3.4').addr === '192.168.1.9' && req('192.168.1.9').home, 'a phone on the Wi-Fi cannot pose as another');
  ok(req('127.0.0.1', '6.6.6.6, 1.2.3.4').addr === '1.2.3.4' && !req('127.0.0.1', '10.0.0.1').home && !req('8.8.8.8').home, 'tunnel addresses');
  ok(req('127.0.0.1', '2001:db8:1:2:aaaa::1').addr === req('127.0.0.1', '2001:db8:1:2:bbbb::9').addr, 'IPv6 not grouped');
}

async function web() {
  const { app, port } = await server();
  const index = await get(port, '/');
  ok(status(index) === 200 && index.includes('<body data-room="1">'), 'index not served with data-room');
  for (const h of ['Content-Security-Policy', 'X-Content-Type-Options: nosniff', 'Referrer-Policy: no-referrer', 'X-Frame-Options: DENY', 'Cache-Control: no-cache', 'ETag']) {
    ok(index.includes(h), 'missing header ' + h);
  }
  const js = await get(port, '/js/core.js?v=1');
  ok(status(js) === 200 && js.includes('text/javascript'), 'core.js');
  const tag = /ETag: (\S+)/.exec(js)[1];
  ok(status(await get(port, '/js/core.js', 'If-None-Match: ' + tag + '\r\n')) === 304, 'ETag not honoured');
  const head = await get(port, '/icons/icon-192.png', '', 'HEAD');
  ok(status(head) === 200 && head.includes('image/png') && head.split('\r\n\r\n')[1] === '', 'HEAD');
  ok(status(await get(port, '/manifest.webmanifest')) === 200, 'manifest');
  const nope = [
    '/server/room.json', '/server/server.js', '/tools/roomcheck.js', '/.git/config', '/.gitignore', '/README.md', '/js', '/js/', '/JS/core.js',
    '/../server/room.json', '/js/../server/room.json', '/js/%2e%2e/server/room.json', '/js/..%2fserver%2froom.json', '/js/..\\server\\room.json',
    '//server/room.json', 'http://127.0.0.1/js/core.js', '/js/core.js%00.png', '/js/core.js/', '/__proto__', '/constructor', '/C:/Windows/win.ini', '*',
  ];
  let found = 0;
  for (const t of nope) if (![400, 404].includes(status(await get(port, t)))) found++, console.log('  served: ' + t);
  ok(!found, found + ' paths outside the list were answered');
  ok(status(await get(port, '/', 'Content-Length: 5\r\n', 'POST')) === 413, 'POST with a body');
  ok(status(await get(port, '/', '', 'PUT')) === 405 && status(await get(port, '/', '', 'DELETE')) === 405, 'other methods');
  ok([0, 431].includes(status(await get(port, '/', 'X-Big: ' + 'a'.repeat(20000) + '\r\n'))), 'huge header');
  await raw(port, crypto.randomBytes(3000));
  await raw(port, 'GET / HTTP/9.9\r\n\r\n');
  await raw(port, 'CONNECT example.com:443 HTTP/1.1\r\nHost: x\r\n\r\n');
  ok(status(await get(port, '/', 'Host: evil\r\n')) !== 500, 'two Host headers');
  const odd = await raw(port, 'GET / HTTP/1.1\r\nHost: a;script-src *\r\nConnection: close\r\n\r\n');
  ok(!odd.toString().includes('a;script-src'), 'Host leaked into the security header');

  // Origin
  const up = (origin, extra = '', target = '/ws') => raw(port, 'GET ' + target + ' HTTP/1.1\r\nHost: 127.0.0.1:' + port + '\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n' + (origin ? 'Origin: ' + origin + '\r\n' : '') + extra + '\r\n', 300).then((b) => status(b.toString()));
  ok(await up('http://127.0.0.1:' + port) === 101, 'good Origin refused');
  for (const o of [null, 'null', 'http://evil.example', 'http://127.0.0.1:1', 'file://', 'http://127.0.0.1.evil.example:' + port]) ok(await up(o) === 403, 'Origin ' + o + ' let in');
  ok(await up('https://pc.tail1.ts.net', 'X-Forwarded-Host: pc.tail1.ts.net\r\n') === 101, 'tunnel Origin refused');
  ok(await up('http://127.0.0.1:' + port, '', '/other') === 404, 'upgrade on another path');
  ok(status(await get(port, '/ws')) === 404, 'plain GET /ws');
  await app.close();
}

async function hostile() {
  const { app, port, room } = await server();
  const good = await new Phone(port).join('GOOD');

  // Allowed oddities: a message in pieces, byte by byte, two in one write.
  const a = await socket(port);
  const j = joinText();
  const bytes = Buffer.concat([frame(1, j.slice(0, 10), { fin: false }), frame(9, 'hi'), frame(0, j.slice(10)), frame(1, '{"t":"k"}'), frame(1, '{"t":"k"}')]);
  for (const b of bytes) {
    a.s.write(Buffer.from([b]));
    if (Math.random() < 0.2) await sleep(1);
  }
  await until(() => a.texts.some((t) => t.includes('"hi"')), 'join sent byte by byte in two pieces');
  a.s.destroy();

  const cases = [
    ['unmasked', frame(1, joinText(), { unmasked: true }), 1002],
    ['too big', frame(1, 'x'.repeat(3000)), 1009],
    ['claims 60000, sends nothing', frame(1, '', { claim: 60000 }), 1009],
    ['64-bit length', frame(1, '', { claim: 2 ** 40 }), 1009],
    ['binary', frame(2, 'abc'), 1003],
    ['reserved opcode', frame(3, 'abc'), 1002],
    ['extension bit', frame(1, 'abc', { rsv: 0x40 }), 1002],
    ['bad UTF-8', frame(1, Buffer.from([0xff, 0xfe, 0xc0])), 1007],
    ['continuation of nothing', frame(0, 'abc'), 1002],
    ['new message inside a message', Buffer.concat([frame(1, 'a', { fin: false }), frame(1, 'b')]), 1002],
    ['fragments past the limit', Buffer.concat([frame(1, 'x'.repeat(1500), { fin: false }), frame(0, 'x'.repeat(1500))]), 1009],
    ['endless empty fragments', Buffer.concat([frame(1, '', { fin: false }), ...Array.from({ length: 40 }, () => frame(0, '', { fin: false }))]), 1008],
    ['fragmented ping', frame(9, 'a', { fin: false }), 1002],
    ['long ping', frame(9, 'a'.repeat(200)), 1002],
    ['ping flood', Buffer.concat(Array.from({ length: 2000 }, () => frame(9, ''))), 1008],
    ['close', frame(8, ''), 1000],
    ['not JSON', frame(1, '{oops'), 1008],
    ['not an object', frame(1, '[1,2]'), 1008],
    ['null', frame(1, 'null'), 1008],
    ['deep nesting', frame(1, '['.repeat(1000) + ']'.repeat(1000)), 1008],
    ['talks before joining', frame(1, '{"t":"go"}'), 1008],
  ];
  for (const [name, data, code] of cases) {
    const c = await socket(port);
    c.s.write(data);
    await until(() => c.closed || c.code, name + ' not closed', 3000);
    ok(c.code === code, name + ': closed with ' + c.code + ', wanted ' + code);
    c.s.destroy();
  }

  // Cut off half way, and random rubbish.
  for (let i = 0; i < 60; i++) {
    const c = await socket(port);
    if (i % 3 === 0) c.s.write(frame(1, joinText()).subarray(0, 1 + (i % 20)));
    else if (i % 3 === 1) c.s.write(crypto.randomBytes(1 + Math.floor(Math.random() * 4000)));
    else c.s.write(frame(1, crypto.randomBytes(200)));
    if (i % 2) c.s.destroy();
  }
  // Very many knocking and saying nothing: the door stays open.
  const idle = [];
  for (let i = 0; i < 80; i++) idle.push(await socket(port));
  const late = await new Phone(port).join('THROUGH');
  ok(late.msgs.hi, 'silent strangers kept a phone out');
  ok([...room.conns.values()].filter((s) => !s.who).length <= 24, 'too many sockets waiting to join');
  late.send({ t: 'bye' });
  idle.forEach((c) => c.s.destroy());

  // Every message with wrong types, after a proper join.
  const wrong = [
    '{"t":"join","v":1,"code":"314159","name":"x","key":""}', '{"t":"nope"}', '{"t":5}', '{"t":"__proto__"}', '{"t":"constructor"}', '{"t":"toString"}',
    '{"t":"name","name":5}', '{"t":"name","name":"' + 'n'.repeat(400) + '"}', '{"t":"team","team":"1"}', '{"t":"team","team":2}', '{"t":"set","k":"__proto__","v":1}',
    '{"t":"set","k":"mode","v":1}', '{"t":"set","k":"venue","v":99}', '{"t":"set","k":"venue","v":-1}', '{"t":"set","k":"venue","v":1.5}', '{"t":"set","k":["venue"],"v":1}',
    '{"t":"crew","d":2}', '{"t":"dpick","i":-1,"n":0}', '{"t":"dpick","i":0,"n":"0"}', '{"t":"i"}', '{"t":"i","d":{}}', '{"t":"i","d":[1,1,0]}', '{"t":"i","d":[1e999,0,0,0,null,-1]}',
    '{"t":"i","d":["1",0,0,0,null,-1]}', '{"t":"i","d":[0,0,99,0,null,-1]}', '{"t":"i","d":[0,0,0,0,"x",-1]}', '{"t":"i","d":[0,0,0,0,null,-1],"a":"x"}',
    '{"t":"h","x":"1","at":0,"mv":null}', '{"t":"h","x":1,"at":"0","mv":null}', '{"t":"h","x":1,"at":1,"mv":"kick"}', '{"t":"h","x":1,"at":1e999,"mv":null}', '{"t":"k","a":-1}',
  ];
  const open = [];
  for (const text of wrong) {
    const c = await socket(port);
    c.s.write(frame(1, joinText('BAD')));
    await until(() => c.texts.length, 'join before a bad message');
    c.s.write(frame(1, text));
    open.push([text, c]);
    await until(() => c.code || c.closed, 'not closed: ' + text, 1000);
    ok(c.code === 1008, 'bad message let through: ' + text.slice(0, 60));
    c.s.destroy();
  }
  // Extra and __proto__ keys on a good message are ignored, never merged.
  good.send('{"t":"team","team":1,"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}}}');
  good.send('{"t":"set","k":"venue","v":2,"__proto__":{"polluted":1}}');
  await until(() => good.msgs.room.c.venue === 2, 'setting with extra keys');
  ok(({}).polluted === undefined && room.cfg.polluted === undefined, 'prototype polluted');

  const flood = await socket(port);
  flood.s.write(frame(1, joinText('FLOOD')));
  await until(() => flood.texts.length, 'flood join');
  const started = Date.now();
  flood.s.write(Buffer.concat(Array.from({ length: 5000 }, () => frame(1, '{"t":"k"}'))));
  await until(() => flood.code || flood.closed, 'flood not cut off');
  ok(flood.code === 1008, 'flood: ' + flood.code + ' after ' + (Date.now() - started) + ' ms');
  flood.s.destroy();
  // Renaming over and over is ignored past a point, not passed on to everybody.
  const before = good.log.length;
  for (let i = 0; i < 200; i++) good.send({ t: 'name', name: 'N' + i });
  await sleep(300);
  ok(good.log.length - before <= 35, 'rename spam reached the room ' + (good.log.length - before) + ' times');
  good.send({ t: 'k' });
  ok(good.ws.readyState === 1, 'the good phone was disturbed');
  good.close();
  await app.close();
}

async function crowd() {
  const { app, port } = await server({ countLocal: true });
  const lines = [];
  for (let i = 0; i < 40; i++) {
    const s = net.connect(port, '127.0.0.1');
    s.on('error', () => {});
    lines.push(s);
  }
  await sleep(400);
  const held = lines.filter((s) => !s.destroyed && s.readyState === 'open').length;
  ok(held === 30, 'one address held ' + held + ' connections, wanted 30');
  for (const s of lines) s.destroy();
  await app.close();
  // Through a tunnel: one stranger's sockets, and the family beside them.
  const two = await server();
  const greedy = Array.from({ length: 20 }, () => new WebSocket('ws://127.0.0.1:' + two.port + '/ws', { headers: { origin: 'http://127.0.0.1:' + two.port, 'x-forwarded-for': '203.0.113.9' } }));
  for (const w of greedy) w.onerror = () => {};
  await sleep(500);
  const got = greedy.filter((w) => w.readyState === 1);
  ok(got.length === 12, 'one address held ' + got.length + ' WebSockets, wanted 12');
  const mum = await new Phone(two.port, { ip: '198.51.100.20' }).join('MUM');
  ok(!!mum.msgs.hi, 'a stranger with many sockets kept the family out');
  for (const w of got) w.close();
  await sleep(400);
  const late = await new Phone(two.port, { ip: '203.0.113.9' }).join('LATE');
  ok(!!late.msgs.hi, 'closed sockets still counted');
  mum.close();
  late.close();
  await two.app.close();
}

// On a rented server everyone comes through one front door, which says who they are.
async function cloud() {
  const { app, port, room } = await server({ cloud: true, site: 'family-game.fly.dev' });
  const line = (ip, code, extra) => new Promise((done) => {
    const w = new WebSocket('ws://127.0.0.1:' + port + '/ws', { headers: Object.assign({ origin: 'https://family-game.fly.dev', host: 'inside:1' }, ip ? { 'fly-client-ip': ip } : {}, extra) });
    const o = { w, why: '' };
    w.onopen = () => (code ? w.send(JSON.stringify({ t: 'join', v: FS.ROOM_V, code, name: 'X', key: '' })) : done(o));
    w.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'hi' || m.t === 'no') {
        o.why = m.why || 'in';
        done(o);
      }
    };
    w.onerror = () => {};
    w.onclose = () => done(o);
  });
  for (let i = 0; i < 5; i++) ok((await line('203.0.113.5', '0000000000', { 'x-forwarded-for': '198.51.100.' + i })).why === 'code', 'cloud: wrong code ' + i);
  ok((await line('203.0.113.5', CODE, { 'x-forwarded-for': '198.51.100.77' })).why === 'slow', 'cloud: a guesser got round the limit with X-Forwarded-For');
  const mum = await line('198.51.100.8', CODE);
  ok(mum.why === 'in', 'cloud: family shut out by a guesser: ' + mum.why);
  ok((await line('198.51.100.9', CODE, { origin: 'https://evil.example' })).why === '', 'cloud: another site got in');
  const lines = await Promise.all(Array.from({ length: 16 }, () => line('203.0.113.6')));
  await sleep(200);
  ok(lines.filter((o) => o.w.readyState === 1).length === 12, 'cloud: one address held ' + lines.filter((o) => o.w.readyState === 1).length + ' WebSockets, wanted 12');
  for (const o of lines) o.w.close();
  mum.w.close();
  const page = async (ip) => (await fetch('http://127.0.0.1:' + port + '/manifest.webmanifest', { headers: { 'fly-client-ip': ip } }).then((r) => (r.arrayBuffer(), r.status)));
  const got = [];
  for (let k = 0; k < 45; k++) got.push(...(await Promise.all(Array.from({ length: 10 }, () => page('203.0.113.7')))));
  const let_ = got.filter((c) => c === 200).length;
  ok(let_ >= 400 && let_ < 440 && got[got.length - 1] === 429, 'cloud: ' + let_ + ' of 450 quick page requests were served, wanted about 400');
  ok((await page('198.51.100.8')) === 200, 'cloud: one address asking a lot shut out another');
  ok(room.st === 'lobby', 'cloud: room upset');
  await app.close();
  // The program itself needs nothing from outside.
  const p = spawn(process.execPath, ['server/server.js', '--cloud', '--port', String(port)], { cwd: path.join(__dirname, '..') });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  await until(() => /Ctrl\+C/.test(out), 'cloud: the program starts');
  ok(/In the cloud/.test(out), 'cloud: ' + out);
  p.kill();
}

async function codes() {
  const { app, port, room } = await server();
  const no = async (ip, code, key, v) => {
    const p = await new Phone(port, { ip }).join('X', key, code, v);
    const why = p.msgs.no ? p.msgs.no.why : 'in';
    p.send({ t: 'bye' });
    p.close();
    return why;
  };
  const family = await new Phone(port, { ip: '198.51.100.7' }).join('FAMILY');
  ok(await no(freshIp(), CODE, '', 99) === 'version', 'wrong version');
  const guesser = '198.51.100.1';
  for (let i = 0; i < 5; i++) ok(await no(guesser, '000000') === 'code', 'wrong code ' + i);
  ok(await no(guesser, CODE) === 'slow', 'no limit for one address');
  ok(await no(freshIp(), CODE) === 'in', 'another address was shut out');
  // Past the crowd limit: clean addresses still get in, guessers do not.
  const dirty = freshIp();
  ok(await no(dirty, '999999') === 'code', 'first wrong');
  for (let i = 0; i < 196; i++) room.gate.wrong(freshIp(), false, room.t);
  ok(await no(dirty, CODE) === 'slow', 'no limit in total');
  ok(await no(freshIp(), CODE) === 'in', 'a clean address was shut out during guessing');
  for (let i = 0; i < 400; i++) room.gate.wrong(freshIp(), false, room.t);
  ok(await no(freshIp(), '000000') === 'slow' && await no(freshIp(), CODE) === 'slow', 'no ceiling');
  // Somebody with a key still gets in, whatever the limit.
  family.close();
  await sleep(100);
  const back = await new Phone(port, { ip: guesser }).join('FAMILY', family.key);
  ok(back.id === family.id, 'a key holder was kept out by the limit');
  back.close();
  app.rooms.step(61);
  ok(await no(freshIp(), CODE) === 'in', 'still locked a minute later');
  await app.close();
}

// The room on its own, with pretend connections and skipped time.
function fake(room, name, key, home = false, code = CODE) {
  const c = {
    addr: freshIp(), home, out: [], pending: 0, code: null,
    send(t) { this.out.push(JSON.parse(t)); },
    backlog() { return this.pending; },
    close(code) { this.code = code; },
    say(m) { room.message(this, JSON.stringify(m)); },
    last(t) { return this.out.filter((m) => m.t === t).pop(); },
  };
  room.open(c);
  c.say({ t: 'join', v: FS.ROOM_V, code, name, key: key || '' });
  const hi = c.last('hi');
  if (hi) {
    c.id = hi.id;
    c.key = hi.key;
  }
  return c;
}
function run(room, secs, live, each) {
  for (let t = 0; t < secs; t += 0.05) {
    for (const c of live) c.say({ t: 'k' });
    room.step(0.05);
    if (each) each();
  }
}

function alone() {
  const logs = [];
  const room = new Room({ code: CODE, log: (s) => logs.push(s) });
  const who = [];
  for (let i = 0; i < 8; i++) who.push(fake(room, 'P' + i));
  ok(fake(room, 'NINE').last('no').why === 'full', 'a ninth got in');
  let r = who[0].last('room');
  ok(r.cap === who[0].id && r.p.length === 8, 'captain or count');
  ok(r.p.filter((p) => p.team === 0).length === 3 && r.p.filter((p) => p.team === 1).length === 3 && r.p.filter((p) => p.team === -1).length === 2, 'teams filled wrong');
  ok(new Set(r.p.map((p) => p.col)).size === 8, 'colours repeat');
  who[7].say({ t: 'team', team: 0 });
  who[1].say({ t: 'set', k: 'venue', v: 1 });
  who[1].say({ t: 'go' });
  r = who[0].last('room');
  ok(r.p[7].team === -1 && r.c.venue === 0 && r.st === 'lobby', 'full team or not-captain obeyed');
  who[0].say({ t: 'set', k: 't1', v: 1 }); // the other side wears 1: step past
  ok(who[0].last('room').c.t1 === 2, 't1 and t2 the same crew');
  who[1].say({ t: 'crew', d: -1 });
  ok(who[0].last('room').c.t2 === 0, 'crew step');
  who[6].say({ t: 'crew', d: 1 });
  ok(who[0].last('room').c.t2 === 0, 'a watcher changed a crew');

  // A slow phone misses snapshots, the others do not.
  who[0].say({ t: 'go' });
  const order = who[0].last('start').seats.map((q) => q.id);
  ok(order.length === 6 && who[3].last('start').you === order.indexOf(who[3].id) && who[6].last('start').you === -1, 'seats');
  who[2].pending = 100000;
  who.forEach((c) => (c.out.length = 0));
  run(room, 2, who);
  ok(who[0].out.filter((m) => m.t === 's').length >= 35 && who[2].out.every((m) => m.t !== 's'), 'slow phone');
  who[2].pending = 0;
  run(room, 0.5, who);
  ok(who[2].last('s'), 'snapshots did not come back');
  who[2].pending = 600000;
  run(room, 0.1, who);
  ok(who[2].code === 1008, 'a stuck phone was kept');

  // Silent means away; coming back is at once; the captain changes after 10 s.
  run(room, 2, who.slice(1).filter((c) => c !== who[2]));
  ok(who[1].last('s').aw & 1 && who[1].last('room').cap === who[0].id, 'silent seat not away, or captain changed early');
  run(room, 10, who.slice(1).filter((c) => c !== who[2]));
  ok(who[1].last('room').cap === who[1].id, 'captain not handed over');
  who[0].say({ t: 'k' });
  run(room, 0.2, who.filter((c) => c !== who[2]));
  ok(!(who[1].last('s').aw & 1) && who[1].last('room').cap === who[1].id, 'return');

  // The match throws: back to the lobby, everyone still in.
  room.sim.m.update = () => {
    throw new Error('on purpose');
  };
  run(room, 0.2, who.filter((c) => c !== who[2]));
  ok(who[1].last('room').st === 'lobby' && logs.some((l) => l.includes('on purpose')), 'match error not contained');
  ok(who[1].last('room').cap === who[1].id, 'captain forgotten at the end of a match');

  // Nobody here: paused, then an empty lobby after five minutes.
  who[1].say({ t: 'go' });
  const clock = room.sim.m.time;
  who.forEach((c) => room.closed(c));
  run(room, 200, []);
  ok(room.st === 'match' && room.sim.m.time - clock < 2, 'match ran with nobody there');
  run(room, 101, []);
  ok(room.st === 'lobby' && room.people.size === 0 && !room.sim, 'room not emptied');

  // People come and go during a match: no two of those here share a colour.
  {
    const r = new Room({ code: CODE, log: (s) => logs.push(s) });
    const all = Array.from({ length: 7 }, (v, i) => fake(r, 'C' + i));
    all[0].say({ t: 'go' });
    all[4].say({ t: 'bye' });
    all[5].say({ t: 'bye' });
    fake(r, 'NEW1');
    fake(r, 'NEW2');
    const cols = all[0].last('room').p.map((p) => p.col);
    ok(cols.length === 7 && new Set(cols).size === 7, 'two people with one colour: ' + cols);
    // Pausing with SHOOT held must not take the shot.
    const seat = r.sim.m.seats[0];
    const m = r.sim.m;
    m.phase = 'play';
    m.give(seat.ctrl);
    seat.ctrl.charging = true;
    seat.ctrl.charge = 0.5;
    seat.inp.shoot = true;
    all[0].say({ t: 'pause' });
    ok(r.paused && !seat.ctrl.charging && !seat.inp.shoot, 'pausing left a shot wound up');
  }
  // Who came and went is noted; wrong codes are the front door's to report.
  {
    const notes = [];
    const r = new Room({ code: CODE, log: (s) => logs.push(s), note: (s) => notes.push(s) });
    const a = fake(r, 'ANA');
    a.say({ t: 'bye' });
    for (let i = 0; i < 9; i++) fake(r, 'BAD', '', false, '0000000000');
    for (let i = 0; i < 130; i++) r.step(0.5);
    ok(notes.length === 2 && /^ANA joined from/.test(notes[0]) && notes[1] === 'ANA left', 'notes: ' + notes.join(' | '));
    ok(!notes.join().includes(CODE), 'the room code is in the log');
  }
  // A crowd at the door pushes out its own, not the one family phone waiting there.
  {
    const door = new Room({ code: CODE, log: (s) => logs.push(s) });
    const wait = (addr) => {
      const c = { addr, home: false, send() {}, backlog: () => 0, close(k) { this.code = k; } };
      door.open(c);
      return c;
    };
    const mum = wait('mum');
    const crowd = Array.from({ length: 80 }, () => wait('stranger'));
    ok(!mum.code && crowd.filter((c) => c.code === 1013).length === 57, 'a crowd pushed a waiting phone out');
  }
  // Going away and back in a loop must not flood the others.
  {
    const r = new Room({ code: CODE, log: (s) => logs.push(s) });
    const pest = fake(r, 'PEST');
    const other = fake(r, 'OTHER');
    const had = other.out.length;
    for (let i = 0; i < 250; i++) pest.say({ t: i % 2 ? 'k' : 'away' });
    ok(other.out.length - had <= 62, 'away and back flooded the others: ' + (other.out.length - had));
  }

  // Someone who never joins is closed; someone gone from the lobby is forgotten.
  const mute = { addr: 'm', home: false, send() {}, backlog: () => 0, close(c) { this.code = c; } };
  room.open(mute);
  const a = fake(room, 'A');
  const b = fake(room, 'B');
  room.closed(b);
  run(room, 11, [a]);
  ok(mute.code === 1008, 'unjoined socket kept');
  run(room, 111, [a]);
  ok(room.people.size === 1, 'gone person kept for ever');

  // Controls move your own player, and a tap in a fight lands on your side.
  {
    const d = new Room({ code: CODE, log: (s) => logs.push(s) });
    const x = fake(d, 'X');
    const y = fake(d, 'Y');
    x.say({ t: 'go' });
    const m = d.sim.m;
    run(d, 6, [x, y]);
    const p = m.seats[0].ctrl;
    const from = p.x;
    x.say({ t: 'i', d: [1, 0, 0, 0, null, -1] });
    run(d, 0.3, [x, y]);
    ok(m.seats[0].ctrl !== p || p.x > from, 'controls did nothing');
    x.say({ t: 'away' });
    ok(m.seats[0].away && m.seats[0].inp.mx === 0, 'controls kept while away');
    x.say({ t: 'k' });
    m.phase = 'play';
    m.startFight(m.seats[0].ctrl, m.seats[1].ctrl);
    let guard = 0;
    while (!(m.fight && m.fight.phase === 'duel' && m.fight.rt > 0.05) && guard++ < 400) run(d, 0.05, [x, y]);
    const f = m.fight;
    const k = f.seats.indexOf(0);
    y.say({ t: 'h', x: f.id + 7, at: f.mid, mv: null });
    x.say({ t: 'h', x: f.id, at: f.mid, mv: null });
    ok(k >= 0 && f.sides[k].at === f.mid && f.sides[1 - k].at === null, 'the tap did not land, or a stale one did');
  }

  // Drafts: team-mates take turns, the computer picks for an empty side, clock and pause.
  for (const stars of [1, 2]) {
    const d = new Room({ code: CODE, log: (s) => logs.push(s) });
    const x = fake(d, 'X');
    const y = fake(d, 'Y');
    const z = fake(d, 'Z');
    y.say({ t: 'team', team: 0 });
    z.say({ t: 'team', team: -1 });
    x.say({ t: 'set', k: 'stars', v: stars });
    x.say({ t: 'go' });
    ok(x.last('room').st === 'draft' && x.last('draft').who === 0 && x.last('draft').d.cash === stars - 1, 'draft start');
    x.say({ t: 'pause' });
    run(d, 5, [x, y, z]);
    ok(x.last('draft').d.turn === 0, 'draft ran while paused');
    x.say({ t: 'pause' });
    const pickers = [];
    let turn = -1;
    run(d, 60, [x, y, z], () => {
      const m = x.last('draft');
      if (d.st !== 'draft' || !m.who || m.d.turn === turn || m.d.hold > 0) return;
      turn = m.d.turn;
      pickers.push(m.who);
      const c = m.who === x.id ? x : y;
      const other = c === x ? y : x;
      const i = FS.STARS.findIndex((s, k) => FS.Draft.can(d.draft, k));
      other.say({ t: 'dpick', i, n: turn });
      c.say({ t: 'dpick', i, n: turn + 1 });
      if (d.draft.turn !== turn) ok(false, 'someone else, or a late pick, counted');
      c.say({ t: 'dpick', i, n: turn });
    });
    ok(pickers.join() === [x.id, y.id, x.id, y.id].join(), 'turns: ' + pickers);
    ok(x.last('room').st === 'match' && FS.squadsOk(x.last('start').squads) && d.sim.m.stars, 'draft did not lead to the match');
    // Back during the match: same seat, told how it started.
    d.closed(y);
    const y2 = fake(d, 'Y', y.key);
    ok(y2.id === y.id && y2.last('start').you === 1 && y2.last('start').squads, 'no way back into the match');
    const y3 = fake(d, 'Y', y.key);
    ok(y2.code === 4001 && y3.id === y.id && d.people.size === 3, 'second tab');
    x.say({ t: 'lobby' });
    ok(x.last('room').st === 'lobby', 'lobby from a match');
  }
}

// Between matches a lost line keeps its place for a while, then somebody here can have it.
function places() {
  const room = new Room({ code: CODE, log: () => {} });
  const who = [];
  for (let i = 0; i < 7; i++) who.push(fake(room, 'Q' + i)); // the last one watches
  const team = (c) => room.people.get(c.id).team;
  const two = team(who[2]);
  room.closed(who[2]);
  const live = who.filter((c) => c !== who[2]);
  run(room, 8, live);
  who[6].say({ t: 'team', team: two });
  ok(team(who[6]) === -1 && team(who[2]) === two, 'a place was lost too soon');
  // Nobody wanted it: theirs again.
  run(room, 4, live);
  ok(team(who[2]) === -1, 'a lost line kept its place');
  who[2] = fake(room, 'Q2', who[2].key);
  ok(team(who[2]) === two, 'the place was not given back');
  // Somebody wanted it: the one who comes back watches.
  room.closed(who[2]);
  run(room, 11, live);
  const late = fake(room, 'LATE');
  ok(team(late) === two, 'a new person was left watching for somebody who is not here');
  live.push(late);
  who[2] = fake(room, 'Q2', who[2].key);
  ok(team(who[2]) === -1 && room.count(0) === 3 && room.count(1) === 3, 'a side too big, or a place taken back');
  live.push(who[2]);
  // Free at kick-off: they are in the match, the computer plays until they are back.
  room.closed(late);
  run(room, 11, live.filter((c) => c !== late));
  ok(team(late) === -1, 'the late one kept a place');
  who[0].say({ t: 'go' });
  const you = who[0].last('start').seats.findIndex((q) => q.id === late.id);
  run(room, 0.3, live.filter((c) => c !== late));
  ok(you >= 0 && who[0].last('s').aw & (1 << you), 'left out of the match, or not marked away');
  // In a match nobody loses a place.
  run(room, 20, live.filter((c) => c !== late));
  ok(team(late) === two, 'a place was lost during a match');
}

// Several games at once: starting, joining, coming back, limits, and closing.
function games() {
  const notes = [];
  const door = new Rooms({ log: (x) => notes.push('ERR ' + x), note: (x) => notes.push(x) });
  const knock = (msg, addr) => {
    const c = {
      addr: addr || freshIp(), home: false, out: [], code: null,
      send(t) { this.out.push(JSON.parse(t)); },
      backlog: () => 0,
      close(k) { this.code = k; setImmediate(() => door.closed(this)); },
      say(m) { door.message(this, JSON.stringify(m)); },
      last(t) { return this.out.filter((m) => m.t === t).pop(); },
    };
    door.open(c);
    c.say(Object.assign({ v: FS.ROOM_V, name: 'X', key: '' }, msg));
    c.hi = c.last('hi');
    c.why = c.last('no') ? c.last('no').why : '';
    return c;
  };
  const go = (secs, live = []) => {
    for (let t = 0; t < secs; t += 0.25) {
      for (const c of live) c.say({ t: 'k' });
      door.step(0.25);
    }
  };
  const a = knock({ t: 'new', name: 'ANA' }, 'home');
  ok(a.hi && a.hi.code.length === 6 && [...a.hi.code].every((c) => LETTERS.includes(c)), 'no code for a new game: ' + JSON.stringify(a.hi));
  const b = knock({ t: 'join', code: a.hi.code, name: 'BOB' });
  ok(b.hi && b.hi.code === a.hi.code && b.last('room').p.length === 2 && b.last('room').cap === a.hi.id, 'the code does not lead to the game');
  const c = knock({ t: 'new', name: 'CARMEN' });
  ok(c.hi.code !== a.hi.code && c.last('room').p.length === 1 && a.last('room').p.length === 2, 'two games mixed up');
  a.say({ t: 'go' });
  go(1, [a, b, c]);
  ok(a.last('s') && b.last('s') && !c.last('s') && c.last('room').st === 'lobby', 'one game\'s match reached the other');
  // At most three, and two from one address.
  const d = knock({ t: 'new' }, 'home');
  ok(d.hi && knock({ t: 'new' }, 'home').why === 'many', 'a third game from one address');
  ok(knock({ t: 'new' }).why === 'busy' && door.rooms.size === 3, 'a fourth game');
  // Coming back by itself is never a guess, and says nothing about codes.
  const lost = 'neighbours';
  for (let i = 0; i < 8; i++) ok(knock({ t: 'join', code: 'CCCCCC', key: 'k'.repeat(32), back: true }, lost).why === 'gone', 'back to a game that is over');
  ok(knock({ t: 'join', code: a.hi.code, key: 'k'.repeat(32), back: true }, lost).why === 'gone', 'back with a made-up key says the code is right');
  ok(knock({ t: 'join', code: a.hi.code }, lost).hi, 'phones coming back locked their own home out');
  const again = knock({ t: 'join', code: a.hi.code, key: b.hi.key, back: true });
  ok(again.hi && again.hi.id === b.hi.id && b.code === 4001, 'not the same seat on coming back');
  ok(!knock({ t: 'join', code: c.hi.code, key: b.hi.key, back: true }).hi, 'the key of one game opens another');
  // Guessing is counted across all the games.
  for (let i = 0; i < 5; i++) ok(knock({ t: 'join', code: 'DDDDD' + LETTERS[i] }, 'thief').why === 'code', 'wrong code ' + i);
  ok(knock({ t: 'join', code: a.hi.code }, 'thief').why === 'slow', 'no limit on guessing');
  ok(knock({ t: 'i', d: [0, 0, 0, 0, null] }).code === 1008 && knock({ t: 'join', code: a.hi.code, v: 2 }).why === 'version' && knock({ t: 'new', v: 2 }).why === 'version', 'door open to anything');
  // Everybody leaves on purpose: a minute. A game nobody is in makes way sooner than that when all are taken.
  const live = [a, again, c];
  d.say({ t: 'bye' });
  go(50, live);
  ok(door.rooms.size === 3, 'closed at once, before a friend could join');
  go(12, live);
  ok(door.rooms.size === 2 && door.rooms.has(a.hi.code) && door.rooms.has(c.hi.code), 'the game everybody left is still there');
  ok(notes.some((x) => /^WRONG CODES: 6 in a minute, from 1 address: thief/.test(x)), 'guesses not reported: ' + notes.join(' | '));
  const e = knock({ t: 'new' });
  door.closed(e); // the line is gone: out of the page to send the code to somebody
  go(300, live);
  ok(knock({ t: 'join', code: e.hi.code, key: e.hi.key, back: true }).hi, 'the starter could not come back after five minutes');
  const f = knock({ t: 'new' });
  ok(f.why === 'busy', 'a game with somebody in it made way');
  door.closed([...door.at.keys()].pop());
  go(62, live);
  const g = knock({ t: 'new' });
  ok(g.hi && !door.rooms.has(e.hi.code), 'an empty game did not make way');
  // One address cannot keep starting games.
  door.closed(g);
  go(700, live);
  ok(door.rooms.size === 2, 'an empty game stayed');
  let n = 0;
  for (let i = 0; i < 12; i++) {
    const h = knock({ t: 'new' }, 'pest');
    if (!h.hi) continue;
    n++;
    h.say({ t: 'bye' });
    door.end(door.rooms.get(h.hi.code));
  }
  ok(n === 5, 'one address started ' + n + ' games in a row');
  ok(door.quiet === 0, 'quiet with games on');
  a.say({ t: 'bye' });
  again.say({ t: 'bye' });
  c.say({ t: 'bye' });
  go(800);
  ok(!door.rooms.size && door.quiet > 60, 'not quiet when everybody has gone: ' + door.rooms.size + ', ' + door.quiet);
  const said = notes.join('\n');
  ok(!said.includes('ERR') && ![a, c, d, e, g].some((x) => said.includes(x.hi.code)), 'an error, or a code in the log');
}

async function match() {
  const { app, port, room, logs } = await server({ times: { captain: 1.5, empty: 2 }, match: { duration: 24 } });
  const who = [];
  const bots = [];
  for (let i = 0; i < 6; i++) who.push(await new Phone(port).join('P' + i));
  who[4].send({ t: 'team', team: 0 });
  who[0].send({ t: 'set', k: 'fight', v: 1 });
  who[0].send({ t: 'set', k: 'end', v: 3 });
  who[0].send({ t: 'set', k: 'diff', v: 0 });
  await until(() => who[5].msgs.room.c.end === 3 && who[5].msgs.room.c.diff === 0, 'setup');
  who[0].send({ t: 'go' });
  await until(() => who.every((p) => p.msgs.start), 'start');
  ok(who.map((p) => p.msgs.start.you).sort().join() === '0,1,2,3,4,5', 'six seats');
  const t0 = Date.now();
  who.forEach((p) => (p.snaps = p.bytes = 0));
  who.forEach((p) => bots.push(play(p)));

  // Slow reader: joins and then stops reading.
  const slow = await socket(port);
  slow.s.write(frame(1, joinText('SLOW')));
  await until(() => slow.texts.length, 'slow join');
  slow.s.pause();
  const beat = setInterval(() => slow.s.write(frame(1, '{"t":"k"}')), 300);

  let fights = 0;
  let inFight = false;
  let double = 0;
  who[0].on = (m) => {
    if (m.t !== 's') return;
    if (m.f && !inFight) fights++;
    inFight = !!m.f;
    const c = m.c.filter((i) => i >= 0);
    if (new Set(c).size !== c.length) double++;
  };
  await until(() => room.sim && room.sim.m.phase === 'play', 'play', 10000);
  const force = () => {
    const m = room.sim && room.sim.m;
    if (!m || m.phase !== 'play' || m.fight) return false;
    const mine = m.players.find((p) => p.state === 'free' && p.role !== 'gk' && p.team === 0 && m.seatOf(p));
    const theirs = m.players.find((p) => p.state === 'free' && p.role !== 'gk' && p.team === 1 && m.seatOf(p));
    if (mine && theirs) m.startFight(mine, theirs);
    return !!(mine && theirs);
  };
  await until(force, 'a fight');
  await sleep(2500);
  const rate = who.map((p) => p.snaps / ((Date.now() - t0) / 1000));
  ok(rate.every((r) => r > 25 && r < 33), 'snapshots a second: ' + rate.map((r) => r.toFixed(1)));

  // Drop and come back.
  const seat = who[5].msgs.start.you;
  clearInterval(bots[5]);
  who[5].close();
  await until(() => who[0].msgs.s.aw & (1 << seat) && !who[0].msgs.room.p.find((p) => p.id === who[5].id).on, 'dropped seat away', 2000);
  const again = await new Phone(port).join('P5', who[5].key);
  await until(() => again.msgs.start && !((who[0].msgs.s.aw || 0) & (1 << seat)), 'back in the seat');
  ok(again.id === who[5].id && again.msgs.start.you === seat, 'another seat on return');
  who[5] = again;
  bots[5] = play(again);
  // Away and back, then silence.
  const s4 = who[4].msgs.start.you;
  who[4].quiet = true;
  who[4].send({ t: 'away' });
  await until(() => who[0].msgs.s.aw & (1 << s4), 'away', 1000);
  who[4].send({ t: 'k' });
  await until(() => !((who[0].msgs.s.aw || 0) & (1 << s4)), 'back from away', 1000);
  const hushed = Date.now();
  await until(() => who[0].msgs.s.aw & (1 << s4), 'silence means away', 4000);
  ok(Date.now() - hushed > 900, 'away too soon');
  who[4].quiet = false;

  // Late arrival watches.
  const late = await new Phone(port).join('LATE');
  await until(() => late.msgs.start && late.snaps > 3, 'late arrival sees the match');
  ok(late.msgs.start.you === -1, 'late arrival got a seat');
  late.send({ t: 'i', d: [1, 0, 0, 0, null, -1] });
  late.send({ t: 'pause' });
  await sleep(100);
  ok(!room.paused && late.ws.readyState === 1, 'a watcher paused the match');
  late.send({ t: 'bye' });

  // Captain leaves, the next one pauses.
  clearInterval(bots[0]);
  who[0].close();
  await until(() => who[1].msgs.room.cap === who[1].id, 'captain hand-over');
  who[1].on = who[0].on;
  who[1].send({ t: 'pause' });
  await until(() => who[1].msgs.room.paused && who[1].msgs.s.fl & 8, 'pause');
  const clock = room.sim.m.clock;
  const n = who[2].snaps;
  await sleep(1000);
  ok(room.sim.m.clock === clock && who[2].snaps - n <= 8 && who[2].snaps > n, 'paused match moved, or too many or no snapshots');
  who[1].send({ t: 'pause' });
  await until(() => !who[1].msgs.room.paused, 'carry on');
  const zero = await new Phone(port).join('P0', who[0].key);
  await until(() => zero.msgs.start, 'old captain back');
  ok(zero.msgs.room.cap === who[1].id, 'old captain took over again');
  who[0] = zero;
  bots[0] = play(zero);

  await until(force, 'a second fight', 30000); // the players may be in one of their own
  await until(() => room.st === 'result', 'full time', 120000);
  await until(() => who.every((p) => p.msgs.room.st === 'result' && p.msgs.s.fl & 4), 'everyone sees the result');
  const secs = (Date.now() - t0) / 1000;
  bots.forEach(clearInterval);
  const taps = who.reduce((a, p) => a + (p.taps || 0), 0);
  ok(fights >= 2 && taps >= 2, 'fights ' + fights + ', taps ' + taps);
  ok(!double, 'two people on one player ' + double + ' times');
  clearInterval(beat);
  slow.s.destroy();
  console.log('match: ' + secs.toFixed(0) + ' s, score ' + who[1].msgs.s.sc.join('-') + ', ' + fights + ' fights, ' + taps + ' taps');

  who[1].send({ t: 'go' });
  await until(() => who.every((p) => p.msgs.room.st === 'match'), 'rematch');
  ok(room.sim.m.score.join() === '0,0', 'rematch kept the score');
  who[1].send({ t: 'lobby' });
  await until(() => who.every((p) => p.msgs.room.st === 'lobby'), 'back to lobby');
  who[1].send({ t: 'go' });
  await until(() => room.st === 'match', 'third match');
  who.forEach((p) => p.close());
  await until(() => room.st === 'lobby' && !room.people.size, 'everybody left', 8000);
  const fresh = await new Phone(port).join('NEW');
  ok(fresh.msgs.room.st === 'lobby' && fresh.msgs.room.p.length === 1 && fresh.msgs.room.cap === fresh.id, 'fresh lobby');
  fresh.close();
  ok(!logs.length, 'match errors: ' + logs[0]);
  await app.close();
}

// ------------------------------------------------------------------ the real program
function child(argv, o) {
  const c = spawn(process.execPath, argv, Object.assign({ cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'pipe'] }, o));
  c.text = '';
  c.stdout.on('data', (d) => (c.text += d));
  c.stderr.on('data', (d) => (c.text += d));
  return c;
}
const freePort = () => new Promise((r) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const p = s.address().port;
    s.close(() => r(p));
  });
});

async function program(children) {
  const port = await freePort();
  const one = child(['server/server.js', '--port', String(port)]);
  children.push(one);
  await until(() => one.text.includes('Ctrl+C'), 'server start', 10000);
  ok(one.text.includes('http://127.0.0.1:' + port + '/\n') || one.text.includes('http://127.0.0.1:' + port + '/\r'), 'no address shown: ' + one.text);
  ok(status(await get(port, '/')) === 200, 'program does not serve');
  const two = child(['server/server.js', '--port', String(port)]);
  children.push(two);
  await until(() => two.exitCode !== null, 'second server', 10000);
  ok(two.exitCode === 1 && two.text.includes('already in use'), 'port taken message');
  one.kill();
}

// The server in its own process, so its share of the processor can be measured.
async function load(children) {
  const c = child([__filename, '--serve'], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  children.push(c);
  let port = 0;
  let cpu = null;
  c.on('message', (m) => (m.port ? (port = m.port) : (cpu = m.cpu)));
  await until(() => port, 'load server', 10000);
  const who = [];
  for (let i = 0; i < 6; i++) who.push(await new Phone(port).join('L' + i));
  who[0].send({ t: 'go' });
  await until(() => who.every((p) => p.msgs.start), 'load start');
  const bots = who.map(play);
  await sleep(1000);
  who.forEach((p) => (p.snaps = p.bytes = 0));
  const t0 = Date.now();
  c.send('mark');
  await sleep(15000);
  c.send('report');
  await until(() => cpu !== null, 'cpu report');
  const secs = (Date.now() - t0) / 1000;
  bots.forEach(clearInterval);
  const rate = who.map((p) => p.snaps / secs);
  const kb = who.map((p) => p.bytes / secs / 1024);
  ok(Math.min(...rate) > 27 && Math.max(...rate) < 32, 'rate under load: ' + rate.map((r) => r.toFixed(1)));
  console.log('6 phones: ' + Math.min(...rate).toFixed(1) + ' to ' + Math.max(...rate).toFixed(1) + ' snapshots a second, ' +
    Math.max(...kb).toFixed(1) + ' KB/s down for each phone, server uses ' + (cpu / secs / 10000).toFixed(1) + '% of one core');
  who.forEach((p) => p.close());
  c.kill();
}

async function serve() {
  const { port } = await server();
  let mark = process.cpuUsage();
  process.on('message', (m) => {
    if (m === 'mark') mark = process.cpuUsage();
    else {
      const u = process.cpuUsage(mark);
      process.send({ cpu: u.user + u.system });
    }
  });
  process.on('disconnect', () => process.exit(0));
  process.send({ port });
}

async function main() {
  const children = [];
  const guard = setTimeout(() => {
    console.log('FAILED: took too long');
    children.forEach((c) => c.kill());
    process.exit(1);
  }, 300000);
  // Every part has its own server, so parts can run side by side:
  //   node tools/roomcheck.js match      (one or more names; none runs them all)
  const only = process.argv.slice(2);
  const parts = [['lists', lists], ['small parts', small], ['web', web], ['room alone', alone], ['places', places], ['games', games], ['hostile sockets', hostile], ['crowd', crowd], ['cloud', cloud], ['codes', codes], ['match', match], ['program', program], ['load', load]];
  try {
    if (only.some((n) => !parts.some((p) => p[0] === n))) throw new Error('no such part');
    for (const [name, fn] of parts) {
      if (only.length && !only.includes(name)) continue;
      const before = bad;
      await fn(children);
      console.log((bad === before ? 'ok   ' : 'FAIL ') + name);
    }
  } catch (err) {
    ok(false, 'threw: ' + (err && err.stack));
  }
  clearTimeout(guard);
  children.forEach((c) => c.kill());
  console.log(bad ? 'FAILED (' + bad + ' of ' + checks + ' checks)' : 'OK (' + checks + ' checks)');
  process.exit(bad ? 1 : 0);
}

if (process.argv[2] === '--serve') serve();
else main();
