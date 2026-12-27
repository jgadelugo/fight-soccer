'use strict';
// Checks js/playshare.js with the real js/playstore.js, on a fake database, clock and server (harness.js).
//   node tools/wave5/share/check.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { fake } = require('../store/fakeidb.js');
const { world, play, taken, flush, id, record, halfway, SESSION, DEFAULTS, STORE, SHARE } = require('./harness.js');

const S = 1000;
const MINUTE = 60 * S;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const checks = [];
const check = (name, run) => checks.push({ name, run });

// A tab on a family device, so that sharing is on by default.
async function family(w, more) {
  const t = w.tab(more);
  await t.store.setFamily();
  return t;
}
const status = (t) => t.store.shareStatus(DEFAULTS);
const waiting = async (t) => (await status(t)).waiting;
// A promise the check lets go of when it likes.
function gate() {
  let open;
  const p = new Promise((go) => (open = go));
  return { p, open };
}

check('no address, or one that is not safe: nothing of this exists', async () => {
  const w = world();
  for (const url of ['', null, 'nonsense', 'http://example.invalid', 'ftp://127.0.0.1', 'http://127.0.0.1.example.invalid']) {
    assert.strictEqual(w.tab({ url }).share, null, String(url));
  }
  for (const url of ['https://play.example.invalid/', 'http://localhost:8787', 'http://127.0.0.1:1']) assert.ok(w.tab({ url }).share, url);
});

check('a session is random, in memory only, and new after two hours without a match; none without crypto', async () => {
  const w = world();
  const t = w.tab();
  const a = t.share.session();
  assert.match(a, /^s-[0-9a-f]{32}$/);
  w.clock.jump(2 * HOUR);
  assert.strictEqual(t.share.session(), a);
  w.clock.jump(HOUR);
  t.share.kick(); // the match ended: that counts as one too
  w.clock.jump(2 * HOUR);
  assert.strictEqual(t.share.session(), a);
  w.clock.jump(2 * HOUR + 1);
  assert.notStrictEqual(t.share.session(), a);
  assert.notStrictEqual(w.tab().share.session(), t.share.session());
  delete t.window.crypto;
  w.clock.jump(3 * HOUR);
  assert.strictEqual(t.share.session(), null);
});

check('the request is the one of the wire: five at a time, in order, nothing but what is needed', async () => {
  const w = world();
  const t = await family(w);
  for (let n = 1; n <= 12; n++) await play(t.store, n);
  const random = Math.random;
  Math.random = () => assert.fail('Math.random');
  try {
    t.share.kick();
    await w.clock.advance(20 * S);
  } finally {
    Math.random = random;
  }
  assert.deepStrictEqual(w.server.requests.map((r) => r.body.matches.length), [5, 5, 2]);
  assert.deepStrictEqual(w.server.sent(), Array.from({ length: 12 }, (_, i) => id(i + 1)));
  const { url, init, body } = w.server.requests[0];
  assert.strictEqual(url, 'http://127.0.0.1:8999/v1/matches');
  const { signal, body: text, ...rest } = init;
  assert.deepStrictEqual(rest, { method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', keepalive: false, headers: { 'Content-Type': 'application/json' } });
  assert.ok(signal instanceof AbortSignal);
  assert.deepStrictEqual(body, { v: 1, session: SESSION, matches: [1, 2, 3, 4, 5].map((n) => record(n)) });
  const st = await status(t);
  assert.deepStrictEqual([st.on, st.waiting, st.sent, st.dropped], [true, 0, 12, 0]);
  assert.deepStrictEqual([t.share.state().sending, t.share.state().problem, t.share.state().lastOkAt > 0], [false, '', true]);
  assert.ok(t.changes.some((s) => s.sending));
});

check('one session a request', async () => {
  const w = world();
  const t = await family(w);
  const other = 's-' + 'cd'.repeat(16);
  await play(t.store, 1);
  await play(t.store, 2, {}, other);
  await play(t.store, 3);
  await w.clock.advance(20 * S);
  assert.deepStrictEqual(w.server.requests.map((r) => [r.body.session, r.body.matches.map((m) => m.matchId)]), [[SESSION, [id(1), id(3)]], [other, [id(2)]]]);
});

check('statuses stored, replaced, duplicate and refused are all final', async () => {
  const w = world();
  const t = await family(w);
  for (let n = 1; n <= 4; n++) await play(t.store, n);
  w.server.respond = (req) => ({
    status: 200,
    body: { ok: true, results: ['stored', 'replaced', 'duplicate', 'refused'].map((s, i) => ({ id: s === 'refused' ? null : req.body.matches[i].matchId, status: s, reason: s === 'refused' ? 'invalid' : undefined })) },
  });
  await w.clock.advance(DAY);
  assert.strictEqual(w.server.requests.length, 1);
  const st = await status(t);
  assert.deepStrictEqual([st.waiting, st.sent, st.dropped], [0, 3, 1]);
});

check('who has not said yes and is no family device sends nothing; a session given then is ignored', async () => {
  const w = world();
  const t = w.tab();
  assert.deepStrictEqual([(await status(t)).on, (await status(t)).choice], [false, null]);
  await play(t.store, 1);
  await t.store.setShare(true);
  await t.store.setFamily();
  await w.clock.advance(DAY);
  assert.strictEqual(w.server.requests.length, 0);
  assert.strictEqual(await waiting(t), 0);
  await play(t.store, 2); // now it is on
  t.share.kick();
  await w.clock.advance(5 * S);
  assert.deepStrictEqual(w.server.sent(), [id(2)]);
});

check('no session, or one that is not of the form, marks nothing', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1, {}, null);
  await play(t.store, 2, {}, 's-1');
  await t.store.begin(id(3));
  await t.store.finish(record(3));
  await w.clock.advance(MINUTE);
  assert.strictEqual(w.server.requests.length, 0);
});

