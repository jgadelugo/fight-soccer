'use strict';
// A frozen copy of js/playstore.js as it was before sharing (50ee42d): check.js runs it as a tab that
// was not reloaded. Never loaded by the game. Do not edit.
// Recorded playtest matches, kept on this device only, in a database of their own.
// Knows nothing of the game, the recorder or the saves, so it also runs on a page without them.
// Every method gives a promise that never rejects: { ok: true, ... } or { ok: false, reason }.
// Checked by: node tools/wave5/store/check.js
(function () {
  const FS = (window.FS = window.FS || {});
  const T = (FS.PlayStore = {});

  const NAME = 'fightsoccer-playtests';
  const VERSION = 1;
  const STORES = ['meta', 'matches', 'markers'];
  const LIMITS = { matches: 100, bytes: 8000000, openMs: 4000, txMs: 15000 };
  const STALE_MS = 10 * 60 * 1000;
  const LOST_KEPT = 20; // ids of lost matches remembered, in case their page was only asleep
  const FILE = { format: 'fight-soccer-analytics', schemaVersion: 1, chars: 20000000, matches: 5000 };
  const ID = /^m-[0-9a-f]{32}$/;
  const KEYS = ['matchId', 'build', 'source', 'authority', 'pairing', 'setup', 'context', 'periods', 'result', 'coverage', 'events'];

  const yes = (more) => Object.assign({ ok: true }, more);
  const no = (reason) => ({ ok: false, reason });
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const reasonOf = (e) => {
    const name = e && e.name;
    if (name === 'QuotaExceededError') return 'quota';
    if (name === 'SecurityError' || name === 'VersionError' || name === 'InvalidStateError') return 'unavailable';
    return 'failed';
  };
  const bytesOf = (text) => new TextEncoder().encode(text).length;

  // The record as text, taken at once: the caller may go on changing it.
  function copy(record, max) {
    try {
      const text = JSON.stringify(record);
      const m = JSON.parse(text);
      if (!isObject(m) || m.source !== 'human-playtest' || !ID.test(m.matchId) || Object.keys(m).some((k) => !KEYS.includes(k))) return no('bad-record');
      if (text.length > max) return no('too-large');
      const bytes = bytesOf(text);
      return bytes > max ? no('too-large') : yes({ id: m.matchId, text, bytes, cut: cutShort(m) });
    } catch (e) {
      return no('bad-record');
    }
  }
  const cutShort = (m) => !!(isObject(m.result) && m.result.status === 'interrupted');

  // What is known of a match whose page closed: what had happened by the last checkpoint, and nothing after.
  function interrupt(text) {
    const m = JSON.parse(text);
    if (!isObject(m.result) || !isObject(m.coverage)) return null;
    if (m.result.status === 'completed') return { text, cut: false }; // it did finish
    Object.assign(m.result, { status: 'interrupted', ending: null, winner: null });
    for (const k of Object.keys(m.coverage)) if (m.coverage[k] === 'complete') m.coverage[k] = 'partial';
    return { text: JSON.stringify(m), cut: true };
  }

  T.open = function (options) {
    const o = options || {};
    const limits = Object.assign({}, LIMITS, o.limits);
    limits.matches = Math.max(1, limits.matches);
    const name = o.name || NAME;
    const clock = o.now || Date.now;
    const factory = () => (o.indexedDB !== undefined ? o.indexedDB : window.indexedDB);

    let db = null; // a promise of { db } or of a refusal
    let busy = 0;
    let closed = false;

    function connect() {
      if (db) return db;
      const mine = new Promise((done) => {
        let settled = false;
        let timer = null;
        const give = (answer) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          done(answer);
        };
        try {
          const request = factory().open(name, VERSION);
          timer = setTimeout(() => give(no('blocked')), limits.openMs);
          request.onupgradeneeded = () => {
            for (const s of STORES) if (!request.result.objectStoreNames.contains(s)) request.result.createObjectStore(s);
          };
          request.onblocked = () => give(no('blocked'));
          request.onerror = (e) => {
            if (e && e.preventDefault) e.preventDefault();
            // A database from a later version is left exactly as it is.
            give(no(reasonOf(request.error) === 'quota' ? 'quota' : 'unavailable'));
          };
          request.onsuccess = () => {
            const d = request.result;
            if (settled) return d.close(); // too late: nobody is waiting
            if (!STORES.every((s) => d.objectStoreNames.contains(s))) {
              d.close();
              return give(no('unavailable'));
            }
            const forget = () => {
              if (db === mine) db = null;
            };
            // Another tab wants to change or delete the database: never hold it up.
            d.onversionchange = () => {
              forget();
              d.close();
            };
            d.onclose = forget;
            give({ db: d, forget });
          };
        } catch (e) {
          give(no('unavailable'));
        }
      });
      db = mine;
      mine.then((c) => {
        if (!c.db && db === mine) db = null; // refused: the next call tries again
      });
      return mine;
    }

    // One transaction. plan(t) makes requests and hands each result on with t.then; nothing else may be awaited.
    // The answer given to t.answer counts only once the transaction has completed.
    function transact(mode, plan, again) {
      return connect().then((c) => {
        if (!c.db) return c;
        let tx;
        try {
          tx = c.db.transaction(STORES, mode);
        } catch (e) {
          // The connection closed by itself: open a new one, once.
          c.forget();
          return again ? no(reasonOf(e)) : transact(mode, plan, true);
        }
        return new Promise((done) => {
          let answer = no('failed');
          let error = null;
          let timer = null;
          const finish = (value) => {
            clearTimeout(timer);
            done(value);
          };
          const abort = () => {
            try {
              tx.abort();
              return true;
            } catch (e) {
              return false; // already committing or over
            }
          };
          const t = {
            store: (s) => tx.objectStore(s),
            answer: (value) => (answer = value),
            then: (request, next) => {
              request.onsuccess = () => {
                try {
                  next(request.result);
                } catch (e) {
                  error = e;
                  abort();
                }
              };
            },
          };
          tx.oncomplete = () => finish(answer);
          tx.onerror = (e) => (error = error || (e && e.target && e.target.error));
          tx.onabort = () => finish(no(reasonOf(error || tx.error)));
          timer = setTimeout(() => abort() && finish(no('failed')), limits.txMs);
          try {
            plan(t);
          } catch (e) {
            error = e;
            if (!abort()) finish(no(reasonOf(e)));
          }
        });
      });
    }

    // Counts the calls under way, so that close() lets them end first.
    function call(work) {
      if (closed) return Promise.resolve(no('unavailable'));
      busy++;
      const over = (value) => {
        busy--;
        if (closed && !busy) shut();
        return value;
      };
      let p;
      try {
        p = work();
      } catch (e) {
        p = Promise.resolve(no('failed'));
      }
      return p.then(over, () => over(no('failed')));
    }
    function shut() {
      const was = db;
      db = null;
      if (was) was.then((c) => c.db && c.db.close()).catch(() => {});
    }

    // ---- the book of what is kept: one record, changed in the same transaction as the matches ----

    const emptyBook = () => ({ list: [], evicted: 0, lost: [] }); // list: { id, bytes, recovered, cut }, oldest first
    const readBook = (t, next) => t.then(t.store('meta').get('ledger'), (book) => next(book || emptyBook()));
    const writeBook = (t, book) => t.store('meta').put(book, 'ledger');
    // On until somebody says no. That no is kept, and counts from then on.
    const readOn = (t, next) => t.then(t.store('meta').get('on'), (on) => next(on !== false));
    const entryOf = (book, id) => book.list.find((e) => e.id === id);
    const forgetLost = (book, id) => (book.lost = book.lost.filter((x) => x !== id));

    function takeOut(t, book, id) {
      book.list = book.list.filter((e) => e.id !== id);
      t.store('matches').delete(id);
    }
    function dropOldest(t, book) {
      takeOut(t, book, book.list[0].id);
      book.evicted++;
    }
    // Adds the newest match and lets the oldest go until both limits hold. The new one fits on its own.
    function keep(t, book, entry, text) {
      book.list = book.list.filter((e) => e.id !== entry.id);
      book.list.push(entry);
      forgetLost(book, entry.id);
      t.store('matches').put(text, entry.id);
      let bytes = book.list.reduce((n, e) => n + e.bytes, 0);
      while (book.list.length > 1 && (book.list.length > limits.matches || bytes > limits.bytes)) {
        bytes -= book.list[0].bytes;
        dropOldest(t, book);
      }
    }

    // ---- the calls ----

    function durable() {
      const storage = window.navigator && window.navigator.storage;
      if (!storage || !storage.persisted) return Promise.resolve(false);
      return new Promise((done) => {
        const timer = setTimeout(() => done(false), 1000);
        const give = (v) => {
          clearTimeout(timer);
          done(v === true);
        };
        storage.persisted().then(give, () => give(false));
      });
    }

    const status = () =>
      call(() =>
        transact('readonly', (t) => {
          readOn(t, (on) =>
            readBook(t, (book) =>
              t.then(t.store('markers').count(), (playing) =>
                t.answer(
                  yes({
                    on,
                    matches: book.list.length,
                    bytes: book.list.reduce((n, e) => n + e.bytes, 0),
                    limits: { matches: limits.matches, bytes: limits.bytes },
                    playing,
                    interrupted: book.list.filter((e) => e.cut).length,
                    evicted: book.evicted,
                  })
                )
              )
            )
          );
        }).then((r) => (r.ok ? durable().then((d) => Object.assign(r, { durable: d })) : r))
      );

    // Off also forgets the match being played: nothing more is kept once somebody has said no.
    const setOn = (on) =>
      call(() =>
        transact('readwrite', (t) => {
          const value = on === true;
          t.store('meta').put(value, 'on');
          if (!value) {
            t.store('markers').clear();
            readBook(t, (book) => {
              book.lost = [];
              writeBook(t, book);
            });
          }
          t.answer(yes({ on: value }));
        })
      );

    const begin = (matchId) =>
      call(() => {
        if (typeof matchId !== 'string' || !ID.test(matchId)) return Promise.resolve(no('bad-record'));
        const at = clock();
        return transact('readwrite', (t) => {
          readOn(t, (on) => {
            if (!on) return t.answer(no('off'));
            t.then(t.store('markers').get(matchId), (marker) => {
              t.store('markers').put({ at, text: marker ? marker.text : null }, matchId);
              t.answer(yes());
            });
          });
        });
      });

    const checkpoint = (record) =>
      call(() => {
        const c = copy(record, limits.bytes);
        if (!c.ok) return Promise.resolve(c);
        const at = clock();
        return transact('readwrite', (t) => {
          readOn(t, (on) => {
            if (!on) return t.answer(no('off'));
            readBook(t, (book) =>
              t.then(t.store('markers').get(c.id), (marker) => {
                const entry = entryOf(book, c.id);
                // Taken for closed by another tab while it was only asleep: it is being played again.
                const back = (entry && entry.recovered) || book.lost.includes(c.id);
                if (!marker && !back) return t.answer(no('not-started'));
                if (book.lost.includes(c.id)) {
                  forgetLost(book, c.id);
                  writeBook(t, book);
                }
                t.store('markers').put({ at, text: c.text }, c.id);
                t.answer(yes());
              })
            );
          });
        });
      });

    const finish = (record) =>
      call(() => {
        const c = copy(record, limits.bytes);
        if (!c.ok) return Promise.resolve(c);
        // tight: the browser said there was no room, so the oldest quarter goes with this one coming in.
        // It is all one transaction: if that fails too, nothing has gone.
        const attempt = (tight) =>
          transact('readwrite', (t) => {
            readOn(t, (on) => {
              if (!on) return t.answer(no('off'));
              readBook(t, (book) => {
                const entry = entryOf(book, c.id);
                if (entry && !entry.recovered) {
                  t.store('markers').delete(c.id);
                  return t.answer(yes({ stored: 'duplicate', evicted: 0 }));
                }
                t.then(t.store('markers').get(c.id), (marker) => {
                  if (!marker && !entry && !book.lost.includes(c.id)) return t.answer(no('not-started'));
                  const before = book.evicted;
                  if (entry) takeOut(t, book, c.id);
                  if (tight) for (let n = Math.ceil(book.list.length / 4); n > 0; n--) dropOldest(t, book);
                  keep(t, book, { id: c.id, bytes: c.bytes, recovered: false, cut: c.cut }, c.text);
                  t.store('markers').delete(c.id);
                  writeBook(t, book);
                  t.answer(yes({ stored: entry ? 'replaced' : 'new', evicted: book.evicted - before }));
                });
              });
            });
          });
        return attempt(false).then((r) => (r.reason === 'quota' ? attempt(true) : r));
      });

    const discard = (matchId) =>
      call(() =>
        transact('readwrite', (t) => {
          readBook(t, (book) => {
            if (book.lost.includes(matchId)) {
              forgetLost(book, matchId);
              writeBook(t, book);
            }
            if (typeof matchId === 'string') t.store('markers').delete(matchId);
            t.answer(yes());
          });
        })
      );

    const recover = () =>
      call(() => {
        const now = clock();
        return transact('readwrite', (t) => {
          readBook(t, (book) =>
            t.then(t.store('markers').getAllKeys(), (ids) =>
              t.then(t.store('markers').getAll(), (markers) => {
                let recovered = 0;
                let lost = 0;
                const before = book.evicted;
                markers.forEach((marker, i) => {
                  const id = ids[i];
                  // The clock went back: start counting again from here, so nothing live is taken.
                  if (marker.at > now) return t.store('markers').put({ at: now, text: marker.text }, id);
                  if (now - marker.at <= STALE_MS) return;
                  t.store('markers').delete(id);
                  const entry = entryOf(book, id);
                  if (entry && !entry.recovered) return; // it finished
                  let made = null;
                  try {
                    made = marker.text === null ? null : interrupt(marker.text);
                  } catch (e) {
                    made = null;
                  }
                  const bytes = made ? bytesOf(made.text) : 0;
                  if (!made || bytes > limits.bytes) {
                    lost++;
                    book.lost = book.lost.concat(id).slice(-LOST_KEPT);
                    return;
                  }
                  recovered++;
                  keep(t, book, { id, bytes, recovered: true, cut: made.cut }, made.text);
                });
                if (recovered || lost) writeBook(t, book);
                t.answer(yes({ recovered, lost, evicted: book.evicted - before }));
              })
            )
          );
        });
      });

    const exportFile = () =>
      call(() =>
        transact('readonly', (t) => {
          readBook(t, (book) =>
            t.then(t.store('matches').getAllKeys(), (ids) =>
              t.then(t.store('matches').getAll(), (texts) => {
                const byId = new Map(ids.map((id, i) => [id, texts[i]]));
                const head = '{"format":"' + FILE.format + '","schemaVersion":' + FILE.schemaVersion + ',"matches":[';
                // Newest first while there is room in a file the importer takes, then oldest first.
                const chosen = [];
                let chars = head.length + 2;
                for (let i = book.list.length - 1; i >= 0 && chosen.length < FILE.matches; i--) {
                  const text = byId.get(book.list[i].id);
                  if (typeof text !== 'string') continue;
                  chars += text.length + 1;
                  if (chars > FILE.chars) break;
                  chosen.push(text);
                }
                const d = new Date(clock());
                const two = (n) => String(n).padStart(2, '0');
                const date = d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
                t.answer(yes({ name: 'fight-soccer-playtests-' + date + '-' + chosen.length + '.json', text: head + chosen.reverse().join(',') + ']}', matches: chosen.length }));
              })
            )
          );
        })
      );

    const remove = (matchId) =>
      call(() =>
        transact('readwrite', (t) => {
          readBook(t, (book) => {
            const removed = !!entryOf(book, matchId);
            if (typeof matchId === 'string') {
              takeOut(t, book, matchId);
              forgetLost(book, matchId);
              t.store('markers').delete(matchId);
              writeBook(t, book);
            }
            t.answer(yes({ removed }));
          });
        })
      );

    // Reads nothing first, so that it also clears a book that cannot be read.
    const erase = () =>
      call(() =>
        transact('readwrite', (t) => {
          t.store('matches').clear();
          t.store('markers').clear();
          writeBook(t, emptyBook());
          t.answer(yes());
        })
      );

    function close() {
      closed = true;
      if (!busy) shut();
      return Promise.resolve(yes());
    }

    return { status, setOn, begin, checkpoint, finish, discard, recover, exportFile, remove, erase, close };
  };
})();
