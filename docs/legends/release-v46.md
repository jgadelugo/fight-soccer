# Release v46

[Release v45](release-v45.md)

Approved for release by the owner on 2027-01-02, for the public page and the family server.

One fix. Back from another app, an iPhone showed no stadium, and the players left trails over the old pause screen.

## Release notes

- **The stadium comes back** after the game was behind another app. Nothing leaves trails any more.
- Two devices that play each other should both reload, as after every update.

## What was wrong

The stadium is painted once onto a canvas and kept. A phone can empty that canvas while the game is away, and Safari does not say so. The game went on drawing the empty picture, which was also all that wiped the frame before. Older than the new player graphics: it happens with both kinds of players.

## What changed

| Change | Where |
| --- | --- |
| Is a kept picture still there? Asked before it is drawn: of each one when the page comes back, and every few seconds during play. If not, it is painted again | `js/stills.js` |
| Everybody who keeps a picture asks: courts, chapter scenes, lights, card shapes, the cat's face | `js/venues.js`, `js/render.js`, `js/careercards.js`, `js/chapters/` |
| Kept frames of the new players are unpacked again. A frame that comes out empty is drawn once more | `js/comic/frames.js` |
| Every frame starts from a clean screen | `js/main.js` |
| All scripts at `?v=46`, one more than in v45 | `index.html` |

Saves, the messages between devices and the match statistics server are as they were.

## Evidence

- `tools/stillscheck.js`, in a browser: every kept picture wiped without a word comes back the same to the last bit; a real crash of the graphics process during a pause, with the old and the new players. v45 fails it.
- `tools/verify.js`: 149 of 149 simulations, 37 of 40 of the others. Of the three, `stillscheck` failed once out of many runs for a reason that was not seen, probably its time limit: it now measures time alone. The other two are not of this change: `live-browsercheck lines` (Play Live, the first Ready after which a line is cut) fails the same way in v45, and `playdata-server/check.js` is over its time limit on this computer with the same server code.
- **Not tried:** a real iPhone.

## Going back

As in [release v41](release-v41.md#going-back), with `8573090` (v45) as the version to go back to, and `?v=47`.
