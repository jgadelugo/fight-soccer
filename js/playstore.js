'use strict';
// Recorded playtest matches, kept on this device only, in a database of their own.
// Knows nothing of the game, the recorder or the saves, so it also runs on a page without them.
// It also keeps which matches wait to be shared (tools/wave5/share.md). Sending them is
// js/playshare.js: nothing here ever leaves the device.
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
  // The queue: how many wait, for how long, how large one may be, and how long one tab has a match to itself.
  const SHARE = { waiting: 50, ageMs: 14 * 24 * 3600000, match: 150000, holdMs: 60000 };
  const WAIT_CAP = 48 * 3600000; // no wait is longer, also after the clock jumped back
  const SESSION = /^s-[0-9a-f]{32}$/;
  // A word among the lost ids that says "the queue is in order". An older script that turns recording
  // off empties that list and knows nothing of the queue: without the word, the queue is thrown away.
  const MARK = 'shared';

  // Kept for each database, so that every store on it in this page knows the same.
  const pages = new Map(); // name -> { defaults, watchers }
  const pageOf = (name) => pages.get(name) || pages.set(name, { defaults: null, watchers: new Set() }).get(name);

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
  const marked = (marker, session) => (session ? Object.assign(marker, { session }) : marker);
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
    const limits = Object.assign({}, LIMITS, SHARE, o.limits);
    limits.matches = Math.max(1, limits.matches);
    const name = o.name || NAME;
    const clock = o.now || Date.now;
    const factory = () => (o.indexedDB !== undefined ? o.indexedDB : window.indexedDB);
    const page = pageOf(name);
    const handed = new Map(); // id -> which version of the match takeShare gave out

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
    // An entry may also have s (the session: it may be shared), q ({ at, until }: it waits) and n (which version).
    const shared = (book) => book.list.some((e) => e.s || e.q);
    // Forgets every mark and empties the queue. True when there was something.
    function unshare(book) {
      const had = shared(book);
      for (const e of book.list) {
        delete e.s;
        delete e.q;
      }
      return had;
    }
    const readBook = (t, next) =>
      t.then(t.store('meta').get('ledger'), (kept) => {
        const book = kept || emptyBook();
        if (shared(book) && !book.lost.includes(MARK)) unshare(book);
        next(book);
      });
    const writeBook = (t, book) => {
      book.lost = book.lost.filter((x) => x !== MARK);
      if (shared(book)) book.lost.push(MARK);
      t.store('meta').put(book, 'ledger');
    };
    // On until somebody says no. That no is kept, and counts from then on.
    const readOn = (t, next) => t.then(t.store('meta').get('on'), (on) => next(on !== false));
    const entryOf = (book, id) => book.list.find((e) => e.id === id);
    const forgetLost = (book, id) => (book.lost = book.lost.filter((x) => x !== id));

    // Is sharing on? The choice if there is one, else the default the page last told us for this device.
    const readShare = (t, next) =>
      readOn(t, (recording) =>
        t.then(t.store('meta').get('share'), (kept) =>
          t.then(t.store('meta').get('family'), (isFamily) => {
            const choice = typeof kept === 'boolean' ? kept : null;
            const family = isFamily === true;
            const d = page.defaults;
            const fallback = !!(d && (family ? d.family : d.public));
            next({ recording, choice, family, on: recording && (choice === null ? fallback : choice) });
          })
        )
      );
    const readState = (t, next) =>
      t.then(t.store('meta').get('shareState'), (kept) => next(Object.assign({ sent: 0, dropped: 0, fails: 0, retryAt: 0 }, kept)));
    const writeState = (t, state) => t.store('meta').put(state, 'shareState');
    function countDropped(t, n) {
      if (!n) return;
      readState(t, (state) => {
        state.dropped += n;
        writeState(t, state);
      });
    }
    const waitingIds = (book) => book.list.filter((e) => e.q).map((e) => e.id);
    // Lets go of what has waited too long or does not fit in the queue. Says how many.
    function trim(book, now) {
      let gone = 0;
      for (const e of book.list) {
        if (!e.q) continue;
        if (e.q.at > now) e.q.at = now; // the clock went back
        if (now - e.q.at > limits.ageMs) {
          delete e.q;
          gone++;
        }
      }
      const waiting = book.list.filter((e) => e.q);
      for (let i = 0; i < waiting.length - limits.waiting; i++) {
        delete waiting[i].q;
        gone++;
      }
      return gone;
    }
    // A marked match joins the queue. 1 when it is too large to be sent: it stays on the device.
    function enqueue(entry, session, now) {
      if (!session) return 0;
      entry.s = session;
      if (entry.bytes > limits.match) return 1;
      entry.q = { at: now };
      return 0;
    }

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
      const old = entryOf(book, entry.id);
      entry.n = ((old && old.n) || 0) + 1;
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
      stopping(on !== true, () => call(() =>
        transact('readwrite', (t) => {
          const value = on === true;
          t.store('meta').put(value, 'on');
          if (!value) {
            t.store('markers').clear();
            readBook(t, (book) => {
              unshare(book);
              book.lost = [];
              writeBook(t, book);
            });
          }
          t.answer(yes({ on: value }));
        })
      ));

    // session: this match may be shared. It only counts if sharing is on as the match begins.
    const begin = (matchId, more) =>
      call(() => {
        if (typeof matchId !== 'string' || !ID.test(matchId)) return Promise.resolve(no('bad-record'));
        const session = more && typeof more.session === 'string' && SESSION.test(more.session) ? more.session : null;
        const at = clock();
        return transact('readwrite', (t) => {
          readShare(t, (share) => {
            if (!share.recording) return t.answer(no('off'));
            t.then(t.store('markers').get(matchId), (marker) => {
              const mark = marker ? marker.session : share.on ? session : null;
              t.store('markers').put(marked({ at, text: marker ? marker.text : null }, mark), matchId);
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
                t.store('markers').put(marked({ at, text: c.text }, (marker && marker.session) || (entry && entry.s)), c.id);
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
        const at = clock();
        const attempt = (tight) =>
          transact('readwrite', (t) => {
            readShare(t, (share) => {
              if (!share.recording) return t.answer(no('off'));
              readBook(t, (book) => {
                const entry = entryOf(book, c.id);
                if (entry && !entry.recovered) {
                  t.store('markers').delete(c.id);
                  return t.answer(yes({ stored: 'duplicate', evicted: 0 }));
                }
                t.then(t.store('markers').get(c.id), (marker) => {
                  if (!marker && !entry && !book.lost.includes(c.id)) return t.answer(no('not-started'));
                  const before = book.evicted;
                  const waited = waitingIds(book).filter((x) => x !== c.id);
                  const session = share.choice === false ? null : (marker && marker.session) || (entry && entry.s);
                  if (entry) takeOut(t, book, c.id);
                  if (tight) for (let n = Math.ceil(book.list.length / 4); n > 0; n--) dropOldest(t, book);
                  const kept = { id: c.id, bytes: c.bytes, recovered: false, cut: c.cut };
                  keep(t, book, kept, c.text);
                  if (entry) kept.n = (entry.n || 0) + 1; // the recovered one was taken out above
                  t.store('markers').delete(c.id);
                  let gone = waited.filter((x) => !entryOf(book, x)).length + enqueue(kept, session, at);
                  gone += trim(book, at);
                  writeBook(t, book);
                  countDropped(t, gone);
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
          readShare(t, (share) => readBook(t, (book) =>
            t.then(t.store('markers').getAllKeys(), (ids) =>
              t.then(t.store('markers').getAll(), (markers) => {
                let recovered = 0;
                let lost = 0;
                let gone = 0;
                const before = book.evicted;
                const waited = waitingIds(book);
                markers.forEach((marker, i) => {
                  const id = ids[i];
                  // The clock went back: start counting again from here, so nothing live is taken.
                  if (marker.at > now) return t.store('markers').put(marked({ at: now, text: marker.text }, marker.session), id);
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
                  const kept = { id, bytes, recovered: true, cut: made.cut };
                  keep(t, book, kept, made.text);
                  gone += enqueue(kept, share.choice === false ? null : marker.session || (entry && entry.s), now);
                });
                if (recovered || lost) {
                  gone += waited.filter((x) => !entryOf(book, x)).length + trim(book, now);
                  writeBook(t, book);
                  countDropped(t, gone);
                }
                t.answer(yes({ recovered, lost, evicted: book.evicted - before }));
              })
            )
          ));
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
      stopping(true, () => call(() =>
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
      ));

    // Reads nothing first, so that it also clears a book that cannot be read.
    const erase = () =>
      stopping(true, () => call(() =>
        transact('readwrite', (t) => {
          t.store('matches').clear();
          t.store('markers').clear();
          writeBook(t, emptyBook());
          t.answer(yes());
        })
      ));

    // ---- sharing: the choice, the queue ----

    // Whoever sends is told at once that something is being taken back, and again when it is written.
    function stopping(yesItIs, work) {
      if (!yesItIs) return work();
      const tell = () => {
        for (const f of page.watchers) {
          try {
            f();
          } catch (e) {
            // never the caller's trouble
          }
        }
      };
      tell();
      return work().then((r) => (tell(), r));
    }
    // fn is called when sharing may have been taken back. Gives the way to stop listening.
    function watch(fn) {
      page.watchers.add(fn);
      return () => page.watchers.delete(fn);
    }

    const setShare = (choice) =>
      stopping(choice !== true, () => call(() =>
        transact('readwrite', (t) => {
          const value = choice === true;
          t.store('meta').put(value, 'share');
          if (!value) {
            readBook(t, (book) => {
              unshare(book);
              writeBook(t, book);
            });
            t.then(t.store('markers').getAllKeys(), (ids) =>
              t.then(t.store('markers').getAll(), (markers) =>
                markers.forEach((m, i) => m.session && t.store('markers').put({ at: m.at, text: m.text }, ids[i]))
              )
            );
          }
          t.answer(yes({ choice: value }));
        })
      ));

    const setFamily = () =>
      call(() =>
        transact('readwrite', (t) => {
          t.store('meta').put(true, 'family');
          t.answer(yes());
        })
      );

    const remember = (defaults) => {
      if (isObject(defaults)) page.defaults = { family: defaults.family === true, public: defaults.public === true };
    };

    const shareStatus = (defaults) =>
      call(() => {
        remember(defaults);
        const now = clock();
        return transact('readwrite', (t) => {
          readShare(t, (share) =>
            readState(t, (state) =>
              readBook(t, (book) => {
                // A no from a script that knows no queue still empties it.
                let changed = (!share.recording || share.choice === false) && unshare(book);
                const gone = trim(book, now);
                if (changed || gone) writeBook(t, book);
                if (gone) {
                  state.dropped += gone;
                  writeState(t, state);
                }
                t.answer(yes({ on: share.on, choice: share.choice, family: share.family, waiting: waitingIds(book).length, sent: state.sent, dropped: state.dropped }));
              })
            )
          );
        });
      });

    // Hands out the oldest matches that are due, all of one session, and keeps other tabs off them for a while.
    const takeShare = (defaults, want) =>
      call(() => {
        remember(defaults);
        const now = clock();
        const max = (want && want.max) || 1;
        const room = (want && want.bytes) || limits.match;
        return transact('readwrite', (t) => {
          readShare(t, (share) =>
            readState(t, (state) =>
              readBook(t, (book) => {
                const nothing = (waitUntil) => t.answer(yes({ session: null, items: [], fails: state.fails, waitUntil: waitUntil || 0 }));
                if (!share.on) {
                  if ((!share.recording || share.choice === false) && unshare(book)) writeBook(t, book);
                  return nothing();
                }
                const gone = trim(book, now);
                let stateChanged = gone > 0;
                state.dropped += gone;
                if (state.retryAt > now + WAIT_CAP) {
                  state.retryAt = now + WAIT_CAP;
                  stateChanged = true;
                }
                if (stateChanged) writeState(t, state);
                const waiting = book.list.filter((e) => e.q);
                for (const e of waiting) if (e.q.until > now + limits.holdMs) e.q.until = now + limits.holdMs;
                if (state.retryAt > now && waiting.length) {
                  if (gone) writeBook(t, book);
                  return nothing(state.retryAt);
                }
                const due = waiting.filter((e) => !(e.q.until > now));
                const chosen = [];
                let bytes = 0;
                for (const e of due) {
                  if (e.s !== due[0].s) continue;
                  const more = e.bytes + (chosen.length ? 1 : 0); // and the comma between two
                  if (chosen.length >= max || bytes + more > room) break;
                  bytes += more;
                  chosen.push(e);
                }
                if (!chosen.length) {
                  if (gone) writeBook(t, book);
                  const held = waiting.filter((e) => e.q.until > now).map((e) => e.q.until);
                  return nothing(held.length ? Math.min(...held) : 0);
                }
                const session = chosen[0].s;
                const items = [];
                const read = (i) => {
                  if (i === chosen.length) {
                    writeBook(t, book);
                    return t.answer(yes({ session, items, fails: state.fails, waitUntil: 0 }));
                  }
                  const e = chosen[i];
                  t.then(t.store('matches').get(e.id), (text) => {
                    if (typeof text === 'string') {
                      e.q.until = now + limits.holdMs;
                      handed.set(e.id, e.n);
                      items.push({ id: e.id, text });
                    } else delete e.q;
                    read(i + 1);
                  });
                };
                read(0);
              })
            )
          );
        });
      });

    // What became of them. Only matches that still wait are touched, so nothing comes back after a no.
    const settleShare = (ids, how) =>
      call(() => {
        const now = clock();
        const list = Array.isArray(ids) ? ids : [];
        return transact('readwrite', (t) => {
          readState(t, (state) =>
            readBook(t, (book) => {
              for (const id of list) {
                const e = entryOf(book, id);
                // A newer version that joined the queue meanwhile still has to go.
                if (!e || !e.q || (handed.has(id) && handed.get(id) !== e.n)) continue;
                if (how === 'done' || how === 'dropped') {
                  delete e.q;
                  if (how === 'done') state.sent++;
                  else state.dropped++;
                } else delete e.q.until;
              }
              if (how === 'done') state.fails = state.retryAt = 0;
              else if (isObject(how) && how.retryAt > now) {
                state.retryAt = Math.max(state.retryAt, Math.min(how.retryAt, now + WAIT_CAP));
                if (how.fails > 0) state.fails = how.fails;
              }
              writeState(t, state);
              writeBook(t, book);
              t.answer(yes());
            })
          );
        });
      });

    const clearShare = () =>
      call(() =>
        transact('readwrite', (t) => {
          readBook(t, (book) => {
            for (const e of book.list) delete e.q;
            writeBook(t, book);
            t.answer(yes());
          });
        })
      );

    function close() {
      closed = true;
      if (!busy) shut();
      return Promise.resolve(yes());
    }

    return { status, setOn, begin, checkpoint, finish, discard, recover, exportFile, remove, erase, setShare, setFamily, shareStatus, takeShare, settleShare, clearShare, watch, close };
  };
})();
