'use strict';
// Checks js/playstore.js: in Node against fakeidb.js, then in a real headless Chrome (browsercheck.js).
//   node tools/wave5/store/check.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { fake } = require('./fakeidb.js');
const { id, record, halfway } = require('./records.js');
const { importFiles, validateMatch } = require('../input/input.js');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../../js/playstore.js'), 'utf8');
function load() {
  const window = {};
  new Function('window', SOURCE)(window);
  return window.FS.PlayStore;
}
const PlayStore = load();
const NAME = 'fightsoccer-playtests';
const MINUTE = 60000;

// A store on a database of its own, with a clock the check moves. fresh: nobody has touched the switch.
async function setup(o) {
  o = o || {};
  const idb = o.idb || fake();
  const time = { t: Date.UTC(2026, 11, 27, 12) };
  const open = (more) => PlayStore.open(Object.assign({ indexedDB: idb, now: () => time.t, limits: o.limits }, more));
  const s = open();
  if (!o.fresh) assert.deepStrictEqual(await s.setOn(true), { ok: true, on: true });
  return { s, idb, time, open };
}
const play = async (s, n, over) => {
  assert.strictEqual((await s.begin(id(n))).ok, true);
  return s.finish(record(n, over));
};
const exported = async (s) => {
  const r = await s.exportFile();
  assert.strictEqual(r.ok, true);
  return JSON.parse(r.text).matches;
};
const ids = async (s) => (await exported(s)).map((m) => m.matchId);
const no = (reason) => ({ ok: false, reason });
const stored = (how, evicted) => ({ ok: true, stored: how, evicted: evicted || 0 });

const checks = [];
const check = (name, run) => checks.push({ name, run });

check('on until somebody says no; on and off are kept in the database', async () => {
  const { s, open } = await setup({ fresh: true });
  const st = await s.status();
  assert.deepStrictEqual(st, { ok: true, on: true, matches: 0, bytes: 0, limits: { matches: 100, bytes: 8000000 }, playing: 0, interrupted: 0, evicted: 0, durable: false });
  await s.setOn(false);
  assert.strictEqual((await open().status()).on, false); // the no is there for the next page too
  await s.erase();
  assert.strictEqual((await s.status()).on, false); // and deleting the matches does not take it back
  assert.deepStrictEqual(await s.begin(id(1)), no('off'));
  assert.deepStrictEqual(await s.checkpoint(halfway(1)), no('off'));
  assert.deepStrictEqual(await s.finish(record(1)), no('off'));
  await s.setOn(true);
  assert.strictEqual((await open().status()).on, true);
  await s.setOn('yes'); // only true is yes
  assert.strictEqual((await s.status()).on, false);
});

check('turning it off forgets the match being played', async () => {
  const { s } = await setup();
  await s.begin(id(1));
  await s.checkpoint(halfway(1));
  await s.setOn(false);
  assert.deepStrictEqual(await s.finish(record(1)), no('off'));
  await s.setOn(true);
  assert.deepStrictEqual(await s.finish(record(1)), no('not-started'));
  assert.strictEqual((await s.status()).playing, 0);
});

check('begin, checkpoint, finish; the export imports cleanly and the name says date and number', async () => {
  const { s } = await setup();
  await s.begin(id(1));
  assert.strictEqual((await s.status()).playing, 1);
  assert.deepStrictEqual(await s.checkpoint(halfway(1)), { ok: true });
  assert.deepStrictEqual(await s.finish(record(1)), stored('new'));
  const r = await s.exportFile();
  assert.strictEqual(r.name, 'fight-soccer-playtests-2026-12-27-1.json');
  assert.strictEqual(r.matches, 1);
  const got = importFiles([{ name: r.name, text: r.text }]);
  assert.deepStrictEqual([got.counts.accepted, got.diagnostics], [1, []]);
  assert.deepStrictEqual(got.matches[0], record(1));
  const st = await s.status();
  assert.deepStrictEqual([st.matches, st.playing, st.bytes], [1, 0, Buffer.byteLength(JSON.stringify(record(1)))]);
});