check('a database of the old script, with matches and markers: nothing of it is ever sent', async () => {
  const w = world();
  const old = w.tab({ old: true });
  await old.store.setOn(true);
  for (let n = 1; n <= 3; n++) {
    await old.store.begin(id(n));
    await old.store.finish(record(n));
  }
  await old.store.begin(id(4));
  await old.store.checkpoint(halfway(4));
  await old.store.begin(id(5));
  await old.store.checkpoint(halfway(5));
  w.clock.jump(11 * MINUTE);
  const t = await family(w);
  await t.store.setShare(true);
  assert.deepStrictEqual(await t.store.recover(), { ok: true, recovered: 2, lost: 0, evicted: 0 });
  await t.store.finish(record(4)); // and the real end of one of them
  await w.clock.advance(DAY);
  assert.strictEqual(w.server.requests.length, 0);
  const st = await status(t);
  assert.deepStrictEqual([st.on, st.waiting, st.dropped], [true, 0, 0]);
});

check('a marker begun by the old script and finished by the new one is not sent', async () => {
  const w = world();
  const old = w.tab({ old: true });
  await old.store.begin(id(1));
  const t = await family(w);
  await t.store.finish(record(1));
  await w.clock.advance(HOUR);
  assert.strictEqual(w.server.requests.length, 0);
});

check('a tab with the old script beside this one: it works, and nothing unmarked goes out', async () => {
  const w = world();
  const t = await family(w);
  const old = w.tab({ old: true });
  t.match = true;
  await play(t.store, 1);
  assert.strictEqual((await old.store.begin(id(2))).ok, true);
  assert.strictEqual((await old.store.finish(record(2))).stored, 'new');
  assert.strictEqual((await old.store.status()).matches, 2);
  assert.strictEqual((await old.store.exportFile()).matches, 2);
  t.match = false;
  await w.clock.advance(MINUTE);
  assert.deepStrictEqual(w.server.sent(), [id(1)]);
});

check('the old script says no and yes again: what waited is thrown away, not sent', async () => {
  const w = world();
  const t = await family(w, { quiet: true });
  await status(t);
  await play(t.store, 1);
  await t.store.begin(id(2), { session: SESSION });
  await t.store.checkpoint(halfway(2));
  w.clock.jump(11 * MINUTE);
  await t.store.recover(); // 2 waits too, and could still be finished
  assert.strictEqual(await waiting(t), 2);
  const old = w.tab({ old: true });
  await old.store.setOn(false);
  await old.store.setOn(true);
  await t.store.finish(record(2));
  t.open();
  await w.clock.advance(DAY);
  assert.strictEqual(w.server.requests.length, 0);
  assert.strictEqual(await waiting(t), 0);
});

check('the old script erases, removes and pushes out: those matches leave the queue', async () => {
  const w = world();
  const t = await family(w, { quiet: true });
  await status(t);
  for (let n = 1; n <= 3; n++) await play(t.store, n);
  const old = w.tab({ old: true, limits: { matches: 3 } });
  await old.store.remove(id(1));
  await old.store.begin(id(4));
  await old.store.finish(record(4));
  await old.store.begin(id(5));
  await old.store.finish(record(5)); // pushes out 2
  t.open();
  await w.clock.advance(MINUTE);
  assert.deepStrictEqual(w.server.sent(), [id(3)]);
  await old.store.erase();
  assert.strictEqual(await waiting(t), 0);
});

