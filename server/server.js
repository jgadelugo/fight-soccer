'use strict';
// The family server: the game's files and one room, on this PC.
//   node server/server.js [--lan] [--port 4747] [--new-code]
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { Room } = require('./room');
const { handler } = require('./http');
const { PageGate } = require('./limit');
const ws = require('./ws');

const PORT = 4747;
const MAX_CONNECTIONS = 200;
const MAX_EACH = 30; // connections from one address, so one machine cannot take them all
const MAX_SOCKETS = 40; // WebSockets: eight players and those still knocking
const SOCKETS_EACH = 12; // of those, from one address: a whole family in one home fits
const TICK_MS = 8;
const ROOM_FILE = path.join(__dirname, 'room.json');

const bare = (a) => String(a || '').replace(/^::ffff:/, '');
const loopback = (a) => a === '::1' || a.startsWith('127.');
const atHome = (a) => /^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a) || /^(fe80:|f[cd][0-9a-f]{2}:)/i.test(a);

// The address the wrong-code limit counts by. IPv6 homes hold endless
// addresses, so those count by their first half.
function group(a) {
  if (!net.isIPv6(a)) return a;
  const [head, tail] = a.split('%')[0].split('::');
  const h = head ? head.split(':') : [];
  const t = tail ? tail.split(':') : [];
  while (tail !== undefined && h.length + t.length < 8) h.push('0');
  return h.concat(t).slice(0, 4).join(':');
}

// Who is calling. A tunnel on this PC makes everyone look local, and says who
// they really are in X-Forwarded-For: the last entry is the one it added.
// cloud: on a rented server at Fly.io, whose front door writes Fly-Client-IP itself.
function caller(req, cloud) {
  const ra = bare(req.socket.remoteAddress);
  if (cloud) {
    const ip = String(req.headers['fly-client-ip'] || '').trim();
    return { addr: net.isIP(ip) ? group(bare(ip)) : 'unknown', home: false };
  }
  if (loopback(ra)) {
    const last = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim();
    return { addr: net.isIP(last) ? group(bare(last)) : ra, home: false };
  }
  return { addr: group(ra), home: atHome(ra) };
}

// The page that opens the socket must be the one this server sent.
function sameOrigin(req, site) {
  let origin;
  try {
    origin = new URL(req.headers.origin);
  } catch (err) {
    return false;
  }
  if (origin.protocol !== 'http:' && origin.protocol !== 'https:') return false;
  const port = origin.protocol === 'https:' ? /:443$/ : /:80$/;
  const hosts = [req.headers.host];
  if (site) hosts.push(site);
  // A browser page cannot set this one, so from a tunnel on this PC it can be believed.
  if (loopback(bare(req.socket.remoteAddress))) hosts.push(req.headers['x-forwarded-host']);
  return hosts.some((h) => typeof h === 'string' && h.toLowerCase().replace(port, '') === origin.host);
}

