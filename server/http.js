'use strict';
// The game's own files, and nothing else. The list is made once at start, and a
// request is only ever looked up in it: no path is built from what was asked.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

// url -> {file, type, mtime, body, tag}
function list(root) {
  const files = new Map();
  const add = (url, file) => {
    const type = TYPES[path.extname(file).toLowerCase()];
    if (type) files.set(url, { file, type, mtime: 0, size: 0, body: null, tag: '' });
  };
  const walk = (dir, url) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      // Links are skipped: they could point outside the game.
      if (e.name.startsWith('.') || e.isSymbolicLink()) continue;
      if (e.isDirectory()) walk(path.join(dir, e.name), url + e.name + '/');
      else if (e.isFile()) add(url + e.name, path.join(dir, e.name));
    }
  };
  for (const d of ['js', 'icons']) walk(path.join(root, d), '/' + d + '/');
  add('/index.html', path.join(root, 'index.html'));
  add('/manifest.webmanifest', path.join(root, 'manifest.webmanifest'));
  if (files.has('/index.html')) files.set('/', files.get('/index.html'));
  return files;
}

// Read again when the file has changed on disk.
function load(f) {
  const st = fs.statSync(f.file);
  if (f.body && st.mtimeMs === f.mtime && st.size === f.size) return;
  let body = fs.readFileSync(f.file);
  if (path.basename(f.file) === 'index.html') {
    // Tells the page it came from a family server.
    body = Buffer.from(body.toString('utf8').replace(/<body(?=[\s>])/, '<body data-room="1"'));
  }
  f.body = body;
  f.mtime = st.mtimeMs;
  f.size = st.size;
  f.tag = '"' + crypto.createHash('sha1').update(body).digest('base64url') + '"';
}

// The one other address the page may talk to: where js/shareconfig.js sends match statistics.
function share(root) {
  try {
    const m = /^\s*url: '(https:\/\/[a-z0-9.-]+)\/?'/m.exec(fs.readFileSync(path.join(root, 'js', 'shareconfig.js'), 'utf8'));
    return m ? ' ' + m[1] : '';
  } catch (e) {
    return '';
  }
}

function headers(host, extra) {
  // Older iPhones do not count ws: as 'self', so name the host too, when it is a plain one.
  const ws = /^[A-Za-z0-9.-]+(:\d{1,5})?$|^\[[0-9a-fA-F:]+\](:\d{1,5})?$/.test(host || '') ? ' ws://' + host + ' wss://' + host : '';
  return {
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; " +
      "media-src 'self'; manifest-src 'self'; connect-src 'self'" + ws + extra + "; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-cache',
  };
}

function handler(root) {
  const files = list(root);
  const extra = share(root);
  return (req, res) => {
    const h = headers(req.headers.host, extra);
    const end = (status, extra) => {
      res.writeHead(status, Object.assign(h, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': 0 }, extra));
      res.end();
    };
    try {
      // Nothing here takes a body.
      if (req.headers['transfer-encoding'] || Number(req.headers['content-length']) > 0) return end(413, { Connection: 'close' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, { Allow: 'GET, HEAD' });
      const f = files.get(req.url.split('?')[0]);
      if (!f) return end(404);
      load(f);
      h.ETag = f.tag;
      if (req.headers['if-none-match'] === f.tag) {
        res.writeHead(304, h);
        return res.end();
      }
      res.writeHead(200, Object.assign(h, { 'Content-Type': f.type, 'Content-Length': f.body.length }));
      res.end(req.method === 'HEAD' ? undefined : f.body);
    } catch (err) {
      console.error('could not serve a file: ' + (err && err.code));
      if (!res.headersSent) end(500);
      else res.destroy();
    }
  };
}

module.exports = { handler, list, share };