// Every way of saying no, while a request is under way.
for (const [name, no, again] of [
  ['sharing off', (s) => s.setShare(false), (s) => s.setShare(true)],
  ['recording off', (s) => s.setOn(false), (s) => s.setOn(true)],
]) {
  check(name + ' while the request is under way: aborted, emptied, and a late yes brings nothing back', async () => {
    const w = world();
    const t = await family(w);
    await play(t.store, 1);
    await play(t.store, 2);
    await t.store.begin(id(3), { session: SESSION }); // being played
    await t.store.checkpoint(halfway(3));
    const held = gate();
    w.server.respond = (req) => held.p.then(() => ({ status: 200, body: taken(req.body) }));
    await w.clock.advance(5 * S);
    assert.strictEqual(w.server.requests.length, 1);
    const said = no(t.store);
    assert.strictEqual(w.server.requests[0].init.signal.aborted, true); // at once, before anything is written
    await said;
    await flush();
    held.open();
    await w.clock.advance(MINUTE);
    let st = await status(t);
    assert.deepStrictEqual([st.on, st.waiting, st.sent, st.dropped], [false, 0, 0, 0]);
    await t.store.finish(record(3)); // the late end of the match that was being played
    await again(t.store);
    await t.store.finish(record(3));
    await w.clock.advance(DAY);
    st = await status(t);
    assert.deepStrictEqual([st.on, st.waiting, w.server.requests.length], [true, 0, 1]);
    await play(t.store, 4); // only what begins now
    t.share.kick();
    await w.clock.advance(5 * S);
    assert.deepStrictEqual(w.server.requests[1].body.matches.map((m) => m.matchId), [id(4)]);
  });
}

check('erase and remove while the request is under way: aborted, and what is left is sent later', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  await play(t.store, 2);
  w.server.respond = () => 'hang';
  await w.clock.advance(3 * S);
  await t.store.remove(id(1));
  assert.strictEqual(w.server.requests[0].init.signal.aborted, true);
  w.server.respond = (req) => ({ status: 200, body: taken(req.body) });
  await w.clock.advance(5 * S);
  assert.deepStrictEqual(w.server.requests[1].body.matches.map((m) => m.matchId), [id(2)]);
  await play(t.store, 3);
  await t.store.erase();
  await w.clock.advance(HOUR);
  assert.strictEqual(w.server.requests.length, 2);
});

check('off between taking the matches and sending them: no request at all', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  const real = t.store.takeShare;
  t.store.takeShare = (...a) => {
    const p = real(...a);
    t.store.setShare(false);
    return p;
  };
  await w.clock.advance(HOUR);
  assert.strictEqual(w.server.requests.length, 0);
  assert.strictEqual(await waiting(t), 0);
});

check('off between takeShare and settleShare: nothing comes back, whatever is settled', async () => {
  const w = world();
  const t = await family(w, { quiet: true });
  await status(t);
  await play(t.store, 1);
  const r = await t.store.takeShare(DEFAULTS, { max: 5, bytes: 190000 });
  assert.strictEqual(r.items.length, 1);
  await t.store.setShare(false);
  await t.store.setShare(true);
  for (const how of ['done', 'dropped', { retryAt: w.clock.now() + HOUR }, { retryAt: 0 }]) {
    assert.deepStrictEqual(await t.store.settleShare([id(1)], how), { ok: true });
    assert.strictEqual(await waiting(t), 0);
  }
  w.clock.jump(2 * HOUR);
  assert.deepStrictEqual((await t.store.takeShare(DEFAULTS, { max: 5, bytes: 190000 })).items, []);
  assert.deepStrictEqual([(await status(t)).sent, (await status(t)).dropped], [0, 0]);
});

check('clearShare empties the queue and leaves the choice', async () => {
  const w = world();
  const t = await family(w, { quiet: true });
  await t.store.setShare(true);
  await play(t.store, 1);
  await t.store.clearShare();
  const st = await status(t);
  assert.deepStrictEqual([st.choice, st.on, st.waiting], [true, true, 0]);
});

