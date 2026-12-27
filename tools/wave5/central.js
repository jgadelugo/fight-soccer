'use strict';
// Wave 5B.5: serves the report on this computer and fetches the matches players shared, adding the read token.
//   node tools/wave5/central.js [port]      8986 when no port is given
// The server's address and token come from FS_PLAYDATA_URL and FS_PLAYDATA_TOKEN, or from
// .fight-soccer/playdata.json in your home folder: { "url": "…", "token": "…" }. See share.md.
// Listens on 127.0.0.1 only, reads only, writes nothing. The token never leaves this program, except to that server.
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const PORT = 8986;
const TIMEOUT_MS = 15000;
const MAX_ANSWER = 4000000; // the server keeps an answer under 1,000,000 bytes: far more than that is not it
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
// The same as preview.js.
const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};
const PATHS = {
  '/central/summary': { to: '/v1/admin/summary', keys: ['from', 'to'] },
  '/central/matches': { to: '/v1/admin/matches', keys: ['from', 'to', 'source', 'build', 'mode', 'status', 'limit', 'after'] },
};
// Everything that can be said when it goes wrong. No address, no token, nothing the server wrote.
const MESSAGES = {
  'not-configured': 'No server is set up. Put its address and token in .fight-soccer/playdata.json in your home folder, or in FS_PLAYDATA_URL and FS_PLAYDATA_TOKEN, then start this again.',
  'bad-config': 'The server set up here cannot be used. The address has to start with https (http only for this computer), and both the address and the token are needed.',
  token: 'The server refused the token. Check that it is the one the server was given.',
  unreachable: 'The server could not be reached. Check the address and your connection.',
  unavailable: 'The server says it cannot answer now. It may have no token set yet.',
  nonsense: 'The server answered something that makes no sense. Is the address the right one?',
  refused: 'The server refused the request.',
  'bad-request': 'That request is not one this program passes on.',
  method: 'Read only.',
  host: 'Only from this computer.',
};
const LOCAL = /^(127\.0\.0\.1|localhost)(:\d+)?$/;

// The environment first, as a pair: a token is never sent to an address it was not set up with.
function config(env = process.env, home = os.homedir()) {
  if (env.FS_PLAYDATA_URL || env.FS_PLAYDATA_TOKEN) return { url: env.FS_PLAYDATA_URL || '', token: env.FS_PLAYDATA_TOKEN || '' };
  try {
    const j = JSON.parse(fs.readFileSync(path.join(home, '.fight-soccer', 'playdata.json'), 'utf8').replace(/^\uFEFF/, ''));
    return { url: typeof j.url === 'string' ? j.url : '', token: typeof j.token === 'string' ? j.token : '' };
  } catch (e) {
    // No file, or one that is not JSON. What it held is not repeated anywhere.
    return { url: '', token: '', broken: e.code !== 'ENOENT' };
  }
}

// The address without a trailing slash, or null when a token must not be sent there.
function base(url, token) {
  if (typeof token !== 'string' || !/^[\x21-\x7e]{8,500}$/.test(token)) return null;
  let u;
  try { u = new URL(url); } catch (e) { return null; }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname);
  if (!(u.protocol === 'https:' || (u.protocol === 'http:' && local))) return null;
  if (u.username || u.password || u.search || u.hash) return null;
  return u.origin + u.pathname.replace(/\/+$/, '');
}

async function readCapped(res) {
  if (!res.body || !res.body.getReader) {
    const text = await res.text();
    if (text.length > MAX_ANSWER) throw new RangeError('too large');
    return text;
  }
  const reader = res.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(parts).toString('utf8');
    size += value.length;
    if (size > MAX_ANSWER) {
      reader.cancel().catch(() => {});
      throw new RangeError('too large');
    }
    parts.push(Buffer.from(value));
  }
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const shaped = (path0, j) => isObject(j) && j.ok === true && (path0 === '/central/summary'
  ? Number.isSafeInteger(j.total) && j.total >= 0
  : Array.isArray(j.matches) && (j.next === null || typeof j.next === 'string'));

