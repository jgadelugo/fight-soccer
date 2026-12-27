# Wave 4B: saves that last

Every player's progress has to survive every update, every mishap and every wrong button.
This page says what was wrong and is mended, what was tested and how to test it again, and
the rules for whoever changes a save next.

**In short.** Every old save tried, from ten versions of the game, opens today with nothing
missing. That was already so before this wave. What was not safe was the mishaps: a page
that closed in the middle of putting a copy back lost the career that was there, an undo threw
away what was earned since, a second new start dropped the first career without a word, and a
damaged Legends shelf was written over. All of those are mended. No save version changed, and
the game as published before still reads everything this one writes.

- [See it yourself](#see-it-yourself)
- [What was wrong](#what-was-wrong)
- [What was tested](#what-was-tested)
- [What is stored now](#what-is-stored-now)
- [What is not covered](#what-is-not-covered)
- [Checks and results](#checks-and-results)
- [For whoever lands this](#for-whoever-lands-this)
- [The rules](#what-was-decided)

## See it yourself

    node tools/compat-preview.js

Open http://localhost:8893/try. It has five made-up players, each with something wrong: an old
save, a replaced career, a copy put back and undone, a damaged career, and a phone with no
room. Each says what to do. The green button then compares what is stored with what the player
had at the start, and names anything missing. The page has an address of its own, and if
somebody already played at that address it touches nothing.

The one to try first is **Put a copy back, then change your mind**, about two minutes.

## What was wrong

Each was shown by a failing check first.

| | What could happen | Now |
| --- | --- | --- |
| High | The page closed while a copy was being put back: the career that was there was gone, with no undo. Seen in real Chrome after 2 to 7 of its 8 writes | The undo is written first |
| High | UNDO LAST RESTORE stayed for ever, and threw away everything earned since without asking | It asks when something changed, and can itself be undone |
| High | Putting back a second copy, or pressing twice, lost the first undo | The first one is kept |
| High | With no room left, a restore that failed could leave half of it, and still say nothing had changed | It goes back in an order that fits. If the browser will not even do that, it says so and what to press |
| High | A second new Rookie career dropped the first one for good, without a word | One that was never played pushes nothing out. If a played one would go for good, the screen names it and its level |
| High | A Legends shelf or an album with damaged text was read as empty and written over | Put aside under `.bad` first |
| High | A restore wrote over a career this game could not read | Put aside under `.bad` first |
| High | A page that closed during BRING IT BACK could lose the career being played | It is held in a third place until both are safe |
| Medium | A newer game's shelf or album was cut down to what this game knows | Never written over |
| Medium | Stars, picks, marks and packs of a newer game were dropped from a career | They wait in the save for a game that knows them |
| Medium | A crew member with one bad number lost all their XP and stats; one that was no record at all stopped the Passport | Only the bad part goes |
| Medium | A career that could not be read could not be brought back from SAVES | SAVES lists every career that is kept |
| Medium | A copy with only an album in it took the undo away | It stays |
| Low | A copy of the fullest collection could be made but never read | The most a code may hold went from 900,000 to 2,000,000 characters, and a copy is read back before it is handed out |
| Low | SAVES said nothing about torn text, and called blocked storage an empty device | It says which it is |

Nothing was wrong in the engine that counts progress: XP, rewards, moves, albums, nicknames,
chemistry, memories and records were each counted once in every career that was tried.

## What was tested

Old versions against what a player does. Every device of a version went through every column.

| Version | Opens, nothing missing | Plays on, saves, opens again | Real Chrome | The published game reads it after this one |
| --- | --- | --- | --- | --- |
| `legends` before careers | yes | no career to play | yes | yes |
| `v1` first career | yes | yes | yes | yes |
| `v14` before Paris | yes | yes | yes | yes |
| `v30` before Rookie | yes | yes | yes | yes |
| `w1` before powers | yes | yes | yes | yes |
| `w2` before Wave 3A | yes | yes | yes | yes |
| `w3a` before Wave 3B | yes | yes | yes | yes |
| `w3b` before Challenge a Friend | yes | yes | yes | yes |
| `crew` before Venezuela | yes | yes | yes | yes |
| `ven` with Venezuela | yes | yes | yes | yes |

What the old devices have between them (each version also has a `veteran`, with nearly all of it):

| | Devices |
| --- | --- |
| Classic | `v1/*` `v14/*` `v30/*` `w1/both` `crew/both` `ven/champion` |
| Rookie | `w1/*` `w2/*` `w3a/*` `w3b/*` `crew/both` `ven/trip` |
| A captain of their own | `v1/custom` `v30/paris` `w2/switched` `w3b/named` `crew/both` |
| A friend's Legend as captain | `v14/home` `w1/both` |
| Full shelf | `v30/paris` `w3b/named` |
| Packs and recruits waiting | `v1/pack` `v14/packs` `w1/rio` |
| Training never chosen, or chosen again | `v14/training` `w2/training`, `w1/champion` |
| A chapter half way | `v14/training` `v30/paris` `w3a/tour` `ven/trip` |
| A match begun and left | `v30/open` |
| A career that was replaced | `w1/both` |
| Old share codes | 42, from every version: the same Legend, and the same code again |

What can go wrong, and what comes of it:

| | Result |
| --- | --- |
| Text cut anywhere, wrong types, fields missing, hostile values | It opens with what is good, or says it cannot be read. The text stays |
| A newer version, unknown stars, packs, picks, chapters | Kept, and never written over |
| The page closes after any single write of a restore, undo, swap, new start or save | The old state or the new one can be had back |
| No room, no storage, a browser that says yes and keeps nothing | All or nothing, and a message |
| Two tabs, a tab left behind, the same result twice | Counted once. The older tab takes nothing away |
| Challenge a Friend, practice, ordinary matches, previews, matches left half way, replays | Nothing changes in a career that should not |
| New careers after old ones, a captain replaced, a Legend taken off the shelf | The albums and nicknames stay, the rest starts clean, nothing crosses between Classic and Rookie |

What appears after only opening an old save, and why it is not made up: version 1 has no
album, so the stars of the crew are put in it. Saves from before the powers get the moves their
levels open. Saves from before the nicknames get the ones their recorded goals, wins and cups
prove. Each is checked against the old text.

## What is stored now

No new version anywhere. What is new sits beside what was there, and an older game passes over it.

| Key | What is new | An older game | 
| --- | --- | --- |
| `fightsoccer.before-restore` | `#after`, `#undone`, `#back` beside the texts it always had. It stays after an undo, so that can be undone | Undoes a restore of this game, and the other way round. After an undo it still says UNDO LAST RESTORE, and that puts the copy back |
| `<career>.bad`, `.bad.2`, up to 20 | A career that could not be read | Leaves it alone |
| `<career>.hold` | Only while two careers change places | Leaves it alone |
| `fightsoccer.legends.bad`, `fightsoccer.collection.v1.bad` | Text that would not have survived being written again | Leaves it alone |
| `later` in a career or a person, `more` in a pack | What only a newer game knows, 24 of a kind at most. Not there in an ordinary save | Carries `later` along; drops `more`, as it always did |

**For a future version.** Raise `v` only when an older game must not write the save. These
games then leave it alone and say it cannot be read. For anything smaller add a field beside
the others: it is kept. A new star, pack or pick needs nothing, it waits in `later`.

How much room it takes, in the two bytes a character that browsers count:

| | A veteran | Everything at its most | With 1000 unopened packs |
| --- | --- | --- | --- |
| Classic | 90 KB | 315 KB | 593 KB |
| Rookie | 117 KB | 449 KB | 772 KB |
| Rookie, kept | | 449 KB | 772 KB |
| The undo | | 956 KB | 1647 KB |
| Albums and nicknames | 16 KB | 574 KB | 587 KB |
| Legends | | 39 KB | 35 KB |
| All | 223 KB | 2.78 MB | 4.40 MB |
| A copy, in characters | 153,000 | 1,055,000 | 1,576,000 |

Browsers give 5 MB or more. Two things have no limit of their own: packs nobody opens (124
characters each, about one every third win) and the album's list of careers (280 characters
for each new career). Neither comes near the edge in years of play.

## What is not covered

- No real phone, no Safari and no share sheet. Phone sizes were tried in Chrome.
- A closing page was imitated by stopping all writes, not by pulling the plug.
- The recovery place still holds one played Rookie career. The screen now says when an older one would go for good.
- There is one undo. After an undo, putting another copy back takes the place of what the undo had set aside.
- Bringing a career back needs room for one more for a moment. On a full device it says no and changes nothing.
- Damaged Legends and albums are kept under `.bad`, but SAVES only offers careers back. A second damaged text takes the place of the first.
- If one field that heads the Passport's memory (`past.v` or `past.from`) is wrong inside a save that is otherwise fine, the memories are drawn again from the rest of the save. No browser does this by itself.
- A made-up captain with a part only a newer game knows gets the ordinary one in its place.
- A code of more than 900,000 characters is refused by games from before this wave.
- `K.lost` was made for one version against the next. From version 1 to 2, and for the lines that say who used a move most, `compat-history.js` compares them its own way.

## Checks and results

Windows 11, Node 24, headless Chrome, 27 December 2026. The machine was shared with two other
sessions, so the times are long.

| Command | Result |
| --- | --- |
| `node tools/venezuela-verify.js`, before anything changed | 116 of 116. `venezuela-smoke saves` hung on the busy machine, was stopped, and passed when run again alone |
| `node tools/compat-verify.js` | 18 of 18, 402 checks, 221 s |
| `node tools/venezuela-verify.js`, after | 115 of 116 in 432 s. The other one is `familycheck`, below |
| `node tools/smoke.js 6` | OK |

`familycheck` rolls real dice for a move called ONE-TIMER and fails now and then: 6 of 40 runs
on the untouched game, 3 of 40 here. It has nothing to do with saves and was left alone.

| Check | What it does |
| --- | --- |
| `compat-history` | Every old device: opened, played on, saved, opened again. Share codes of every version |
| `compat-history-damage` | Cut, wrong and missing pieces, on the real old saves |
| `compat-history-newer` | What a newer game may leave |
| `compat-recovery`, `compat-recovery-panel` | Copies, restore, undo, the kept careers, stopping after every write, no room, blocked storage, two tabs; and the SAVES screen itself |
| `compat-togethercheck` | Newer and torn text seen by copies, restores and SAVES |
| `compat-oldercheck` | The game as published before, on what this one wrote, and back |
| `compat-progress` | Six careers of 260 steps and 39 old ones, looked at after every step |
| `compat-progress-cases`, `compat-progress-size` | What must not change a career; how much room it all takes |
| `compat-browsercheck` | The same in real Chrome with an empty profile, and the owner's page |

Three checks of the game were changed with what they check: `savecheck` (an undo can be undone,
the new length of a code), `rookieslotcheck` and `careercheck` (unreadable text goes to `.bad`).

## For whoever lands this

- **Scripts:** six files in `js/` changed and none is new. `index.html` and `sw.js` were left alone, so the `?v=` number has to go up once for all of Wave 4.
- **Shared files:** tried with `git merge-tree` against `main` (`0a47e2e`), `claude/wave4a-balance` (`a7c874b`) and `claude/wave4c-multiplayer` (`c3931ed`): no conflicts. Only `js/legends.js` is changed by both this branch and 4C, in different places.
- **After the merge** run `node tools/compat-verify.js` and `node tools/venezuela-verify.js`. If 4A changed what levels or matches pay, the old saves are the proof that nobody lost any: a failing `compat-history` is a real finding there, not a check to be updated.
- **New fixtures:** when a version is published, add its commit to `ERAS` in `tools/compatkit.js` and a recipe or two to `tools/compatmake.js`.

## The commits

On `claude/wave4b-compatibility`, from `7da63a3`:

| | |
| --- | --- |
| `7b28899` | Add saves of old versions, made by the old versions themselves |
| `1a480fc` | Keep progress through restores, undos, new starts and a browser that stops |
| `4c8574d` | Try saves in a real browser, and a page to see it on |
| `273c768` | Merge the recovery work of Wave 4B |
| `04c4b64` | Check two new starts in a row in the browser, and say where careers are kept |
| `51f75f6` | Keep what this game cannot read in the shelf, the album and a career |
| `18e4c42` | Merge the history work of Wave 4B, and fit it to the recovery work |
| `399215d` | Check that the published game still reads what this one writes |
| `3f78359` | Wave 4B: check that no earned progress is lost, doubled or made up |
| `9318fb7` | Merge the progress checks of Wave 4B |
| `1a38c7a` | Let a copy of the fullest collection be read back |
| `49562ff` | Keep all of the save maker for the checks that borrow from it |

The commit that adds this report comes after them.

## The old saves

`tools/compatsaves.json` holds the storage of made-up devices, one for each moment worth
keeping. No real player's save is in it, and none may ever be added.

They were not written by hand. `tools/compatmake.js` takes the game as it was at a commit
(`git archive`), loads that game's own engine, and lets the computer play a career with it.
What that old game then left in storage is the fixture. The same commits always give the
same file, to the byte.

| Id | Commit | The game as it was |
| --- | --- | --- |
| `legends` | `d70ae2a` | Legends, before there were careers |
| `v1` | `296e970` | the first career, save version 1 |
| `v14` | `851a279` | Buenos Aires, before Paris |
| `v30` | `11f5407` | the last one before Rookie |
| `w1` | `cc96563` | Rookie, before powers grow |
| `w2` | `c7421b6` | before Wave 3A |
| `w3a` | `121ecb4` | before Wave 3B |
| `w3b` | `57b0275` | before Challenge a Friend |
| `crew` | `f2f615a` | before Venezuela |
| `ven` | `9a3afaa` | with Venezuela |

Each era has a few devices of its own and one `veteran`: the same device, carried through
every version since the first.

    node tools/compatmake.js                    makes the file again (about five minutes)
    node tools/compatmake.js --one v30 paris    one of them, printed and not written

## The kit

`tools/compatkit.js` is what every check uses:

- `K.names()`, `K.get('v30/champion')`: a fresh copy of a device, `{ name, era, about, store }`.
- `K.device(store)`: today's game on that storage. `.mem` is the storage, `.open(slot)` a
  career, with how it loaded in `.how`.
- `K.ledger(store)`: what the player owns, read from the bare text and not through the
  game's own reading, so that a mistake there cannot hide itself.
- `K.lost(before, after)`: what is gone or went down. It must always be empty.
- `K.gained(before, after)`: what is new or went up. After only loading a save, anything
  here must be something the old save proves was earned.

## Who changed what

The lead owns the save modules and every decision about formats. During the wave each part
has one writer, and the lead reviews every change to it.

| Part | Writer |
| --- | --- |
| `js/careersave.js` above `Save.open` (reading, checking, version 1), `js/legends.js`, `js/collection.js`, `tools/compat-history*.js` | A, history |
| `js/careersave.js` from `Save.open` down (the box), `js/save.js`, `js/road.js`, words about saves on the screens, `tools/compat-recovery*.js` | B, recovery |
| `js/career.js`, the `js/career*.js` parts that hold what is earned (not `careersave.js`, not the screens), `js/chemistry.js`, `js/poweralbum.js`, `js/titlebook.js`, `js/crewcareer.js`, `tools/compat-progress*.js` | C, progress |
| `tools/compatkit.js`, `tools/compatmake.js`, `tools/compatsaves.json`, `tools/compat-browser*.js`, `tools/compat-preview.js`, `tools/compat-verify.js`, `README.md`, this page | the lead |

Nobody changed `js/room.js`, `server/`, `sw.js`, `index.html`, the match engine or a number
that decides how hard the game is.

## What was decided

1. **No new save version.** Every key, version number, career id and share code stays. An
   older copy of the game (a phone without internet may hold one) must still read what
   today's game writes.
2. **Text the game cannot read is never written over.** It is put aside first, under the
   same key with `.bad` after it, as the Power Album and the nicknames already do.
3. **Text from a newer game is left alone.** It is used where it can be read, and never
   written over. If the player puts a copy back over it, it goes under `.bad` first.
4. **Undoing a restore can itself be undone.** What was there goes where the undo was, in
   the same format.
5. **Two restores in a row keep the first undo** when nothing was earned in between: what
   lies between them is only the contents of a code.
6. **What can bring things back is written first**, before anything is replaced.
7. **An untouched or unreadable career never pushes out a good one** from the recovery
   place, and nothing with progress in it goes without the player being told.
8. **Old saves are not given what they do not prove.** No memory, nickname, power or medal
   is made up for a match nobody recorded.
