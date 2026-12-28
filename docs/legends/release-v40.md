# Release v40

[Sharing: report](wave-5b5-report.md) · [Sharing: design](../../tools/wave5/share.md) · [The server](../../playdata-server/README.md) · [Release v39](release-v39.md)

27 December 2026. One change for players: finished matches can be shared with the game's maker by themselves. How the game plays is as in v39.

## Release notes

- **On the family server**, new matches against the computer, in a career or with two on one device send their statistics after the match. The title screen says so.
- **On the public page** nothing is sent, unless somebody turns it on under SETTINGS or has opened the game once with `?family` at the end of its address.
- **SETTINGS, Stop sharing** ends it at once. Turning recording off ends it too.
- **No names, no saves, nothing about the person or the place.** Kept for 90 days. All of it: [README](../../README.md#settings).
- **Never sent:** matches recorded before v40, and matches between two devices (online, family room, Play Live), which are not recorded at all.

## What changed

| Change | Where |
| --- | --- |
| Sharing merged with v39. The one conflict was the list of scripts | `index.html` |
| The server's address. The family server's security policy allows that address and no other | `js/shareconfig.js`, `server/http.js` |
| Test pages on this computer never use the real address. The real server refuses them anyway | `tools/wave5/play.js` |
| All 138 scripts at `?v=40` | `index.html` |

## Evidence

- The server ran first on this PC in Cloudflare's own runtime with made-up matches: received, sent again, refused, read, cleaned up, slowed down at the limit.
- The real one refuses strangers and readers without the token, and accepts both of the game's addresses.
- `node tools/verify.js` with `JOBS=16` on `60a1221`: **182 of 182 in 1283 seconds.** Only documents changed after it.
- **Not tried:** a real match arriving at the real server, real phones, Safari.

## Going back

- **Stop collecting without touching the game:** `ACCEPT = "0"` in `playdata-server/wrangler.toml`, then deploy it. The game empties its queue and stops asking.
- **Stop sending from the game:** `url: ''` in `js/shareconfig.js`, every `?v=` one higher, publish both sites.
- **The whole game back to v39:** as in [release v39](release-v39.md#going-back), with `906d867` in place of `7da63a3`, and `?v=41`. Saves are not touched by v40; what waits to be sent stays on the device and is not sent.