function handler(opts) {
  const o = opts || config();
  const send0 = o.fetch || fetch;
  const wait = o.timeoutMs || TIMEOUT_MS;
  const root = base(o.url, o.token);
  const without = root ? null : o.url || o.token || o.broken ? 'bad-config' : 'not-configured';

  // Asks the server. Gives { status, body } for the page.
  async function ask(name, query) {
    const fail = (status, reason) => ({ status, body: JSON.stringify({ ok: false, reason, message: MESSAGES[reason] }) });
    if (without) return fail(503, without);
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), wait);
    try {
      let res;
      let text;
      try {
        // A redirect is not followed: the token goes to the address that was set up and nowhere else.
        res = await send0(root + PATHS[name].to + query, { method: 'GET', headers: { authorization: 'Bearer ' + o.token }, redirect: 'error', signal: stop.signal });
        text = await readCapped(res);
      } catch (e) {
        return fail(502, e instanceof RangeError ? 'nonsense' : 'unreachable');
      }
      if (res.status === 401) return fail(502, 'token');
      if (res.status === 503) return fail(502, 'unavailable');
      if (res.status === 400 || res.status === 429) return fail(502, 'refused');
      let j;
      try { j = JSON.parse(text); } catch (e) { return fail(502, 'nonsense'); }
      if (res.status !== 200 || !shaped(name, j)) return fail(502, 'nonsense');
      const body = JSON.stringify(j);
      // A server that says the token back is not passed on.
      if (body.includes(o.token)) return fail(502, 'nonsense');
      return { status: 200, body };
    } finally {
      clearTimeout(timer);
    }
  }

  return function central(req, res) {
    const at = req.url.indexOf('?');
    const name = at < 0 ? req.url : req.url.slice(0, at);
    if (!name.startsWith('/central/')) return false;
    const end = (status, body) => {
      res.writeHead(status, { ...HEADERS, 'content-type': TYPE['.json'] });
      res.end(body);
    };
    const no = (status, reason) => end(status, JSON.stringify({ ok: false, reason, message: MESSAGES[reason] }));
    const site = req.headers['sec-fetch-site'];
    // Another site that points its own name at this computer gets nothing, nor does a page from elsewhere.
    if (!LOCAL.test(req.headers.host || '') || (site && site !== 'same-origin' && site !== 'none')) no(403, 'host');
    else if (req.method !== 'GET') no(405, 'method');
    else if (!Object.prototype.hasOwnProperty.call(PATHS, name)) no(404, 'bad-request');
    else {
      const given = [...new URLSearchParams(at < 0 ? '' : req.url.slice(at + 1))];
      const keys = given.map(([k]) => k);
      const fine = new Set(keys).size === keys.length && given.every(([k, v]) => PATHS[name].keys.includes(k) && v.length <= 200);
      if (!fine) no(400, 'bad-request');
      else ask(name, given.length ? '?' + new URLSearchParams(given) : '').then((a) => end(a.status, a.body), () => no(502, 'nonsense'));
    }
    return true;
  };
}

// The files the report asks for. Looked up by exact name, so no path can climb out.
function assets() {
  const out = new Map();
  for (const f of ['contract.js', 'example.json']) out.set('/' + f, path.join(__dirname, f));
  out.set('/js/playstore.js', path.join(__dirname, '..', '..', 'js', 'playstore.js'));
  for (const dir of ['input', 'fixtures', 'metrics', 'report']) {
    for (const f of fs.readdirSync(path.join(__dirname, dir))) {
      if (f !== 'check.js' && TYPE[path.extname(f)]) out.set('/' + dir + '/' + f, path.join(__dirname, dir, f));
    }
  }
  return out;
}

function serve(port, opts) {
  const central = handler(opts);
  const server = http.createServer((req, res) => {
    const send = (code, type, body, more) => {
      res.writeHead(code, { ...HEADERS, 'content-type': type, ...more });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    try {
      if (central(req, res)) return;
      if (!LOCAL.test(req.headers.host || '')) return send(403, 'text/plain', 'only from this computer');
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain', 'read only');
      const url = req.url.split('?')[0];
      if (url === '/' || url === '/report' || url === '/report/') return send(302, 'text/plain', '', { location: '/report/index.html?central' });
      const file = assets().get(url);
      if (!file) return send(404, 'text/plain', 'not here');
      send(200, TYPE[path.extname(file)], fs.readFileSync(file));
    } catch (e) {
      send(500, 'text/plain', 'could not read that');
    }
  });
  return new Promise((go, no) => server.on('error', no).listen(port || 0, '127.0.0.1', () => go(server)));
}

module.exports = { serve, handler, config };

if (require.main === module) {
  const arg = process.argv[2];
  const port = arg === undefined ? PORT : Number(arg);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error('Not a port. How: node tools/wave5/central.js [port]');
    process.exitCode = 2;
  } else {
    const found = config();
    serve(port, found).then(
      (s) => {
        console.log('Matches shared by players: http://127.0.0.1:' + s.address().port + '/\nStop with Ctrl+C.');
        if (!base(found.url, found.token)) console.log(MESSAGES[found.url || found.token || found.broken ? 'bad-config' : 'not-configured']);
      },
      (e) => {
        console.error(e.code === 'EADDRINUSE' ? 'Port ' + port + ' is taken. Give another: node tools/wave5/central.js 0' : 'The server could not start (' + e.code + ').');
        process.exitCode = 1;
      }
    );
  }
}
