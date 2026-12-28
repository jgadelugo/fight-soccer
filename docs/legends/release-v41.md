# Release v41

[Matches between devices: design](../../tools/wave5/online.md) · [Sharing: design](../../tools/wave5/share.md) · [The server](../../playdata-server/README.md) · [Release v40](release-v40.md)

One change for players: matches between devices can be shared too. How the game plays is as in v40.

## Release notes

- **Family room, online and Play Live** matches are recorded and shared like the others, but only when **everybody who plays** has sharing on. One who has it off, or whose page is still an older version, is enough for nothing to be recorded.
- On the family server sharing is on from the start, so family room matches are shared unless somebody turns it off. On the public page it is off from the start.
- **No names, no codes, no addresses.** New in a record: how many played on each side, and with what kind of controls.
- **Stop sharing** in the middle of a match throws that match away for everybody. A match that has already ended can still be sent by the others who played it; SETTINGS says so.

## What changed

| Change | Where |
| --- | --- |
| Which device may record which kind of match | `js/playlog.js` |
| Each device says whether it shares; the host records | `js/playtest.js`, `js/net.js` |
| The family server records and hands the result to the phones that played | `server/room.js`, `server/sim.js`, `server/msg.js`, `js/room.js` |
| The match server takes the new kinds | `playdata-server/worker.mjs` |
| All 138 scripts at `?v=41` | `index.html` |

## Putting it live, in this order

1. **The match server** ([how](../../playdata-server/README.md)). First, because a match it refuses is dropped for good. It still takes everything v40 sends.
2. **GitHub Pages:** push `main`.
3. **The family server**, when no game is on: it ends the games that are open.

## Evidence

- `node tools/verify.js` with `JOBS=8` on `3db692d`: **181 of 182 in 1383 seconds.** The one that failed, `wave5/verify`, was a list in `tools/wave5/check.js` that did not name the two new checks. With them in it, that group was run again whole: all 11 pass. The game's own files did not change in between.
- `node tools/wave5/online/check.js`: a room match is the same to the last number with the recorder and without; a recorder that breaks stops no match.
- `node tools/wave5/onlinecheck.js`: two real pages in each of the three kinds, through to a match server on this computer.
- **Not tried:** real phones on different networks, Safari, a real match of this kind at the real server.

## Going back

- **Stop collecting or sending altogether:** as in [release v40](release-v40.md#going-back).
- **The game back to v40:** as there, with `0516118` in place of `906d867`, and `?v=42`. The match server can stay as it is.
