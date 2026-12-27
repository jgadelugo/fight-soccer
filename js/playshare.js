'use strict';
// Fight Soccer — sends the matches that wait in js/playstore.js to the server of tools/wave5/share.md,
// quietly and only while nobody is playing. Knows nothing of the game: the store says what is due, and
// whether sharing is on; this file only carries it. Nothing here ever throws to the caller.
// Checked by: node tools/wave5/share/check.js
(function () {
  const FS = (window.FS = window.FS || {});
  const S = (FS.PlayShare = {});

  const LIMITS = { batch: 5, body: 200000, match: 150000, timeoutMs: 15000 };
  S.LIMITS = LIMITS;
  const SOON = 2000; // after a kick, and between two requests
  const WHILE_PLAYING = 5000; // when to look again if a match is under way
  const WAITS = [30000, 120000, 600000, 3600000, 6 * 3600000];
  const WAIT_CAP = 48 * 3600000;
  const SESSION_IDLE = 2 * 3600000;
  const CHANNEL = 'fightsoccer-playshare';
  // What an answer that is not 200 has to say before it is believed. 429 only asks to wait.
  const REASONS = {
    400: ['bad-request'],
    413: ['too-large'],
    415: ['bad-type'],
    403: ['origin'],
    404: ['not-found'],
    405: ['method'],
    410: ['closed'],
  };
  const STATUSES = ['stored', 'replaced', 'duplicate', 'refused'];
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

  // https anywhere; plain http only to this very computer.
  function endpoint(url) {
    try {
      if (typeof url !== 'string' || !url) return null;
      const u = new URL(url);
      const local = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
      if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return null;
      return url.replace(/\/+$/, '') + '/v1/matches';
    } catch (e) {
      return null;
    }
  }

  function chance() {
    const a = new Uint32Array(1);
    window.crypto.getRandomValues(a);
    return a[0] / 4294967296;
  }
  function newSession() {
    try {
      const a = new Uint8Array(16);
      window.crypto.getRandomValues(a);
      return 's-' + Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      return null; // no crypto: nothing is marked, so nothing is sent
    }
  }

  // Seconds, as the server says it. 0 when it says nothing a page may read.
  function retryAfter(res) {
    try {
      const n = Number(res.headers.get('Retry-After'));
      return Number.isFinite(n) && n > 0 ? Math.min(n * 1000, WAIT_CAP) : 0;
    } catch (e) {
      return 0;
    }
  }

  // The results of a 200, or null when it is not the answer the wire promises.
  function results(body, items) {
    if (!isObject(body) || body.ok !== true || !Array.isArray(body.results) || body.results.length !== items.length) return null;
    const good = body.results.every((r, i) => {
      if (!isObject(r) || !STATUSES.includes(r.status)) return false;
      return r.id === items[i].id || (r.status === 'refused' && r.id === null);
    });
    return good ? body.results : null;
  }

  S.open = function (options) {
    const o = options || {};
    const url = endpoint(o.url);
    const store = o.store;
    const send = o.fetch || (window.fetch && ((u, how) => window.fetch(u, how)));
    if (!url || !store || !send || typeof AbortController !== 'function' || typeof TextEncoder !== 'function') return null;
    const defaults = o.defaults || { family: false, public: false };
    const now = o.now || Date.now;
    const random = o.random || chance;
    const timers = o.timers || { setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (id) => clearTimeout(id) };
    const playing = () => {
      try {
        return !!(o.playing && o.playing());
      } catch (e) {
        return true; // not known: as if somebody is playing
      }
    };
    const doc = window.document;
    const hidden = () => !!(doc && doc.hidden);
    const offline = () => !!(window.navigator && window.navigator.onLine === false);
    const bytesOf = (text) => new TextEncoder().encode(text).length;

    let timer = null;
    let due = 0;
    let busy = false;
    let again = false; // a look was asked for while one was under way
    let stopped = false;
    let closed = false;
    let dead = false; // the server said not to come back before the page is loaded again
    let turn = 0; // goes up whenever what is under way no longer counts
    let abort = null; // gives up the request under way
    let notBefore = 0; // the wait, also here in case it could not be written down
    let fails = 0;
    let single = 0; // how many are still to go one at a time
    let session = null;
    let sessionAt = 0;
    const state = { sending: false, lastOkAt: null, problem: '' };

    function say(change) {
      const differs = Object.keys(change).some((k) => state[k] !== change[k]);
      Object.assign(state, change);
      if (!differs || !o.onChange) return;
      try {
        o.onChange(Object.assign({}, state));
      } catch (e) {
        // never ours to stop for
      }
    }

    function unschedule() {
      if (timer !== null) timers.clearTimeout(timer);
      timer = null;
    }
    // One timer, the soonest wish wins.
    function schedule(ms) {
      if (stopped || closed || dead) return;
      const wait = Math.max(0, Math.min(ms, WAIT_CAP));
      if (timer !== null && due <= now() + wait) return;
      unschedule();
      due = now() + wait;
      timer = timers.setTimeout(() => {
        timer = null;
        run().catch(() => {});
      }, wait);
    }

    // Taken back, or stopped: what is under way is given up and its answer will not count.
    function drop() {
      turn++;
      single = 0;
      if (abort) abort();
    }

    // The next wait after a failure: longer each time, a little uneven, and never less than asked.
    function backoff(atLeast) {
      fails++;
      const step = WAITS[Math.min(fails, WAITS.length) - 1];
      const wait = Math.min(Math.max(Math.round(step * (0.8 + 0.4 * random())), atLeast || 0), WAIT_CAP);
      notBefore = now() + wait;
      say({ problem: 'later' });
      schedule(wait);
      return notBefore;
    }

    // One request. Resolves to { status, retry, body } or to null: no answer, given up, or too slow.
    function post(body) {
      const control = new AbortController();
      return new Promise((done) => {
        let over = false;
        const finish = (value) => {
          if (over) return;
          over = true;
          timers.clearTimeout(limit);
          abort = null;
          done(value);
        };
        const giveUp = () => {
          control.abort();
          finish(null);
        };
        const limit = timers.setTimeout(giveUp, LIMITS.timeoutMs);
        abort = giveUp;
        const read = (res) =>
          res.text().then((text) => {
            let answer = null;
            try {
              answer = JSON.parse(text);
            } catch (e) {
              answer = null;
            }
            finish({ status: res.status, retry: retryAfter(res), body: answer });
          });
        try {
          send(url, {
            method: 'POST',
            mode: 'cors',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
            cache: 'no-store',
            keepalive: false,
            headers: { 'Content-Type': 'application/json' },
            body,
            signal: control.signal,
          })
            .then(read)
            .catch(() => finish(null));
        } catch (e) {
          finish(null);
        }
      });
    }

    // Gives back what was taken and will not be answered for. The store ignores what was emptied since.
    const release = (ids) => store.settleShare(ids, { retryAt: 0 });
    // Writing down what became of them. If that fails they would come round again at once: wait instead.
    const settle = (ids, how) =>
      store.settleShare(ids, how).then((r) => {
        if (!r.ok) backoff();
        return r.ok;
      });

    async function answered(answer, items, mine) {
      const ids = items.map((i) => i.id);
      const status = answer && answer.status;
      const body = answer && answer.body;
      const known = isObject(body) && body.ok === false && (REASONS[status] || []).includes(body.reason);
      const good = status === 200 ? results(body, items) : null;

      if (good) {
        fails = 0;
        notBefore = 0;
        if (single) single--;
        say({ problem: '', lastOkAt: now() });
        const refused = ids.filter((id, i) => good[i].status === 'refused');
        const taken = ids.filter((id, i) => good[i].status !== 'refused');
        if (refused.length && !(await settle(refused, 'dropped'))) return;
        if (!(await settle(taken, 'done'))) return;
        if (mine === turn) schedule(SOON);
      } else if (known && (status === 400 || status === 413 || status === 415)) {
        if (items.length > 1) {
          // Which one is it? One at a time from here.
          single = items.length;
          await release(ids);
        } else {
          // This one match is at fault, not the sharing: the store counts it, and the rest go on.
          if (single) single--;
          say({ problem: '' });
          if (!(await settle(ids, 'dropped'))) return;
        }
        schedule(SOON);
      } else if (known && status === 410) {
        dead = true;
        unschedule();
        say({ problem: 'closed' });
        await store.clearShare();
      } else if (known) {
        dead = true;
        unschedule();
        say({ problem: 'refused' });
        await release(ids);
      } else {
        if (offline()) {
          // Not the server's fault and no reason to wait longer: the 'online' event brings us back.
          say({ problem: 'offline' });
          await release(ids);
          return;
        }
        const retryAt = backoff(answer ? answer.retry : 0);
        await store.settleShare(ids, { retryAt, fails });
      }
    }

    async function step() {
      if (hidden()) return; // coming back into view looks again
      if (playing()) return schedule(WHILE_PLAYING);
      if (offline()) return say({ problem: 'offline' });
      if (notBefore > now()) {
        notBefore = Math.min(notBefore, now() + WAIT_CAP); // the clock went back
        return schedule(notBefore - now());
      }
      const mine = turn;
      const envelope = '{"v":1,"session":"s-' + '0'.repeat(32) + '","matches":[]}';
      const r = await store.takeShare(defaults, {
        max: single ? 1 : LIMITS.batch,
        bytes: LIMITS.body - envelope.length, // the store counts the commas
      });
      if (!r.ok) {
        if (r.reason !== 'unavailable') backoff(); // no storage at all: a kick may look again
        return;
      }
      const ids = r.items.map((i) => i.id);
      // Taken back, or a match began, while the store was answering.
      if (mine !== turn || stopped || closed) return ids.length ? release(ids) : undefined;
      fails = Math.max(fails, r.fails || 0);
      if (!ids.length) {
        single = 0;
        if (r.waitUntil > now()) {
          // Held by another tab is no problem; a wait after a failure is.
          if (fails) say({ problem: state.problem || 'later' });
          schedule(r.waitUntil - now());
        }
        return;
      }
      if (playing() || hidden()) {
        await release(ids);
        if (playing()) schedule(WHILE_PLAYING);
        return;
      }
      // The texts go in as they were kept.
      const body = '{"v":1,"session":"' + r.session + '","matches":[' + r.items.map((i) => i.text).join(',') + ']}';
      if (bytesOf(body) > LIMITS.body) {
        single = ids.length;
        await release(ids);
        return schedule(SOON);
      }
      say({ sending: true });
      const answer = await post(body);
      say({ sending: false });
      // A late answer for something taken back counts for nothing.
      if (mine !== turn) return release(ids);
      await answered(answer, r.items, mine);
    }

    async function run() {
      if (stopped || closed || dead) return;
      if (busy) return void (again = true);
      busy = true;
      const mine = turn;
      try {
        await step();
      } catch (e) {
        backoff();
      } finally {
        busy = false;
        abort = null;
        say({ sending: false });
        // Something changed while this one ran, or a look was turned away: look once more.
        if (mine !== turn || again) schedule(SOON);
        again = false;
      }
    }

    // ---- what wakes it, and what stops it ----

    // A no in another tab counts here at once. The choice itself is read before every request anyway.
    let channel = null;
    try {
      if (typeof window.BroadcastChannel === 'function') {
        channel = new window.BroadcastChannel(CHANNEL);
        channel.onmessage = () => {
          drop();
          schedule(SOON);
        };
      }
    } catch (e) {
      channel = null;
    }
    const unwatch = store.watch
      ? store.watch(() => {
          drop();
          try {
            if (channel) channel.postMessage('off');
          } catch (e) {
            // the other tabs still read the choice before they send
          }
          schedule(SOON);
        })
      : () => {};
    const online = () => {
      if (state.problem === 'offline') say({ problem: '' });
      schedule(SOON);
    };
    const shown = () => !hidden() && schedule(SOON);
    if (window.addEventListener) window.addEventListener('online', online);
    if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', shown);

    function touch() {
      if (now() - sessionAt > SESSION_IDLE) session = null;
      sessionAt = now();
    }

    const handle = {
      session() {
        touch();
        if (!session) session = newSession();
        return session;
      },
      kick() {
        if (session) touch(); // a match has just ended
        schedule(SOON);
      },
      stop() {
        stopped = true;
        unschedule();
        drop();
      },
      start() {
        if (closed) return;
        stopped = false;
        schedule(SOON);
      },
      state: () => Object.assign({}, state),
      close() {
        handle.stop();
        closed = true;
        unwatch();
        if (window.removeEventListener) window.removeEventListener('online', online);
        if (doc && doc.removeEventListener) doc.removeEventListener('visibilitychange', shown);
        if (channel) channel.close();
        channel = null;
      },
    };

    // Tells the store the defaults before the first match begins, then looks for what an earlier page left.
    store.shareStatus(defaults);
    schedule(SOON);
    return handle;
  };
})();
