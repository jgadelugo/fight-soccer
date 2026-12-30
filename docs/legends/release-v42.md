# Release v42

[Power-ups](../../README.md#power-ups) · [Release v41](release-v41.md)

One new power-up, off unless somebody turns it on. Everything else plays as in v41.

## Release notes

- **Chocochita**, a grey tabby kitten, sleeps on the pitch. Step on her and she coughs up a hairball: you are dizzy for a moment and the ball goes to the other team. Go around her or jump over.
- **Off by default.** Tap the cat on the setup screen or press `=`. In practice the same key puts her down in front of you.
- Two devices that play each other both need this version, as after every update.

## What changed

| Change | Where |
| --- | --- |
| She sleeps, wakes and hands the ball over; computer players go around her | `js/game.js`, `js/rivalplan.js` |
| How she looks and sounds | `js/render.js`, `js/audio.js` |
| Twelve power-ups in the menus, `=` for the twelfth | `js/data.js`, `js/main.js`, `js/ui.js` |
| Two more fields for her in a snapshot once she is awake | `js/net.js`, `server/PROTOCOL.md` |
| All 138 scripts at `?v=42` | `index.html` |

The match statistics server is as it was: nothing to deploy there.

## Going back

As in [release v41](release-v41.md#going-back), with `ee162e3` as the version to go back to, and `?v=43`. A choice of power-ups saved with her switched on is not read by v41, which then uses its usual seven.