check('off in another tab aborts here at once; without a BroadcastChannel nothing more is sent', async () => {
  for (const noChannel of [false, true]) {
    const w = world();
    const a = await family(w, { noChannel });
    const b = await family(w, { noChannel });
    a.match = b.match = true;
    await play(a.store, 1);
    await play(a.store, 2);
    b.share.stop(); // only one of them sends
    a.match = false;
    const held = gate();
    w.server.respond = (req) => held.p.then(() => ({ status: 200, body: taken(req.body) }));
    await w.clock.advance(5 * S);
    assert.strictEqual(w.server.requests.length, 1);
    await b.store.setShare(false);
    await flush();
    assert.strictEqual(w.server.requests[0].init.signal.aborted, !noChannel);
    held.open();
    await w.clock.advance(HOUR);
    assert.deepStrictEqual([w.server.requests.length, await waiting(a), (await status(a)).sent], [1, 0, 0]);
  }
});

check('two tabs: a match handed to one is left alone by the other for a minute, and sent once', async () => {
  const w = world();
  const a = await family(w);
  const b = await family(w);
  for (let n = 1; n <= 3; n++) await play(a.store, n);
  await w.clock.advance(10 * S);
  assert.deepStrictEqual(w.server.sent(), [id(1), id(2), id(3)]);
  await play(b.store, 4);
  assert.strictEqual((await a.store.takeShare(DEFAULTS, { max: 5, bytes: 190000 })).items.length, 1); // and that tab is closed
  b.share.kick();
  await w.clock.advance(50 * S);
  assert.strictEqual(w.server.requests.length, 1);
  await w.clock.advance(20 * S);
  assert.deepStrictEqual(w.server.sent().slice(3), [id(4)]);
});

check('a match that was cut off is sent if marked, and its real end is sent again', async () => {
  const w = world();
  const t = await family(w);
  w.server.respond = (req) => ({ status: 200, body: taken(req.body, req.body.matches[0].result.status === 'interrupted' ? 'stored' : 'replaced') });
  await t.store.begin(id(1), { session: SESSION });
  await t.store.checkpoint(halfway(1));
  await t.store.begin(id(2)); // not marked
  await t.store.checkpoint(halfway(2));
  w.clock.jump(11 * MINUTE);
  await t.store.recover();
  t.share.kick();
  await w.clock.advance(10 * S);
  assert.deepStrictEqual(w.server.requests.map((r) => r.body.matches.map((m) => [m.matchId, m.result.status])), [[[id(1), 'interrupted']]]);
  await t.store.checkpoint(halfway(1)); // the page had only been asleep
  await t.store.finish(record(1));
  await t.store.finish(record(2));
  t.share.kick();
  await w.clock.advance(10 * S);
  assert.deepStrictEqual(w.server.requests[1].body.matches.map((m) => [m.matchId, m.result.status]), [[id(1), 'completed']]);
  assert.deepStrictEqual([await waiting(t), (await status(t)).sent], [0, 2]);
});

check('the real end arrives while the cut-off one is being sent: it still waits and goes next', async () => {
  const w = world();
  const t = await family(w);
  await t.store.begin(id(1), { session: SESSION });
  await t.store.checkpoint(halfway(1));
  w.clock.jump(11 * MINUTE);
  await t.store.recover();
  const held = gate();
  w.server.respond = (req) => held.p.then(() => ({ status: 200, body: taken(req.body) }));
  await w.clock.advance(3 * S);
  await t.store.finish(record(1));
  held.open();
  await w.clock.advance(10 * S);
  assert.deepStrictEqual(w.server.requests.map((r) => r.body.matches[0].result.status), ['interrupted', 'completed']);
  assert.strictEqual(await waiting(t), 0);
});

check('fifty wait at most and none older than fourteen days; the matches stay on the device', async () => {
  const w = world();
  const t = await family(w, { quiet: true });
  await status(t);
  for (let n = 1; n <= 53; n++) await play(t.store, n);
  let st = await status(t);
  assert.deepStrictEqual([st.waiting, st.dropped, (await t.store.status()).matches], [50, 3, 53]);
  const first = await t.store.takeShare(DEFAULTS, { max: 1, bytes: 190000 });
  assert.strictEqual(first.items[0].id, id(4));
  w.clock.jump(13 * DAY);
  await play(t.store, 54);
  w.clock.jump(2 * DAY);
  st = await status(t);
  assert.deepStrictEqual([st.waiting, st.dropped, (await t.store.status()).matches], [1, 53, 54]);
});

// A match of exactly this many bytes, with characters of two and three bytes.
const sized = (n, bytes) => {
  const room = bytes - Buffer.byteLength(JSON.stringify(record(n, { build: '' })));
  return { build: 'é€'.repeat(Math.floor(room / 5)) + 'x'.repeat(room % 5) };
};

