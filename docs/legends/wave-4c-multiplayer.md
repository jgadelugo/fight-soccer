# Wave 4C · Multiplayer fairness and peer agreement

[Rookie to Legend](rookie-to-legend.md) · [Play Live, the interface](play-live-interface.md) · [The protocol of the family server](../../server/PROTOCOL.md) · [Bring Your Crew](bring-your-crew.md)

Branch `claude/wave4c-multiplayer`, from main at `7da63a3`. Everything under **pinned** changes only by the lead. Landed by Wave 4D, not published: [the release report](wave-4-release.md).

## In short

- A new player and a veteran bring designs worth the same: at most 446 points, whatever the career behind them. That was already so. It is now checked, and three ways in that broke the game or slipped past a check are closed.
- Two devices agree on the setup, the squads, every rating, the score and the winner, or they say that the versions differ. Before, a guest that could not play what it was sent quietly played something else.
- A changed game could run about 1.3 times as fast on the diagonal, online and in the family room. Not any more.
- The other player's screen can now show switched specials and duos. No mode uses that yet. It is for Play Live: [the interface](play-live-interface.md).
- 93 of 93 checks pass. No career, save, balance or gameplay file was changed.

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
  `mo: [poses, effects, trails, more]`. `poses`: `p.mvPose || ''` for each player. `effects`: `m.mvs` as plain data in order, numbers to two places, without `seen` (what the computer has noticed is the host's business). `trails`: `[[player, [[x, y, t], ...]], ...]` for whoever has a `mvTrail`. `more`: what the drawing reads besides (the ball's flight, who is busy with a move, `m.mvBall`); found missing when the two screens were compared, and added to this contract then. `mn`, only with moves: a bit for each star meter that rounds to full and is not.
- **Snapshots of duos** have `ch`, only when the match has `m.chem`: `ch: [[[fired, wait, on, hint, lit, most], ...], photo, speeds]`. One entry a duo, in the order of `m.chem.duos`. `lit` is a bit mask of players, `most` is `max.wait`, `photo` is the place of the duo in the picture or -1. `speeds`, left out when empty: `[player, vx, vy]` for whoever a duo is making faster. Field by field: [the protocol](../../server/PROTOCOL.md).
- The guest checks both before it draws: an unknown kind of effect, a player who is not there or a list of another length is left out, never drawn and never an error.

## Who has which files (pinned)

| Files | Whose |
| --- | --- |
| `js/legends.js` (clean, full, codes: never the part that saves), `js/draft.js`, `tools/faircheck.js` | A |
| `js/net.js`, the snapshot part of `server/PROTOCOL.md`, `tools/peercheck.js`, `tools/peermovecheck.js` | B |
| `server/*.js`, `js/room.js`, `js/lobby.js`, `js/crewmatch.js`, `tools/roomfaircheck.js`, `tools/friendlycheck.js` | C |
| `js/main.js`, `index.html`, `sw.js`, `tools/peerkit.js`, `tools/fairfixture.js`, this file, `play-live-interface.md`, README, LEGENDS | the lead |

Nobody here touches career files, `js/career*.js`, `js/save.js`, `js/stars.js`, `js/game.js`, `js/moves/*`, `js/powers.js`, `js/chem*.js` or `tools/headless.js`: the balance and save sessions have those. What is wrong there is written down, not repaired.

## What was wrong, and is not now

| What | Before | Now | File |
| --- | --- | --- | --- |
| A colour given as a list in an imported design | `clean` threw. One such design on the shelf could make the whole shelf read as empty | the usual colour | `js/legends.js` |
| A name with `ß`, or an accent left over after cleaning | another name each time it was checked | the same every time | `js/legends.js` |
| A draft pick of `'length'` or `'3'` from the other device | reached the draft as a player | only whole numbers | `js/draft.js`, `js/net.js` |
| `start` with a street, choice or squads the guest does not have | the guest played another match, or none | both read that the versions differ | `js/main.js`, `js/net.js` |
| Two games with the same `VERSION` and other stars or another budget | played on, with other ratings on each side | refused at `hello` (`r`) | `js/net.js` |
| A stick of 1, 1 from a changed game | 1.41 long | cut to 1; an honest 0.71, 0.71 is left alone | `js/net.js`, `server/msg.js` |
| A family link opened on the result of a win against the computer | that win's news lay over the room's result | cleared on the way in | `js/room.js` |
| Switched moves and duos in a match over the net | the guest saw neither | `mo`, `mn`, `ch` | `js/net.js` |

## Evidence

**Equal terms** (`faircheck`)
- 4000 broken or made-up designs and the fixtures, 32,088 conversions in any order: none past the limits.
- Every one of the 630 powers: a rookie and each ready build come to exactly 446. So do all eleven rivals and bosses.
- One rookie design on a device with a level 1 career and on one with a level 10 career: the same star. Over two devices, `90 93 84 89 80` on both, on either side.
- Level Field: 40 players in five pairs of crews, each his level 1 self.

**What stays different, on purpose.** 446 points can be shaped in more ways on the old budget. A rookie's best rating comes out at 93, and an old design may have 99s and pay for them elsewhere. Points somebody left over stay left over.

