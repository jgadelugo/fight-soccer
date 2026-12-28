# Play Live · what it was built on

**Built since.** This is what Wave 4C left for whoever would build Play Live. What there is now, its messages and its checks are in [play-live.md](play-live.md), which wins where the two differ. Kept for the reasons and the traps.

[Bring Your Crew](bring-your-crew.md) · [Its interface](crew-interface.md) · [What Wave 4C did and how it was checked](wave-4c-multiplayer.md) · [The snapshots](../../server/PROTOCOL.md)

Play Live is two people, two devices, each with the crew they trained, in one match. When this was written there was no button, no lobby and no crew message in the game. This is what the next project could lean on, what it has to add, and what has been decided. Written by Wave 4C, and since Wave 4D all of it is on `main` ([release report](wave-4-release.md)).

## Already there

| What | Where |
| --- | --- |
| Meeting by a 4-digit code or link, holding the match when the line is bad, 3-2-1, giving up after 30 s | `js/net.js`, as in every online match |
| Two games with different lists or budgets refuse each other at `hello` (`v` and `r`) | `Net.print()` in `js/net.js` |
| A guest that cannot play what it was sent ends it with words, never plays something else | `Net.refuse()`; used by `start` in `js/main.js` |
| Reading a crew from outside: size, shape, whether a career could have it, never an exception | `FS.CrewCode.decode(text)` |
| A match of two crews with a person on each side | `FS.CrewMatch.start({ you, them, format, venue, attempt }, { humans: [0, 1] })` |
| The same star, or the same captain, on both sides | allowed there, and only there |
| Level Field: all eight at level 1, no training, switched moves or duos | `format: 'level'` |
| Switched moves on the guest's screen: poses, effects, trails, the bend of the ball | `mo` in the snapshots |
| Duos on the guest's screen: lights, waits, the picture of two, speed trails | `ch` in the snapshots |
| Score, fights, sin bin, shootout, winner, the replay after a goal, with moves in it | the snapshots, `js/replay.js` |
| Nothing won: no career, album, ladder or run of wins | `m.counted`, no `m.career` |

Seen working: `tools/peermovecheck.js` builds five pairs of crews on two devices and compares them snapshot by snapshot, and `node tools/peer-preview.js` has a door (`/both`, then the same pair on each side) that plays two crews on two real pages. That door is for looking. It skips everything under "Missing".

## Missing then

1. **Saying that you can.** `hello` needs one more field, for example `live: 1`. Whoever does not send it is an older game: never offer Play Live to them, and say nothing. The other modes go on as they are.
2. **The messages.** None of these exist. The names are a proposal; the contents are what is needed.

   | Message | From | What |
   | --- | --- | --- |
   | `{ t: 'crew', code, game }` | each | its own `FS-C1-` code and `FS.CrewCode.GAME`, only after its owner has said yes on that screen |
   | `{ t: 'crewcfg', format, venue }` | host | `level` only, when one is Classic and one is Rookie |
   | `{ t: 'crewready', on, key }` | each | `key`: a hash of the host's code, the guest's code, the format and the street, in that order |
   | `{ t: 'crewstart', seeds, key }` | host | `seeds`: `m.players.map((p) => p.seed)`, as `start` has |
   | `{ t: 'crewend', ... }` | host | what the result screen says besides the score (see 4) |

   Any change of crew, format or street clears both ready marks. Only two equal keys start. A `key` in `crewstart` that is not the guest's own: `Net.refuse()`.
3. **A way onto the pitch in `js/main.js`.** `App.startMatch` and the `start` message cannot be used: they check squads with rules that want nobody twice. Both devices call `FS.CrewMatch.start` with the **host as `you`**, then what `App.startMatch` does for any online match: `m.net = { side: N.side, seat: N.side }`, `N.watch(m)` on the host, the seeds on the guest, `FS.Input.solo = true`, and `App.enter(m)`. `crews()` in `tools/peer-preview.js` is these lines.
4. **The end.** When a match has `m.crew`, the main loop calls `FS.Crew.finished(m)`, which belongs to a challenge by link. Without a challenge open that only goes back to the menu, and the connection stays open behind it. Play Live needs its own ending there, on both devices, and its own way out of `App.quitMatch`. Highlights come from `FS.CrewMatch.result(m)` **on the host only**: the guest's counters never saw the match, so its own answer would be empty or wrong.
5. **Rematch, leaving, a lost line.** A rematch keeps both codes and starts again at 2 with nobody ready. A line that is lost has no result.
6. **The screens**, and a word about who sees what: the code has the names and the training of four players and the captain's design. It has nothing else of a career, and nothing else may ever be sent. Ratings are not in it: each device works them out.

## Decided

- **The host runs the match.** The guest sends its controls and draws. It never works out a result.
- **`VERSION` stays 18** (`js/net.js`) and `FS.ROOM_V` stays 8. `bring-your-crew.md` used to say that snapshots with moves need a new `VERSION`. They do not: `mo`, `mn` and `ch` are extra fields, sent only by a match that has moves or duos, and an older game reads past them. No older game can be in such a match, because of `live`. Raising `VERSION` would shut out everybody who has not reloaded, from every mode.
- Raise `VERSION` only when the meaning of something that is already sent changes.
- **`r` is for what every online mode uses**: streets, crews, stars, power-ups, setup choices, the Legends budget. It does not cover the rules of switched moves, levels or duos. For those, compare `FS.CrewCode.GAME`, and raise that number when one of those rules changes.
- **Codes, not objects.** A crew travels as its code and goes through `decode` on the receiving device, also when it came from the host.
- **As Trained or Level Field**, as in a challenge by link. Classic against Rookie is Level Field. Nothing is evened out quietly.
- **The family room stays out of it.** The server does not load Legends, careers, crews or moves, and refuses every message about them.
- **Nothing is written** but `fightSoccerTapFix`. `tools/friendlycheck.js` watches every write; put Play Live in it.

## Traps

- **Order.** Build both matches in the same order, host first. The captains go through one global, `FS.Legends.enter(host's, guest's)`: call `FS.CrewMatch.end()` when it is over, or they stay for the next match.
- **`m.crew` must be set on the guest too**, or `js/main.js` does not draw the duos.
- **The duos are matched by their place** in `m.chem.duos`. If the two devices ever built them in another order, the guest would light the wrong players. Equal keys and one order prevent it.
- **A new kind of effect** that keeps a player, a list or an object in `m.mvs` must be added to `NEEDS` in `js/net.js`, and must stay plain data. `peermovecheck` fails when an effect holds something live.
- **What a guest sends is only a wish.** A stick longer than 1 is cut back, a pick must be a whole number. Check each new field in the same way, and add it to the made-up messages in `tools/peercheck.js`.
- **A code is a whole challenge.** It also has a format, one of three streets and perhaps a claim about a score. Use its `crew` and nothing else: `crewcfg` says what is played, and may name any street.

## Not tried yet

- Two crews through real buttons, since there are none.
- The timing of taps in a fight between two crews on a slow line. In the other modes it works, and the code is the same.
- Three kinds of effect that never came up in the check on their own: `law`, `zzz` and `wheel`.
- Two real phones, or the public matchmaker.

## Begin like this

1. Read this, [crew-interface.md](crew-interface.md) and the top of `tools/peerkit.js`.
2. `node tools/verify.js peer fair friendly crew net` must pass before you start. At the end, `node tools/verify.js`: a new `tools/*check.js` has to be added to its list.
3. Write the messages and their check first, with `peerkit`: two devices, two codes, ready, start, result, rematch, a change after ready, an older game, a crew no career could have, a lost line at each step.
4. Then the screens.