check('an empty export is a file the importer takes', async () => {
  const { s } = await setup({ off: true });
  const r = await s.exportFile();
  assert.deepStrictEqual([r.matches, importFiles([{ name: r.name, text: r.text }]).diagnostics], [0, []]);
});

check('the record is copied when handed over', async () => {
  const { s } = await setup();
  s.begin(id(1)); // not waited for: calls keep their order
  const m = record(1);
  const p = s.finish(m);
  m.build = 'changed';
  m.events.length = 0;
  assert.deepStrictEqual(await p, stored('new'));
  assert.deepStrictEqual((await exported(s))[0], record(1));
});

check('light validation: source, id, top-level keys', async () => {
  const { s } = await setup();
  await s.begin(id(1));
  const loop = record(1);
  loop.context = { loop };
  for (const bad of [null, 5, [], record(1, { source: 'synthetic' }), record(1, { matchId: 'sim-1' }), record(1, { name: 'x' }), loop]) {
    assert.deepStrictEqual(await s.finish(bad), no('bad-record'));
    assert.deepStrictEqual(await s.checkpoint(bad), no('bad-record'));
  }
  assert.deepStrictEqual(await s.begin('m-12'), no('bad-record'));
  assert.deepStrictEqual(await s.begin(undefined), no('bad-record'));
  assert.strictEqual((await s.status()).matches, 0);
});

check('finish wants a marker; the same match again is a duplicate and the first stays', async () => {
  const { s } = await setup();
  assert.deepStrictEqual(await s.finish(record(1)), no('not-started'));
  assert.deepStrictEqual(await s.checkpoint(halfway(1)), no('not-started'));
  assert.deepStrictEqual(await play(s, 1), stored('new'));
  assert.deepStrictEqual(await s.finish(record(1, { build: 'v99' })), stored('duplicate'));
  assert.deepStrictEqual(await s.checkpoint(halfway(1)), no('not-started')); // a late one
  assert.strictEqual((await exported(s))[0].build, 'v37');
});

check('discard, remove and erase; a finish after any of them stores nothing', async () => {
  const { s } = await setup({ limits: { matches: 2 } });
  await s.begin(id(1));
  assert.deepStrictEqual(await s.discard(id(1)), { ok: true });
  assert.deepStrictEqual(await s.finish(record(1)), no('not-started'));
  for (const n of [2, 3, 4]) await play(s, n);
  assert.deepStrictEqual(await s.remove(id(3)), { ok: true, removed: true });
  assert.deepStrictEqual(await s.remove(id(3)), { ok: true, removed: false });
  assert.deepStrictEqual(await s.remove(7), { ok: true, removed: false });
  assert.deepStrictEqual(await ids(s), [id(4)]);
  await s.begin(id(5));
  assert.deepStrictEqual(await s.erase(), { ok: true });
  assert.deepStrictEqual(await s.finish(record(5)), no('not-started'));
  const st = await s.status();
  assert.deepStrictEqual([st.on, st.matches, st.bytes, st.playing, st.evicted], [true, 0, 0, 0, 0]);
});

check('the 101st match pushes out the first', async () => {
  const { s } = await setup();
  let last;
  for (let n = 1; n <= 101; n++) last = await play(s, n);
  assert.deepStrictEqual(last, stored('new', 1));
  const kept = await ids(s);
  assert.deepStrictEqual([kept.length, kept[0], kept[99]], [100, id(2), id(101)]);
  const st = await s.status();
  assert.deepStrictEqual([st.matches, st.evicted], [100, 1]);
});

check('the byte limit is exact UTF-8, and one match over it pushes nothing out', async () => {
  const size = (m) => Buffer.byteLength(JSON.stringify(m));
  const wide = (n) => record(n, { build: 'é€' }); // two and three bytes a character
  const one = size(wide(1));
  const { s } = await setup({ limits: { bytes: one * 2 } });
  for (const n of [1, 2]) {
    await s.begin(id(n));
    assert.deepStrictEqual(await s.finish(wide(n)), stored('new'));
  }
  assert.strictEqual((await s.status()).bytes, one * 2);
  await s.begin(id(3));
  const huge = record(3, { build: 'x'.repeat(one * 2) });
  assert.deepStrictEqual(await s.finish(huge), no('too-large'));
  assert.deepStrictEqual(await s.checkpoint(huge), no('too-large'));
  assert.deepStrictEqual(await ids(s), [id(1), id(2)]);
  assert.deepStrictEqual(await s.finish(wide(3)), stored('new', 1));
  assert.deepStrictEqual(await ids(s), [id(2), id(3)]);
});

