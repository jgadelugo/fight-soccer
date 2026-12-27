# Wave 4B: saves that last

Every player's progress has to survive every update, every mishap and every wrong button.
This page is the contract for that: the old saves we test with, what "nothing is lost"
means, who may change which file, and what was decided about old and new versions.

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

## Who may change what

The lead owns the save modules and every decision about formats. During the wave each part
has one writer, and the lead reviews every change to it.

| Part | Writer |
| --- | --- |
| `js/careersave.js` above `Save.open` (reading, checking, version 1), `js/legends.js`, `js/collection.js`, `tools/compat-history*.js` | A, history |
| `js/careersave.js` from `Save.open` down (the box), `js/save.js`, `js/road.js`, words about saves on the screens, `tools/compat-recovery*.js` | B, recovery |
| `js/career.js`, the `js/career*.js` parts that hold what is earned (not `careersave.js`, not the screens), `js/chemistry.js`, `js/poweralbum.js`, `js/titlebook.js`, `js/crewcareer.js`, `tools/compat-progress*.js` | C, progress |
| `tools/compatkit.js`, `tools/compatmake.js`, `tools/compatsaves.json`, `tools/compat-browser*.js`, `tools/compat-preview.js`, `tools/compat-verify.js`, `README.md`, this page | the lead |

Nobody changes `js/room.js`, `server/`, `sw.js`, `index.html`, the match engine or a number
that decides how hard the game is. Those belong to other sessions.

## What was decided

1. **No new save version.** Every key, version number, career id and share code stays. An
   older copy of the game (a phone without internet may hold one) must still read what
   today's game writes.
2. **Text the game cannot read is never written over.** It is put aside first, under the
   same key with `.bad` after it, as the Power Album and the nicknames already do.
3. **Text from a newer game is left alone.** It is used where it can be read, and never
   written over.
4. **Undoing a restore can itself be undone.** What was there goes where the undo was, in
   the same format.
5. **Two restores in a row keep the first undo** when nothing was earned in between: what
   lies between them is only the contents of a code.
6. **What can bring things back is written first**, before anything is replaced.
7. **An untouched or unreadable career never pushes out a good one** from the recovery
   place, and nothing with progress in it goes without the player being told.
8. **Old saves are not given what they do not prove.** No memory, nickname, power or medal
   is made up for a match nobody recorded.
