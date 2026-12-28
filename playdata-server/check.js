'use strict';
// Checks the match statistics server over real HTTP against dev.js, on Node's own SQLite.
//   node playdata-server/check.js
// Every record is made up. Nothing leaves this computer. It does not run Cloudflare's runtime.
const assert = require('assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pathToFileURL } = require('url');
const { serve } = require('./dev.js');
require('../tools/wave5/fixtures/fixtures.js');
require('../tools/wave5/input/input.js');
const { fixtures, input, contract: C } = globalThis.W5;

const DAY_MS = 86400000;
const GAME = 'https://jgadelugo.github.io';
const FAMILY = 'https://family-game.fly.dev';
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');

// Nothing may be written to a log: everything the console is given is kept and looked at.
const said = [];
const real = { log: console.log };
for (const k of ['log', 'info', 'warn', 'error', 'debug', 'trace']) console[k] = (...a) => said.push(a.join(' '));
const out = (line) => real.log(line);

const answers = []; // every response body and header, for the same reason
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    out('  ok  ' + name);
  } catch (e) {
    failed++;
    out('  FAIL  ' + name + '\n        ' + String(e && e.stack).split('\n').slice(0, 6).join('\n        '));
  }
}

// ---- made-up matches ----

let serial = 0;
const newId = () => 'm-' + (++serial).toString(16).padStart(32, '0');
const SESSION = 's-' + 'a'.repeat(32);
const OTHER = 's-' + 'b'.repeat(32);

const base = JSON.parse(fixtures.get('golden-goal')[0].text).matches[0];
function record(change) {
  const m = JSON.parse(JSON.stringify(base));
  Object.assign(m, { matchId: newId(), build: 'w55-check', source: 'human-playtest', authority: 'local', pairing: null });
  if (change) change(m);
  return m;
}
const interrupted = (m) => {
  Object.assign(m.result, { status: 'interrupted', ending: null, winner: null });
};
// A valid match whose JSON is just under `size` bytes: many saved shots.
function large(size, change) {
  const m = record(change);
  m.events = [];
  m.periods = [{ period: 'reg', fromMs: 0, toMs: 90000 }];
  Object.assign(m.result, { ending: 'draw', winner: null, finalScore: [0, 0], startScore: [0, 0], liveMs: 90000 });
  m.setup.ruleset = 'draw';
  let length = JSON.stringify(m).length;
  for (let i = 0; ; i++) {
    const e = {
      id: 's' + i, seq: i + 1, type: 'shot', period: 'reg', t: Math.min(90000, i * 10), side: i % 2, slot: 'fwdA',
      origin: { x: 0.8123, y: 0.4567 }, keeper: { x: 0.9712, y: 0.5123 }, flags: { chip: false, timed: false, volley: false, special: false },
      deflected: false, move: null, outcome: 'save', reboundOf: null,
    };
    length += JSON.stringify(e).length + 1;
    if (length > size) return m;
    m.events.push(e);
  }
}

// ---- talking to it ----