check('a quota error at a request or at commit: the oldest quarter goes, once', async () => {
  for (const where of ['put', 'commit', 'throw:put']) {
    const { s, idb } = await setup();
    for (let n = 1; n <= 8; n++) await play(s, n);
    await s.begin(id(9));
    idb.fail(where, 'QuotaExceededError');
    assert.deepStrictEqual(await s.finish(record(9)), stored('new', 2), where);
    assert.deepStrictEqual(await ids(s), [3, 4, 5, 6, 7, 8, 9].map(id), where);
    assert.strictEqual((await s.status()).evicted, 2);
  }
});

check('quota twice: reason quota, and what was there is untouched', async () => {
  const { s, idb } = await setup();
  for (let n = 1; n <= 8; n++) await play(s, n);
  await s.begin(id(9));
  idb.fail('commit', 'QuotaExceededError', 2);
  assert.deepStrictEqual(await s.finish(record(9)), no('quota'));
  assert.deepStrictEqual(await ids(s), [1, 2, 3, 4, 5, 6, 7, 8].map(id));
  const st = await s.status();
  assert.deepStrictEqual([st.matches, st.evicted, st.playing], [8, 0, 1]);
  assert.deepStrictEqual(await s.finish(record(9)), stored('new')); // the marker was still there
});

check('recover: a marker older than ten minutes becomes an interrupted match, or counts as lost', async () => {
  const { s, time } = await setup();
  await s.begin(id(1));
  await s.checkpoint(halfway(1));
  await s.begin(id(2));
  time.t += 10 * MINUTE;
  assert.deepStrictEqual(await s.recover(), { ok: true, recovered: 0, lost: 0, evicted: 0 });
  await s.begin(id(3)); // alive
  time.t += 1;
  assert.deepStrictEqual(await s.recover(), { ok: true, recovered: 1, lost: 1, evicted: 0 });
  assert.deepStrictEqual(await s.recover(), { ok: true, recovered: 0, lost: 0, evicted: 0 });
  const [m, more] = await exported(s);
  assert.strictEqual(more, undefined);
  assert.deepStrictEqual(validateMatch(m), []);
  assert.deepStrictEqual([m.result.status, m.result.ending, m.result.winner], ['interrupted', null, null]);
  assert.deepStrictEqual(Object.values(m.coverage), Array(6).fill('partial'));
  const st = await s.status();
  assert.deepStrictEqual([st.matches, st.interrupted, st.playing], [1, 1, 1]);
});

check('recover leaves a match that had finished alone, and families that were never whole', async () => {
  const { s, time } = await setup();
  await s.begin(id(1));
  await s.checkpoint(record(1)); // full time, but the page closed before finish
  await s.begin(id(2));
  const m = halfway(2);
  m.coverage.shots = 'absent';
  m.events = m.events.filter((e) => e.type !== 'shot').map((e) => (e.type === 'goal' ? Object.assign(e, { shotId: null }) : e));
  await s.checkpoint(m);
  await play(s, 3);
  await s.begin(id(3)); // a marker again for a match already kept
  time.t += 11 * MINUTE;
  assert.strictEqual((await s.recover()).recovered, 2);
  const by = new Map((await exported(s)).map((x) => [x.matchId, x]));
  assert.deepStrictEqual(by.get(id(1)), record(1));
  assert.strictEqual(by.get(id(2)).coverage.shots, 'absent');
  assert.strictEqual(by.get(id(3)).result.status, 'completed');
  assert.deepStrictEqual(validateMatch(by.get(id(2))), []);
});