check('150,000 bytes a match and 200,000 a body, measured in UTF-8 with the envelope', async () => {
  const w = world();
  const t = await family(w, { quiet: true });
  await status(t);
  await play(t.store, 1, sized(1, 150001));
  assert.deepStrictEqual([await waiting(t), (await status(t)).dropped, (await t.store.status()).matches], [0, 1, 1]);
  await play(t.store, 2, sized(2, 150000));
  await play(t.store, 3, sized(3, 49900));
  await play(t.store, 4, sized(4, 100000));
  await play(t.store, 5, sized(5, 99932)); // with 4, their comma and the envelope: 200,000 exactly
  await play(t.store, 6, sized(6, 100000));
  await play(t.store, 7, sized(7, 99933)); // one byte too many to go with 6
  t.open();
  await w.clock.advance(MINUTE);
  assert.deepStrictEqual(w.server.requests.map((r) => r.body.matches.map((m) => m.matchId)), [[id(2), id(3)], [id(4), id(5)], [id(6)], [id(7)]]);
  for (const r of w.server.requests) assert.ok(Buffer.byteLength(r.text) <= 200000, String(Buffer.byteLength(r.text)));
  assert.strictEqual(Buffer.byteLength(w.server.requests[1].text), 200000);
  assert.strictEqual(await waiting(t), 0);
});

for (const [code, reason] of [[400, 'bad-request'], [413, 'too-large'], [415, 'bad-type']]) {
  check(code + ' for a batch: one at a time, and only the one that fails alone is dropped', async () => {
    const w = world();
    const t = await family(w);
    for (let n = 1; n <= 7; n++) await play(t.store, n);
    w.server.respond = (req) => (req.body.matches.some((m) => m.matchId === id(3)) ? { status: code, body: { ok: false, reason } } : { status: 200, body: taken(req.body) });
    await w.clock.advance(HOUR);
    assert.deepStrictEqual(w.server.requests.map((r) => r.body.matches.length), [5, 1, 1, 1, 1, 1, 2]);
    const st = await status(t);
    assert.deepStrictEqual([st.waiting, st.sent, st.dropped], [0, 6, 1]);
    for (let i = 1; i < w.server.requests.length; i++) assert.ok(w.server.requests[i].at - w.server.requests[i - 1].at >= 2 * S);
  });
}

check('a server that refuses every request as bad ends the queue in a few requests, not for ever', async () => {
  const w = world();
  const t = await family(w, { quiet: true });
  await status(t);
  for (let n = 1; n <= 20; n++) await play(t.store, n);
  w.server.respond = () => ({ status: 400, body: { ok: false, reason: 'bad-request' } });
  t.open();
  await w.clock.advance(2 * DAY);
  assert.strictEqual(w.server.requests.length, 24); // four batches, and each of their matches once
  // They were at fault, not the sharing: nobody is told that nothing is sent.
  assert.deepStrictEqual([await waiting(t), (await status(t)).dropped, t.share.state().problem], [0, 20, '']);
});

for (const [code, reason] of [[403, 'origin'], [404, 'not-found'], [405, 'method']]) {
  check(code + ': stops until the page is loaded again, and keeps what waits', async () => {
    const w = world();
    const t = await family(w);
    await play(t.store, 1);
    w.server.respond = () => ({ status: code, body: { ok: false, reason } });
    await w.clock.advance(MINUTE);
    t.share.kick();
    t.share.stop();
    t.share.start();
    t.window.fire('online');
    await w.clock.advance(DAY);
    assert.deepStrictEqual([w.server.requests.length, await waiting(t), t.share.state().problem], [1, 1, 'refused']);
    w.server.respond = (req) => ({ status: 200, body: taken(req.body) });
    w.tab();
    await w.clock.advance(MINUTE);
    assert.deepStrictEqual([w.server.requests.length, await waiting(t)], [2, 0]);
  });
}

check('410: the collection is over; the queue goes, the choice stays, nothing more until a reload', async () => {
  const w = world();
  const t = await family(w);
  for (let n = 1; n <= 8; n++) await play(t.store, n);
  w.server.respond = () => ({ status: 410, body: { ok: false, reason: 'closed' } });
  await w.clock.advance(MINUTE);
  await play(t.store, 9);
  t.share.kick();
  await w.clock.advance(DAY);
  assert.deepStrictEqual([w.server.requests.length, t.share.state().problem], [1, 'closed']);
  const st = await status(t);
  assert.deepStrictEqual([st.on, st.choice, st.waiting], [true, null, 1]); // only the one played after
});

