// Fight Soccer — the match statistics server, a Cloudflare Worker with a D1 database.
// The game sends records of finished matches; the owner reads them with a token.
// tools/wave5/share.md pins the wire. README.md says how to run it and put it online:
//   node playdata-server/dev.js      on this computer, no account
//   node playdata-server/check.js    the checks
//
// It keeps the record, the day and a random session number. It keeps no address and
// no time of day, and writes nothing to any log.
import '../tools/wave5/contract.js';
import '../tools/wave5/input/input.js';

const { contract: C, input: Input } = globalThis.W5;

const LIMITS = {
  batch: 5, // matches a request
  body: 200000, // bytes a request
  match: 150000, // bytes a match
  page: 100, // matches an answer
  answer: 999000, // bytes of records and their wrappers in one answer, so it stays under 1,000,000
};
const DEFAULTS = {
  ALLOWED_ORIGINS: 'https://jgadelugo.github.io',
  RETAIN_DAYS: 90,
  DAILY_MATCHES: 500,
  DAILY_BYTES: 4000000,
};
// What people play, by who ran the match: their own device, the host of two, or the family server.
const PLAYED = { local: ['cpu', 'two', 'career', 'friendly'], host: ['online', 'friendly'], server: ['room'] };
const SESSION = /^s-[0-9a-f]{32}$/;
const DAY_MS = 86400000;
const WAIT = 60; // seconds, the rate limiter's period
const PURGE_ROWS = 500; // a step
const PURGE_STEPS = 20; // the free plan allows 50 queries a run; 10,000 matches a day is far over the daily limit

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const encoder = new TextEncoder();
const bytes = (s) => encoder.encode(s).length;
const number = (v, d) => (/^\d{1,12}$/.test(String(v)) ? Number(v) : d);
// Only the checks and dev.js can give a function: a variable set in Cloudflare is text.
const clock = (env) => (typeof env.CLOCK === 'function' ? env.CLOCK() : Date.now());
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
// A wrong value must never mean "delete everything".
const retainDays = (env) => {
  const n = number(env.RETAIN_DAYS, 0);
  return n >= 1 && n <= 3650 ? n : DEFAULTS.RETAIN_DAYS;
};

// ---- answers ----

const BASE = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const reply = (status, body, headers) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { ...BASE, ...headers } });
const no = (status, reason, headers) => reply(status, { ok: false, reason }, headers);
const later = (reason, seconds, headers) => no(429, reason, { ...headers, 'Retry-After': String(seconds) });

// ---- who is asking ----

// One home's IPv6 addresses share their first half.
const home = (ip) => {
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.toLowerCase().split('::').map((s) => (s ? s.split(':') : []));
  if (b) while (a.length + b.length < 8) a.push('0'); // :: stands for a run of zeros
  return a.concat(b || []).slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
};

// null to go on, otherwise the answer. The address goes to the limiter and nowhere else.
async function limit(req, env, binding, headers) {
  if (!binding) return env.NO_LIMIT === '1' ? null : no(503, 'unavailable', headers); // NO_LIMIT: on your own computer only
  const { success } = await binding.limit({ key: home(req.headers.get('CF-Connecting-IP') || 'unknown') });
  return success ? null : later('slow-down', WAIT, headers);
}

// ---- receiving ----

// The body as text, counted as it is read: Content-Length may be missing or wrong.
async function readBody(req) {
  if (Number(req.headers.get('Content-Length')) > LIMITS.body) return { status: 413 };
  if (!req.body) return { text: '' };
  const reader = req.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > LIMITS.body) {
      reader.cancel().catch(() => {});
      return { status: 413 };
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(all) };
  } catch (e) {
    return { status: 400 };
  }
}