check('a finish after recover replaces the interrupted match, also after a lost one', async () => {
  const { s, time } = await setup();
  await s.begin(id(1));
  await s.checkpoint(halfway(1));
  await s.begin(id(2));
  time.t += 11 * MINUTE;
  await s.recover();
  assert.deepStrictEqual(await s.finish(record(1)), stored('replaced'));
  assert.deepStrictEqual(await s.finish(record(1)), stored('duplicate'));
  assert.deepStrictEqual(await s.finish(record(2)), stored('new'));
  assert.deepStrictEqual(await s.finish(record(3)), no('not-started'));
  assert.deepStrictEqual((await exported(s)).map((m) => m.result.status), ['completed', 'completed']);
  assert.strictEqual((await s.status()).interrupted, 0);
});

check('a page that only slept: its checkpoint brings the marker back', async () => {
  const { s, time } = await setup();
  await s.begin(id(1));
  await s.checkpoint(halfway(1));
  await s.begin(id(2));
  time.t += 11 * MINUTE;
  await s.recover();
  for (const n of [1, 2]) assert.deepStrictEqual(await s.checkpoint(halfway(n)), { ok: true });
  assert.strictEqual((await s.status()).playing, 2);
  assert.deepStrictEqual(await s.finish(record(1)), stored('replaced'));
  time.t += 11 * MINUTE;
  assert.strictEqual((await s.recover()).recovered, 1);
});

check('remove and erase are final also after recover', async () => {
  const { s, time } = await setup();
  await s.begin(id(1));
  await s.checkpoint(halfway(1));
  await s.begin(id(2));
  time.t += 11 * MINUTE;
  await s.recover();
  await s.remove(id(1));
  assert.deepStrictEqual(await s.finish(record(1)), no('not-started'));
  await s.erase();
  assert.deepStrictEqual(await s.checkpoint(halfway(2)), no('not-started'));
  assert.deepStrictEqual(await s.finish(record(2)), no('not-started'));
});

check('a clock that jumps back takes nothing live and strands nothing', async () => {
  const { s, time } = await setup();
  await s.begin(id(1));
  await s.checkpoint(halfway(1));
  time.t -= 24 * 60 * MINUTE;
  assert.strictEqual((await s.recover()).recovered, 0);
  time.t += 11 * MINUTE;
  assert.strictEqual((await s.recover()).recovered, 1);
});

check('two tabs: one match is kept once, recovered once, and erase reaches both', async () => {
  const { s, time, open } = await setup();
  const b = open();
  await s.begin(id(1));
  const both = await Promise.all([s.finish(record(1)), b.finish(record(1, { build: 'v99' }))]);
  assert.deepStrictEqual(both.map((r) => r.stored).sort(), ['duplicate', 'new']);
  await s.begin(id(2));
  await s.checkpoint(halfway(2));
  time.t += 11 * MINUTE;
  const r = await Promise.all([s.recover(), b.recover()]);
  assert.strictEqual(r[0].recovered + r[1].recovered, 1);
  await b.begin(id(3));
  await Promise.all([s.erase(), b.finish(record(4))]);
  assert.deepStrictEqual(await b.finish(record(3)), no('not-started'));
  assert.strictEqual((await b.status()).matches, 0);
});

check('a transaction that fails changes nothing and says so', async () => {
  const { s, idb } = await setup();
  await play(s, 1);
  await s.begin(id(2));
  for (const where of ['get', 'put', 'delete', 'commit', 'throw:get', 'throw:put']) {
    idb.fail(where, 'UnknownError');
    assert.deepStrictEqual(await s.finish(record(2)), no('failed'), where);
  }
  for (const call of ['status', 'exportFile', 'recover', 'erase', 'remove', 'discard', 'setOn']) {
    idb.fail('commit', 'AbortError');
    assert.deepStrictEqual(await s[call](id(1)), no('failed'), call);
  }
  assert.deepStrictEqual(await ids(s), [id(1)]);
  assert.strictEqual((await s.status()).playing, 1);
});

