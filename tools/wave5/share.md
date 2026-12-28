# Wave 5B.5 · Sharing: architecture and shared interfaces

Pinned 27 December 2026 on `claude/w55-lead`, from main `22435ac`. The lead owns this file. A worker who needs a change here asks the lead. The record is the Match of [contract.md](contract.md), version 1, unchanged: sharing adds nothing to it.

**The owner's decision:** for the family beta, recording and sharing are on until somebody turns them off in SETTINGS. **Not decided yet:** deploying anything. Until then the address in `js/shareconfig.js` is empty, and nothing can be sent.

## The way a match goes

```
game (GitHub Pages or family server)          Cloudflare, free plan             the owner's PC
js/playlog.js   records one match
js/playstore.js keeps it, and the queue
js/playshare.js sends when nobody plays  ──►  playdata-server/worker.mjs
                                              checks, limits, D1 database  ◄──  tools/wave5/central.js
                                              deletes after 90 days             holds the token, serves the report
```

- **A Worker of its own**, `playdata-server/`, not a part of `forge-server/`: that one holds a paid API key. Different secrets, limits and off switch.
- **D1**: one row a match. A match is about 6 KB (4 to 9 KB in 16 measured), and checking it takes about 0.3 ms. The free plan gives 10 ms a request.
- **The queue is in the recorder's own database.** So off, delete and the 100-match limit act on the queue in the same transaction as on the matches, and there is one copy of each match.
- **The dashboard never holds the token.** `tools/` is public on GitHub Pages. The report asks a small server on the owner's PC, and that one adds the token. The Worker's read side answers no web page.

## Rules nobody may break

1. **The game comes first.** Nothing waits for sharing: not a match, a rematch, a menu. No new request starts during play. No simulation file changes, no random draw from `Math.random`, no write to a match.
2. **No means now.** Sharing off, or recording off: the request under way is aborted, the queue is emptied for good, and no later match joins it. Turning it on again shares only matches that begin after that.
3. **Nothing from before.** Only a match that *began* while sharing was on can be sent. The mark is set at `begin`. A match without a mark is never sent, whatever is turned on later.
4. **The least that will do.** No names, saves, raw input, place, device or browser description, no lasting ID. The server keeps no address and no time of day, only the day.
5. **Say what is true.** Nowhere "on this device only" while sharing is on. Nowhere "shared" when nothing can be sent.
6. **Failure is quiet.** No alert, no console error storm, no retry storm.

## Who owns which file

| Lane | Files | Branch |
| --- | --- | --- |
| A · Sending | `js/playstore.js`, `js/playshare.js` (new), `tools/wave5/store/`, `tools/wave5/share/` (new, checks) | `claude/w55-sync` |
| B · Server | `playdata-server/` (new) | `claude/w55-server` |
| C · Dashboard | `tools/wave5/report/`, `tools/wave5/central.js` (new), `tools/wave5/central/` (new, checks) | `claude/w55-dashboard` |
| Lead | everything else: `js/shareconfig.js`, `js/playtest.js`, `js/ui.js`, `index.html`, `server/http.js`, `tools/wave5/play.js`, `tools/wave5/beta.js`, `verify.js`, all documents outside `playdata-server/` | `claude/w55-lead` |

Play Live is being built in other worktrees and changes `index.html`, `js/main.js`, `js/ui.js` and `js/net.js`. Do not touch those files or worktrees. Each lane has a `check.js`: plain Node, no packages, prints `  ok  …` lines, exits 1 when something is wrong, under a minute. Style: as the files around it.

## The wire

Both sides pin these numbers; the lead's check compares them.

| | |
| --- | --- |
| `MAX_BATCH` | 5 matches a request |
| `MAX_BODY` | 200,000 bytes a request (UTF-8) |
| `MAX_MATCH` | 150,000 bytes a match (its JSON, UTF-8) |
| Session ID | `s-` + 32 hex digits |

### Sending

`POST {url}/v1/matches`, `Content-Type: application/json`, no credentials, no referrer. `Origin` has to be on the server's list.

```json
{ "v": 1, "session": "s-…", "matches": [ Match, … ] }
```

One session a request. Other keys are refused. Answer 200:

```json
{ "ok": true, "results": [ { "id": "m-…", "status": "stored" }, { "id": null, "status": "refused", "reason": "invalid" } ] }
```

One result for each match, in the order sent. `status`: `stored`, `replaced`, `duplicate`, `refused`. `id` is null when it was not a valid one. All four are final for the client. `reason` of a refusal: `invalid`, `source`, `too-large`.

Otherwise `{ "ok": false, "reason": "…" }`:

| Status | `reason` | The client |
| --- | --- | --- |
| 400, 413, 415 | `bad-request`, `too-large`, `bad-type` | sends the batch's matches one at a time; one that fails alone is dropped |
| 403, 404, 405 | `origin`, `not-found`, `method` | stops until the page is loaded again |
| 410 | `closed`: the owner has ended the collection | empties the queue, stops until the page is loaded again |
| 429 | `slow-down` (too many requests) or `full` (the day's limit), with `Retry-After` in seconds | waits at least that long |
| 500, 503, no answer, 15 s passed | `unavailable` | tries again later |

**The same match twice.** The first stays: `duplicate`, even with other content. Except that a stored `interrupted` match is `replaced` by one with the same ID that is not interrupted: its page had only been asleep. The day and session stay the first ones.

**Accepted:** `source` `human-playtest`, `authority` with a mode it runs (`local`: `cpu`, `two`, `career`, `friendly`; `host`: `online`, `friendly`; `server`: `room`, the last two since v41, [online.md](online.md)), no `context`, no `roster`, and valid by `validateMatch` of `input/input.js` itself. With the variable `SYNTHETIC = "1"`, which only the local server sets, `synthetic` matches too, in any mode.

### Reading

`Authorization: Bearer TOKEN`. No CORS headers on any answer, and a request with an `Origin` header is refused: this is for programs, not pages. Wrong token 401 `token`, no token set on the server 503 `unavailable`.

`GET /v1/admin/matches?from=2026-12-01&to=2026-12-31&source=&build=&mode=&status=&limit=100&after=`

- `from`, `to`: days received, UTC, both included. Required. The rest are optional; `limit` 1 to 100.
- `{ "ok": true, "matches": [ { "n": 41, "day": "2026-12-27", "session": "s-…", "match": Match } ], "next": "…" }`: ordered by day, then match ID. `n` is the row's own number: a smaller one arrived earlier. It tells the order in a visit without telling the time. `next` goes into `after`; null at the end. An answer may hold fewer than `limit` so that it stays under 1,000,000 bytes.

`GET /v1/admin/summary?from=&to=`

- `{ "ok": true, "total": 12, "sessions": 5, "days": [{ "day", "matches", "sessions" }], "builds": [{ "build", "matches" }], "modes": [{ "mode", "matches" }], "statuses": [{ "status", "matches" }], "sources": [{ "source", "matches" }], "retainDays": 90, "accepting": true }`

The token only reads. Deleting goes through the owner's Cloudflare login, by the commands in `playdata-server/README.md`.

### What the server keeps

One row a match: ID, day received, session, source, build, mode, status, size, the record. One row a day: how many, how many bytes. **Not:** addresses, hours, browser names, `Origin`. Request logs off. A rate limiter of Cloudflare's sees the address for a minute; it is not written down by us.

Variables, all in `wrangler.toml`: `ACCEPT` (`"1"`, anything else answers 410), `ALLOWED_ORIGINS`, `RETAIN_DAYS` 90, `DAILY_MATCHES` 500, `DAILY_BYTES` 4000000. 90 full days are 360 MB, under D1's 500 MB on the free plan. Secret: `ADMIN_TOKEN`, 32 characters at least. Set the same way, so that this public repository does not name it: `FAMILY_ORIGIN`, the family server's address, allowed like `ALLOWED_ORIGINS`.

## A · in the page

### `FS.PlayStore`, additions

Same database, same version 1, no new object store: the `meta` store takes new keys. A page with the older script may have it open at the same time and must not break. What there is keeps its meaning and its checks.

```js
s.begin(matchId, { session })   // session: this match may be shared. Left out or null: never. Ignored when sharing is not on
s.setShare(yes)                 // the choice, kept. false: the queue goes and every mark on a match being played
s.setFamily()                   // this device belongs to the family beta. Kept. Never changes a choice
s.shareStatus({ family, public })   // the two defaults of js/shareconfig.js ->
                                // { on, choice: null | true | false, family, waiting, sent, dropped }
s.takeShare({ family, public }, { max, bytes })   // the oldest that are due, of one session, for one request
                                // -> { session, items: [{ id, text }] }, items [] when there is nothing. Reads the choice in the same transaction
s.settleShare(ids, how)         // how: 'done' | 'dropped' | { retryAt }
s.clearShare()                  // empties the queue, leaves the choice
```

- `on` = recording is on, and the choice is yes, or there is no choice and the default for this device (`family` or `public`) is true.
- `finish` and `recover` put a marked match in the queue, in the same transaction that keeps it. `finish` over a recovered match queues it again.
- `setOn(false)` and `erase()` empty the queue too, and a match that is pushed out or removed leaves it.
- **Bounds:** 50 waiting at most, the oldest goes first; none older than 14 days; none over `MAX_MATCH`. All of them count as `dropped`, and the match itself stays on the device.
- Two tabs: a match handed out is not handed out again for 60 s.
- `sent` and `dropped` are plain counts.

### `FS.PlayShare`, `js/playshare.js`

```js
FS.PlayShare.LIMITS             // { batch: 5, body: 200000, match: 150000, timeoutMs: 15000 }
const h = FS.PlayShare.open({ store, url, defaults: { family, public }, playing, onChange, fetch, now, random, timers })
                                // playing(): true while a match is under way. The last four only for checks
h.session()                     // the session for a match that begins now, or null without crypto
h.kick()                        // something may be waiting: look soon. Cheap, any time, gives nothing back
h.stop()                        // now: aborts, and sends nothing until start()
h.start()
h.state()                       // { sending, lastOkAt, problem: '' | 'offline' | 'later' | 'refused' | 'closed' }
                                // the last two: it has stopped until the page is loaded again
h.close()
```

- `open` gives null when `url` is empty or neither `https:` nor `http:` on 127.0.0.1 or localhost. Then nothing of this exists.
- **Session:** random, in memory only, a new one with each page and after 2 hours without a match. It says which matches were played one after the other, and never links two visits.
- **When:** about 2 s after a kick, on `online`, and when a wait is over. Never while `playing()` or the page is hidden. One request at a time. What is under way when a match starts may end by itself.
- **Waits after failures:** 30 s, 2 min, 10 min, 1 h, then 6 h, each ± 20% by `crypto`, never less than `Retry-After`. A success starts over. Kept in the queue, so that a reload does not start a storm.
- **Off in another tab** counts here at once: a `BroadcastChannel`, and the choice is read again before each request.
- After every abort or answer for a batch the choice is respected first: a late answer never brings back a queue that was emptied.

## C · on the owner's PC

- `node tools/wave5/central.js [port]`, default 8986, 127.0.0.1 only, checks `Host` as `play.js` does. Serves the report and answers `GET /central/summary` and `GET /central/matches` by passing the same query on with the token. Nothing else is passed on. `/` goes to the report with `?central`.
- Address and token: `FS_PLAYDATA_URL` and `FS_PLAYDATA_TOKEN`, or the file `.fight-soccer/playdata.json` in the user's home folder, `{ "url", "token" }`. Never in the repository, a page, an error text or a log line.
- `module.exports = { serve(port, { url, token, fetch }), handler({ url, token, fetch }) }`: `handler(req, res)` gives true when it has answered a `/central/` request.
- The report asks for shared matches only with `?central` in its address, so the public copy never asks. They go through the importer like any file. `day` and `session` stay beside the records, by match ID.

## Lead · the switch and the words

- `js/shareconfig.js`: `FS.ShareConfig = { url: '', family: true, public: false }`. A family device is one on the family server, or one that has opened the game once with `?family`. Everybody else follows `public`. Anyone may turn it on or off by hand.
- SETTINGS has two switches. Recording off turns sharing off with it. The title's line and SETTINGS say which of the two is happening.
- `tools/wave5/beta.js`: the game, the server and the dashboard on this PC, for trying it all without an account.
- `tools/wave5/sharecheck.js`: the whole way in a real browser.