// o: { code, host, port, times, match, log, note, root, cloud, site (the public name, in the cloud), countLocal (tests: hold this PC to MAX_EACH too) }
function createServer(o) {
  const room = new Room(o);
  const open = new Set();
  const pages = new PageGate();
  const give = handler(o.root || path.join(__dirname, '..'));
  const server = http.createServer({ maxHeaderSize: 8192, connectionsCheckingInterval: 2000 }, (req, res) => {
    const { addr } = caller(req, o.cloud);
    if (!loopback(addr) && !pages.ok(addr, performance.now() / 1000)) {
      res.writeHead(429, { 'Content-Length': 0, 'Retry-After': 5 });
      return res.end();
    }
    return give(req, res);
  });
  server.headersTimeout = 10000;
  server.requestTimeout = 15000;
  server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 60;
  server.maxRequestsPerSocket = 200;
  server.maxConnections = MAX_CONNECTIONS;
  server.timeout = 30000;
  server.on('clientError', (err, socket) => socket.destroy());

  // Through a tunnel everyone comes from this PC, so that one address is not counted.
  // Nor is the cloud's front door, which everyone comes through.
  const from = new Map();
  server.on('connection', (socket) => {
    const a = group(bare(socket.remoteAddress));
    if (o.cloud || (loopback(bare(socket.remoteAddress)) && !o.countLocal)) return;
    const n = (from.get(a) || 0) + 1;
    from.set(a, n);
    socket.once('close', () => (from.get(a) > 1 ? from.set(a, from.get(a) - 1) : from.delete(a)));
    if (n > MAX_EACH) socket.destroy();
  });

  const sockets = new Map(); // address -> WebSockets open
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    const refuse = (status) => {
      socket.end('HTTP/1.1 ' + status + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      setTimeout(() => socket.destroy(), 1000).unref();
    };
    try {
      if (req.url !== '/ws') return refuse('404 Not Found');
      if (!sameOrigin(req, o.site)) return refuse('403 Forbidden');
      const answer = ws.handshake(req);
      if (!answer) return refuse('400 Bad Request');
      if (open.size >= MAX_SOCKETS) return refuse('503 Service Unavailable');
      // Through a tunnel too, one stranger cannot take every place. This PC itself may.
      const who = caller(req, o.cloud);
      const n = sockets.get(who.addr) || 0;
      if (n >= SOCKETS_EACH && !loopback(who.addr)) return refuse('503 Service Unavailable');
      socket.write(answer);
      sockets.set(who.addr, n + 1);
      socket.once('close', () => (sockets.get(who.addr) > 1 ? sockets.set(who.addr, sockets.get(who.addr) - 1) : sockets.delete(who.addr)));
      let link = null;
      const conn = {
        addr: who.addr,
        home: who.home,
        send: (text) => link.send(text),
        backlog: () => link.backlog(),
        close: (code) => link.close(code),
      };
      const safely = (fn) => {
        try {
          fn();
        } catch (err) {
          console.error('socket error: ' + (err && err.stack));
          link.close(1011);
          room.closed(conn);
        }
      };
      link = new ws.Socket(socket, {
        text: (t) => safely(() => room.message(conn, t)),
        ping: () => safely(() => room.spend(conn)),
        close: () => {
          open.delete(link);
          room.closed(conn);
        },
      });
      open.add(link);
      safely(() => room.open(conn));
      if (head && head.length) link.data(head);
    } catch (err) {
      console.error('upgrade error: ' + (err && err.stack));
      socket.destroy();
    }
  });

  let last = 0n;
  let timer = null;
  const tick = () => {
    const now = process.hrtime.bigint();
    const dt = Number(now - last) / 1e9;
    last = now;
    try {
      room.step(dt);
    } catch (err) {
      console.error('room error: ' + (err && err.stack));
    }
  };

  return {
    room,
    server,
    listen() {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen({ host: o.host || '127.0.0.1', port: o.port === undefined ? PORT : o.port }, () => {
          server.removeListener('error', reject);
          server.on('error', (err) => console.error('server error: ' + err.code));
          last = process.hrtime.bigint();
          timer = setInterval(tick, TICK_MS);
          resolve(server.address().port);
        });
      });
    },
    close() {
      clearInterval(timer);
      for (const link of open) link.close(1001);
      return new Promise((resolve) => {
        server.close(() => resolve());
        setTimeout(() => {
          for (const link of open) link.destroy();
          server.closeAllConnections();
        }, 200);
      });
    },
  };
}

// The same code every time, so the family's link stays good. Ten digits, because
// through a tunnel strangers have all week to guess.
function roomCode(fresh, file) {
  if (!fresh) {
    try {
      const code = JSON.parse(fs.readFileSync(file, 'utf8')).code;
      if (/^\d{10}$/.test(code)) return code;
    } catch (err) {
      // none yet, or unreadable: make one
    }
  }
  const code = String(crypto.randomInt(0, 1e10)).padStart(10, '0');
  fs.writeFileSync(file, JSON.stringify({ code }) + '\n');
  return code;
}

