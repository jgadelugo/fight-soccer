'use strict';
// Runs the match statistics server on this computer: the same worker.mjs, with Node's
// SQLite for D1. No account, nothing leaves the machine.
//   node playdata-server/dev.js [port] [--seed] [--file PATH]
// Port 8792. Kept in memory only, unless --file. --seed fills it with made-up matches.
// The reading token is FS_PLAYDATA_TOKEN, or a random one printed at start.
//
// From a check: const { serve } = require('./dev.js');
//   const s = await serve(0, { seed, file, token, env });   // a listening http.Server, with:
//   s.url, s.token, s.db (s.db.rows(sql, ...args)), s.env (the worker's variables; change at any time)
//   s.setMode('ok' | 'down' | 'broken' | 'closed' | 'slow-down' | 'full'), s.stop()
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const d1 = require('./d1-local.js');

const DEFAULT_PORT = 8792;
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?$/; // pages of this computer, here only

// Counts in the last minute, like the real limiter's `limit()`.
function limiter(max) {
  const seen = new Map();
  return {
    max,
    async limit({ key }) {
      const now = Date.now();
      const recent = (seen.get(key) || []).filter((t) => now - t < 60000);
      recent.push(now);
      seen.set(key, recent);
      return { success: recent.length <= this.max };
    },
  };
}

// Made-up matches, sent the way the game sends them, over the last days. They keep their synthetic label.
async function seed(worker, env) {
  require('../tools/wave5/fixtures/fixtures.js');
  const matches = JSON.parse(globalThis.W5.fixtures.get('demo')[0].text).matches;
  const now = env.CLOCK ? env.CLOCK() : Date.now();
  const days = 8;
  for (let i = 0, n = 0; i < matches.length; i += 4, n++) {
    const session = 's-' + crypto.createHash('sha256').update('seed ' + n).digest('hex').slice(0, 32);
    const when = now - (n % days) * 86400000;
    const res = await worker.fetch(
      new Request('http://localhost/v1/matches', {
        method: 'POST',
        headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
        body: JSON.stringify({ v: 1, session, matches: matches.slice(i, i + 4) }),
      }),
      { ...env, ACCEPT: '1', SYNTHETIC: '1', ALLOWED_ORIGINS: 'http://localhost', SEND_LIMIT: null, NO_LIMIT: '1', CLOCK: () => when }
    );
    if (res.status !== 200) throw new Error('Seeding failed with ' + res.status);
  }
}

async function serve(port = DEFAULT_PORT, options = {}) {
  const { default: worker } = await import(pathToFileURL(path.join(__dirname, 'worker.mjs')));
  const db = d1.open(options.file);
  db.migrate();
  const token = options.token || process.env.FS_PLAYDATA_TOKEN || crypto.randomBytes(24).toString('hex');
  const env = {
    DB: db,
    ACCEPT: '1',
    SYNTHETIC: '1',
    ADMIN_TOKEN: token,
    ALLOWED_ORIGINS: '', // local pages are added request by request, below
    SEND_LIMIT: limiter(600),
    ADMIN_LIMIT: limiter(600),
    ...options.env,
  };
  if (options.seed) await seed(worker, env);

  let mode = 'ok';
  const server = http.createServer(async (req, res) => {
    try {
      // Read to the end, but keep little more than the worker will take.
      const chunks = [];
      let size = 0;
      for await (const c of req) {
        if (size <= worker.LIMITS.body) chunks.push(c);
        size += c.length;
      }
      if (mode === 'down') return void req.socket.destroy(); // no answer at all

      const headers = new Headers();
      for (let i = 0; i < req.rawHeaders.length; i += 2) headers.append(req.rawHeaders[i], req.rawHeaders[i + 1]);
      headers.set('CF-Connecting-IP', req.socket.remoteAddress || '127.0.0.1');
      const origin = req.headers.origin || '';
      const now = { ...env };
      if (LOCAL.test(origin)) now.ALLOWED_ORIGINS = env.ALLOWED_ORIGINS + ',' + origin;
      if (mode === 'broken') now.DB = undefined;
      if (mode === 'closed') now.ACCEPT = '0';
      if (mode === 'full') now.DAILY_MATCHES = '0';
      if (mode === 'slow-down') now.SEND_LIMIT = now.ADMIN_LIMIT = { limit: async () => ({ success: false }) };

      const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks);
      const out = await worker.fetch(new Request('http://localhost' + req.url, { method: req.method, headers, body }), now);
      res.writeHead(out.status, Object.fromEntries(out.headers));
      res.end(Buffer.from(await out.arrayBuffer()));
    } catch (e) {
      if (!res.headersSent) res.writeHead(400);
      res.end();
    }
  });
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', done);
  });
  server.url = 'http://127.0.0.1:' + server.address().port;
  server.token = token;
  server.env = env;
  server.db = db;
  server.setMode = (m) => {
    if (!['ok', 'down', 'broken', 'closed', 'slow-down', 'full'].includes(m)) throw new Error('No such mode: ' + m);
    mode = m;
  };
  server.purge = () => worker.scheduled({}, env); // what the daily timer does
  server.stop = () =>
    new Promise((done) => {
      server.closeAllConnections();
      server.close(() => {
        db.close();
        done();
      });
    });
  return server;
}

module.exports = { serve };

if (require.main === module) {
  const args = process.argv.slice(2);
  const file = args.includes('--file') ? args[args.indexOf('--file') + 1] : undefined;
  const given = args.find((a) => /^\d+$/.test(a));
  const port = given === undefined ? DEFAULT_PORT : Number(given); // 0: any free one
  serve(port, { seed: args.includes('--seed'), file }).then(
    (s) => {
      console.log('Match statistics server on ' + s.url + '  (Ctrl+C to stop)');
      if (process.env.FS_PLAYDATA_TOKEN) console.log('Reading token: FS_PLAYDATA_TOKEN');
      else console.log('Reading token, for this run only: ' + s.token);
      if (s.token.length < 32) console.log('That token is shorter than 32 characters, so reading answers 503.');
    },
    (e) => {
      console.error(e.message);
      process.exitCode = 1;
    }
  );
}
