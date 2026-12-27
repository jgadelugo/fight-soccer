'use strict';
// Wave 5B.5: a stand-in for the server's read side, written from share.md, and made-up matches for it to hold.
// For check.js, and to look at the dashboard by hand:  node tools/wave5/central/standin.js [port]
// then in another window, with FS_PLAYDATA_URL and FS_PLAYDATA_TOKEN as it prints:  node tools/wave5/central.js
// The matches are the fixtures' games given recorded IDs. Nobody played them.
const crypto = require('crypto');
const http = require('http');
const input = require('../input/input.js');
const fixtures = require('../fixtures/fixtures.js');

const TOKEN = 'stand-in-token-that-is-long-enough-0123456789';
const hex = (seed) => crypto.createHash('sha256').update(seed).digest('hex').slice(0, 32);
const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const copy = (v) => JSON.parse(JSON.stringify(v));

// n items { day, session, match }, the newest today, spread over about three weeks. The same n and day give the same items.
function makeItems(n, today) {
  const games = input.importFiles(fixtures.get('demo')).matches.filter((m) => !m.build.startsWith('syn-a') && !m.build.startsWith('syn-b') && m.setup.mode !== 'online' && m.setup.mode !== 'room');
  const out = [];
  let session = 0;
  let left = 0;
  let day = today;
  for (let i = 0; i < n; i++) {
    if (!left) {
      session++;
      left = 1 + ((session * 7) % 5);
      day = addDays(today, -((session * 5) % 23));
    }
    left--;
    const m = copy(games[i % games.length]);
    Object.assign(m, { matchId: 'm-' + hex('match ' + i), source: 'human-playtest', authority: 'local', build: i % 3 ? 'v39' : 'v38', pairing: null });
    delete m.context;
    for (const s of m.setup.sides) delete s.roster;
    // Recorded matches have people: the first side always, the second in two-player ones.
    const control = i % 4 === 1 ? 'keyboard' : 'touch';
    m.setup.mode = i % 6 === 5 ? 'two' : i % 9 === 4 ? 'career' : 'cpu';
    m.setup.difficulty = m.setup.mode === 'two' ? null : 'normal';
    m.setup.sides[0] = Object.assign(m.setup.sides[0], { control, humans: 1, cpus: 3 });
    m.setup.sides[1] = Object.assign(m.setup.sides[1], m.setup.mode === 'two' ? { control: 'keyboard', humans: 1, cpus: 3 } : { control: 'cpu', humans: 0, cpus: 4 });
    // Now and then the person is Red, so both colours have people and computers.
    if (m.setup.mode === 'cpu' && i % 10 === 2) {
      const [a, b] = m.setup.sides;
      [a.control, b.control, a.humans, b.humans, a.cpus, b.cpus] = [b.control, a.control, b.humans, a.humans, b.cpus, a.cpus];
    }
    if (i % 8 === 3 && m.result.status === 'completed') Object.assign(m.result, { status: 'interrupted', ending: null, winner: null });
    out.push({ n: out.length + 1, day, session: 's-' + hex('session ' + session), match: m });
  }
  return out;
}

// serve(items) -> a server with: .url, .token, .items (change them), .asked (every request), .mode.
// mode: '' answers properly; 'slow', 'nonsense', 'html', 'echo' (says the token back), 'circle', 'broken' (500), 'closed-token' (503).
function serve(items, port) {
  const state = { items, mode: '', asked: [], token: TOKEN, delayMs: 0 };
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x/');
    state.asked.push({ method: req.method, url: req.url, headers: req.headers });
    const send = (code, body) => setTimeout(() => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(typeof body === 'string' ? body : JSON.stringify(body));
    }, state.delayMs);
    const no = (code, reason) => send(code, { ok: false, reason });
    if (state.mode === 'slow') return; // never answers
    if (req.headers.origin) return no(403, 'origin');
    if (req.method !== 'GET') return no(405, 'method');
    if (state.mode === 'closed-token') return no(503, 'unavailable');
    if (req.headers.authorization !== 'Bearer ' + TOKEN) return no(401, 'token');
    if (state.mode === 'broken') return no(500, 'unavailable');
    if (state.mode === 'nonsense') return send(200, '{"ok":true,"matches":7');
    if (state.mode === 'html') return send(200, '<html>hello</html>');
    if (state.mode === 'echo') return send(200, { ok: true, total: 1, note: req.headers.authorization, matches: [], next: null });
    const q = u.searchParams;
    const from = q.get('from');
    const to = q.get('to');
    if (!from || !to) return no(400, 'bad-request');
    const key = (x) => x.day + '|' + x.match.matchId;
    let list = state.items.filter((x) => x.day >= from && x.day <= to);
    for (const [name, of] of [['source', (m) => m.source], ['build', (m) => m.build], ['mode', (m) => m.setup.mode], ['status', (m) => m.result.status]]) {
      if (q.get(name)) list = list.filter((x) => of(x.match) === q.get(name));
    }
    list.sort((a, b) => (key(a) < key(b) ? -1 : 1));
    if (u.pathname === '/v1/admin/summary') {
      const count = (of, name) => [...new Set(list.map(of))].sort().map((k) => ({ [name]: k, matches: list.filter((x) => of(x) === k).length }));
      return send(200, {
        ok: true, total: list.length, sessions: new Set(list.map((x) => x.session)).size,
        days: count((x) => x.day, 'day').map((d) => Object.assign(d, { sessions: new Set(list.filter((x) => x.day === d.day).map((x) => x.session)).size })),
        builds: count((x) => x.match.build, 'build'), modes: count((x) => x.match.setup.mode, 'mode'),
        statuses: count((x) => x.match.result.status, 'status'), sources: count((x) => x.match.source, 'source'),
        retainDays: 90, accepting: true,
      });
    }
    if (u.pathname !== '/v1/admin/matches') return no(404, 'not-found');
    const after = q.get('after');
    if (after && state.mode !== 'circle') list = list.filter((x) => key(x) > after);
    const limit = Math.min(100, Number(q.get('limit') || 100));
    const page = list.slice(0, limit);
    send(200, { ok: true, matches: page, next: list.length > page.length ? key(page[page.length - 1]) : null });
  });
  return new Promise((go, fail) => server.on('error', fail).listen(port || 0, '127.0.0.1', () => {
    state.url = 'http://127.0.0.1:' + server.address().port;
    state.close = () => new Promise((done) => { server.close(done); server.closeAllConnections(); });
    go(state);
  }));
}

module.exports = { serve, makeItems, TOKEN };

if (require.main === module) {
  serve(makeItems(140, new Date().toISOString().slice(0, 10)), Number(process.argv[2] || 0)).then((s) => {
    console.log('Stand-in server with 140 made-up matches.\nFS_PLAYDATA_URL=' + s.url + '\nFS_PLAYDATA_TOKEN=' + s.token + '\nStop with Ctrl+C.');
  });
}
