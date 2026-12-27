# Wave 5B.5 · Report

[Design](../../tools/wave5/share.md) · [Putting it online](../../playdata-server/README.md) · [How to use it](../../tools/wave5/README.md) · [Plan](wave-5-analytics.md) · [Wave 5B](wave-5b-report.md)

27 December 2026. The family plays, and the matches appear in the dashboard by themselves. It works from end to end on one computer. **Nothing is deployed, published or pushed, and no real player's data has been sent.** The game has no server address yet, so it cannot send anything.

## Try it

```powershell
node tools/wave5/beta.js --seed
```

Play at `http://127.0.0.1:8987/`. Some seconds after the match, press **Refresh** at `http://127.0.0.1:8986/`. `--seed` adds invented matches, labelled as such. All of it is gone after Ctrl+C.

## In short

- **On from the start for the family**, as the owner decided: on the family server, and on a device that has opened the game once with `?family`. For everybody else it is off until they turn it on. Both are one word each in `js/shareconfig.js`.
- **The title screen says it in one line, SETTINGS explains it and stops it.** No dialog, no question, no message during or after a match.
- **Stop sharing counts at once:** the request under way is broken off and what waits is dropped. Turned on again, only matches that begin after that are sent.
- **Old recordings are never sent.** Only a match that began while sharing was on carries the mark that lets it go.
- **The game does not wait for it.** Nothing is sent during a match, and a server that never answers does not delay a rematch.
- **Matches over a line are not recorded, so not shared either:** online, the family room and Play Live. If the family mostly plays that way, little will arrive.

## What was built

| Part | Where |
| --- | --- |
| The sender: batches, waits, retries, one tab at a time | `js/playshare.js` |
| The queue, inside the recorder's own store: at most 50 matches and 14 days | `js/playstore.js` |
| The address, and who shares without being asked | `js/shareconfig.js` |
| SETTINGS and the title's line | `js/playtest.js`, `js/ui.js` |
| The server: a Cloudflare Worker with a D1 database, and the same Worker on this PC | `playdata-server/` |
| The dashboard's way to the server; it holds the reading token | `tools/wave5/central.js` |
| Dashboard: **Shared by players** with dates, activity by day, and all that was there before | `tools/wave5/report/` |
| Game, server and dashboard together | `tools/wave5/beta.js` |

The proposed architecture was kept, with three changes. The server is separate from `forge-server/`, which holds a paid API key. The dashboard reads through a small program on the owner's PC, because `tools/` is public on GitHub Pages and a token in a page would be too. The queue lives in the recorder's store, so that off, delete and the 100-match limit act on both in one step.

## Evidence

Windows 11, Node 24, headless Chrome with empty profiles, against the local copy of the server.

| What | Result |
| --- | --- |
| `sharecheck.js`: the whole way in a real browser | All 24 passed |
| `share/check.js`: the sender with a fake clock and server | All 48 passed |
| `playdata-server/check.js`: the server | All 30 passed |
| `central/check.js`: the dashboard's program | All 32 passed |
| `store/check.js`: the queue | 30 in Node and 11 in Chrome passed |
| `node tools/verify.js`: every check of the project | **148 of 149**; the last one, `wave5/verify`, passed twice after its checks were mended: below |

What the browser check does, among other things:

- **Offline:** two matches wait while there is no answer, survive a reload without a storm of requests, and arrive once when the server is back.
- **Answer lost on the way:** the match is sent again, and the server keeps one.
- **Stop sharing** with matches waiting, and in the middle of a request: nothing arrives, then or later.
- **Closed by the owner:** the queue is let go, and nothing claims to be shared any more.
- **The same seeded match** plays out the same with sharing on and off, and the saves are the same.
- **What arrived** is what the device keeps, and has no name, address, browser or save in it.
- **The dashboard** shows the same sums as the command line, and the token is nowhere in the page.