check('no IndexedDB, denied, throwing, erroring, blocked or hanging: a reason, and the next call tries again', async () => {
  for (const indexedDB of [null, {}, { open: () => null }]) {
    const s = PlayStore.open({ indexedDB, limits: { openMs: 20 } });
    for (const call of ['status', 'setOn', 'begin', 'finish', 'recover', 'exportFile', 'erase']) {
      const r = await s[call](call === 'finish' ? record(1) : id(1));
      assert.strictEqual(r.ok, false);
      assert.ok(['unavailable', 'blocked'].includes(r.reason), call + ' ' + r.reason);
    }
  }
  assert.deepStrictEqual(await load().open().status(), no('unavailable')); // a window without indexedDB
  const idb = fake();
  const s = PlayStore.open({ indexedDB: idb, limits: { openMs: 30 } });
  for (const [where, name, reason] of [
    ['open', 'SecurityError', 'unavailable'],
    ['openError', 'UnknownError', 'unavailable'],
    ['openError', 'QuotaExceededError', 'quota'],
    ['openBlocked', 'x', 'blocked'],
    ['openHang', 'x', 'blocked'],
    ['transaction', 'UnknownError', 'failed'],
  ]) {
    idb.fail(where, name, where === 'transaction' ? 2 : 1);
    assert.deepStrictEqual(await s.status(), no(reason), where);
  }
  assert.strictEqual((await s.status()).ok, true);
});

check('a transaction that never ends is given up, with nothing written', async () => {
  const { s, idb } = await setup({ limits: { txMs: 30 } });
  await s.begin(id(1));
  idb.fail('hang');
  assert.deepStrictEqual(await s.finish(record(1)), no('failed'));
  assert.strictEqual((await s.status()).matches, 0);
});

check('a database from a later version is unavailable and left as it was', async () => {
  const idb = fake();
  idb.plant(NAME, 2);
  const s = PlayStore.open({ indexedDB: idb });
  for (const r of [await s.status(), await s.setOn(true), await s.erase()]) assert.deepStrictEqual(r, no('unavailable'));
  assert.deepStrictEqual([idb.database(NAME).version, [...idb.database(NAME).stores.get('later')]], [2, [['kept', 1]]]);
  const odd = fake();
  odd.plant(NAME, 1);
  assert.deepStrictEqual(await PlayStore.open({ indexedDB: odd }).status(), no('unavailable'));
});

check('closes for another tab, and reopens after closing by itself or vanishing', async () => {
  const { s, idb } = await setup();
  await play(s, 1);
  for (const quietly of [false, true]) {
    idb.drop(NAME, quietly);
    assert.strictEqual((await s.status()).matches, 1, 'quietly ' + quietly);
  }
  await s.begin(id(2));
  assert.strictEqual(idb.deleteDatabase(NAME), 0); // nothing left holding it
  assert.deepStrictEqual(await s.finish(record(2)), no('not-started')); // a new, empty one
  assert.strictEqual((await s.status()).matches, 0);
});

check('close lets calls under way end, then refuses', async () => {
  const { s, idb } = await setup();
  s.begin(id(1));
  const p = s.finish(record(1));
  assert.deepStrictEqual(await s.close(), { ok: true });
  assert.deepStrictEqual(await p, stored('new'));
  assert.deepStrictEqual(await s.status(), no('unavailable'));
  await new Promise((go) => setImmediate(go));
  assert.strictEqual(idb.database(NAME).connections.size, 0);
});

const SESSION = 's-' + '1'.repeat(32);
const BOTH = { family: true, public: false };
const take = (s, want) => s.takeShare(BOTH, Object.assign({ max: 5, bytes: 199933 }, want));

check('the choice and the family mark are kept; a default counts only where nobody has chosen', async () => {
  const { s, open } = await setup();
  const at = (x) => [x.on, x.choice, x.family, x.waiting];
  assert.deepStrictEqual(await s.shareStatus(BOTH), { ok: true, on: false, choice: null, family: false, waiting: 0, sent: 0, dropped: 0 });
  assert.deepStrictEqual(at(await s.shareStatus({ family: false, public: true })), [true, null, false, 0]);
  assert.deepStrictEqual(await s.setFamily(), { ok: true });
  assert.deepStrictEqual(at(await open().shareStatus(BOTH)), [true, null, true, 0]);
  await s.setShare(false);
  assert.deepStrictEqual(at(await open().shareStatus(BOTH)), [false, false, true, 0]);
  await s.setFamily(); // never changes a choice
  assert.deepStrictEqual(at(await s.shareStatus(BOTH)), [false, false, true, 0]);
  await s.setShare(true);
  await s.erase();
  assert.deepStrictEqual(at(await s.shareStatus({})), [true, true, true, 0]);
  await s.setOn(false); // recording off is sharing off
  assert.deepStrictEqual(at(await s.shareStatus(BOTH)), [false, true, true, 0]);
});

