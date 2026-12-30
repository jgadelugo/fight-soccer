# Release v43

[Release v42](release-v42.md)

A picture, nothing else: the game plays as in v42.

## Release notes

- **Chocochita has her own icon:** her grey face on the setup screen, in the practice menu, on the family room's power-up page and in the message when somebody wakes her. The emoji it replaces is an orange cat on Windows.
- Two devices that play each other should both reload, as after every update.

## What changed

| Change | Where |
| --- | --- |
| Her face, painted once from the drawing on the pitch | `js/render.js` |
| The menus ask for a power-up's icon by its name | `js/ui.js`, `js/lobby.js` |
| All 138 scripts at `?v=43` | `index.html` |

The match statistics server is as it was: nothing to deploy there. The plan for comic player art (`docs/art/`) is in the same push; it is documents only.

## Going back

As in [release v41](release-v41.md#going-back), with `aa169a5` (v42) as the version to go back to, and `?v=44`.
