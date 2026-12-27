'use strict';
// Wave 5B.5 checks of the dashboard: central.js against a stand-in server, the sums on matches with known
// answers, and the page in headless Chrome (skipped when there is none).
//   node tools/wave5/central/check.js            add --shots <folder> to keep pictures of the pages
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const C = require('../contract.js');
const input = require('../input/input.js');
const metrics = require('../metrics/metrics.js');
const P = require('../report/shared.js');
const central = require('../central.js');
const standin = require('./standin.js');
const example = require('../example.json').matches[0];

let done = 0;
let failed = 0;
async function ok(what, fn) {
  try {
    await fn();
    done++;
    console.log('  ok  ' + what);
  } catch (e) {
    failed++;
    console.log('  NO  ' + what + '\n      ' + String(e.stack || e.message).split('\n').slice(0, 8).join('\n      '));
  }
}
const today = new Date().toISOString().slice(0, 10);
const range = 'from=' + P.addDays(today, -29) + '&to=' + today;
const copy = (v) => JSON.parse(JSON.stringify(v));

// One request with a Host of our choosing, which fetch would not let us set.
const call = (server, url, more) => new Promise((go, no) => {
  const q = http.request({ host: '127.0.0.1', port: server.address().port, path: url, ...more }, (res) => {
    let body = '';
    res.setEncoding('utf8').on('data', (d) => (body += d)).on('end', () => go({ code: res.statusCode, headers: res.headers, body, json: () => JSON.parse(body) }));
  });
  q.on('error', no).end();
});
const close = (server) => new Promise((go) => { server.close(go); server.closeAllConnections(); });

