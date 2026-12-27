# Bring Your Crew

Design, what is built and what is next · [Road to Legend](road-to-legend.md) · [Rookie](rookie-interface.md) · [Powers](powers-interface.md) · [Chemistry](chemistry.md)

**Send the four you actually play with.** Your cousin opens your challenge, sees your keeper, captain and two outfield stars, and picks their own career lineup to take you on. Both of you can start the same keeper. Yours might be a level 9 Dibu with a different move from theirs.

**Status, December 2026.** Phase 1 (everything up to "Next releases") is built, on `main`, and live since v35. Phase 2, [Play Live](play-live.md), is built on the branch `claude/play-live` and waits for a playtest: two people, two devices, both crews, one match. See [What is built](#what-is-built).

## The first match

1. In **Road to Legend → My Crew**, set your starters as usual. Tap **Challenge a Friend**. The poster shows your team name, kit, captain, four cards, equipped moves and active duos. See exactly what gets shared. Choose **Share Link** or **Copy Code**.
2. Your cousin opens the link at lunch. A poster reads **Barcelona vs Madrid** and **You'll play Barcelona's CPU crew**. The visitor is frozen at the moment of sharing. Your cousin chooses a local career, checks their own four and can change the starting lineup through My Crew before returning to the poster.
3. Tap **Play**. Your cousin controls Madrid against Barcelona. Start with one 90-second match, normal CPU, no items, penalties to settle a draw. Use the sender's chosen street from a short list of everyday pitches, with a neutral fallback. No chapter rules or boss modifiers.
4. Madrid wins 3–2. Show **Madrid 3–2 Barcelona · vs CPU**, both captains, the decisive scorer when known and a duo highlight if one fired. Offer **Rematch**, **Send Return Challenge** and **Done**.
5. The return message says “I beat your Barcelona 3–2. Can you beat my Madrid?” Its link contains Madrid's four from kickoff. You play the return against Madrid's CPU. The score is a friendly claim, never a verified win. Sharing is always a deliberate tap.

**The test of the idea** is whether two cousins can exchange both challenges without instructions, accounts, a server for storing teams or being online at the same time. Each gets a turn controlling their own career. A link carries a team, not a recording of how its owner plays.

## Two ways to play

| Choice | What carries over | When |
| --- | --- | --- |
| **As Trained** | Real career levels, training choices, legal equipped moves, captain and active duos | First release, when both crews use the same rules |
| **Level Field** | Same four players, names, appearance and kits. Both teams use Rookie starter profiles, equal captain budgets, basic signatures, no upgrades or duo bonuses | First release, available to everyone and required for Classic vs Rookie |

Show the two teams side by side and label the actual match ratings before accepting. Suggest Level Field when the teams are far apart. Let a player inspect exactly what changes. Use existing Rookie conversions and show why unavailable moves are sitting out. A return challenge carries the chosen format and street. A format change starts a fresh friendly.

**No local career?** Show the visiting four, a way to copy the code and a route to start or continue Road to Legend. Explain that the game must be opened in the browser or installed app holding the career. Allow pasting the code there from My Crew. Never auto-create a career or replace an occupied slot. An optional guest crew can come later.

**No progression consequences.** Friendlies award no XP, feats, recruits, chemistry, packs, ladder wins, rivalry heat or official records. No changes on quit, reload, penalties or rematch. Keep the campaign rival personal to the story. Imported players never join the receiver's roster, shelf, album or Forge.

## What a link carries

Proposed transport: `#crew=<base64url>` and a pasteable `FS-C1-…` text equivalent. Accept a complete game link or the standalone code. A short room PIN would need a lookup service or an active host. Provide native sharing with copy and manual paste fallbacks. Keep phone messaging practical by measuring real links with the longest legal designs. Target a URL under 2 KB, with explicit input and decoded size limits and a code fallback for longer legal crews.

| Include once | Leave on the owner's device |
| --- | --- |
| Format version, gameplay compatibility version, Classic or Rookie, requested format and street | Save data, slot keys, career IDs, account or contact details |
| Display name, short name, kit colors, captain design and appearance | Bench, collection, inventory, unlocked move library and unused creator designs |
| Keeper ID, two outfield IDs, legal levels, training pick IDs, equipped move IDs, active duo members and tiers | Raw XP, computed bonuses, story flags, relationship logs, match history and backups |

A forwarded link is readable by anyone who has it. Show the actual shared names and custom power text, including any creator credit, before sharing. Keep return scores in the editable message. Never nest the prior link or send somebody else's roster back. A new export reflects later changes. An old link stays on the old lineup under compatible game rules.

Decode into temporary data. Validate length before decoding, version, roles, distinct players within each team, text, colors, IDs, allowed training paths, moves, tier limits and duo eligibility. Rebuild match ratings locally. Never trust claimed stats, effect definitions or unlock ownership. Reject invalid data before entering a match. For unsupported versions, offer an update or a fresh challenge link. This format cannot prove a team was earned. Keep it unranked.

## Implementation boundaries

- **Read-only export.** Extract the player's side from the same logic as `bare` and `dress` in [career.js](../../js/career.js). Use a clean captain design through `FS.Legends.toCode/fromCode`. Preserve the source design needed to rebuild a switched captain move. Apply training once. Avoid starting a story attempt, choosing an opponent, consuming randomness or writing the active slot.
- **Two independent sides.** [stars.js](../../js/stars.js) uses one set of seen players across eight slots in `FS.squadsOk`. [careermatch.js](../../js/careermatch.js) calls `FS.Draft.squadsFit`. Use a friendly-only per-side validator and copies keyed by team and player. Keep existing draft and campaign restrictions intact. Reuse the away-kit contrast helper. Test identical teams with different moves, including keeper specials.
- **Exhibition lifecycle.** Reuse the career match construction and chemistry effects with a separate friendly route for kickoff, finish, quit, replay and cleanup. The existing adapter sets `m.career` and the main loop routes that into Road. A normal solo match can count for Workshop wins. Explicitly exclude friendlies from both paths. Restore temporary Legends, controls and the correct menu on every exit.
- **Link routing.** Reserve `#crew=` before the family-room hash handler can consume it. Preserve `#legend=`, bare family codes and `?join=`. Support cold launch, opening another challenge in the same tab and paste. Never interrupt an active match, automatically join a session or accept conflicting invites. Clear consumed fragments. Keep offline script lists and versioned loading consistent.

## Next releases

**Play Live** goes through the existing two-device **Play a Friend Online** host/join flow. Both players explicitly share their current four. Negotiate support, agree on the same validated lineups, format, venue and game version, then both tap Ready. Any change clears both ready states. The host runs the match. Verify the guest sees the same switched moves, duo effects, fights, score and winner. Handle disconnects and rematches without career changes. Older peers keep their current modes. Leave the separate family-room server alone. Coordinate with Rookie Wave 4's online fairness work before touching the protocol.

**Family derbies** can add locally bookmarked crews, separate friendly records, a two-leg aggregate and a cousins' cup. Start with a local nickname and explicit replace or forget. Never silently combine teams because two people picked Barcelona. Keep live results separate from CPU results.

## Build order and acceptance

This is a separate feature from Rookie Waves 3A and 3B. While those branches are active, a standalone codec and synthetic fixtures are safe to develop. Integrate navigation, shared match code and loading against the latest merged work. See [the Wave 3 plan](start-wave-3.md).

1. Pin the format and golden fixtures. Prove that two copies of the same starting four can play with different training and powers before building the poster.
2. Build export, preview, paste and match. Use two isolated browser profiles with generated careers. Share A → B, win or lose, send B → A and finish the return. Verify the four cards match the pitch and rematches use the kickoff copies.
3. Test Classic/Classic, Rookie/Rookie, both mixed directions, a custom captain, identical kits, no career, bad or oversized codes, stale versions, cancellation, offline paste and reload. Compare both saves, progression stores and unlocks before and after. Exercise existing invitations and ordinary draft duplicate rejection.
4. Regress career, Rookie slots, moves, chemistry, Workshop, Legends draft, Road, networking and rooms. Test phone landscape, keyboard and controller. Stop for a two-person playtest before adding online transport.

## What is built

The contract and the byte layout of a code are in [crew-interface.md](crew-interface.md).

| File | What it does |
| --- | --- |
| `js/crewcareer.js` | Reads the four out of a career save. Never writes |
| `js/crewcode.js` | A challenge to `FS-C1-` text and back. Checks every field and replays the training |
| `js/crewmatch.js` | Ratings, formats, the match, the result. Checks each side on its own |
| `js/crewart.js`, `js/crewview.js` | The screens |
| `js/crew.js` | Which screen when, links, sharing, rematch, return, the button in My Crew |
| `tools/crewhooks.js` | The lines the shared files needed, and a check that they are still there |

**Try it.** `node tools/crew-preview.js`, then open http://localhost:8891/try. That is cousin A, and http://localhost:8892/try is cousin B, each with a save of its own. The careers are made up, and the door page also has good and broken challenge links. My Crew is behind **Legends → Continue → My Crew**.

**Choices made on the way**

- A captain who plays with a switched move shows that move on the poster, not the power that stays home.
- With the same name on both sides the visitor is `BARCELONA 2`, and with the same shirt they get an away kit with bands of their own.
- Level Field is suggested from 5 rating points apart, and chosen by itself for Classic against Rookie.
- A link that comes in during a match, a draft, a room or a half-made choice waits, and a line says so. It opens by itself afterwards.
- A reload brings the challenge back, in that tab only. A match that was left does not count. A match left at the full-time banner does.
- The score in a return challenge is what the sender says. Nothing proves it.
- Every match, friendlies too, may learn how late a device's taps are (`fightSoccerTapFix`). That is about the screen, not the career, and is the one thing a friendly can write.

**Measured** with `node tools/crewbalance.js 200`, both sides to the computer, give or take 7 points: identical crews win 47 to 50%. Level 3 beats level 1 in 59%, level 7 in 68%, level 10 in 79%. On Level Field a level 10 crew beats a new one in 52%, and Classic against Rookie is 47 to 48%. A typical link has 682 characters, the longest possible 1323.

### Into the game

Done on 26 December 2026 on `codex/bring-your-crew`, with Waves 3A and 3B in it: the 12 changes of `tools/crewhooks.js` are in `index.html`, `js/main.js` and `js/careerview.js`, and the scripts are at v35. `node tools/crewhooks.js` says `everything is in`.

- **What 3B changed for a challenge.** A captain now has a number of the device (`lid`), a personality and a celebration. None of them is in a code: only the bare design goes, as into a story match (`FS.Legends.bare`). A crew that brings one is refused.
- **What a friendly does without.** 3B's bubbles, own celebrations, entrance and nicknames are for career matches (`m.career`). A friendly has none of them.
- **My Crew.** The button stands beside the chemistry button, and gets narrow and says `CHALLENGE` when the Tour emblem has its button there.

Still to do on two real phones: the share sheet, long press to paste, a link from a chat app while the game is open, the installed app, and airplane mode with a pasted code.

### Play Live: how it was planned

**Built since: [play-live.md](play-live.md)** has the messages as they are.

Wave 4C has settled this: [play-live-interface.md](play-live-interface.md) is what to build from, and wins where the two differ. The snapshots of step 4 are done, and `VERSION` stays 18.

`FS.CrewMatch.start` already takes `humans: [0, 1]`, and never asks `FS.squadsOk`. What is missing is only on the wire.

1. **Swap codes.** Over the open host and guest connection each side sends `{ t: 'crew', code, game }`: its own `FS-C1-` code and `FS.CrewCode.GAME`. Both read the other's with `FS.CrewCode.decode`. A code that fails, or another `GAME`, ends it with the words of the trouble screen.
2. **Agree.** The host sends `{ t: 'crewcfg', format, venue }`. Different rules allow only `level`. Each side sends `{ t: 'crewready', on, key }`, where `key` is a hash of both codes, the format and the street. Any change clears both, and only two equal keys start.
3. **Start.** The host makes the match with `FS.CrewMatch.start({ you: host, them: guest, format, venue }, { humans: [0, 1] })` and sends `{ t: 'crewstart', seeds, key }`. The guest builds the same one in the same order, so the host is team 0 on both screens, and takes the seeds. `start` in `js/main.js` cannot be used: it refuses the same star twice.
4. **Snapshots.** `FS.Net.encode` does not carry the state of a switched move (`p.mv` and what a move leaves behind) or of the duos. The guest would see neither. Add both, raise `VERSION` in `js/net.js`, and compare what the two screens draw. **Done in Wave 4C, without a new `VERSION`.**
5. **Afterwards.** The host sends the result, both show it from their own side, a rematch keeps both kickoff codes, and a lost connection has no result. Nothing is written to a career.

Wave 4 is on `main`, so nothing is in the way of this any more. The family server needs no change.

### Start a build session

```text
Build the link-based Bring Your Crew release in docs/legends/bring-your-crew.md. Read project instructions, inspect main, recent commits, worktrees, active branches and open PRs. Respect other sessions. Work from committed main in an isolated worktree. I authorize three parallel subagents in separate worktrees. Pin the contract first. Assign one agent the lineup codec and synthetic fixtures, one the exhibition match and mirror-team tests, and one the challenge poster, return flow and controls. Own shared career hooks, routing, loader and end-to-end tests yourself. Integrate and verify both directions with two isolated profiles. Protect all existing saves and modes. Leave live networking and friendly history for later. Report how to try the local build, checks, limitations and branch status. Stop for my playtest before merging or publishing.
```
