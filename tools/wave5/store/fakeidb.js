'use strict';
// Just enough of IndexedDB for js/playstore.js in Node, able to fail when asked. Development only.
// Like the real one: requests answer later, a transaction commits when it has none left, nothing is written
// unless it commits, transactions on a database take turns, and values are copied in and out.
//
//   const idb = fake();
//   idb.fail('put', 'QuotaExceededError', 2);  // the next 2 puts fail as requests
//   where: open (throws), openError, openHang, openBlocked, transaction (throws), get, put ... (a request fails),
//   throw:put (throws at once), commit (everything succeeded, then it aborts), hang (never ends).

function fake() {
  const databases = new Map(); // name -> { version, stores, connections, queue, running }
  const failures = [];
  const later = (f) => setImmediate(f);
  const error = (name) => Object.assign(new Error(name), { name });

  function failing(where) {
    const f = failures.find((x) => x.where === where && x.times > 0);
    if (!f) return null;
    f.times--;
    return error(f.name);
  }

  function transaction(db, connection, names, mode) {
    const thrown = failing('transaction');
    if (thrown) throw thrown;
    if (connection.closed) throw error('InvalidStateError');
    const waiting = [];
    let staged = null;
    let over = false;
    let started = false;
    const tx = { error: null, mode };

    function end(failed) {
      over = true;
      db.running = null;
      later(() => {
        if (failed) {
          tx.error = failed;
          if (tx.onabort) tx.onabort({ target: tx });
        } else if (tx.oncomplete) tx.oncomplete({ target: tx });
        next(db);
      });
    }
    function step() {
      if (over) return;
      const job = waiting.shift();
      if (!job) {
        if (failing('hang')) return;
        const failed = failing('commit');
        if (failed) return end(failed);
        for (const n of names) db.stores.set(n, staged.get(n));
        return end(null);
      }
      const { request, run, what } = job;
      const failed = failing(what);
      if (failed) {
        request.error = failed;
        if (request.onerror) request.onerror({ target: request });
        if (tx.onerror) tx.onerror({ target: request });
        return end(failed);
      }
      request.result = run();
      if (request.onsuccess) request.onsuccess({ target: request });
      later(step);
    }
    tx.start = () => {
      started = true;
      staged = new Map(names.map((n) => [n, new Map(db.stores.get(n))]));
      later(step);
    };
    tx.abort = () => {
      if (over) throw error('InvalidStateError');
      waiting.length = 0;
      if (db.running === tx) end(error('AbortError'));
      else {
        over = true;
        db.queue.splice(db.queue.indexOf(tx), 1);
        later(() => tx.onabort && tx.onabort({ target: tx }));
      }
    };
    tx.objectStore = (name) => {
      if (!names.includes(name)) throw error('NotFoundError');
      const ask = (what, run) => {
        if (over) throw error('TransactionInactiveError');
        const thrown = failing('throw:' + what);
        if (thrown) throw thrown;
        const request = { result: undefined, error: null };
        waiting.push({ request, run, what });
        return request;
      };
      const rows = () => staged.get(name);
      const sorted = () => [...rows().keys()].sort();
      const writing = (what, run) => {
        if (mode !== 'readwrite') throw error('ReadOnlyError');
        return ask(what, run);
      };
      return {
        get: (key) => ask('get', () => structuredClone(rows().get(key))),
        getAll: () => ask('getAll', () => sorted().map((k) => structuredClone(rows().get(k)))),
        getAllKeys: () => ask('getAllKeys', sorted),
        count: () => ask('count', () => rows().size),
        put: (value, key) => {
          const kept = structuredClone(value); // at once, as the real one does
          return writing('put', () => (rows().set(key, kept), key));
        },
        delete: (key) => writing('delete', () => void rows().delete(key)),
        clear: () => writing('clear', () => void rows().clear()),
      };
    };
    db.queue.push(tx);
    later(() => next(db));
    tx.started = () => started;
    return tx;
  }

  function next(db) {
    if (db.running || !db.queue.length) return;
    db.running = db.queue.shift();
    db.running.start();
  }

  function connect(db) {
    const connection = {
      closed: false,
      objectStoreNames: { contains: (n) => db.stores.has(n) },
      createObjectStore: (n) => void db.stores.set(n, new Map()),
      close: () => {
        connection.closed = true;
        db.connections.delete(connection);
      },
    };
    connection.transaction = (names, mode) => transaction(db, connection, names, mode);
    db.connections.add(connection);
    return connection;
  }

  const api = {
    open(name, version) {
      const thrown = failing('open');
      if (thrown) throw thrown;
      const request = {};
      if (failing('openHang')) return request;
      later(() => {
        if (failing('openBlocked')) return request.onblocked && request.onblocked({});
        let db = databases.get(name);
        const failed = failing('openError') || (db && db.version > version ? error('VersionError') : null);
        if (failed) {
          request.error = failed;
          return request.onerror && request.onerror({ target: request, preventDefault() {} });
        }
        const fresh = !db;
        if (fresh) databases.set(name, (db = { version, stores: new Map(), connections: new Set(), queue: [], running: null }));
        request.result = connect(db);
        if (fresh && request.onupgradeneeded) request.onupgradeneeded({ target: request });
        request.onsuccess({ target: request });
      });
      return request;
    },
    fail(where, name, times) {
      failures.push({ where, name: name || 'UnknownError', times: times === undefined ? 1 : times });
    },
    calm: () => void (failures.length = 0),
    database: (name) => databases.get(name),
    // A database some other version of the page left behind.
    plant(name, version) {
      databases.set(name, { version, stores: new Map([['later', new Map([['kept', 1]])]]), connections: new Set(), queue: [], running: null });
    },
    // Another tab deletes it: every connection is told to get out of the way.
    deleteDatabase(name) {
      const db = databases.get(name);
      for (const c of [...db.connections]) if (c.onversionchange) c.onversionchange({});
      const held = db.connections.size;
      databases.delete(name);
      return held;
    },
    // The browser closes it under us, with or without saying so.
    drop(name, quietly) {
      for (const c of [...databases.get(name).connections]) {
        c.close();
        if (!quietly && c.onclose) c.onclose({});
      }
    },
  };
  return api;
}

module.exports = { fake };