// Everything that is not an answer of the table: try again later, lose nothing.
const garbage = {
  'no network': () => 'fail',
  'no answer at all': () => 'hang',
  500: () => ({ status: 500, body: { ok: false, reason: 'unavailable' } }),
  503: () => ({ status: 503, body: '<html>busy</html>' }),
  'a status nobody knows': () => ({ status: 302, body: '' }),
  'not JSON': () => ({ status: 200, body: 'OK!' }),
  'null': () => ({ status: 200, body: 'null' }),
  'no results': () => ({ status: 200, body: { ok: true } }),
  'ok false with 200': (req) => ({ status: 200, body: { ok: false, results: taken(req.body).results } }),
  'one result too few': (req) => ({ status: 200, body: { ok: true, results: taken(req.body).results.slice(1) } }),
  'one too many': (req) => ({ status: 200, body: { ok: true, results: taken(req.body).results.concat({ id: null, status: 'refused' }) } }),
  'no ids': (req) => ({ status: 200, body: { ok: true, results: req.body.matches.map(() => ({ status: 'stored' })) } }),
  'foreign ids': (req) => ({ status: 200, body: { ok: true, results: req.body.matches.map((m, i) => ({ id: id(900 + i), status: 'stored' })) } }),
  'ids in another order': (req) => ({ status: 200, body: { ok: true, results: taken(req.body).results.reverse() } }),
  'stored with id null': (req) => ({ status: 200, body: { ok: true, results: req.body.matches.map(() => ({ id: null, status: 'stored' })) } }),
  'a status of its own': (req) => ({ status: 200, body: taken(req.body, 'queued') }),
  'a 400 from somebody else': () => ({ status: 400, body: '<html>proxy</html>' }),
  'a 410 from somebody else': () => ({ status: 410, body: { ok: false, reason: 'gone' } }),
  'a 403 from somebody else': () => ({ status: 403, body: 'blocked' }),
};
check('garbage, errors and silence: nothing is lost, the wait grows, and there is no loop', async () => {
  for (const [name, respond] of Object.entries(garbage)) {
    const w = world();
    const t = await family(w);
    await play(t.store, 1);
    await play(t.store, 2);
    w.server.respond = respond;
    await w.clock.advance(MINUTE);
    assert.strictEqual(w.server.requests.length, 2, name); // at 2 s and after the first wait of 30 s
    assert.deepStrictEqual([await waiting(t), (await status(t)).sent, (await status(t)).dropped, t.share.state().problem], [2, 0, 0, 'later'], name);
    w.server.respond = (req) => ({ status: 200, body: taken(req.body) });
    await w.clock.advance(5 * MINUTE);
    assert.deepStrictEqual([await waiting(t), (await status(t)).sent, t.share.state().problem], [0, 2, ''], name);
  }
});

check('the waits: 30 s, 2 min, 10 min, 1 h, then 6 h, each a fifth more or less, and a success starts over', async () => {
  for (const [r, factor] of [[0, 0.8], [0.5, 1], [0.999999, 1.2]]) {
    const w = world();
    const t = await family(w, { random: () => r });
    await play(t.store, 1);
    w.server.respond = () => 'fail';
    await w.clock.advance(20 * HOUR);
    const at = w.server.requests.map((q) => q.at);
    const waits = at.slice(1).map((v, i) => (v - at[i]) / S);
    assert.deepStrictEqual(waits.slice(0, 6).map(Math.round), [30, 120, 600, 3600, 21600, 21600].map((s) => Math.round(s * factor)), 'random ' + r);
    assert.ok(w.server.requests.length <= 9);
    w.server.respond = (req) => ({ status: 200, body: taken(req.body) });
    await w.clock.advance(8 * HOUR);
    await play(t.store, 2);
    w.server.respond = () => 'fail';
    const n = w.server.requests.length;
    t.share.kick();
    await w.clock.advance(MINUTE);
    assert.strictEqual(w.server.requests.length, n + 2);
  }
});

check('Retry-After is waited out, however short the wait would have been', async () => {
  for (const [code, reason] of [[429, 'slow-down'], [429, 'full'], [503, 'unavailable']]) {
    const w = world();
    const t = await family(w);
    await play(t.store, 1);
    w.server.respond = () => ({ status: code, headers: { 'Retry-After': '7200' }, body: { ok: false, reason } });
    await w.clock.advance(3 * S);
    w.server.respond = (req) => ({ status: 200, body: taken(req.body) });
    t.share.kick();
    t.window.fire('online');
    await w.clock.advance(2 * HOUR - 5 * S);
    assert.strictEqual(w.server.requests.length, 1);
    await w.clock.advance(10 * S);
    assert.deepStrictEqual([w.server.requests.length, await waiting(t)], [2, 0]);
  }
});