// One match of a batch: what to store, or why not.
function judge(record, env) {
  try {
    const errors = Input.validateMatch(record);
    if (errors.length) return { id: errors[0].matchId, reason: 'invalid' };
    const id = record.matchId;
    const made = env.SYNTHETIC === '1' && record.source === 'synthetic';
    const played = record.source === 'human-playtest' && has(PLAYED, record.authority) && PLAYED[record.authority].includes(record.setup.mode);
    // A context or a roster can tell of a career, so neither is taken.
    if (!(made || played) || has(record, 'context') || record.setup.sides.some((s) => has(s, 'roster'))) return { id, reason: 'source' };
    const text = JSON.stringify(record);
    const size = bytes(text);
    if (size > LIMITS.match) return { id, reason: 'too-large' };
    return { id, text, size, source: record.source, build: record.build, mode: record.setup.mode, status: record.result.status };
  } catch (e) {
    return { id: null, reason: 'invalid' };
  }
}

// Writes the matches in one transaction, so that the same match arriving twice at once
// is stored once and the day's limits cannot be passed together.
async function store(env, session, day, matches) {
  const maxMatches = number(env.DAILY_MATCHES, DEFAULTS.DAILY_MATCHES);
  const maxBytes = number(env.DAILY_BYTES, DEFAULTS.DAILY_BYTES);
  const statements = [];
  for (const m of matches) {
    // A page that was only asleep sends the whole of a match it had called interrupted.
    // The day and session stay, and the day it was first received still has to have room.
    if (m.status !== 'interrupted') {
      m.replace = statements.length;
      statements.push(
        env.DB.prepare(
          `UPDATE matches SET source = ?, build = ?, mode = ?, status = ?, size = ?, record = ?
           WHERE id = ? AND status = 'interrupted'
             AND (size >= ? OR (SELECT bytes FROM days WHERE days.day = matches.day) - size + ? <= ?)
           RETURNING id`
        ).bind(m.source, m.build, m.mode, m.status, m.size, m.text, m.id, m.size, m.size, maxBytes)
      );
    }
    m.insert = statements.length;
    statements.push(
      env.DB.prepare(
        `INSERT INTO matches (id, day, session, source, build, mode, status, size, record)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE coalesce((SELECT matches FROM days WHERE day = ?), 0) < ?
           AND coalesce((SELECT bytes FROM days WHERE day = ?), 0) + ? <= ?
         ON CONFLICT (id) DO NOTHING
         RETURNING id`
      ).bind(m.id, day, session, m.source, m.build, m.mode, m.status, m.size, m.text, day, maxMatches, day, m.size, maxBytes)
    );
    m.there = statements.length;
    statements.push(env.DB.prepare('SELECT 1 AS there FROM matches WHERE id = ?').bind(m.id));
  }
  const out = await env.DB.batch(statements);
  const did = (i) => i !== undefined && out[i].results.length > 0;
  for (const m of matches) m.outcome = did(m.replace) ? 'replaced' : did(m.insert) ? 'stored' : did(m.there) ? 'duplicate' : 'full';
}

async function receive(req, env, headers) {
  if (env.ACCEPT !== '1') return no(410, 'closed', headers);
  const slow = await limit(req, env, env.SEND_LIMIT, headers);
  if (slow) return slow;
  const type = (req.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  const encoding = (req.headers.get('Content-Encoding') || 'identity').toLowerCase();
  if (type !== 'application/json' || encoding !== 'identity') return no(415, 'bad-type', headers);

  const body = await readBody(req);
  if (body.status) return no(body.status, body.status === 413 ? 'too-large' : 'bad-request', headers);
  let data;
  try {
    data = JSON.parse(body.text);
  } catch (e) {
    return no(400, 'bad-request', headers);
  }
  const shaped =
    isObject(data) &&
    Object.keys(data).every((k) => k === 'v' || k === 'session' || k === 'matches') &&
    data.v === 1 &&
    typeof data.session === 'string' &&
    SESSION.test(data.session) &&
    Array.isArray(data.matches) &&
    data.matches.length > 0;
  if (!shaped) return no(400, 'bad-request', headers);
  if (data.matches.length > LIMITS.batch) return no(413, 'too-large', headers);
  if (!env.DB) return no(503, 'unavailable', headers);

  const judged = data.matches.map((record) => judge(record, env));
  const good = judged.filter((m) => !m.reason);
  const now = clock(env);
  if (good.length) await store(env, data.session, dayOf(now), good);
  // What did fit is stored and will answer 'duplicate' when the batch comes again.
  if (good.some((m) => m.outcome === 'full')) {
    const midnight = Math.floor(now / DAY_MS) * DAY_MS + DAY_MS;
    return later('full', Math.max(1, Math.ceil((midnight - now) / 1000)), headers);
  }
  const results = judged.map((m) => (m.reason ? { id: m.id, status: 'refused', reason: m.reason } : { id: m.id, status: m.outcome }));
  return reply(200, { ok: true, results }, headers);
}

// ---- reading ----

// Compares digests, every byte of them, so the time taken says nothing about the token.
async function same(a, b) {
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(s)))));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) && dayOf(Date.parse(v + 'T00:00:00Z')) === v;