let server;
function send(body, { origin = GAME, type = 'application/json', method = 'POST', headers = {}, pathname = '/v1/matches', chunked = false, to = server } = {}) {
  const h = { ...headers };
  if (origin !== null) h.Origin = origin;
  if (type !== null) h['Content-Type'] = type;
  const data = body === undefined ? null : Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  if (data && !chunked) h['Content-Length'] = data.length;
  return new Promise((done, fail) => {
    const req = http.request(to.url + pathname, { method, headers: h }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        const text = Buffer.concat(parts).toString();
        answers.push(text + JSON.stringify(res.headers));
        let json = null;
        try {
          json = JSON.parse(text);
        } catch (e) {
          // an empty preflight
        }
        done({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    req.on('error', fail);
    if (data && chunked) {
      for (let i = 0; i < data.length; i += 30000) req.write(data.subarray(i, i + 30000));
      req.end();
    } else req.end(data || undefined);
  });
}
const batch = (matches, session = SESSION) => ({ v: 1, session, matches });
const post = (matches, session, o) => send(batch(matches, session), o);
const get = (pathname, o = {}) =>
  send(undefined, { method: 'GET', origin: null, type: null, pathname, headers: { Authorization: 'Bearer ' + (o.token === undefined ? server.token : o.token), ...o.headers }, ...o.more });

const statuses = (r) => r.json.results.map((x) => x.status);
const count = () => server.db.rows('SELECT count(*) AS n FROM matches')[0].n;
const dayRows = () => server.db.rows('SELECT * FROM days ORDER BY day');
const wipe = () => server.db.rows('DELETE FROM matches') && server.db.rows('DELETE FROM days');
const agrees = () => {
  const kept = server.db.rows('SELECT day, count(*) AS matches, sum(size) AS bytes FROM matches GROUP BY day ORDER BY day');
  assert.deepEqual(dayRows(), kept, 'the day counters say what is stored');
};

const at = (day, hour = 12) => Date.parse(day + 'T00:00:00Z') + hour * 3600000;
let now = at('2026-12-27');
const today = () => new Date(now).toISOString().slice(0, 10);

// `node check.js --cold`: one request from standard input, timed. Used by the last check.
async function cold() {
  const { default: worker } = await import(pathToFileURL(path.join(__dirname, 'worker.mjs')));
  const DB = { prepare: () => ({ bind() { return this; } }), batch: async (l) => l.map(() => ({ results: [] })) };
  const req = new Request('http://x/v1/matches', { method: 'POST', headers: { Origin: GAME, 'Content-Type': 'application/json' }, body: fs.readFileSync(0, 'utf8') });
  const t = process.hrtime.bigint();
  await worker.fetch(req, { DB, ACCEPT: '1', ALLOWED_ORIGINS: GAME, NO_LIMIT: '1' });
  real.log((Number(process.hrtime.bigint() - t) / 1e6).toFixed(1));
  process.exit(0);
}

async function main() {
  const t0 = Date.now();
  server = await serve(0, { token: 'check-token-' + 'x'.repeat(40), env: { SYNTHETIC: '0', CLOCK: () => now, ALLOWED_ORIGINS: GAME, FAMILY_ORIGIN: FAMILY } });
  const { default: worker } = await import(pathToFileURL(path.join(__dirname, 'worker.mjs')));

  await check('a match is stored, and the answer is exactly as the contract says', async () => {
    const m = record();
    const r = await post([m]);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { ok: true, results: [{ id: m.matchId, status: 'stored' }] });
    assert.equal(r.headers['access-control-allow-origin'], GAME);
    assert.equal(r.headers['access-control-expose-headers'], 'Retry-After');
    assert.equal(r.headers['cache-control'], 'no-store');
    const [row] = server.db.rows('SELECT * FROM matches WHERE id = ?', m.matchId);
    assert.deepEqual(row, { id: m.matchId, day: today(), session: SESSION, source: 'human-playtest', build: 'w55-check', mode: 'two', status: 'completed', size: JSON.stringify(m).length, record: JSON.stringify(m) });
    agrees();
  });

  await check('preflight, the allowed origins, methods and paths', async () => {
    const p = await send(undefined, { method: 'OPTIONS', origin: FAMILY, type: null });
    assert.equal(p.status, 204);
    assert.equal(p.headers['access-control-allow-origin'], FAMILY);
    assert.equal(p.headers['access-control-allow-methods'], 'POST');
    assert.equal(p.headers['access-control-allow-headers'], 'Content-Type');
    for (const origin of ['https://evil.example', 'null', GAME + '.evil.example', GAME + '/', null]) {
      for (const method of ['POST', 'OPTIONS']) {
        const r = await send(method === 'POST' ? batch([record()]) : undefined, { origin, method });
        assert.equal(r.status, 403, method + ' ' + origin);
        assert.equal(r.json.reason, 'origin');
        assert.equal(r.headers['access-control-allow-origin'], undefined);
      }
    }
    const g = await send(undefined, { method: 'GET' });
    assert.deepEqual([g.status, g.json.reason], [405, 'method']);
    const n = await send(batch([record()]), { pathname: '/v2/matches' });
    assert.deepEqual([n.status, n.json.reason], [404, 'not-found']);
    const o = await send(undefined, { method: 'OPTIONS', pathname: '/v1/other' });
    assert.equal(o.status, 404);
    assert.equal(o.headers['access-control-allow-methods'], undefined);
    assert.equal(count(), 1);
  });

  await check('dev.js alone lets in pages of this computer; the worker does not', async () => {
    const r = await post([record()], SESSION, { origin: 'http://localhost:5173' });
    assert.equal(r.status, 200);
    const direct = await worker.fetch(new Request('http://x/v1/matches', { method: 'POST', headers: { Origin: 'http://localhost:5173' }, body: '{}' }), server.env);
    assert.equal(direct.status, 403);
  });

  await check('bad requests: type, shape, keys, session, batch size, encoding, bytes', async () => {
    const before = count();
    const cases = [
      [batch([record()]), { type: 'text/plain' }, 415, 'bad-type'],
      [batch([record()]), { type: null }, 415, 'bad-type'],
      [batch([record()]), { headers: { 'Content-Encoding': 'gzip' } }, 415, 'bad-type'],
      ['not json', {}, 400, 'bad-request'],
      ['', {}, 400, 'bad-request'],
      ['[1]', {}, 400, 'bad-request'],
      ['null', {}, 400, 'bad-request'],
      [{ ...batch([record()]), extra: 1 }, {}, 400, 'bad-request'],
      ['{"v":1,"session":"' + SESSION + '","matches":[{}],"__proto__":{}}', {}, 400, 'bad-request'],
      [{ v: 2, session: SESSION, matches: [record()] }, {}, 400, 'bad-request'],
      [{ v: '1', session: SESSION, matches: [record()] }, {}, 400, 'bad-request'],
      [batch([record()], 's-' + 'A'.repeat(32)), {}, 400, 'bad-request'],
      [batch([record()], 's-' + 'a'.repeat(31)), {}, 400, 'bad-request'],
      [batch([record()], SESSION + '\n'), {}, 400, 'bad-request'],
      [batch([record()], ['s-' + 'a'.repeat(32)]), {}, 400, 'bad-request'],
      [batch([]), {}, 400, 'bad-request'],
      [batch({ 0: record(), length: 1 }), {}, 400, 'bad-request'],
      [batch([1, 2, 3, 4, 5, 6]), {}, 413, 'too-large'],
      [Buffer.from([0x7b, 0x22, 0xff, 0xfe, 0x22, 0x7d]), {}, 400, 'bad-request'],
    ];
    for (const [body, options, status, reason] of cases) {
      const r = await send(body, options);
      assert.deepEqual([r.status, r.json.reason, r.json.ok], [status, reason, false], String(typeof body === 'string' ? body : JSON.stringify(body)).slice(0, 80));
    }
    assert.equal(count(), before);
  });

  await check('the size of a request is counted as it is read, with or without Content-Length', async () => {
    const fill = (n) => {
      const text = JSON.stringify(batch([record()]));
      return text + ' '.repeat(n - text.length);
    };
    for (const chunked of [false, true]) {
      assert.equal((await send(fill(200000), { chunked })).status, 200);
      const r = await send(fill(200001), { chunked });
      assert.deepEqual([r.status, r.json.reason], [413, 'too-large']);
      assert.equal((await send(fill(900000), { chunked })).status, 413);
    }
    // Bytes, not characters.
    const wide = await send('"' + '€'.repeat(70000) + '"', { chunked: true });
    assert.equal(wide.status, 413);
    // A length that lies low does not help: the body is what is counted.
    const lied = new Request('http://x/v1/matches', { method: 'POST', headers: { Origin: GAME, 'Content-Type': 'application/json', 'Content-Length': '10' }, body: fill(200001) });
    assert.equal((await worker.fetch(lied, server.env)).status, 413);
  });

  await check('a match too large on its own is refused and the rest are stored', async () => {
    const big = large(160000);
    const fine = large(149000);
    assert.deepEqual(input.validateMatch(big), []);
    assert.deepEqual(statuses(await post([fine])), ['stored']);
    const r = await post([big, record()]);
    assert.deepEqual(r.json.results[0], { id: big.matchId, status: 'refused', reason: 'too-large' });
    assert.equal(r.json.results[1].status, 'stored');
  });

  await check('only what people played: source, authority, mode, context, roster', async () => {
    const synthetic = JSON.parse(fixtures.get('golden-goal')[0].text).matches[0];
    const refused = [
      synthetic,
      record((m) => Object.assign(m, { source: 'cpu-sim', authority: 'bench', matchId: 'sim-a', pairing: { scenario: 'a', seed: 1, sides: 'normal', pairKey: 'p' } })),
      record((m) => (m.authority = 'server')),
      record((m) => (m.setup.mode = 'online')),
      record((m) => (m.setup.mode = 'room')),
      record((m) => (m.setup.mode = 'bench')),
      record((m) => Object.assign(m, { authority: 'host' }) && (m.setup.mode = 'room')),
      record((m) => Object.assign(m, { authority: 'host' }) && (m.setup.mode = 'career')),
      record((m) => Object.assign(m, { authority: 'server' }) && (m.setup.mode = 'online')),
      record((m) => (m.context = {})),
      record((m) => (m.setup.sides[1].roster = [])),
    ];
    for (let i = 0; i < refused.length; i += 5) {
      const some = refused.slice(i, i + 5);
      const r = await post(some);
      assert.deepEqual(r.json.results, some.map((m) => ({ id: m.matchId, status: 'refused', reason: 'source' })));
    }
    for (const mode of ['cpu', 'two', 'career', 'friendly']) assert.deepEqual(statuses(await post([record((m) => (m.setup.mode = mode))])), ['stored'], mode);
    for (const [authority, mode] of [['host', 'online'], ['host', 'friendly'], ['server', 'room']]) assert.deepEqual(statuses(await post([record((m) => Object.assign(m, { authority }) && (m.setup.mode = mode))])), ['stored'], mode);
    server.env.SYNTHETIC = '1';
    assert.deepEqual(statuses(await post([synthetic])), ['stored']);
    server.env.SYNTHETIC = '0';
  });

  await check('hostile records are refused without a fault, and nothing of them is kept', async () => {
    const before = count();
    const secret = 'Made Up Person';
    const deep = '['.repeat(90000) + ']'.repeat(90000);
    const text = (m) => JSON.stringify(m);
    const bad = [
      'null',
      '7',
      '"m"',
      '[]',
      '{}',
      deep,
      text(record((m) => (m.playerName = secret))),
      text(record((m) => (m.build = secret))),
      text(record((m) => (m.build = 'é\ud800'))),
      text(record((m) => (m.setup.venue = 'rio\u0000'))),
      text(record((m) => (m.matchId = "m-'; DROP TABLE matches; --"))),
      text(record()).replace('{', '{"__proto__":{"a":1},'),
      text(record()).replace('{', '{"constructor":1,"toString":2,'),
      text(record()).replace('"setup":{', '"setup":{"hasOwnProperty":0,'),
      text(record()).replace('"events":[', '"events":[{"type":"__proto__"},{"type":"constructor"},'),
      text(record((m) => (m.events = Array(5001).fill(0)))),
      text(record((m) => (m.periods = JSON.parse('[' + '{},'.repeat(50) + '{}]')))),
      '{"matchId":' + deep + '}',
      text(record()).replace('"build":"w55-check"', '"build":' + deep),
      text(record()).replace('"t":', '"t":1e400,"x":'),
      '{' + '"k":1,'.repeat(100) + '"' + 'k'.repeat(50000) + '":1}',
    ];
    for (const one of bad) {
      const r = await send('{"v":1,"session":"' + SESSION + '","matches":[' + one + ']}');
      assert.equal(r.status, 200, one.slice(0, 60) + ' → ' + r.text);
      assert.deepEqual([r.json.results[0].status, r.json.results[0].reason], ['refused', 'invalid'], one.slice(0, 60));
      assert.ok(!r.text.includes(secret));
    }
    const wild = await send(deep);
    assert.equal(wild.status, 400);
    assert.equal((await send('{"v":1,"session":"' + SESSION + '","matches":' + deep + '}')).status, 200);
    assert.equal(count(), before);
    assert.equal(server.db.rows("SELECT count(*) AS n FROM sqlite_master WHERE name = 'matches'")[0].n, 1);
  });

  await check('the same match again is a duplicate, even changed, and the first stays', async () => {
    const m = record();
    assert.deepEqual(statuses(await post([m], SESSION)), ['stored']);
    const days = dayRows();
    const changed = { ...m, build: 'w55-other' };
    assert.deepEqual(statuses(await post([changed], OTHER)), ['duplicate']);
    assert.deepEqual(statuses(await post([{ ...m, result: record(interrupted).result }])), ['duplicate']);
    assert.deepEqual(dayRows(), days, 'a duplicate counts for nothing');
    const [row] = server.db.rows('SELECT session, build FROM matches WHERE id = ?', m.matchId);
    assert.deepEqual(row, { session: SESSION, build: 'w55-check' });
  });

  await check('an interrupted match is replaced by its whole, keeping its day and session', async () => {
    const half = record(interrupted);
    assert.deepEqual(statuses(await post([half], SESSION)), ['stored']);
    const first = today();
    now += 3 * DAY_MS;
    assert.deepEqual(statuses(await post([half], OTHER)), ['duplicate'], 'interrupted again');
    const whole = large(20000);
    whole.matchId = half.matchId;
    assert.deepEqual(statuses(await post([whole], OTHER)), ['replaced']);
    const [row] = server.db.rows('SELECT day, session, status, size, record FROM matches WHERE id = ?', half.matchId);
    assert.deepEqual([row.day, row.session, row.status, row.size], [first, SESSION, 'completed', JSON.stringify(whole).length]);
    assert.equal(row.record, JSON.stringify(whole));
    agrees();
    assert.deepEqual(statuses(await post([half], OTHER)), ['duplicate'], 'never back to interrupted');
    assert.deepEqual(statuses(await post([whole], OTHER)), ['duplicate']);
    now -= 3 * DAY_MS;
  });

  await check('twice in one batch is stored once, and one batch can store and then replace', async () => {
    const a = record();
    assert.deepEqual(statuses(await post([a, a])), ['stored', 'duplicate']);
    const half = record(interrupted);
    const whole = record((m) => (m.matchId = half.matchId));
    assert.deepEqual(statuses(await post([half, whole, half])), ['stored', 'replaced', 'duplicate']);
    agrees();
  });

  await check('the same match arriving many times at once is stored once', async () => {
    const m = record();
    const before = count();
    const all = await Promise.all(Array.from({ length: 20 }, () => post([m])));
    const seen = all.map((r) => statuses(r)[0]).sort();
    assert.deepEqual(seen, [...Array(19).fill('duplicate'), 'stored']);
    assert.equal(count(), before + 1);
    const half = record(interrupted);
    await post([half]);
    const whole = record((x) => (x.matchId = half.matchId));
    const two = await Promise.all(Array.from({ length: 10 }, () => post([whole])));
    assert.equal(two.filter((r) => statuses(r)[0] === 'replaced').length, 1);
    agrees();
  });

  await check('DAILY_MATCHES: full until the next UTC midnight, duplicates still answered', async () => {
    wipe();
    now = at('2026-12-27', 23);
    server.env.DAILY_MATCHES = '3';
    const two = [record(), record()];
    assert.deepEqual(statuses(await post(two)), ['stored', 'stored']);
    const r = await post([record(), record(), record()]);
    assert.deepEqual([r.status, r.json.reason, r.headers['retry-after']], [429, 'full', '3600']);
    assert.equal(r.headers['access-control-expose-headers'], 'Retry-After');
    assert.equal(count(), 3, 'what fitted is kept');
    assert.deepEqual(statuses(await post(two)), ['duplicate', 'duplicate']);
    assert.equal((await post([record()])).status, 429);
    agrees();
    now = at('2026-12-28', 0);
    assert.deepEqual(statuses(await post([record()])), ['stored']);
    const many = await Promise.all(Array.from({ length: 12 }, () => post([record()])));
    assert.equal(many.filter((x) => x.status === 200).length, 2, 'the limit holds when they arrive together');
    assert.equal(count(), 6);
    server.env.DAILY_MATCHES = '500';
  });

  await check('DAILY_BYTES holds, for new matches and for the growth of a replaced one', async () => {
    wipe();
    now = at('2026-12-27');
    const one = JSON.stringify(record()).length;
    server.env.DAILY_BYTES = String(one * 2 + 100);
    const half = record(interrupted);
    assert.deepEqual(statuses(await post([half, record()])), ['stored', 'stored']);
    const r = await post([record()]);
    assert.deepEqual([r.status, r.json.reason], [429, 'full']);
    assert.ok(Number(r.headers['retry-after']) === 43200);
    const huge = large(20000);
    huge.matchId = half.matchId;
    assert.deepEqual(statuses(await post([huge])), ['duplicate'], 'no room to grow into: the first stays');
    assert.equal(server.db.rows('SELECT status FROM matches WHERE id = ?', half.matchId)[0].status, 'interrupted');
    const same = record((m) => (m.matchId = half.matchId));
    assert.deepEqual(statuses(await post([same])), ['replaced']);
    agrees();
    assert.ok(dayRows()[0].bytes <= one * 2 + 100);
    server.env.DAILY_BYTES = '4000000';
  });

  await check('ACCEPT not "1" answers 410 to senders; reading still works', async () => {
    for (const v of ['0', '', 'true', undefined]) {
      server.env.ACCEPT = v;
      const r = await post([record()]);
      assert.deepEqual([r.status, r.json.reason, r.headers['access-control-allow-origin']], [410, 'closed', GAME]);
    }
    const s = await get('/v1/admin/summary?from=2026-12-01&to=2026-12-31');
    assert.deepEqual([s.status, s.json.accepting], [200, false]);
    server.env.ACCEPT = '1';
  });

  await check('rate limits: 429 slow-down; the key is the address, or half of an IPv6 one', async () => {
    const keys = [];
    const spy = { limit: async ({ key }) => (keys.push(key), { success: true }) };
    const ask = (ip, env) => worker.fetch(new Request('http://x/v1/matches', { method: 'POST', headers: { Origin: GAME, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip }, body: JSON.stringify(batch([record()])) }), env);
    for (const ip of ['203.0.113.77', '2001:DB8:aa:0bb:1:2:3:4', '2001:db8::5']) assert.equal((await ask(ip, { ...server.env, SEND_LIMIT: spy })).status, 200);
    assert.deepEqual(keys, ['203.0.113.77', '2001:db8:aa:bb', '2001:db8:0:0']);
    const real = server.env.SEND_LIMIT;
    server.env.SEND_LIMIT = { max: 2, seen: 0, async limit() { return { success: ++this.seen <= this.max }; } };
    await post([record()]);
    await post([record()]);
    const r = await post([record()]);
    assert.deepEqual([r.status, r.json.reason, r.headers['retry-after']], [429, 'slow-down', '60']);
    server.env.SEND_LIMIT = real;
  });

  await check('without the rate limiter nothing is received or read, unless NO_LIMIT says so', async () => {
    const { SEND_LIMIT, ADMIN_LIMIT } = server.env;
    server.env.SEND_LIMIT = server.env.ADMIN_LIMIT = undefined;
    assert.deepEqual([(await post([record()])).status, (await get('/v1/admin/summary?from=2026-12-01&to=2026-12-31')).status], [503, 503]);
    server.env.NO_LIMIT = '1';
    assert.equal((await post([record()])).status, 200);
    delete server.env.NO_LIMIT;
    Object.assign(server.env, { SEND_LIMIT, ADMIN_LIMIT });
  });

  await check('the modes dev.js offers for browser checks', async () => {
    for (const [mode, status, reason] of [['broken', 503, 'unavailable'], ['closed', 410, 'closed'], ['slow-down', 429, 'slow-down'], ['full', 429, 'full']]) {
      server.setMode(mode);
      const r = await post([record()]);
      assert.deepEqual([r.status, r.json.reason], [status, reason], mode);
    }
    server.setMode('down');
    await assert.rejects(post([record()]));
    server.setMode('ok');
    assert.equal((await post([record()])).status, 200);
  });

  await check('a fault inside answers 500 and says nothing of it', async () => {
    const { DB } = server.env;
    server.env.DB = { prepare: DB.prepare, batch: async () => { throw new Error('secret detail ' + server.token); } };
    const r = await post([record()]);
    assert.deepEqual([r.status, r.json], [500, { ok: false, reason: 'unavailable' }]);
    server.env.DB = DB;
  });

  const range = 'from=2026-01-01&to=2027-12-31';

  await check('reading needs the token, takes no page, and sends no CORS header', async () => {
    const paths = ['/v1/admin/matches?' + range, '/v1/admin/summary?' + range];
    for (const p of paths) {
      assert.equal((await get(p)).status, 200);
      for (const token of ['', 'wrong', server.token.slice(0, -1), server.token + 'x', server.token.toUpperCase()]) {
        const r = await get(p, { token });
        assert.deepEqual([r.status, r.json], [401, { ok: false, reason: 'token' }]);
      }
      const none = await send(undefined, { method: 'GET', origin: null, type: null, pathname: p });
      assert.equal(none.status, 401);
      for (const origin of [GAME, 'null', 'http://localhost:8986']) {
        const r = await get(p, { headers: { Origin: origin } });
        assert.deepEqual([r.status, r.json.reason], [403, 'origin']);
        assert.equal(r.headers['access-control-allow-origin'], undefined);
      }
      const pre = await send(undefined, { method: 'OPTIONS', origin: GAME, type: null, pathname: p });
      assert.equal(pre.status, 403);
      assert.equal(pre.headers['access-control-allow-origin'], undefined);
      for (const method of ['POST', 'DELETE', 'PUT', 'HEAD', 'OPTIONS']) {
        const r = await send(undefined, { method, origin: null, type: null, pathname: p, headers: { Authorization: 'Bearer ' + server.token } });
        assert.equal(r.status, 405, method);
        assert.equal(r.headers['access-control-allow-origin'], undefined);
      }
    }
    assert.equal((await get('/v1/admin/other?' + range)).status, 404);
    const good = server.env.ADMIN_TOKEN;
    for (const short of [undefined, '', 'x'.repeat(31)]) {
      server.env.ADMIN_TOKEN = short;
      const r = await get(paths[0], { token: short || '' });
      assert.deepEqual([r.status, r.json.reason], [503, 'unavailable']);
    }
    server.env.ADMIN_TOKEN = good;
    const real = server.env.ADMIN_LIMIT;
    server.env.ADMIN_LIMIT = { limit: async () => ({ success: false }) };
    const slow = await get(paths[0], { token: 'guess' });
    assert.deepEqual([slow.status, slow.json.reason, slow.headers['retry-after']], [429, 'slow-down', '60']);
    server.env.ADMIN_LIMIT = real;
  });

  await check('the query is checked strictly', async () => {
    const bad = [
      '', 'from=2026-12-01', 'to=2026-12-01', 'from=2026-12-02&to=2026-12-01', 'from=2026-02-30&to=2026-12-01', 'from=2026-1-1&to=2026-12-01',
      'from=2026-12-01&to=2026-12-31x', range + '&from=2026-01-01', range + '&extra=1', range + '&limit=0', range + '&limit=101', range + '&limit=1e1',
      range + '&limit=-1', range + '&source=human', range + '&build=a%20b', range + '&mode=x', range + "&status=completed'--", range + '&after=x',
      range + '&after=2026-12-01', range + '&after=2026-12-01_nope', range + '&after=2026-13-01_' + newId(), range + '&after=2026-12-01_' + newId() + '_x',
    ];
    for (const q of bad) {
      const r = await get('/v1/admin/matches?' + q);
      assert.deepEqual([r.status, r.json.reason], [400, 'bad-request'], q);
    }
    assert.equal((await get('/v1/admin/summary?' + range + '&limit=5')).status, 400);
    const empty = await get('/v1/admin/matches?' + range + '&source=&build=&mode=&status=&limit=100&after=');
    assert.equal(empty.status, 200, 'an empty optional value is no value');
  });

  await check('pages run across days in order, without a gap or a repeat, filtered too', async () => {
    wipe();
    const made = [];
    for (let d = 0; d < 5; d++) {
      now = at('2026-12-2' + d);
      for (let i = 0; i < 9; i += 3) {
        const some = [0, 1, 2].map((k) => record((m) => {
          m.build = (i + k) % 2 ? 'w55-odd' : 'w55-even';
          m.setup.mode = k ? 'two' : 'cpu';
        }));
        made.push(...some.map((m) => ({ day: today(), session: d % 2 ? OTHER : SESSION, match: m })));
        assert.equal((await post(some, d % 2 ? OTHER : SESSION)).status, 200);
      }
    }
    const arrived = made.map((x) => x.match.matchId);
    const key = (x) => x.day + ' ' + x.match.matchId;
    made.sort((a, b) => (key(a) < key(b) ? -1 : 1));
    const all = async (q) => {
      const got = [];
      let after = '';
      for (let n = 0; n < 100; n++) {
        const r = await get('/v1/admin/matches?' + q + '&after=' + after);
        assert.equal(r.status, 200);
        assert.deepEqual(Object.keys(r.json), ['ok', 'matches', 'next']);
        got.push(...r.json.matches);
        if (r.json.next === null) {
          // n is checked by itself below: it says only which came earlier.
          for (const x of got) assert.ok(Number.isSafeInteger(x.n) && x.n > 0);
          return Object.assign(got.map(({ n, ...x }) => x), { order: got.slice().sort((a, b) => a.n - b.n).map((x) => x.match.matchId) });
        }
        after = r.json.next;
      }
      throw new Error('no end');
    };
    for (const limit of [1, 4, 45, 100]) {
      const got = await all(range + '&limit=' + limit);
      assert.deepEqual([...got], made, 'limit ' + limit);
      assert.deepEqual(got.order, arrived, 'n gives the order they arrived in');
    }
    assert.deepEqual([...(await all('from=2026-12-21&to=2026-12-22&limit=4'))], made.filter((x) => x.day === '2026-12-21' || x.day === '2026-12-22'));
    assert.deepEqual([...(await all(range + '&build=w55-odd&mode=two&status=completed&source=human-playtest&limit=3'))], made.filter((x) => x.match.build === 'w55-odd' && x.match.setup.mode === 'two'));
    assert.deepEqual([...(await all('from=2020-01-01&to=2020-01-02&limit=4'))], []);

    const s = await get('/v1/admin/summary?from=2026-12-21&to=2026-12-23');
    assert.deepEqual(s.json, {
      ok: true,
      total: 27,
      sessions: 2,
      days: ['21', '22', '23'].map((d) => ({ day: '2026-12-' + d, matches: 9, sessions: 1 })),
      builds: [{ build: 'w55-even', matches: 15 }, { build: 'w55-odd', matches: 12 }],
      modes: [{ mode: 'cpu', matches: 9 }, { mode: 'two', matches: 18 }],
      statuses: [{ status: 'completed', matches: 27 }],
      sources: [{ source: 'human-playtest', matches: 27 }],
      retainDays: 90,
      accepting: true,
    });
    const plan = server.db.rows('EXPLAIN QUERY PLAN SELECT day, id FROM matches WHERE day BETWEEN ? AND ? AND (day, id) > (?, ?) ORDER BY day, id LIMIT 5', 'a', 'b', 'c', 'd');
    assert.match(plan.map((r) => r.detail).join(), /matches_by_day/);
    assert.ok(!plan.some((r) => /TEMP B-TREE/.test(r.detail)), 'no sorting');
  });

  await check('an answer stays under 1,000,000 bytes and goes on in the next', async () => {
    wipe();
    now = at('2026-12-27');
    for (let i = 0; i < 12; i++) assert.equal((await post([large(149900)])).status, 200);
    let after = '';
    let total = 0;
    let pages = 0;
    do {
      const r = await get('/v1/admin/matches?' + range + '&after=' + after);
      assert.ok(Buffer.byteLength(r.text) < 1000000, String(r.text.length));
      total += r.json.matches.length;
      pages++;
      after = r.json.next;
    } while (after && pages < 20);
    assert.deepEqual([total, pages], [12, 2]);
  });

  await check('retention: the daily run deletes what is past RETAIN_DAYS, and only that', async () => {
    wipe();
    const days = ['2026-09-01', '2026-09-27', '2026-09-28', '2026-10-30', '2026-12-27'];
    for (const d of days) {
      now = at(d);
      assert.equal((await post([record()])).status, 200);
    }
    const left = () => server.db.rows('SELECT day FROM matches ORDER BY day').map((r) => r.day);
    now = at('2026-12-27', 3);
    await worker.scheduled({ scheduledTime: now }, server.env);
    assert.deepEqual(left(), ['2026-09-28', '2026-10-30', '2026-12-27']); // 90 days before is 28 September
    assert.deepEqual(dayRows().map((r) => r.day), left());
    await server.purge();
    assert.equal(left().length, 3, 'again changes nothing');
    for (const wrong of ['0', '', '-1', '1.5', 'ninety', undefined, '999999']) {
      await worker.scheduled({ scheduledTime: now }, { ...server.env, RETAIN_DAYS: wrong });
      assert.equal(left().length, 3, 'RETAIN_DAYS ' + wrong + ' falls back to 90');
    }
    server.env.RETAIN_DAYS = '30';
    await server.purge();
    assert.deepEqual(left(), ['2026-12-27']);
    server.env.RETAIN_DAYS = '90';
  });

  await check('retention goes in steps, and takes a heavy backlog in one run', async () => {
    wipe();
    const add = server.db.prepare("INSERT INTO matches (id, day, session, source, build, mode, status, size, record) VALUES (?, '2026-01-01', 's', 's', 'b', 'm', 's', 1, '{}')");
    await server.db.batch(Array.from({ length: 1234 }, () => add.bind(newId())));
    let deletes = 0;
    const DB = { prepare: (sql) => ((deletes += /DELETE FROM matches/.test(sql) ? 1 : 0), server.db.prepare(sql)) };
    await worker.scheduled({ scheduledTime: at('2026-12-27') }, { ...server.env, DB });
    assert.equal(count(), 0);
    assert.equal(deletes, 4, 'three steps of 500 and one that finds nothing');
    assert.deepEqual(dayRows(), []);
  });

  await check('no address is in any answer, table or log, and no log was written', async () => {
    wipe();
    const marks = ['203.0.113.99', '2001:db8:beef:cafe', '2001:db8:beef:cafe:1:2:3:4'];
    for (const ip of marks) {
      const req = new Request('http://x/v1/matches', { method: 'POST', headers: { Origin: GAME, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, 'User-Agent': 'MarkedBrowser/1' }, body: JSON.stringify(batch([record()])) });
      const r = await worker.fetch(req, server.env);
      assert.equal(r.status, 200);
      answers.push((await r.text()) + JSON.stringify([...r.headers]));
    }
    const tables = server.db.rows("SELECT name FROM sqlite_master WHERE type = 'table'").map((t) => JSON.stringify(server.db.rows('SELECT * FROM "' + t.name + '"')));
    for (const hay of [tables.join(), answers.join(), said.join()]) for (const mark of [...marks, '127.0.0.1', 'MarkedBrowser']) assert.ok(!hay.includes(mark), mark);
    assert.deepEqual(said, []);
    assert.ok(!/console\./.test(read('worker.mjs')), 'worker.mjs never writes to a log');
  });

  await check('wrangler.toml, the schema and the worker agree', async () => {
    const toml = read('wrangler.toml').replace(/^\s*#.*$/gm, '').replace(/\s+#[^"\n]*$/gm, '');
    const code = read('worker.mjs');
    const vars = [...toml.split('[vars]')[1].split('[[')[0].matchAll(/^(\w+)\s*=/gm)].map((m) => m[1]).sort();
    const bindings = ['DB', 'SEND_LIMIT', 'ADMIN_LIMIT'];
    assert.deepEqual(vars, ['ACCEPT', 'ALLOWED_ORIGINS', 'DAILY_BYTES', 'DAILY_MATCHES', 'RETAIN_DAYS']);
    const used = [...new Set([...code.matchAll(/env\.([A-Z][A-Z_]+)/g)].map((m) => m[1]))].sort();
    // The secret, the address kept out of the repository, and three that only a computer running it for tests can set.
    assert.deepEqual(used, [...vars, ...bindings, 'ADMIN_TOKEN', 'FAMILY_ORIGIN', 'CLOCK', 'NO_LIMIT', 'SYNTHETIC'].sort());
    assert.match(toml, /binding = "DB"/);
    for (const n of bindings.slice(1)) assert.match(toml, new RegExp('name = "' + n + '"'));
    assert.equal((toml.match(/namespace_id = "\d+"/g) || []).length, 2);
    for (const m of toml.matchAll(/simple = \{ limit = (\d+), period = (\d+) \}/g)) assert.ok(['10', '60'].includes(m[2]));
    assert.match(toml, /ALLOWED_ORIGINS = "https:\/\/jgadelugo\.github\.io"/);
    for (const f of [toml, code]) assert.doesNotMatch(f, /fly\.dev/); // this repository is public
    for (const [k, v] of [['ACCEPT', '1'], ['RETAIN_DAYS', '90'], ['DAILY_MATCHES', '500'], ['DAILY_BYTES', '4000000']]) assert.match(toml, new RegExp(k + ' = "' + v + '"'));
    // The placeholder as shipped, or the id the owner's `d1 create` printed. An id is not a secret.
    assert.match(toml, /database_id = "(FILL-IN-YOUR-DATABASE-ID|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})"/);
    assert.match(toml, /workers_dev = true/);
    assert.match(toml, /preview_urls = false/);
    assert.match(toml, /\[observability\]\s+enabled = false/);
    assert.match(toml, /crons = \["[^"]+"\]/);
    assert.deepEqual(worker.LIMITS.batch + ' ' + worker.LIMITS.body + ' ' + worker.LIMITS.match, '5 200000 150000');
    const columns = server.db.rows('PRAGMA table_info(matches)').map((c) => c.name);
    assert.deepEqual(columns, ['id', 'day', 'session', 'source', 'build', 'mode', 'status', 'size', 'record']);
    assert.match(code, /INSERT INTO matches \(id, day, session, source, build, mode, status, size, record\)/);
    assert.equal(server.db.rows("SELECT count(*) AS n FROM sqlite_master WHERE type = 'index' AND tbl_name = 'matches'")[0].n, 2);
  });

  await check('nothing secret is in the folder', async () => {
    assert.match(read('.gitignore'), /^\.dev\.vars$/m);
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === '.wrangler' || e.name === '.dev.vars' ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    for (const file of walk(__dirname)) {
      const text = fs.readFileSync(file, 'utf8').replace(/^database_id = .*$/m, ''); // checked above
      const name = path.basename(file);
      assert.ok(!/ADMIN_TOKEN\s*=\s*["']?[A-Za-z0-9+/_-]{16,}/.test(text), name + ' sets a token');
      assert.ok(!/(^|[^A-Za-z0-9/._-])(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[a-z])[A-Za-z0-9_-]{32,}(?![A-Za-z0-9/._-])/.test(text), name + ' holds something that looks like a key');
    }
  });

  await check('--seed gives made-up matches over several days, sessions and builds', async () => {
    const s = await serve(0, { seed: true });
    const [t] = s.db.rows("SELECT count(*) AS n, count(DISTINCT day) AS days, count(DISTINCT session) AS sessions, count(DISTINCT build) AS builds, sum(source <> 'synthetic') AS other FROM matches");
    assert.ok(t.n > 40 && t.days >= 5 && t.sessions >= 8 && t.builds >= 3 && t.other === 0, JSON.stringify(t));
    await s.stop();
  });

  await check('CPU time of the largest requests', async () => {
    // The worker's own work: the database is a stand-in that only answers, as D1's time is not the worker's.
    const DB = { prepare: () => ({ bind() { return this; } }), batch: async (l) => l.map(() => ({ results: [] })) };
    const env = { ...server.env, DB, SEND_LIMIT: null, NO_LIMIT: '1' };
    const five = [1, 2, 3, 4, 5].map(() => large(39900));
    const one = [large(149900), large(49500)];
    // Not valid, and as much to look through as fits: every event is wrong in several places.
    const junk = [1, 2, 3, 4, 5].map(() => record((m) => (m.events = Array.from({ length: 4900 }, () => ({ x: 0 })))));
    const measure = async (name, matches) => {
      const body = JSON.stringify(batch(matches));
      assert.ok(body.length <= 200000 && body.length > 40000, name + ' ' + body.length);
      const run = async () => {
        const req = new Request('http://x/v1/matches', { method: 'POST', headers: { Origin: GAME, 'Content-Type': 'application/json' }, body });
        const t = process.hrtime.bigint();
        const res = await worker.fetch(req, env);
        const ms = Number(process.hrtime.bigint() - t) / 1e6;
        assert.ok(res.status === 200 || res.status === 429, String(res.status));
        return ms;
      };
      // Once in a new process, with nothing yet compiled for speed.
      const cold = require('child_process').execFileSync(process.execPath, [__filename, '--cold'], { input: body, encoding: 'utf8' }).trim();
      const times = [];
      for (let i = 0; i < 60; i++) times.push(await run());
      times.sort((a, b) => a - b);
      const u = process.cpuUsage();
      for (let i = 0; i < 60; i++) await run();
      const used = process.cpuUsage(u);
      const cpu = (used.user + used.system) / 1000 / 60;
      out('        ' + name + ', ' + body.length + ' bytes: in a new process ' + cold + ' ms; warm median ' + times[30].toFixed(1) + ' ms, slowest of 60 ' + times[59].toFixed(1) + ' ms, process CPU ' + cpu.toFixed(1) + ' ms (budget 10)');
      assert.ok(times[30] < 10, 'median over 10 ms');
    };
    await measure('5 valid matches', five);
    await measure('a 150 KB match and another', one);
    await measure('5 matches of nothing but faults', junk);
  });

  await server.stop();
  out((failed ? failed + ' FAILED' : 'All passed') + ' in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(failed ? 1 : 0);
}
(process.argv[2] === '--cold' ? cold() : main()).catch((e) => {
  out('  FAIL  ' + (e && e.stack));
  process.exit(1);
});
