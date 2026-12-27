'use strict';
// A made-up page for the sender's checks: a clock and timers the check moves, a server that answers as told,
// tabs that share one stand-in database and one BroadcastChannel. Nothing waits and nothing goes out.
// Development only.
const fs = require('fs');
const path = require('path');
const { webcrypto } = require('crypto');
const { fake } = require('../store/fakeidb.js');
const { id, record, halfway } = require('../store/records.js');

const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
const STORE = read('../../../js/playstore.js');
const SHARE = read('../../../js/playshare.js');
// js/playstore.js as it was before sharing (main at 50ee42d), for a tab that still runs it.
const OLD = read('oldstore.js');

const DEFAULTS = { family: true, public: false };
const URL_ = 'http://127.0.0.1:8999';

const flush = async () => {
  for (let i = 0; i < 400; i++) await new Promise((go) => setImmediate(go));
};

function clock() {
  let t = Date.UTC(2026, 11, 27, 12);
  let n = 0;
  const waiting = new Map();
  const c = {
    now: () => t,
    jump: (ms) => (t += ms),
    timers: {
      setTimeout: (f, ms) => (waiting.set(++n, { at: t + ms, f }), n),
      clearTimeout: (x) => void waiting.delete(x),
    },
    // Moves the clock on, running what falls due on the way and letting each step finish.
    async advance(ms) {
      const end = t + ms;
      await flush();
      for (;;) {
        let next = null;
        for (const [key, w] of waiting) if (w.at <= end && (!next || w.at < next[1].at)) next = [key, w];
        if (!next) break;
        waiting.delete(next[0]);
        t = Math.max(t, next[1].at);
        next[1].f();
        await flush();
      }
      t = end;
    },
  };
  return c;
}

// The answer of a server that takes everything.
const taken = (body, status) => ({ ok: true, results: body.matches.map((m) => ({ id: m.matchId, status: status || 'stored' })) });

// respond(request) gives { status, body (object or text), headers }, 'fail', 'hang', or a promise of those.
function server(c) {
  const s = {
    requests: [],
    respond: (req) => ({ status: 200, body: taken(req.body) }),
    fetch(url, init) {
      const req = { url, init, at: c.now(), text: init.body, body: JSON.parse(init.body) };
      s.requests.push(req);
      const answer = (a) => {
        if (a === 'fail') return Promise.reject(new TypeError('Failed to fetch'));
        if (a === 'hang') return new Promise(() => {});
        const headers = a.headers || {};
        const text = typeof a.body === 'string' ? a.body : JSON.stringify(a.body);
        return Promise.resolve({ status: a.status, headers: { get: (k) => (k in headers ? headers[k] : null) }, text: () => Promise.resolve(text) });
      };
      // Like the real one, except that it does not look at the signal: the sender must not need that.
      return Promise.resolve(s.respond(req)).then(answer);
    },
    // The ids of every match of every request, in order.
    sent: () => s.requests.flatMap((r) => r.body.matches.map((m) => m.matchId)),
  };
  return s;
}

function events() {
  const heard = {};
  return {
    addEventListener: (k, f) => (heard[k] = heard[k] || new Set()).add(f),
    removeEventListener: (k, f) => heard[k] && heard[k].delete(f),
    fire: (k) => [...(heard[k] || [])].forEach((f) => f()),
  };
}

// One world: a database, a clock, a server, and as many tabs as wanted.
function world(options) {
  const w = options || {};
  const idb = w.idb || fake();
  const c = clock();
  const srv = server(c);
  const channels = new Set();

  class Channel {
    constructor(name) {
      this.name = name;
      channels.add(this);
    }
    postMessage(data) {
      for (const other of channels) if (other !== this && other.name === this.name) setImmediate(() => other.onmessage && other.onmessage({ data }));
    }
    close() {
      channels.delete(this);
    }
  }

  // A page with its own scripts: nothing is shared with another tab but the database and the channel.
  function tab(more) {
    const o = Object.assign({ defaults: DEFAULTS, url: URL_ }, more);
    const window = Object.assign(events(), {
      crypto: webcrypto,
      navigator: { onLine: true },
      document: Object.assign(events(), { hidden: false }),
    });
    if (!o.noChannel) window.BroadcastChannel = Channel;
    new Function('window', o.old ? OLD : STORE)(window);
    const store = window.FS.PlayStore.open({ indexedDB: o.indexedDB !== undefined ? o.indexedDB : idb, now: c.now, limits: o.limits });
    const page = { window, store, match: false, changes: [] };
    if (o.old) return page;
    new Function('window', SHARE)(window);
    page.PlayShare = window.FS.PlayShare;
    page.open = () =>
      (page.share = window.FS.PlayShare.open({
        store,
        url: o.url,
        defaults: o.defaults,
        playing: () => page.match,
        onChange: (s) => page.changes.push(s),
        fetch: srv.fetch,
        now: c.now,
        random: o.random || (() => 0.5),
        timers: c.timers,
      }));
    if (!o.quiet) page.open();
    return page;
  }
  return { idb, clock: c, server: srv, tab, channels };
}

const SESSION = 's-' + 'ab'.repeat(16);
// One whole match, begun with a session as the page does it.
async function play(store, n, over, session) {
  const b = await store.begin(id(n), session === null ? undefined : { session: session || SESSION });
  if (!b.ok) return b;
  return store.finish(record(n, over));
}

module.exports = { world, play, taken, flush, id, record, halfway, SESSION, DEFAULTS, URL_, STORE, SHARE };
