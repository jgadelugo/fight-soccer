# Wave 4 · Release report

[Balance](wave-4a-balance.md) · [Saves](wave-4b-compatibility.md) · [Multiplayer](wave-4c-multiplayer.md) · [Play Live, the interface](play-live-interface.md) · [Master plan](rookie-to-legend.md)

27 December 2026. Wave 4 is put together as **v38** and is on local `main`. It is **not pushed, published or deployed**: the public game is still v37.

## In short

- **Technically ready.** Nothing known stands in the way of a release. Every check passes on the final code: [the evidence](#evidence).
- **No person has played it.** There are no playtest notes for Waves 3A, 3B, Challenge a Friend or Venezuela either. All numbers here come from the computer.
- **No real phone, tablet or controller was used.** Sizes, touch and gamepads were imitated in Chrome.
- **Play it before it goes out:** `node tools/wave4-playtest.js`, then `http://localhost:8961/try`. [What to look at](#playtest).
- **One decision matters most:** whether Big Moo and the Legend Final get a second step of help. It was recommended here, and the owner chose it for v39: it is in the game. [All the decisions](#for-the-owner-to-decide).

## What is in it

| Part | What a player notices |
| --- | --- |
| Balance (4A) | A keeper fooled by a chip no longer saves it. The computer fetches the ball it hid. Five first moves count as an answer to a rival. Three Venezuela stars ask for 3, 3 and 4 and show the count |
| Saves (4B) | A restore, undo or new start that is interrupted loses nothing. Undo asks first when something was earned since. SAVES lists every career that is kept. Damaged text is put aside, never written over |
| Multiplayer (4C) | Two games with different lists say so instead of playing on. The diagonal is not faster for a changed game. The other screen can draw switched moves and duos, for Play Live |

XP is as the owner decided: 880 for level 9, 1,080 for level 10. The Acrobat stays at 15 bicycle kicks. `VERSION` (18), `ROOM_V` (8) and every save version are unchanged.

## Found and fixed while putting it together

The three branches merged without a conflict. These came up afterwards:

| What | Since | Now |
| --- | --- | --- |
| After an update, a new page could quietly get one old script from the offline copy, if that file was lost on the way (`sw.js`) | Before Wave 4 | The file is missing, and a reload brings it |
| A lost derby in Venezuela with their tactic beaten once or twice: the card said BEATEN, the album did not. Chela said that once is enough | 4A | Card, words and album agree. She says three times |
| CANCEL in SAVES lost the place of whoever uses only keys. Several kept careers ran into each other on a phone | 4B, partly before | The button that asked is chosen again. Each career has its own block |
| The 4C report said that v37 and v38 would refuse each other | 4C | They play each other, both ways round. The report is corrected |
| `familycheck` failed in 9 of 100 runs: somebody scored while the keeper was scared, and his time stopped | Before Wave 4 | 0 of 60, and 0 of 200 on a copy. The game was right, the check was not |
| "The app has kept a copy" in `venezuela-joincheck` could never fail | Before Wave 4 | It waits for the answer, and passes |

**The two checks under suspicion.** `itemcheck` had been mended by 4A: 0 of 100 failed. `roomcheck` measures snapshots a second in real time, and fails when simulations take the processor. `tools/verify.js` now runs it, and the others like it, alone and first.

## Evidence

Windows 11, Node 24, headless Chrome. Only made-up careers and empty profiles.

| What | Result |
| --- | --- |
| `node tools/verify.js`, every check there is, on the first joined build | 147 of 147, 16 minutes |
| The same on the final code | **149 of 149**, 15 minutes |
| How play goes (`node tools/w4kit.js`) | `34133c4e`, as 4A left it |
| The playtest page (`node tools/wave4-playtest.js check`) | 38 scenes, all good. All 37 for one device also opened in Chrome without an error |
| A new Rookie against a veteran, on two real pages in Chrome through the playtest page: lobby, Legends draft, kick-off, result. A script chose the players, gave one goal and cut the clock short | Same eight players and ratings, same score and winner. Careers, shelves and albums untouched |

Three verifiers worked from the joined commit, each on its own:

| Verifier | What was done | Said |
| --- | --- | --- |
| Gameplay and career | Repeated 4A's main measurements on the kept seeds: chips, the hidden ball, the stars at level 10, the four difficulties, who gets stuck. Compared whole careers before and after, and 216 matches of counted stars on the pitch and in the career | Ready, with notes. The numbers hold |
| Saves, offline, updating | 33 old devices. Updating in Chrome from v37, v36, v14 and the first version with an offline copy: also interrupted, on a slow server and on one that fails. A first visit, then no internet. What the published game makes of a new save | Ready, with notes. Nothing lost |
| Multiplayer and devices | Old and new games together: 52 online matches, the family room in four pairings, 16 pairs of challenge codes. Ten screen sizes, keys, one and two imitated gamepads pulled out in mid-shot, reduced motion, sound off | Ready, with notes. Both sides agreed every time |

Their new checks stay: `w4d-upgradecheck.js` and `w4d-gameplaystarcheck.js`.

`compat-browsercheck tabs` failed once on a busy computer, with a script that did not start. It passed 6 of 6 alone and in every full run. The cause was not found.

## For the owner to decide

The first is in the game since v39, the others are not, and none had to be settled to land the rest. The first three can be tried in the preview.

| Question | Suggestion |
| --- | --- |
| **A second step of help** for Big Moo and the Legend Final, after four defeats | **Chosen, in v39.** Without it 41 of 48 beginner careers got stuck, with it 1 of 48. A verifier measured 22 and 1 of 24. The doubt is only whether a child gets stuck as the computer does. Two lines: [where](wave-4a-balance.md#the-legend-final-and-a-second-step-of-help) |
| A gentler keeper close to the goal | Play both. It is a matter of feel |
| A firmer Capt. Salsa after two defeats | Leave him. He is only easy for those who hardly need it |
| The counts of the Venezuela stars, 3, 3 and 4 | Keep, unless a child gives up on them |
| Newer moves score less than the first ones in the computer's hands. Only one of six hints about a rival's plan is proven advice | Leave both until somebody has played |

## Playtest

```powershell
node tools/wave4-playtest.js
```

Run it in the project folder and open `http://localhost:8961/try`. Stop it with Ctrl+C. It has its own two addresses (8961, and 8962 for a friend's device), sends nothing out, and touches nothing if somebody has played there before. The purple buttons go back to the list, win or lose at once, show an ending and swap a setting. They exist only there.

Best with a child. If time is short, parts 1, 4, 5 and 7 matter most:

| Part | Ask yourself |
| --- | --- |
| 1 · A new Rookie and a veteran | Same ratings on both sides? Is the long career no advantage? |
| 2 · Switched powers and legendary moves | Does a newer move feel worth choosing? |
| 3 · A rival who learns | Did you notice the hint? Did you play differently? |
| 4 · Hard bosses, and help | Does the child get past Big Moo? With the second step, does it still feel earned? Which keeper is more fun? |
| 5 · The Legend Tour final | The same question |
| 6 · Nicknames and the Passport | Is it a good moment? Too much at once? |
| 7 · Venezuela | Can you read the count in the middle of a match? Can a child chip on purpose? |
| 8 · Challenge a Friend | Does a cousin understand it without help? |
| 9 · Backup and restore | Would you trust it with a real career? Then press the green button: it names anything missing |

## Risks that remain

- **Real devices.** iPhone, Safari, the installed app, the share sheet, real touch, a real controller and a slow mobile line are untried.
- **Two real phones online.** Two pages in Chrome on one computer played a shortened match. Full-length ones were played only without a browser. Both over a pretend line. The public matchmaker was not contacted.
- **The first update to v38 is still handled by the old offline copy.** The repair in `sw.js` protects from the update after that.
- **Two sites.** The family server has its own copy of the game. Until it is deployed again, the family room keeps the old keeper and the faster diagonal.
- An old tab next to a new one of the published game was not tried on GitHub Pages itself.
- A Legends shelf with a few odd letters in its names may leave one harmless `.bad` copy of itself the first time it is cleaned.
- The limits of each part are in its own report.

## Before it goes out

1. The playtest above.
2. A short try with a real iPhone and a real Android phone: open, play, close, open without internet, SAVES, one match against each other.
3. If a script changes, raise `?v=` in `index.html` once more. Then `node tools/verify.js`.
4. Push for GitHub Pages, and deploy the family server on its own. Both only when the owner says so.

## Next: Bring Your Crew, Play Live

Two people, two devices, each with the crew they trained. **Nothing of it is built.** What it stands on is on `main` and checked: agreement at the start, codes, two crews in one match, and switched moves and duos on the guest's screen. [The interface](play-live-interface.md) says what is missing, what is decided, the traps and how to begin.

Play Wave 4 first. Two things from the playtest would change Play Live: whether friends understand a challenge code, and how two real phones hold a line.

Wave 5B, recording matches for the analytics, is being built in another session. It is not part of this landing.

## Commits

On `claude/wave4d-integration`, from `0a47e2e`:

| Commit | What |
| --- | --- |
| `edefff4`, `8cff60a`, `bbbfa06` | Merge 4B (`d61b298`), 4C (`c3931ed`) and 4A (`5af55de`) |
| `d83a81a` | v38 |
| `2411e3c`, `d60a2c6` | One command for every check, the playtest page, documents |
| `6ddb541`, `702d71a` | The update check, and no old script for a new page |
| `7ff9d2b`, `8445177` | The counted stars checked, and one truth about the rival's sticker |
| `638f789` | The scared keeper's check |
| `0f9682a` | SAVES |

This report comes after those.