check('a marked match waits, is handed out once a minute, and goes when it is settled', async () => {
  const { s, time } = await setup();
  await s.setShare(true);
  for (const n of [1, 2, 3]) {
    await s.begin(id(n), { session: SESSION });
    await s.finish(record(n));
  }
  await play(s, 4); // no session
  const r = await take(s, { max: 2 });
  assert.deepStrictEqual([r.session, r.items.map((i) => i.id)], [SESSION, [id(1), id(2)]]);
  assert.deepStrictEqual(JSON.parse(r.items[0].text), record(1));
  assert.deepStrictEqual((await take(s)).items.map((i) => i.id), [id(3)]);
  const none = await take(s);
  assert.deepStrictEqual([none.items, none.waitUntil], [[], time.t + MINUTE]);
  await s.settleShare([id(1)], 'done');
  await s.settleShare([id(2)], 'dropped');
  await s.settleShare([id(3)], { retryAt: time.t + 5 * MINUTE, fails: 2 });
  assert.deepStrictEqual([(await take(s)).waitUntil, (await take(s)).fails], [time.t + 5 * MINUTE, 2]);
  time.t += 5 * MINUTE;
  assert.deepStrictEqual((await take(s)).items.map((i) => i.id), [id(3)]);
  const st = await s.shareStatus(BOTH);
  assert.deepStrictEqual([st.waiting, st.sent, st.dropped], [1, 1, 1]);
  assert.strictEqual((await s.status()).matches, 4); // nothing left the device's own list
});

check('pushed out and removed matches leave the queue; a failed transaction changes nothing in it', async () => {
  const { s, idb } = await setup({ limits: { matches: 2 } });
  await s.setShare(true);
  const marked = async (n) => {
    await s.begin(id(n), { session: SESSION });
    return s.finish(record(n));
  };
  for (const n of [1, 2, 3]) await marked(n);
  assert.deepStrictEqual([(await s.shareStatus(BOTH)).waiting, (await s.shareStatus(BOTH)).dropped], [2, 1]);
  await s.remove(id(2));
  assert.strictEqual((await s.shareStatus(BOTH)).waiting, 1);
  for (const call of [() => take(s), () => s.settleShare([id(3)], 'done'), () => s.setShare(false), () => s.clearShare()]) {
    idb.fail('commit', 'AbortError');
    assert.deepStrictEqual(await call(), no('failed'));
  }
  assert.deepStrictEqual((await take(s)).items.map((i) => i.id), [id(3)]);
});

check('whoever watches hears of a no before it is written and again after; a yes says nothing', async () => {
  const { s, open } = await setup();
  let heard = 0;
  const stop = open().watch(() => heard++);
  await s.setShare(true);
  await s.setOn(true);
  assert.strictEqual(heard, 0);
  for (const call of [() => s.setShare(false), () => s.setOn(false), () => s.erase(), () => s.remove(id(1))]) {
    const before = heard;
    const p = call();
    assert.strictEqual(heard, before + 1);
    await p;
    assert.strictEqual(heard, before + 2);
  }
  stop();
  await s.erase();
  assert.strictEqual(heard, 8);
});

check('the database has its own name; no web storage, cookies, caches or network in the file', async () => {
  const { idb } = await setup();
  assert.ok(idb.database('fightsoccer-playtests'));
  const code = SOURCE.replace(/\/\/.*$/gm, '');
  assert.ok(!/localStorage|sessionStorage|cookie|caches|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|Math\.random/.test(code));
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
  console.log(checks.length - failed + ' of ' + checks.length + ' checks in Node passed');
  const real = await require('./browsercheck.js').run();
  if (failed || real.failed) process.exitCode = 1;
})();
