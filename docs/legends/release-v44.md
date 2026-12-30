# Release v44

[Release v43](release-v43.md)

A picture, nothing else: the game plays as in v43.

## Release notes

- **Chocochita has her own icon:** her grey face on the setup screen, in the practice menu, on the family room's power-up page and in the message when somebody wakes her. The emoji it replaces is an orange cat on Windows.
- Two devices that play each other should both reload, as after every update.

## What changed

| Change | Where |
| --- | --- |
| Her face, painted once from the drawing on the pitch | `js/render.js` |
| The menus ask for a power-up's icon by its name | `js/ui.js`, `js/lobby.js` |
| All 142 scripts at `?v=44` | `index.html` |

The match statistics server is as it was: nothing to deploy there. The plan for comic player art (`docs/art/`) is in the same push; it is documents only.

`practicecheck` can fail by luck: about 1 time in 450 its 20 second match is level and nobody scores the golden goal within its limit of 200 seconds. It was so in v41 too (21 of 9000 matches, against 20 of 9000 now), and every one of them ended.

## Going back

As in [release v41](release-v41.md#going-back), with `2070115` (v43) as the version to go back to, and `?v=45`.