// The query, or null when anything in it is wrong. A misspelt filter must not read as no filter.
function query(params, optional) {
  const q = {};
  for (const [k, v] of params) {
    if ((k !== 'from' && k !== 'to' && !optional.includes(k)) || has(q, k)) return null;
    q[k] = v;
  }
  for (const k of Object.keys(q)) if (q[k] === '' && optional.includes(k)) delete q[k];
  if (!has(q, 'from') || !has(q, 'to') || !isDay(q.from) || !isDay(q.to) || q.from > q.to) return null;
  if (has(q, 'source') && !C.SOURCES.includes(q.source)) return null;
  if (has(q, 'build') && !C.CODE.test(q.build)) return null;
  if (has(q, 'mode') && !C.MODES.includes(q.mode)) return null;
  if (has(q, 'status') && !C.STATUSES.includes(q.status)) return null;
  if (has(q, 'limit') && !(/^[1-9]\d{0,2}$/.test(q.limit) && Number(q.limit) <= LIMITS.page)) return null;
  if (has(q, 'after')) {
    const [day, id, more] = q.after.split('_');
    if (more !== undefined || !isDay(day) || !id || !Object.values(C.MATCH_ID).some((re) => re.test(id))) return null;
    q.cursor = [day, id];
  }
  return q;
}

// A page of matches, in the order of day and then id. The records go out as the text
// that is stored: parsing a hundred of them would not fit in the CPU time.
async function list(env, q) {
  const where = ['day BETWEEN ? AND ?'];
  const args = [q.from, q.to];
  // Only these column names ever reach the SQL; what was asked for is bound.
  for (const k of ['source', 'build', 'mode', 'status']) {
    if (has(q, k)) {
      where.push(k + ' = ?');
      args.push(q[k]);
    }
  }
  if (q.cursor) {
    where.push('(day, id) > (?, ?)');
    args.push(...q.cursor);
  }
  const select = (columns, n) =>
    env.DB.prepare(`SELECT ${columns} FROM matches WHERE ${where.join(' AND ')} ORDER BY day, id LIMIT ?`)
      .bind(...args, n)
      .all();

  const most = q.limit ? Number(q.limit) : LIMITS.page;
  // Sizes first, so that no more records are fetched than one answer can carry.
  const sizes = (await select('size', most)).results;
  let fits = 0;
  let total = 0;
  for (const r of sizes) {
    total += r.size + 100;
    if (total > LIMITS.answer && fits) break;
    fits++;
  }
  // One more than will be sent, to know whether there is a next page.
  const rows = fits ? (await select('rowid AS n, day, id, session, size, record', fits + 1)).results : [];
  const out = [];
  let sent = 0;
  let last = null;
  for (const r of rows) {
    // Checked again: a match may have been replaced by a longer one since its size was read.
    if (out.length >= most || (out.length && sent + r.size + 100 > LIMITS.answer)) break;
    sent += r.size + 100;
    out.push(`{"n":${Number(r.n)},"day":${JSON.stringify(r.day)},"session":${JSON.stringify(r.session)},"match":${r.record}}`);
    last = r;
  }
  const next = last && rows.length > out.length ? last.day + '_' + last.id : null;
  return reply(200, `{"ok":true,"matches":[${out.join(',')}],"next":${JSON.stringify(next)}}`);
}

