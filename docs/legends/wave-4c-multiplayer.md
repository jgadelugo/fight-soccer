# Wave 4C · Multiplayer fairness and peer agreement

[Rookie to Legend](rookie-to-legend.md) · [Play Live, the interface](play-live-interface.md) · [The protocol of the family server](../../server/PROTOCOL.md) · [Bring Your Crew](bring-your-crew.md)

Branch `claude/wave4c-multiplayer`, from main at `7da63a3`. Everything under **pinned** changes only by the lead.

## The fairness contract (pinned)

1. **One budget.** Outside a career every design plays as `FS.Legends.full(design)` gives it: ratings plus the points of its power never pass `L.BUDGET` (446), each rating is 60 to 99, no power passes `L.MAX_POWER` (34). A rookie (`rk: 1`) comes out at exactly 446. A design on the old budget keeps its ratings, and may be worth less than 446 if whoever made it left points over. Nobody is ever worth more.
2. **Age does not count.** Career level, XP, picks, traits, moves, duos, won cups and unlocks are not in a design and cannot be put in one. `FS.Legends.clean` drops every key it does not know.
3. **Once is enough.** `full(full(x))` is `full(x)`, and so is a trip through `toCode` and `fromCode`. Any number of turns through `clean`, `toRookie`, `full` and codes stays inside rule 1.
4. **Copies only.** Nothing here changes the design it was given, the shelf, `FS.STARS` or a career, in memory or in storage.
5. **The same on both sides.** Host and guest work a design out from the same code and get the same star, to the last number.
6. **Modes stay as they are.** Street crews, star and cash drafts never field a Legend. The family room has no Legends draft. The boss ladder keeps its bosses' own rules. As Trained keeps real careers, Level Field puts all eight at level 1.
7. **Nothing is won.** Online matches, family rooms and friendlies write nothing to a career, the album, the ladder or the run of wins. The only key a match may write is `fightSoccerTapFix`, how late this screen's taps are.

## Agreement between two devices (pinned)

- The host runs the match, the guest draws it. That does not change.
- `VERSION` in `js/net.js` stays **18**, `FS.ROOM_V` stays **8**. Everything added is an extra field that an older game reads past, and every message of an existing mode is otherwise what it was, byte for byte.
- `hello` also has `r`, `FS.Net.print()`: one word for the lists that messages only give numbers from (streets, crews, stars, power-ups, setup choices) and for what a design is worth. Two different words: both sides say that the versions differ, as for `v`. No word: a game from before this one, let in as always.
- A guest that cannot play what `start` says (a choice it does not have, squads that do not fit) ends it with `{ t: 'bye', why: 'rules' }` and the same sentence, and never starts something else.
- **Snapshots of switched moves** have `mo`, left out when there is nothing to say, so always outside a match with moves:
  `mo: [poses, effects, trails]`. `poses`: `p.mvPose || ''` for each player. `effects`: `m.mvs` as plain data in order, numbers to two places, without `seen` (what the computer has noticed is the host's business). `trails`: `[[player, [[x, y, t], ...]], ...]` for whoever has a `mvTrail`.
- **Snapshots of duos** have `ch`, only when the match has `m.chem`: `ch: [[[fired, wait, on, hint, lit, most], ...], photo]`. One entry a duo, in the order of `m.chem.duos`. `lit` is a bit mask of players, `most` is `max.wait`, `photo` is the place of the duo in the picture or -1.
- The guest checks both before it draws: an unknown kind of effect, a player who is not there or a list of another length is left out, never drawn and never an error.

## Who has which files (pinned)

| Files | Whose |
| --- | --- |
| `js/legends.js` (clean, full, codes: never the part that saves), `js/draft.js`, `tools/faircheck.js` | A |
| `js/net.js`, the snapshot part of `server/PROTOCOL.md`, `tools/peercheck.js`, `tools/peermovecheck.js` | B |
| `server/*.js`, `js/room.js`, `js/lobby.js`, `js/crewmatch.js`, `tools/roomfaircheck.js`, `tools/friendlycheck.js` | C |
| `js/main.js`, `index.html`, `sw.js`, `tools/peerkit.js`, `tools/fairfixture.js`, this file, `play-live-interface.md`, README, LEGENDS | the lead |

Nobody here touches career files, `js/career*.js`, `js/save.js`, `js/stars.js`, `js/game.js`, `js/moves/*`, `js/powers.js`, `js/chem*.js` or `tools/headless.js`: the balance and save sessions have those. What is wrong there is written down, not repaired.