**Saved designs are untouched** (`faircheck`, `peercheck`, `friendlycheck`). Every design is frozen before it is converted, and the shelf and careers are compared byte for byte before and after. In friendlies, on one keyboard, online and in the family room, every write to storage is watched by its key: only `fightSoccerTapFix`, the host's own `fightsoccer.setup` when somebody changes the setup, and `fightsoccer.room` (name, code, seat) in the family room. A win against the computer still counts, a boss still pays and a career match still saves.

**Two devices** (`peercheck`, `peermovecheck`)
- All four drafts from the buttons to the result, with rematches asked for by either side.
- 509 made-up messages: none got out as an error, 47 ended the match with a reason on the screen.
- Leaving and a cut line at the setup, draft, match and result, and silence in a match: held, counted down, given up.
- 4078 pictures of the two screens compared, for all 76 moves and five pairs of crews; 11,259 damaged snapshots drawn without an error.
- 23,300 snapshots of ordinary matches compared with those of main's `js/net.js`: identical. (Made for this once, not kept in `tools/`.)
- A snapshot with moves and duos: 989 bytes on average, 2245 at most, about 29 KB a second.

**In a browser.** `tools/peer-preview.js`, two real pages side by side: a new rookie and a veteran read the same ratings on both screens, two crews kicked off alike, and Juancho's Midnight darkened the same half on the guest's screen.

**Family room** (`roomfaircheck`). Three a team, eight people, three games. Only the captain sets up, only whoever's turn it is picks, a seat is kept for whoever comes back, and every phone ends with the server's result. No Legend, career, crew or switched move gets in by any message.

## The checks

From this folder, Node 24, no internet:

```
node tools/faircheck.js        node tools/peercheck.js        node tools/roomfaircheck.js
node tools/peermovecheck.js    node tools/friendlycheck.js
```

The final code (`375807c`), every check there is: `tools/*check.js`, `smoke.js`, `venezuela-smoke.js` and `crewhooks.js`, 93 in all, **93 passed**. Among them:

| Area | Checks |
| --- | --- |
| New in this wave | `faircheck`, `peercheck`, `peermovecheck` (about a minute), `roomfaircheck` (1332 checks), `friendlycheck` (267) |
| Online and family room | `netcheck`, `lagcheck`, `seatcheck`, `roomcheck` (236), `passcheck`, `replaycheck`, `itemcheck`, `familycheck` |
| Draft and Legends | `draftcheck`, `legenddraftcheck`, `legendcheck`, `powercheck`, `laddercheck`, `workshopcheck`, `forgecheck` |
| Rookie | the seven `rookie*check` |
| Challenge a Friend | `crewcheck`, `crewcodecheck`, `crewmatchcheck` (5024), `crewviewcheck`, `crewhooks` |
| Moves | `movecheck`, `movematchcheck` (2316) |
| The whole game | `smoke`, `venezuela-smoke`, `venezuela-joincheck`, `roadcheck` |

Before the work, 86 of 89 passed. `keepercheck` failed once and passed on every other run, on main as well: it does not fix its random numbers. `venezuela-verify` lost one part, the snapshots a second in `roomcheck match`, on a busy computer; that part passed when run again on main. `venezuela-smoke` ran out of the 15 minutes it was given. `venezuela-verify` runs the other checks once more and was not repeated at the end.

## Versions, and going live

- `VERSION` 18 and `ROOM_V` 8 have not moved, so a page that has not been reloaded can still play a reloaded one. An old game sends no `r` and is let in as before; its guest still has the old habit of playing something else when it is sent nonsense.
- **Any change to a star's ratings or price, or to the Legends budget, changes `r`.** The balance work of 4A changed neither, so `r` stays `1qoetnz` and v37 and v38 play each other (corrected by Wave 4D, which played both ways round). `r` does not notice a change to how play goes: it is no sign that somebody should reload.
- For Wave 4D: raise `?v=` in `index.html` when this goes out, as for any change to `js/`. The family server on Fly.io gets the diagonal fix only with a deploy of its own.
- Tried against the other branches at the end, without merging: no conflict with main (`27cc577`), `claude/wave4a-balance` or `claude/wave4b-compatibility` as committed then, and no file in common. Those sessions were still at work, so look again. `tools/headless.js`, which these checks load, is changed by 4A: run the five new checks after the merge.

## Limits

- Two real phones, the public matchmaker and a slow mobile line were not tried. Nothing here contacts a public service.
- In the browser no match was played to the end and no duo was seen to go off. Both are covered without a browser.
- Three kinds of effect, `law`, `zzz` and `wheel`, never came up in `peermovecheck`.
- Each device still reports its own taps in a fight, so a changed game could claim a perfect one. That is how fights work on a slow line, and it was left alone.
- A changed game on the **host** can do as it likes: the host runs the match.

## Commits

| Commit | What |
| --- | --- |
| `cae5e62` | the contract, `r`, the guest's refusal, `peerkit` and the fixtures (lead) |
| `47be352` | the two-friend preview (lead) |
| `ce38063`, merged in `2d71e8d` | fairness and draft (A) |
| `4594816`, merged in `dc51570` | family room and friendlies (C) |
| `dd68e51`, merged in `375807c` | network parity and agreement (B) |
| `77b7855` and the one with this report | the documents (lead) |