async function summary(env, q) {
  const from = 'FROM matches WHERE day BETWEEN ? AND ?';
  const by = (column) => `SELECT ${column}, count(*) AS matches ${from} GROUP BY ${column} ORDER BY ${column}`;
  const [all, days, builds, modes, statuses, sources] = await env.DB.batch(
    [
      `SELECT count(*) AS total, count(DISTINCT session) AS sessions ${from}`,
      `SELECT day, count(*) AS matches, count(DISTINCT session) AS sessions ${from} GROUP BY day ORDER BY day`,
      by('build'),
      by('mode'),
      by('status'),
      by('source'),
    ].map((sql) => env.DB.prepare(sql).bind(q.from, q.to))
  );
  return reply(200, {
    ok: true,
    total: all.results[0].total,
    sessions: all.results[0].sessions,
    days: days.results,
    builds: builds.results,
    modes: modes.results,
    statuses: statuses.results,
    sources: sources.results,
    retainDays: retainDays(env),
    accepting: env.ACCEPT === '1',
  });
}

// For programs, not pages: no CORS header on any answer, and no request from a page.
async function admin(req, env, url) {
  if (req.headers.has('Origin')) return no(403, 'origin');
  const what = url.pathname === '/v1/admin/matches' ? list : url.pathname === '/v1/admin/summary' ? summary : null;
  if (!what) return no(404, 'not-found');
  if (req.method !== 'GET') return no(405, 'method');
  const slow = await limit(req, env, env.ADMIN_LIMIT);
  if (slow) return slow;
  const token = String(env.ADMIN_TOKEN || '');
  if (token.length < 32 || !env.DB) return no(503, 'unavailable');
  const given = /^Bearer (.+)$/.exec(req.headers.get('Authorization') || '');
  if (!(await same(given ? given[1] : '', token))) return no(401, 'token');
  const q = query(url.searchParams, what === list ? ['source', 'build', 'mode', 'status', 'limit', 'after'] : []);
  if (!q) return no(400, 'bad-request');
  return what(env, q);
}

// ---- the way in ----

async function route(req, env, url, headers) {
  if (url.pathname.startsWith('/v1/admin/')) return admin(req, env, url);
  const origin = req.headers.get('Origin') || '';
  // The family server's address is set like a secret, so that this public repository does not name it.
  const listed = (String(env.ALLOWED_ORIGINS || DEFAULTS.ALLOWED_ORIGINS) + ',' + (env.FAMILY_ORIGIN || ''))
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(origin);
  headers.Vary = 'Origin';
  if (listed) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Expose-Headers'] = 'Retry-After';
  }
  if (url.pathname !== '/v1/matches') return no(404, 'not-found', headers);
  if (req.method !== 'POST' && req.method !== 'OPTIONS') return no(405, 'method', headers);
  if (!listed) return no(403, 'origin', headers);
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
  }
  return receive(req, env, headers);
}

// Deletes what was received more than RETAIN_DAYS days ago, a step at a time.
// Running it again does nothing more, and what one run leaves the next one takes.
async function purge(env, now) {
  const oldest = dayOf(now - retainDays(env) * DAY_MS);
  for (let i = 0; i < PURGE_STEPS; i++) {
    const { meta } = await env.DB.prepare('DELETE FROM matches WHERE id IN (SELECT id FROM matches WHERE day < ? ORDER BY day LIMIT ?)').bind(oldest, PURGE_ROWS).run();
    if (!meta.changes) break;
  }
  await env.DB.prepare('DELETE FROM days WHERE day < ?').bind(oldest).run();
}

export default {
  LIMITS,

  async fetch(req, env) {
    const headers = {};
    try {
      return await route(req, env, new URL(req.url), headers);
    } catch (e) {
      // Nothing about the error is said or written: it could quote what was sent.
      return no(500, 'unavailable', headers);
    }
  },

  async scheduled(event, env) {
    await purge(env, (event && event.scheduledTime) || clock(env));
  },
};
