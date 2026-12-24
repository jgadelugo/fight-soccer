'use strict';
// The server side of RFC 6455, only as much as the game needs, and strict: short
// text messages, masked, no compression. Anything else closes the socket. The
// size is checked from the frame's header, so nothing big is ever stored.
const crypto = require('crypto');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_PARTS = 16; // pieces one message may come in
const HARD_BACKLOG = 1024 * 1024; // bytes waiting to leave before the socket is dropped
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

// The answer to a good upgrade request, or null for a bad one.
function handshake(req) {
  const h = req.headers;
  const key = h['sec-websocket-key'];
  if (req.method !== 'GET' || req.httpVersion !== '1.1') return null;
  if (String(h.upgrade || '').toLowerCase() !== 'websocket') return null;
  if (!/(^|,)\s*upgrade\s*(,|$)/i.test(String(h.connection || ''))) return null;
  if (h['sec-websocket-version'] !== '13' || !/^[A-Za-z0-9+/]{22}==$/.test(String(key || ''))) return null;
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  return 'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n';
}

function header(op, len) {
  if (len < 126) return Buffer.from([0x80 | op, len]);
  if (len < 65536) return Buffer.from([0x80 | op, 126, len >> 8, len & 255]);
  const b = Buffer.alloc(10);
  b[0] = 0x80 | op;
  b[1] = 127;
  b.writeBigUInt64BE(BigInt(len), 2);
  return b;
}

// on: { text(string), ping(), close() }. close() is called exactly once.
class Socket {
  constructor(socket, on, max) {
    this.socket = socket;
    this.on = on;
    this.max = max || 2048;
    this.left = null; // bytes of a frame not all here yet
    this.parts = null; // pieces of a message still being sent
    this.size = 0;
    this.closed = false; // no more messages either way
    this.gone = false;
    socket.setNoDelay(true);
    socket.setTimeout(0);
    socket.on('data', (d) => this.data(d));
    socket.on('error', () => this.destroy());
    socket.on('end', () => this.destroy());
    socket.on('close', () => this.destroy());
  }

  // Bytes waiting to leave.
  backlog() {
    return this.socket.writableLength;
  }

  data(chunk) {
    if (this.closed) return;
    try {
      this.read(this.left ? Buffer.concat([this.left, chunk]) : chunk);
    } catch (err) {
      console.error('socket error: ' + (err && err.stack));
      this.close(1011);
    }
  }

  read(buf) {
    this.left = null;
    let at = 0;
    while (!this.closed) {
      if (buf.length - at < 2) break;
      const a = buf[at];
      const b = buf[at + 1];
      const fin = !!(a & 0x80);
      const op = a & 15;
      if (a & 0x70 || !(b & 0x80)) return this.close(1002); // extension bits, or not masked
      let len = b & 127;
      let head = 2;
      if (len === 127) return this.close(1009);
      if (len === 126) {
        if (buf.length - at < 4) break;
        len = buf.readUInt16BE(at + 2);
        head = 4;
      }
      if (op >= 8) {
        if (!fin || len > 125 || (op !== 8 && op !== 9 && op !== 10)) return this.close(1002);
      } else {
        if (op === 2) return this.close(1003);
        if (op !== 0 && op !== 1) return this.close(1002);
        if ((op === 0) !== !!this.parts) return this.close(1002);
        if (len + this.size > this.max) return this.close(1009);
      }
      const end = at + head + 4 + len;
      if (buf.length < end) break;
      const mask = buf.subarray(at + head, at + head + 4);
      const body = Buffer.from(buf.subarray(at + head + 4, end));
      for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3];
      at = end;
      this.frame(op, fin, body);
    }
    if (!this.closed && at < buf.length) this.left = Buffer.from(buf.subarray(at));
  }

  frame(op, fin, body) {
    if (op === 8) return this.close(1000);
    if (op === 9 || op === 10) {
      this.on.ping(); // counts against the message limit
      if (op === 9 && !this.closed) this.write(10, body);
      return;
    }
    if (!fin || this.parts) {
      this.parts = this.parts || [];
      this.parts.push(body);
      this.size += body.length;
      if (this.parts.length > MAX_PARTS) return this.close(1008);
      if (!fin) return;
      body = Buffer.concat(this.parts);
      this.parts = null;
      this.size = 0;
    }
    let text;
    try {
      text = utf8.decode(body);
    } catch (err) {
      return this.close(1007);
    }
    this.on.text(text);
  }

  write(op, body) {
    const s = this.socket;
    if (s.destroyed || s.writableEnded) return;
    if (s.writableLength > HARD_BACKLOG) return this.destroy();
    s.write(Buffer.concat([header(op, body.length), body]));
  }

  send(text) {
    if (!this.closed) this.write(1, Buffer.from(text));
  }

  close(code) {
    if (this.closed) return;
    const body = Buffer.alloc(2);
    body.writeUInt16BE(code || 1000, 0);
    this.write(8, body);
    this.closed = true;
    this.left = this.parts = null;
    this.socket.end();
    // Give the goodbye a moment to leave, then cut the line whatever the other side does.
    this.timer = setTimeout(() => this.destroy(), 1000);
    this.done();
  }

  destroy() {
    this.closed = true;
    this.left = this.parts = null;
    clearTimeout(this.timer);
    this.socket.destroy();
    this.done();
  }

  done() {
    if (this.gone) return;
    this.gone = true;
    // Later, so nothing is told about a closed socket in the middle of a send.
    process.nextTick(() => {
      try {
        this.on.close();
      } catch (err) {
        console.error('socket error: ' + (err && err.stack));
      }
    });
  }
}

module.exports = { handshake, Socket };