// This PC's addresses: real adapters first, virtual ones left out.
function addresses(all) {
  const virtual = /vethernet|wsl|docker|hyper-?v|virtualbox|vmware|vmnet|loopback|bluetooth|zerotier|hamachi|\btun|\btap|^br-|^veth|utun/i;
  const real = [];
  const tail = [];
  for (const [name, list] of Object.entries(all || os.networkInterfaces())) {
    for (const a of list) {
      if (a.internal || (a.family !== 'IPv4' && a.family !== 4) || a.address.startsWith('169.254.')) continue;
      if (/tailscale/i.test(name)) tail.push({ name, address: a.address });
      else if (!virtual.test(name)) real.push({ name, address: a.address });
    }
  }
  const home = (a) => (a.address.startsWith('192.168.') ? 0 : 1);
  return real.sort((a, b) => home(a) - home(b)).concat(tail);
}

function args(argv) {
  const o = { lan: false, port: PORT, newCode: false, cloud: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--lan') o.lan = true;
    else if (argv[i] === '--cloud') o.cloud = true;
    else if (argv[i] === '--new-code') o.newCode = true;
    else if (argv[i] === '--port' && /^\d{1,5}$/.test(argv[i + 1] || '') && +argv[i + 1] >= 1 && +argv[i + 1] <= 65535) o.port = +argv[++i];
    else return null;
  }
  return o;
}

async function main() {
  const a = args(process.argv.slice(2));
  if (!a) {
    console.error('Use: node server/server.js [--lan] [--port 4747] [--new-code] [--cloud]');
    process.exit(2);
  }
  // In the cloud the code is a secret kept there, never written down by the server.
  if (a.cloud && !/^\d{10}$/.test(process.env.ROOM_CODE || '')) {
    console.error('Set ROOM_CODE to ten digits first.');
    process.exit(2);
  }
  const code = a.cloud ? process.env.ROOM_CODE : roomCode(a.newCode, ROOM_FILE);
  const site = a.cloud && process.env.FLY_APP_NAME ? process.env.FLY_APP_NAME + '.fly.dev' : '';
  const note = (s) => console.log(new Date().toLocaleString('sv') + '  ' + s);
  const app = createServer({ code, host: a.lan || a.cloud ? '0.0.0.0' : '127.0.0.1', port: a.port, note, cloud: a.cloud, site });
  try {
    await app.listen();
  } catch (err) {
    console.error(err.code === 'EADDRINUSE'
      ? 'Port ' + a.port + ' is already in use. Is the server already running? Close it, or start with --port <another number>.'
      : 'Could not start: ' + err.message);
    process.exit(1);
  }
  const link = (host) => '  http://' + host + ':' + a.port + '/#' + code;
  console.log('Fight Soccer family server is running.\n');
  if (a.cloud) console.log('In the cloud, on port ' + a.port + '.');
  else if (a.lan) {
    const list = addresses();
    console.log(list.length ? 'Open one of these on each phone (same Wi-Fi), the first is the likeliest:' : 'No network found. On this PC only:');
    for (const x of list) console.log(link(x.address) + '   (' + x.name + ')');
    if (!list.length) console.log(link('127.0.0.1'));
  } else {
    console.log('On this PC only (add --lan for phones on your Wi-Fi):');
    console.log(link('127.0.0.1'));
    console.log('Through a tunnel, use its address with the same # part at the end.');
  }
  console.log('\nShare the link only with family. Ctrl+C stops the server.');
  let closing = false;
  const stop = () => {
    if (closing) return;
    closing = true;
    console.log('Stopping.');
    app.close().then(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  };
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(sig, stop);
  // One surprise must not end the family's game.
  process.on('uncaughtException', (err) => console.error('error: ' + (err && err.stack)));
  process.on('unhandledRejection', (err) => console.error('error: ' + (err && err.stack)));
}

module.exports = { createServer, roomCode, addresses, args, caller, sameOrigin };
if (require.main === module) main();
