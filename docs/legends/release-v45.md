# Release v45

[Release v44](release-v44.md) · [The new player graphics](../art/round-4/README.md)

Approved for release by the owner on 2027-01-02, for the public page and the family server.

Players drawn like a comic, for whoever wants them. With the setting left alone the game looks and plays as in v44.

## Release notes

- **New player graphics, off by default.** To try them: **SETTINGS** on the title screen (or `S`), then **Use the new graphics**. It works at any moment, also during a match, and the same button brings the original players back.
- Everybody is new then: the 23 stars, plain players, keepers, rivals and your own Legends, with 15 hairs and everything they can wear.
- It changes how players look and nothing else. The choice stays on the device and is in no save. Two people who play each other may choose differently.
- Two devices that play each other should both reload, as after every update.

## What changed

| Change | Where |
| --- | --- |
| The setting. It loads the drawings when somebody wants them, and lets go of a match once it is off the screen | `js/graphics.js`, `js/playtest.js` |
| The drawings, and the store that keeps them ready, with a worker beside the match | `js/comic/` |
| The one place that asks whether to draw somebody new | `js/render.js` |
| The Legend maker frames a head with its hair and hat whole, and keeps him clear of the words above. Only with the setting on | `js/workshop.js` |
| The offline copy holds the new files too, about 440 KB. Graphics turned on late are those of the page's own version | `sw.js` |
| All 143 scripts at `?v=45`, and the 15 files the page only names for later | `index.html` |

Saves and the messages between devices are as they were (`VERSION` in `js/net.js` stays at 18).

## Putting it live

1. **The game:** push `main`; GitHub Pages serves it a minute or two later.
2. **The family server**, when no game is on: it ends the games that are open. Without this it goes on with v44.

The match statistics server is as it was: nothing to deploy there.

## Evidence

The checks are in `tools/`, and every one of them passes. The counts of pictures, screens and memory below come from probes written for this release and not kept here: what they guard is also in `graphicscheck`, `graphicsfaultcheck`, `framecheck`, `matchcheck` and `posecheck`.

What was fixed after the last review, and how each is checked, is in [the notes of round 4](../art/round-4/README.md#after-the-third-look-of-the-review).

- **The same players as approved:** the 23 stars in 55 poses, both directions and several sizes, 20,240 comparisons, not a pixel apart. 15 hairs with 10 things to wear, 3,000 pictures: none blank or cut off.
- **Off is off:** 47 screens are to the pixel what they were before the graphics came, and none of the new files is asked for.
- **The same match:** with the setting off, on, and on with kept pictures, to the last number.
- **Memory**, eight players on a phone-sized page for a 300 second match: 33 MB at most of the 40 allowed, 8 to 14 MB on the title screen afterwards (26 to 38 before the fix; more when the match behind the title has the same players, whose pictures are kept), none when switched off. This counts the kept pictures; the worker and the page need up to 6 MB more to make them.
- **The update itself**, in Chrome, from v44, v37, v36, v14 and the first version with an offline copy: cut off half way, with no internet, and the graphics turned on for the first time with no internet.
- **Not tried:** a real phone with this version, Safari, and GitHub Pages itself.

Known and left: when the offline copy moves on to the next version behind an open page, and the graphics are turned on for the first time only then, that page gets the drawings of the next version until it is loaded again. That takes another tab, or a slow line just after a release. It cannot happen from v44 to v45, as v44 has no such setting.

## Going back

As in [release v41](release-v41.md#going-back), with `5b3987a` (v44) as the version to go back to, and `?v=46`. The choice of graphics stays on the device and v44 does not look at it.