async function proxy() {
  console.log('central.js against a stand-in server');
  const stand = await standin.serve(standin.makeItems(230, today));
  const said = []; // everything that could reach a page or a screen
  const logs = [];
  const real = { log: console.log, error: console.error, warn: console.warn };
  const watch = () => { for (const k of Object.keys(real)) console[k] = (...a) => logs.push(a.join(' ')); };
  const unwatch = () => Object.assign(console, real);
  const open = [];
  const start = async (o) => {
    const s = await central.serve(0, Object.assign({ url: stand.url, token: stand.token }, o));
    open.push(s);
    return s;
  };
  const get = async (server, url, more) => {
    watch();
    try {
      const r = await call(server, url, more);
      said.push(JSON.stringify(r.headers) + r.body);
      return r;
    } finally {
      unwatch();
    }
  };
  const server = await start();

  await ok('a summary and every page come through, with the token added on the way', async () => {
    const sum = (await get(server, '/central/summary?' + range)).json();
    assert.strictEqual(sum.total, 230);
    let next = '';
    const ids = new Set();
    let pages = 0;
    do {
      const j = (await get(server, '/central/matches?' + range + '&limit=100' + (next ? '&after=' + encodeURIComponent(next) : ''))).json();
      for (const x of j.matches) ids.add(x.match.matchId);
      next = j.next;
      pages++;
    } while (next);
    assert.deepStrictEqual([pages, ids.size], [3, 230]);
    assert.ok(stand.asked.every((a) => a.method === 'GET' && a.headers.authorization === 'Bearer ' + stand.token && !a.headers.origin));
    assert.ok(stand.asked.every((a) => !a.url.includes(stand.token)));
  });

  await ok('only GET, only the two paths, only the listed query keys, only from this computer', async () => {
    const before = stand.asked.length;
    assert.strictEqual((await get(server, '/central/summary?' + range, { method: 'POST' })).code, 405);
    assert.strictEqual((await get(server, '/central/summary?' + range, { method: 'HEAD' })).code, 405);
    for (const u of ['/central/', '/central/admin', '/central/matches/x', '/central/constructor']) assert.strictEqual((await get(server, u)).code, 404, u);
    for (const u of ['summary?' + range + '&limit=5', 'matches?' + range + '&token=x', 'matches?from=a&from=b', 'matches?after=' + 'x'.repeat(201)]) {
      assert.strictEqual((await get(server, '/central/' + u)).code, 400, u);
    }
    assert.strictEqual((await get(server, '/central/summary?' + range, { headers: { host: 'evil.example' } })).code, 403);
    assert.strictEqual((await get(server, '/central/summary?' + range, { headers: { 'sec-fetch-site': 'cross-site' } })).code, 403);
    assert.strictEqual(stand.asked.length, before, 'none of these may reach the server');
    const odd = (await get(server, '/central/matches?' + range + '&mode=cpu%26source%3Dx')).json();
    assert.strictEqual(odd.matches.length, 0);
    assert.ok(!/[?&]source=/.test(stand.asked[stand.asked.length - 1].url), 'a value cannot add a key');
  });

  await ok('it serves the report as preview.js does, and / leads to ?central', async () => {
    assert.strictEqual(server.address().address, '127.0.0.1');
    assert.strictEqual((await get(server, '/')).headers.location, '/report/index.html?central');
    const page = await get(server, '/report/index.html?central');
    assert.ok(page.headers['content-security-policy'].startsWith("default-src 'none'; script-src 'self'"));
    assert.ok(page.headers['content-security-policy'].includes("connect-src 'self'"));
    for (const u of [...page.body.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:'))) {
      assert.strictEqual((await get(server, new URL(u, 'http://x/report/index.html').pathname)).code, 200, u);
    }
    for (const u of ['/central.js', '/central/check.js', '/central/standin.js', '/report/check.js', '/..%2f..%2findex.html']) assert.strictEqual((await get(server, u)).code, 404, u);
    assert.strictEqual((await get(server, '/', { headers: { host: 'evil.example' } })).code, 403);
  });

  const reason = async (s) => {
    const r = await get(s, '/central/summary?' + range);
    const j = r.json();
    assert.ok(!j.ok && j.message.length > 10 && j.message.length < 300);
    return [r.code, j.reason];
  };

  await ok('nothing configured, and settings that must not be used, say so', async () => {
    assert.deepStrictEqual(await reason(await start({ url: '', token: '' })), [503, 'not-configured']);
    assert.deepStrictEqual(await reason(await start({ url: stand.url, token: '' })), [503, 'bad-config']);
    const before = stand.asked.length;
    for (const url of ['http://example.invalid', 'ftp://127.0.0.1', 'not an address', 'https://a:b@example.invalid', 'https://example.invalid/?x=1']) {
      assert.deepStrictEqual(await reason(await start({ url })), [503, 'bad-config'], url);
    }
    assert.strictEqual(stand.asked.length, before);
  });

  await ok('a wrong token, a server that is down, one with no token and nonsense are told apart', async () => {
    assert.deepStrictEqual(await reason(await start({ token: 'some-other-token-of-the-same-sort-9876543210' })), [502, 'token']);
    assert.deepStrictEqual(await reason(await start({ url: 'http://127.0.0.1:1' })), [502, 'unreachable']);
    for (const [mode, want] of [['closed-token', 'unavailable'], ['nonsense', 'nonsense'], ['html', 'nonsense'], ['broken', 'nonsense'], ['echo', 'nonsense']]) {
      stand.mode = mode;
      assert.deepStrictEqual(await reason(server), [502, want], mode);
    }
    stand.mode = '';
    const failing = await start({ fetch: async (url, o) => { throw new Error('could not get ' + url + ' with ' + o.headers.authorization); } });
    assert.deepStrictEqual(await reason(failing), [502, 'unreachable']);
    const huge = await start({ fetch: async () => new Response('{"ok":true,"total":1,"x":"' + 'a'.repeat(5000000) + '"}') });
    assert.deepStrictEqual(await reason(huge), [502, 'nonsense']);
    const redirect = await start({ fetch: async (url, o) => { assert.strictEqual(o.redirect, 'error'); throw new Error('redirected'); } });
    assert.deepStrictEqual(await reason(redirect), [502, 'unreachable']);
  });

  await ok('a server that does not answer is given up on', async () => {
    stand.mode = 'slow';
    const t = Date.now();
    assert.deepStrictEqual(await reason(await start({ timeoutMs: 300 })), [502, 'unreachable']);
    assert.ok(Date.now() - t < 5000);
    stand.mode = '';
  });

  await ok('the token is in no answer, no header and nothing printed', () => {
    assert.ok(said.length > 30);
    for (const text of said.concat(logs)) assert.ok(!text.includes(stand.token) && !text.includes('some-other-token'));
    for (const text of said) assert.ok(!text.includes(stand.url), 'nor the address');
  });

  await ok('address and token come from the environment or the file in the home folder', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'central-check-'));
    try {
      assert.deepStrictEqual(central.config({}, home), { url: '', token: '', broken: false });
      fs.mkdirSync(path.join(home, '.fight-soccer'));
      const file = path.join(home, '.fight-soccer', 'playdata.json');
      fs.writeFileSync(file, '\uFEFF{"url":"https://a.invalid","token":"t"}');
      assert.deepStrictEqual(central.config({}, home), { url: 'https://a.invalid', token: 't' });
      // One of the two in the environment does not borrow the other from the file.
      assert.deepStrictEqual(central.config({ FS_PLAYDATA_URL: 'https://b.invalid' }, home), { url: 'https://b.invalid', token: '' });
      fs.writeFileSync(file, 'not json ' + standin.TOKEN);
      assert.deepStrictEqual(central.config({}, home), { url: '', token: '', broken: true });
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  await ok('handler() answers /central/ requests and leaves the rest', () => {
    const handle = central.handler({ url: '', token: '' });
    assert.strictEqual(handle({ url: '/report/index.html', method: 'GET', headers: {} }, null), false);
    let code = 0;
    assert.strictEqual(handle({ url: '/central/summary', method: 'GET', headers: { host: '127.0.0.1:1' } }, { writeHead: (c) => (code = c), end() {} }), true);
  });

  for (const s of open) await close(s);
  await stand.close();
}

const getter = (stand, extra) => async (url) => {
  if (extra) await extra(url);
  const r = await fetch(stand.url + '/v1/admin/' + url, { headers: { authorization: 'Bearer ' + stand.token } });
  return r.json();
};

async function sums() {
  console.log('loading and sums');
  const items = standin.makeItems(230, today);
  const stand = await standin.serve(items);
  const from = P.addDays(today, -29);

  await ok('every page is followed until next is null, with progress', async () => {
    const seen = [];
    const got = await P.load({ get: getter(stand), from, to: today, onProgress: (n, total) => seen.push(n + '/' + total) });
    assert.deepStrictEqual([got.items.length, got.total, got.capped, got.retainDays], [230, 230, false, 90]);
    assert.deepStrictEqual(seen, ['0/230', '100/230', '200/230']);
    const made = P.toFiles(got.items, 'x');
    const imported = input.importFiles(made.files);
    assert.deepStrictEqual([imported.counts.accepted, imported.counts.rejected, made.info.size], [230, 0, 230]);
  });
  await ok('the cap is said, and a whole load that just fits is not called capped', async () => {
    const some = await P.load({ get: getter(stand), from, to: today, cap: 150 });
    assert.deepStrictEqual([some.items.length, some.capped, some.total], [150, true, 230]);
    assert.strictEqual((await P.load({ get: getter(stand), from, to: today, cap: 230 })).capped, false);
    assert.strictEqual((await P.load({ get: getter(stand), from, to: today, cap: 200 })).capped, true);
  });
  await ok('an answer nobody waits for is dropped, and a server going round in circles is left', async () => {
    let stale = false;
    const got = await P.load({ get: getter(stand, (u) => { stale = stale || u.startsWith('matches'); }), from, to: today, stale: () => stale });
    assert.strictEqual(got, null);
    stand.mode = 'circle';
    await assert.rejects(P.load({ get: getter(stand), from, to: today }), /makes no sense/);
    stand.mode = '';
  });
  await ok('what a server says is checked before it is used', () => {
    const item = { day: '2026-12-01', session: 's-' + 'a'.repeat(32), match: {} };
    const page = (x, next) => ({ ok: true, matches: [x], next: next === undefined ? null : next });
    assert.strictEqual(P.readPage(page(item)).items.length, 1);
    for (const bad of [null, {}, { ok: true }, page(null), page(Object.assign({}, item, { day: '2026-02-30' })), page(Object.assign({}, item, { day: '<b>' })),
      page(Object.assign({}, item, { session: 'me' })), page(Object.assign({}, item, { match: [] })), page(item, 7), page(item, 'x'.repeat(201)),
      { ok: true, matches: new Array(101).fill(item), next: null }]) assert.throws(() => P.readPage(bad), /makes no sense/);
    assert.throws(() => P.readSummary({ ok: true, total: -1 }));
    assert.throws(() => P.readSummary({ ok: true, total: '9' }));
  });
  await ok('days', () => {
    assert.deepStrictEqual(P.lastDays(7, '2027-01-03'), { from: '2026-12-28', to: '2027-01-03' });
    assert.deepStrictEqual(P.days('2028-02-27', '2028-03-01'), ['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01']);
    assert.ok(P.rangeProblem('2026-12-02', '2026-12-01'));
    assert.ok(P.rangeProblem('', '2026-12-01'));
    assert.strictEqual(P.rangeProblem('2026-12-01', '2026-12-01'), null);
  });
  await stand.close();

  // Six matches worked out by hand: sessions of 3, 2 and 1 over two of three days.
  const match = (n, build, mode, status, winner, second) => {
    const m = copy(example);
    Object.assign(m, { matchId: 'm-' + String(n).repeat(32), source: 'human-playtest', build });
    m.setup.mode = mode;
    Object.assign(m.result, { status, winner });
    if (second) m.setup.sides[1].control = second;
    return m;
  };
  const six = [
    match(1, 'v1', 'cpu', 'completed', 0), match(2, 'v1', 'cpu', 'completed', 1), match(3, 'v1', 'cpu', 'quit', null),
    match(4, 'v2', 'cpu', 'completed', null), match(5, 'v2', 'two', 'interrupted', null, 'pad'), match(6, 'v2', 'two', 'completed', 1, 'pad'),
  ];
  const S1 = 's-' + '1'.repeat(32);
  const info = new Map(six.map((m, i) => [m.matchId, { day: i < 3 || i === 5 ? '2026-12-03' : '2026-12-01', session: i < 3 ? S1 : i < 5 ? 's-' + '2'.repeat(32) : 's-' + '3'.repeat(32) }]));

  await ok('matches and sessions a day, and matches a session', () => {
    const a = P.activity(six, info, '2026-12-01', '2026-12-03');
    assert.deepStrictEqual(a.days, [{ day: '2026-12-01', matches: 2, sessions: 1 }, { day: '2026-12-02', matches: 0, sessions: 0 }, { day: '2026-12-03', matches: 4, sessions: 2 }]);
    assert.deepStrictEqual([a.matches, a.sessions, a.daysWith, a.perSession.median, a.perSession.mean], [6, 3, 2, 2, 2]);
    assert.deepStrictEqual(a.perSession.buckets.map((b) => b[1]), [1, 1, 1, 0, 0, 0]);
  });
  await ok('completion overall, by mode and by build, with the numbers and the small-sample mark', () => {
    const a = P.activity(six, info, '2026-12-01', '2026-12-03');
    const row = (r) => [r.total, r.completed.num, r.quit.num, r.interrupted.num, r.other.num];
    assert.deepStrictEqual(row(a.all), [6, 4, 1, 1, 0]);
    assert.deepStrictEqual(a.byMode.map(([k, r]) => [k, ...row(r)]), [['cpu', 4, 3, 1, 0, 0], ['two', 2, 1, 0, 1, 0]]);
    assert.deepStrictEqual(a.byBuild.map(([k, r]) => [k, ...row(r)]), [['v1', 3, 2, 1, 0, 0], ['v2', 3, 2, 0, 1, 0]]);
    assert.deepStrictEqual([a.all.completed.den, a.all.completed.sparse], [6, true]);
    // Two-player matches have no computer side: 4 matches say who beat whom.
    assert.deepStrictEqual(a.versus, { people: 1, computer: 1, drawn: 1, unfinished: 1, total: 4 });
  });
  await ok('one session in the order it arrived, and by day alone when that is not told', () => {
    const s = P.session(six, info, six[4].matchId);
    assert.deepStrictEqual([s.ids, s.at], [[six[3].matchId, six[4].matchId], 1]);
    assert.strictEqual(P.session(six, info, 'm-none'), null);
    // The one with the later id came first.
    const day = '2026-12-02';
    const told = new Map([[six[0].matchId, { n: 9, day, session: 'x' }], [six[1].matchId, { n: 4, day, session: 'x' }], [six[2].matchId, { n: 1, day: '2026-12-03', session: 'x' }]]);
    assert.deepStrictEqual(P.session(six, told, six[0].matchId), { session: 'x', ids: [six[1].matchId, six[0].matchId, six[2].matchId], at: 1, known: true });
  });
  await ok('shots by a person’s side and by the computer’s, on the game worked out by hand', () => {
    assert.ok(P.hasBoth([example]));
    assert.strictEqual(P.sidesLine(example), 'Blue: a person (touch) · Red: the computer');
    const of = (who) => metrics.analyze(P.onlyShotsBy([example], who), null).sources[0].shots;
    assert.deepStrictEqual([of('person').all.conversion.num, of('person').all.conversion.den], [1, 2]);
    assert.deepStrictEqual([of('cpu').all.conversion.num, of('cpu').all.conversion.den], [2, 4]);
    assert.strictEqual(example.events.filter((e) => e.type === 'shot').length, 6, 'the record is not changed');
  });
  await ok('fights split by who started them add up as the metrics do', () => {
    const fights = metrics.analyze([example], null).sources[0].fights;
    const cpu = P.fightsBy(fights, [example], 'cpu');
    assert.deepStrictEqual(cpu, fights); // Red, the computer, started the only fight
    assert.strictEqual(P.fightsBy(fights, [example], 'person').total, 0);
    // On many matches, with every side the same kind, the split is the whole.
    const all = input.importFiles(require('../fixtures/fixtures.js').get('demo')).matches.map((m) => {
      const x = copy(m);
      for (const s of x.setup.sides) s.control = 'touch';
      return x;
    });
    const whole = metrics.analyze(all, null).sources[0].fights;
    assert.ok(whole.list.length > 5);
    assert.deepStrictEqual(P.fightsBy(whole, all, 'person'), whole);
  });
}

async function browserPart(shots) {
  console.log('the page in headless Chrome');
  // Loaded this way because wave5/check.js keeps the offline files inside tools/wave5; this is a check's own tool.
  const tool = require(path.join(__dirname, '..', '..', 'venezuela-shot.js'));
  const stand = await standin.serve(standin.makeItems(140, today));
  let asked = []; // the /central/ requests the page made
  const door = async (port) => {
    const inner = await central.serve(0, { url: stand.url, token: stand.token });
    const outer = http.createServer((req, res) => {
      // venezuela-shot waits for the game to be there: an empty page that says so saves half a minute.
      if (req.url === '/blank') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!DOCTYPE html><script src="/blank.js"></script>');
      if (req.url === '/blank.js') return res.writeHead(200, { 'content-type': 'text/javascript' }).end('window.FS = { App: {} };');
      if (req.url.startsWith('/central/')) asked.push(req.url);
      inner.emit('request', req, res);
    });
    outer.on('close', () => { inner.close(); inner.closeAllConnections(); });
    return new Promise((go) => outer.listen(port, '127.0.0.1', () => go(outer)));
  };
  let b;
  try {
    b = await tool.browser(door);
  } catch (e) {
    await stand.close();
    if (!/no Chrome/.test(e.message)) throw e;
    console.log('  --  skipped: no Chrome found (set CHROME to run it)');
    return;
  }
  const p = await b.page('blank', { w: 1280, h: 900 });
  const go = async (query) => {
    await p.say('Page.navigate', { url: b.base + query });
    assert.ok(await p.until("document.readyState === 'complete' && window.W5 && window.W5.sections && !/Loading/.test(document.getElementById('loaded').textContent)", 10), 'page did not load ' + query);
  };
  const text = (sel) => p.run("(document.querySelector('" + sel + "') || {}).textContent || ''");
  const status = () => text('#shared-status');
  const loaded = (n) => p.until("document.getElementById('shared-status').textContent.startsWith('" + n + " of ')", 10);
  const click = (sel) => p.run("document.querySelector('" + sel + "').click()");
  const choose = (id, value) => p.run("(() => { const s = document.getElementById('" + id + "'); s.value = '" + value + "'; s.dispatchEvent(new Event('change')); })()");
  const tab = async (id) => {
    await click('#tab-' + id);
    assert.ok(!(await p.run("!!document.querySelector('#view .empty, #view .problem')")), id + ' has nothing to show: ' + (await text('#view')).slice(0, 200));
  };
  const picture = async (name, full) => {
    if (!shots) return;
    const wide = await p.run('innerWidth');
    const tall = full ? Math.min(6000, await p.run('document.documentElement.scrollHeight')) : null;
    if (tall) await p.say('Emulation.setDeviceMetricsOverride', { width: wide, height: tall, deviceScaleFactor: 1, mobile: false });
    await p.wait(0.25);
    await p.shot(path.join(shots, name + '.png'));
    if (tall) await p.say('Emulation.setDeviceMetricsOverride', { width: wide, height: wide < 600 ? 800 : 900, deviceScaleFactor: 1, mobile: false });
  };
  const sideways = () => p.run('document.documentElement.scrollWidth - document.documentElement.clientWidth');

  try {
    await ok('without ?central the page asks nothing of /central/', async () => {
      await go('report/index.html');
      await p.wait(0.3);
      assert.strictEqual(asked.length, 0);
      assert.ok(await p.run("document.getElementById('shared').hidden && !document.getElementById('tab-activity')"));
    });

    await ok('with ?central it loads every match and says how many', async () => {
      await go('report/index.html?central');
      assert.ok(await loaded(140), await status());
      assert.ok((await status()).startsWith('140 of 140 matches loaded'), await status());
      assert.ok((await text('#banner')).startsWith('Shared by players. Human playtest data'));
      assert.ok((await text('#view')).includes('not how many') || (await text('#view')).includes('not known'));
      assert.ok((await p.run("document.querySelectorAll('.daybar').length")) > 10);
    });

    await ok('every view draws what was loaded', async () => {
      await picture('1-shared-wide', true);
      await tab('overview');
      await picture('2-overview-wide');
      await tab('matches');
      assert.ok((await text('#view')).includes('Day received'));
      assert.ok((await text('#view')).includes('Blue: a person'));
      assert.ok(/of \d+ of this session/.test(await text('.visit')));
      await picture('3-matches-wide', true);
      await tab('shots');
      await choose('who', 'cpu');
      assert.ok((await text('#view')).includes('Only shots by the computer’s side'));
      assert.ok((await p.run("document.querySelectorAll('svg.pitch .mark[data-key]').length")) > 0);
      await picture('4-shots-wide', true);
      await tab('fights');
      assert.ok((await text('#view')).includes('Only fights started by the computer’s side'));
      await picture('5-fights-wide', true);
      await tab('builds');
      assert.ok((await text('#nopairs')).includes('no proof'));
      assert.ok((await text('#view')).includes('All matches of each build') && (await text('#view')).includes('v39'));
      await picture('6-builds-wide', true);
      await tab('data');
      await tab('activity');
    });

    await ok('a filter narrows what was shared', async () => {
      await choose('f-modes', 'two');
      assert.ok(/showing \d+ of 140 matches/.test(await text('#loaded')), await text('#loaded'));
      await tab('activity');
      await click('[data-focus="reset"]');
    });

    await ok('other days are asked for, and two quick clicks do not mix answers', async () => {
      stand.delayMs = 150;
      asked = [];
      await click('[data-days="90"]');
      await click('[data-days="7"]');
      const from = P.addDays(today, -6);
      assert.ok(await p.until("document.getElementById('shared-status').textContent.includes('received " + from + " to ')", 10), await status());
      await p.wait(0.8);
      assert.ok((await status()).includes('received ' + from + ' to ' + today), await status());
      const n = Number((await status()).split(' ')[0]);
      assert.strictEqual(n, stand.items.filter((x) => x.day >= from).length);
      assert.strictEqual(await p.run("document.getElementById('from').value"), from);
      stand.delayMs = 0;
    });

    await ok('dates typed in are loaded by Refresh, and new matches arrive', async () => {
      await click('[data-days="30"]');
      assert.ok(await loaded(140), await status());
      stand.items = standin.makeItems(150, today);
      await click('#refresh');
      assert.ok(await loaded(150), await status());
      await p.run("const f = document.getElementById('from'); f.value = '" + today + "'; f.dispatchEvent(new Event('change'))");
      assert.ok((await status()).includes('Press Refresh'), await status());
      await click('#refresh');
      assert.ok(await p.until("document.getElementById('shared-status').textContent.includes('received " + today + " to ')", 10));
      await click('[data-days="30"]');
      assert.ok(await loaded(150));
    });

    await ok('a request that fails says so and keeps the data', async () => {
      stand.mode = 'nonsense';
      await click('#refresh');
      assert.ok(await p.until("!document.getElementById('shared-problem').hidden", 10));
      assert.ok((await text('#shared-problem')).includes('Still showing what was loaded before'), await text('#shared-problem'));
      assert.ok((await status()).startsWith('150 of 150'), await status());
      assert.ok((await p.run("document.querySelectorAll('.daybar').length")) > 5);
      await picture('7-failed-wide');
      stand.mode = '';
      await click('#refresh');
      assert.ok(await p.until("document.getElementById('shared-problem').hidden", 10));
    });

    await ok('files and examples stay their own source, apart from the shared matches', async () => {
      await click('#origin-local');
      assert.ok((await text('#loaded')).includes('files loaded'), await text('#loaded'));
      assert.ok((await text('#banner')).startsWith('Synthetic data'));
      assert.ok(await p.run("!document.getElementById('tab-activity')"));
      await click('#origin-shared');
      assert.ok((await text('#loaded')).startsWith('Shared by players · showing 150 of 150'), await text('#loaded'));
      // The test server's synthetic matches keep their own name and are never added to people's.
      stand.items = standin.makeItems(20, today).concat({ day: today, session: 's-' + '9'.repeat(32), match: copy(example) });
      await click('#refresh');
      assert.ok(await loaded(21), await status());
      assert.deepStrictEqual(await p.run("[...document.getElementById('source').options].map((o) => o.textContent)"), ['Synthetic', 'Human playtest']);
      assert.ok((await text('#loaded')).includes('showing 20 of 20'), await text('#loaded'));
    });

    await ok('words from a server are shown as words, and bad records are refused', async () => {
      const bad = standin.makeItems(5, today);
      bad[0].match.build = '<img src=x onerror=alert(1)>';
      bad[1].match.name = '<b>someone</b>';
      stand.items = bad;
      await click('#refresh');
      assert.ok(await loaded(5), await status());
      assert.ok((await status()).includes('2 records refused'), await status());
      assert.strictEqual(await p.run("document.querySelectorAll('#view img, #view b b').length"), 0);
    });

    await ok('nothing in these days is not shown as a failure or as zero players', async () => {
      stand.items = [];
      await click('#refresh');
      assert.ok(await p.until("(document.querySelector('#view .empty') || {}).textContent && document.querySelector('#view .empty').textContent.includes('No matches in these days')", 10), await text('#view'));
    });

    await ok('a narrow window: nothing pushes the page sideways', async () => {
      stand.items = standin.makeItems(140, today);
      await p.say('Emulation.setDeviceMetricsOverride', { width: 375, height: 800, deviceScaleFactor: 1, mobile: false });
      await go('report/index.html?central');
      assert.ok(await loaded(140), await status());
      for (const id of ['activity', 'overview', 'matches', 'shots', 'fights', 'builds']) {
        await tab(id);
        await picture('8-narrow-' + id, true);
        assert.ok((await sideways()) <= 0, id + ' is ' + (await sideways()) + ' px too wide');
      }
    });

    await ok('with nothing configured the page says what to do', async () => {
      const inner = await central.serve(0, { url: '', token: '' });
      try {
        await p.say('Page.navigate', { url: 'http://localhost:' + inner.address().port + '/' });
        assert.ok(await p.until("document.getElementById('shared-problem') && !document.getElementById('shared-problem').hidden", 10));
        assert.ok((await text('#shared-problem')).includes('No server is set up'), await text('#shared-problem'));
        await picture('9-not-configured-narrow');
      } finally {
        await close(inner);
      }
      p.errors.splice(0, p.errors.length, ...p.errors.filter((e) => !e.startsWith('asked the network for http://localhost:' )));
    });

    await ok('no console errors', () => assert.deepStrictEqual(p.errors, []));
  } finally {
    await b.close();
    await stand.close();
  }
}

(async () => {
  const at = process.argv.indexOf('--shots');
  await proxy();
  await sums();
  await browserPart(at > 0 ? path.resolve(process.argv[at + 1]) : null);
  console.log(failed ? 'central check: ' + failed + ' FAILED, ' + done + ' passed' : 'central check: all ' + done + ' passed');
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
