# Bring Your Crew

Design proposal and build handoff · [Road to Legend](road-to-legend.md) · [Rookie](rookie-interface.md) · [Powers](powers-interface.md) · [Chemistry](chemistry.md)

**Send the four you actually play with.** Your cousin opens your challenge, sees your keeper, captain and two outfield stars, and picks their own career lineup to take you on. Both of you can start the same keeper. Yours might be a level 9 Dibu with a different move from theirs.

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

### Start a build session

```text
Build the link-based Bring Your Crew release in docs/legends/bring-your-crew.md. Read project instructions, inspect main, recent commits, worktrees, active branches and open PRs. Respect other sessions. Work from committed main in an isolated worktree. I authorize three parallel subagents in separate worktrees. Pin the contract first. Assign one agent the lineup codec and synthetic fixtures, one the exhibition match and mirror-team tests, and one the challenge poster, return flow and controls. Own shared career hooks, routing, loader and end-to-end tests yourself. Integrate and verify both directions with two isolated profiles. Protect all existing saves and modes. Leave live networking and friendly history for later. Report how to try the local build, checks, limitations and branch status. Stop for my playtest before merging or publishing.
```
