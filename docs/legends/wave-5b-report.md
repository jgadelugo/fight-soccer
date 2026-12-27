# Wave 5B · Report

[Plan](wave-5-analytics.md) · [How to use it](../../tools/wave5/README.md) · [What every recorded word means](../../tools/wave5/capture.md) · [Release of Wave 4](wave-4-release.md)

27 December 2026. The game records its own matches on the device, until somebody turns that off, and the 5A report opens them. So does it open CPU matches from Wave 4A's bench. It is built on the landed Wave 4 (`6b14fd2`). **Not pushed, published or deployed.**

## Try it

```powershell
node tools/wave5/play.js
```

Open `http://127.0.0.1:8985/` and play. Then open `http://127.0.0.1:8985/report`.

## In short

- **On until somebody turns it off**, under **SETTINGS** on the title screen, which is new. The title says that matches are recorded. It was built off by default; the owner changed that the same day. A no is kept, also when the matches are deleted, and forgets the match being played.
- **The game plays the same.** Same seed, same keys: same score, same players and ball to the last digit, same number of random draws, same bytes in the saves, with recording on and off.
- **It stays on the device.** No upload exists. A file leaves only when somebody presses **Save to a file**.
- **Nobody has played with it yet.** The recorded matches here were played by a script pressing keys in Chrome. No real phone was used.

## What was built

| Part | Where |
| --- | --- |
| Recorder: listens to one match, writes one record of the 5A format | `js/playlog.js` |
| Store: IndexedDB of its own, the last 100 matches or 8 MB | `js/playstore.js` |
| SETTINGS with the switch, and when a match starts and ends | `js/playtest.js`, the button in `js/ui.js` and `js/main.js` |
| CPU matches from the bench, two builds side by side | `tools/wave5/sim/` |
| The game to play with, and the report beside it | `tools/wave5/play.js` |
| A button in the report: matches recorded on this device | `tools/wave5/report/` |

In the game `index.html` has three script lines more, after `js/main.js`, and the title has the SETTINGS button. The 5A format did not change. The scripts stay at `?v=38`, because v38 has never been published. If it goes out before this lands, raise the number.

## Evidence

Windows 11, Node 24, headless Chrome with empty profiles.

| What | Result |
| --- | --- |
| `node tools/wave5/verify.js`, everything of 5A and 5B | All 5 parts passed, in about 35 seconds |
| `node tools/verify.js`, every check of the project, with SETTINGS and recording on | **148 of 149**, and the last one passed when run again: [below](#checks-that-failed-now-and-then) |
| Recorder on whole computer matches: crews, drafted squads, rookie careers, all four endings | Final state and number of draws the same with and without it. Counts match the engine's own |
| A real browser, seeded, played by key presses | The same match with recording off, on, with storage missing, refused and full. Saves the same byte for byte |
| A career from its first screen to full time in a browser | The same match and the same career save, recorded or not. A rematch is a record of its own |
| Two on one device, extra time, up to the last penalty; a match left; a page closed in the middle | Recorded as completed on penalties, quit, interrupted |
| Practice, the title screen, a match over a line | Never recorded |
| Export, delete, the 101st match, a full store, two tabs | Work. The oldest goes first, the saves are never touched |
| No internet: the game's own offline copy, with the server gone | Plays, records and exports. Nothing recorded enters that copy |
| Files looked through for every team, player and star name, addresses and save fields | None found |
| Scouting matches with the same dice on `main` and here, 2,000 each | Same results, same draws, some 6.3 million a run |

## Two builds side by side

v37 (`0a47e2e`) against v38 (`6b14fd2`), the same seeds, each played twice with the sides swapped:

| Scenario | Matches in each build | Not the same in both | Goals | Shots, v37 → v38 |
| --- | --- | --- | --- | --- |
| Crews | 40 | 0 | 148 in both | 490 → 490 |
| Drafted squads with specials | 40 | 3 | 135 in both | 558 → 564 |
| Short and tight | 40 | 0 | 52 in both | 192 → 192 |

All 240 recorded completely, and the bench and the recorder counted the same in every one. The commands to repeat it are in the README; v37 needs a checkout of its own for `--root`.

This shows that the comparison works, and that few matches of this kind meet what v38 changed. It is far too small to say anything about balance.

## Found on the way

- **`deflected` meant nothing at first.** Nearly every block bounces loose in the engine, so 47 of 128 shots had the mark. Now it means a shot that went in off somebody or cannoned off a team-mate: 1 of 128.
- **The mark lay over the scoreboard during play.** Now it is under the pitch, and gone when nothing is recorded.
- **One browser comparison failed on a busy computer.** Not the recorder: the check started a match right after the page had loaded, and the game's first frame can leave a step too few. Forcing one step too few gave the same odd match to the last digit. The check starts from a fixed point now. The game is as it was: it is one step of the title screen.

## Checks that failed now and then

None had to do with recording. The first two threw new dice each time, and are mended.

- **`buenosaires-check`, "a lost scout match offers somebody else".** A small fault in the game: when your rival signed the star on the table, the best one still free took the place, and that could be the very man you had just failed to win. 1 of 40 seeds showed it, now none. The check plays that case every time.
- **`scoutcheck`** judged 60 matches a star with new dice, and failed by bad luck. Now it plays 150 with dice that repeat: two runs give the same numbers. Its limits are the same.
- **`venezuela-smoke keys`** failed once in the last full run. The choice of a town ignores presses in its first quarter second, and the check presses by the real clock: when a busy computer shows that screen 0.8 s late, the arrows are lost and the wrong town is picked. Holding the screen back does it every time, on `main` before this too. Not mended.

## What a record does not say

- **Career:** that it was a career match, and no more: not which one, which attempt, or a retry. That is 5C.
- **Two on one device** are recorded, as `two`. It is not multiplayer over a line. Online and the family room are never recorded.
- **Specials** carry the game's own code for the move, and a few of those codes contain a star's id. That is the game's, not a person's.
- **A shot in the full-time whistle's last moments** counts for the engine and not in the record: time had stopped. A bench total can be higher than the shots listed.
- **Rebounds** are measured from the end of the shot before, up to 3 seconds.
- **A deleted or full browser store:** a browser may clear it by itself. A full disk was only imitated.
- **The report link** works where `tools/` is: the preview and GitHub Pages, not with no internet, and it is hidden on the family server.

## Left for later

- **A person playing with it on**, best together with the [Wave 4 playtest](wave-4-release.md#playtest): five matches, save the file, look whether the report tells what happened.
- **A real phone:** what recording costs there, now that it is on for everybody. In Node it costs about 5 ms for a whole match.
- **Wave 5C has not been started.**