check('a reload does not start a storm: the wait is kept in the queue', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  w.server.respond = () => 'fail';
  await w.clock.advance(20 * MINUTE); // three failures: the next wait is an hour
  assert.strictEqual(w.server.requests.length, 4);
  t.share.close();
  for (let i = 0; i < 20; i++) {
    const p = w.tab();
    p.share.kick();
    await w.clock.advance(30 * S);
    p.share.close();
  }
  assert.strictEqual(w.server.requests.length, 4);
  const last = w.tab();
  await w.clock.advance(HOUR);
  assert.strictEqual(w.server.requests.length, 5);
  await w.clock.advance(5 * HOUR); // the count of failures was kept too
  assert.strictEqual(w.server.requests.length, 5);
  assert.strictEqual(last.share.state().problem, 'later');
});

check('offline: nothing is tried and nothing is counted; back online it goes in two seconds', async () => {
  const w = world();
  const t = await family(w);
  t.window.navigator.onLine = false;
  for (let n = 1; n <= 3; n++) await play(t.store, n);
  await w.clock.advance(DAY);
  assert.deepStrictEqual([w.server.requests.length, t.share.state().problem], [0, 'offline']);
  t.window.navigator.onLine = true;
  t.window.fire('online');
  await w.clock.advance(3 * S);
  assert.deepStrictEqual([w.server.sent(), await waiting(t), t.share.state().problem], [[1, 2, 3].map(id), 0, '']);
});

check('the line goes down during a request: no wait is added', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  w.server.respond = () => {
    t.window.navigator.onLine = false;
    return 'fail';
  };
  await w.clock.advance(HOUR);
  w.server.respond = (req) => ({ status: 200, body: taken(req.body) });
  t.window.navigator.onLine = true;
  t.window.fire('online');
  await w.clock.advance(3 * S);
  assert.deepStrictEqual([w.server.requests.length, await waiting(t)], [2, 0]);
});

check('nothing starts while a match is on or the page is hidden; what is under way may end', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  t.match = true;
  t.share.kick();
  await w.clock.advance(HOUR);
  assert.strictEqual(w.server.requests.length, 0);
  t.match = false;
  await w.clock.advance(6 * S);
  assert.strictEqual(w.server.requests.length, 1);
  await play(t.store, 2);
  t.window.document.hidden = true;
  t.share.kick();
  await w.clock.advance(HOUR);
  assert.strictEqual(w.server.requests.length, 1);
  const held = gate();
  w.server.respond = (req) => held.p.then(() => ({ status: 200, body: taken(req.body) }));
  t.window.document.hidden = false;
  t.window.document.fire('visibilitychange');
  await w.clock.advance(3 * S);
  t.match = true;
  held.open();
  await w.clock.advance(S);
  assert.deepStrictEqual([w.server.requests.length, await waiting(t), w.server.requests[1].init.signal.aborted], [2, 0, false]);
});

check('a match that begins while the store is answering: no request until it is over', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  const real = t.store.takeShare;
  t.store.takeShare = (...a) => {
    t.match = true;
    return real(...a);
  };
  await w.clock.advance(MINUTE);
  assert.strictEqual(w.server.requests.length, 0);
  t.store.takeShare = real;
  t.match = false;
  await w.clock.advance(6 * S);
  assert.strictEqual(w.server.requests.length, 1);
});

check('15 seconds and the request is given up', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  w.server.respond = () => 'hang';
  await w.clock.advance(16 * S);
  assert.deepStrictEqual([w.server.requests[0].init.signal.aborted, t.share.state().sending], [false, true]);
  await w.clock.advance(2 * S);
  assert.deepStrictEqual([w.server.requests[0].init.signal.aborted, t.share.state().sending, t.share.state().problem], [true, false, 'later']);
});

check('one request at a time, however often it is kicked', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  w.server.respond = () => 'hang';
  for (let i = 0; i < 10; i++) {
    t.share.kick();
    await w.clock.advance(S);
  }
  assert.strictEqual(w.server.requests.length, 1);
});