**The one that failed.** The server's check measures time and ran beside six others: 14.9 ms instead of some 6, where 10 are allowed. It now goes first and alone. Repeating the group then showed a second fault, in Wave 5B's check and on `main` too: it gave the store a fixed 0.3 s to write a match, which a busy computer can need. It now waits for the write itself; 42 repeats under load passed. No file of the game changed for either, and the other 148 were not run again.

Two of the browser cases above first passed without proving anything, because the check's stand-in for the network never took effect. That was found and mended, and they were run again.

## What it costs

Nothing on Cloudflare's free plan; past a free limit requests fail until the day ends, with no bill. The limits were looked up on 27 December 2026; the pages are linked in the [server's guide](../../playdata-server/README.md#what-it-costs).

| | Free limit | A family with 30 matches a day |
| --- | --- | --- |
| Requests | 100,000 a day | about 60: browsers ask first, then send |
| Rows written | 100,000 a day | about 120, and as many again to delete them |
| Storage | 500 MB a database | about 17 MB, for 90 days at 6.3 KB a match |

The server's own limits are lower: 500 matches and 4 MB a day from everybody together, 20 requests a minute from one home. So a flood can keep the family's matches out for a day, but cannot run up a cost or fill the database.

## Privacy, and young players

Not legal advice.

- **Sent:** version, street, rules, difficulty, goals, shots, fights, cards and penalties with time and place on the pitch, keys, touch or pad, a random number for the match and one for the visit. The visit's number is new with each page and never links two visits.
- **Not sent:** names, saves, buttons pressed, anything about the person, place or device.
- **Kept:** 90 days, with the day and not the hour. The server stores no internet address and its request log is turned off. Cloudflare handles the address to deliver the request, and can restore deleted rows for 7 days (30 on a paid plan).
- **Somebody asks to have theirs deleted:** nobody can tell whose a match is. The owner can delete a match, a visit or a day by hand.
- **United States (COPPA):** it covers services run for commercial purposes. A family's hobby game is probably outside it, but no source found settles that. If the game ever earns money, look at it again first.
- **United Kingdom:** since February 2026 statistics like these may start switched on, with clear information and an easy way out. The Children's Code still advises against settings that are on by default for children.
- **European Union:** may need consent first. This was not researched.
- **So `public` stays `false`** until that has been decided separately. For the family, tell the parents in a sentence before the first link goes out.

## What the owner has to set up

Commands and checks for each step are in the [server's guide](../../playdata-server/README.md#put-it-online).

1. A Cloudflare account, and `wrangler login`.
2. The database: `d1 create`, and its id in `playdata-server/wrangler.toml`.
3. **The rehearsal on this PC in Cloudflare's own runtime** (step 4 there). Do not skip it: see below.
4. The tables, the secret `ADMIN_TOKEN`, the family server's address as `FAMILY_ORIGIN`, and `deploy`.
5. The server's address in `js/shareconfig.js`, every `?v=` in `index.html` one higher, then publish GitHub Pages and the family server.
6. The address and token on this PC, for the dashboard.
7. The link with `?family` for relatives who play on GitHub Pages.

To decide: whether the GitHub Pages copy counts as the family beta. If only the family has that address, `public: true` saves everybody the link.

## Not proved, and known limits

- **Cloudflare's real runtime and D1 have not run this.** Their tool is not installed here. The local copy uses the same Worker file on Node's SQLite. The database's two triggers are the likeliest thing to differ.
- **No real phone and no Safari.**
- **iPhone:** the game on the home screen does not see what was set in Safari. Press **Share matches** there once.
- **A request the server has already received cannot be called back** by Stop sharing, and a match already sent cannot be deleted from the game.
- **Anybody who studies the game can send invented matches** that pass the checks. There is no secret in the game that could prevent it. The daily limits bound the damage.
- **The dashboard loads 5,000 matches at most** and then leaves out the later days, and says so. Choose fewer days.
- **Play Live** (`claude/play-live`) changes `index.html` too. A trial merge has one conflict, in that file; keep the script lines of both and one version number.