check('stop aborts and sends nothing until start; close is for good', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  w.server.respond = () => 'hang';
  await w.clock.advance(3 * S);
  t.share.stop();
  assert.strictEqual(w.server.requests[0].init.signal.aborted, true);
  t.share.kick();
  await w.clock.advance(HOUR);
  assert.strictEqual(w.server.requests.length, 1);
  w.server.respond = (req) => ({ status: 200, body: taken(req.body) });
  t.share.start();
  await w.clock.advance(3 * S);
  assert.deepStrictEqual([w.server.requests.length, await waiting(t)], [2, 0]);
  await play(t.store, 2);
  t.share.close();
  t.share.start();
  t.share.kick();
  await w.clock.advance(HOUR);
  assert.deepStrictEqual([w.server.requests.length, w.channels.size], [2, 0]);
});

check('a disk too full to write down an answer does not send the same thing again and again', async () => {
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  w.server.respond = (req) => {
    w.idb.fail('commit', 'QuotaExceededError', 1000);
    return { status: 200, body: taken(req.body) };
  };
  await w.clock.advance(DAY);
  w.idb.calm();
  assert.ok(w.server.requests.length >= 1 && w.server.requests.length <= 2, String(w.server.requests.length));
});

check('no IndexedDB, refused, full or closed under it: quiet, nothing sent, nothing thrown', async () => {
  const broken = [null, { open: () => null }, { open: () => assert.fail('refused') }];
  for (const indexedDB of broken) {
    const w = world();
    const t = w.tab({ indexedDB });
    t.share.kick();
    await w.clock.advance(DAY);
    assert.strictEqual(w.server.requests.length, 0);
  }
  const w = world();
  const t = await family(w);
  await play(t.store, 1);
  w.idb.fail('commit', 'QuotaExceededError', 3);
  await w.clock.advance(HOUR);
  assert.deepStrictEqual([w.server.requests.length, await waiting(t)], [1, 0]);
  await play(t.store, 2);
  w.idb.drop('fightsoccer-playtests', true);
  t.share.kick();
  await w.clock.advance(HOUR);
  assert.strictEqual(w.server.requests.length, 2);
  await t.store.close();
  t.share.kick();
  await w.clock.advance(HOUR);
  assert.strictEqual(w.server.requests.length, 2);
});

check('a playing() or onChange that throws harms nothing', async () => {
  const w = world();
  const t = w.tab({ quiet: true });
  await t.store.setFamily();
  await t.store.shareStatus(DEFAULTS);
  await play(t.store, 1);
  const h = t.PlayShare.open({
    store: t.store,
    url: 'https://play.example.invalid',
    defaults: DEFAULTS,
    onChange: () => assert.fail('onChange'),
    playing: () => false,
    fetch: () => assert.fail('fetch'),
    now: w.clock.now,
    timers: w.clock.timers,
  });
  await w.clock.advance(MINUTE);
  assert.strictEqual(h.state().problem, 'later');
  assert.strictEqual(await waiting(t), 1);
});

check('no Math.random, no console, no storage of its own in the sender; the limits are those of the wire', async () => {
  const code = SHARE.replace(/\/\/.*$/gm, '');
  assert.ok(!/Math\.random|console\.|localStorage|sessionStorage|cookie|sendBeacon|WebSocket|XMLHttpRequest|indexedDB/.test(code));
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|Math\.random/.test(STORE.replace(/\/\/.*$/gm, '')));
  const t = world().tab();
  assert.deepStrictEqual(t.PlayShare.LIMITS, { batch: 5, body: 200000, match: 150000, timeoutMs: 15000 });
});

check('the game and the server agree: sizes, days kept, and the addresses the game is played at', async () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '../../..', f), 'utf8');
  const server = (await import('../../../playdata-server/worker.mjs')).default.LIMITS;
  const { batch, body, match } = world().tab().PlayShare.LIMITS;
  assert.deepStrictEqual({ batch, body, match }, { batch: server.batch, body: server.body, match: server.match });
  const toml = read('playdata-server/wrangler.toml');
  const kept = /RETAIN_DAYS = "(\d+)"/.exec(toml)[1];
  assert.strictEqual(/KEPT_DAYS = (\d+)/.exec(read('js/playtest.js'))[1], kept); // what SETTINGS promises
  const origins = /ALLOWED_ORIGINS = "([^"]+)"/.exec(toml)[1].split(',');
  for (const at of origins) assert.strictEqual(new URL(at).origin, at);
});

(async () => {
  let failed = 0;
  for (const c of checks) {
    try {
      await c.run();
      console.log('  ok  ' + c.name);
    } catch (e) {
      failed++;
      console.log('FAIL  ' + c.name + '\n      ' + String(e.stack || e).split('\n').slice(0, 12).join('\n      '));
    }
  }
  console.log(checks.length - failed + ' of ' + checks.length + ' checks of sharing passed');
  if (failed) process.exitCode = 1;
})();
