# Wave 5 · Gameplay analytics and balance lab

[Start Wave 5A with parallel workers](start-wave-5.md) · [Rookie roadmap](rookie-to-legend.md)

**First deliverable.** Open a local report, pick a game, see when the lead changed, inspect where shots came from and see what followed each fight. Compare two builds with the same scenarios. Start with invented matches while Wave 4 is running. A human playtest comes after integration.

## Sequence and dependencies

| Stage | Start when | Deliverable and exit check |
| --- | --- | --- |
| **5A · Offline analysis** | Now, alongside Wave 4 | Versioned data format, synthetic examples, validation, metrics and interactive report under `tools/wave5/`. The same known answers must appear in tests, JSON and the report. No game changes. |
| **5B · Capture** | 5A passes and the relevant Wave 4 gameplay, save and multiplayer changes are integrated and retested on main | Shared observer for offline matches and adapter for the final CPU bench. Local recording, export and erase work offline. Traced and untraced games play identically. |
| **5C · Playtests and balance** | Real 5B exports pass the 5A checks | Validate against watched games, cover multiplayer authority, add power, career and control breakdowns. Deliver the first measured build comparison with limitations and a recommended experiment. |
| **5B.5 · Sharing** | The owner asked for it on 27 December 2026: the family should only have to play | Matches go to a server of the owner's by themselves and appear in the report. [Report](wave-5b5-report.md) · [Design](../../tools/wave5/share.md) |
| **Later decisions** | Enough human shots exist to test a model | Separately consider an expected-goals model. Not needed for Wave 5. |

At planning time main was `7da63a3` (v37). Wave 4A had pinned its seeded balance method on its own branch. Wave 4B covers save compatibility and 4C covers multiplayer and fair builds. Check current history before each stage. Let those owners finish their work. Reuse the final `tools/w4kit.js` and `docs/legends/wave-4a-method.md` when available. No dependency on a sibling worktree, unmerged code, test seeds reserved for confirmation or unpublished results.

## 5A · Pin one small contract first

The lead writes `tools/wave5/contract.md`, one tiny example and a shared interface test before parallel work. Choose exact field names there. Keep the first format small enough to hand-check.

- **Envelope.** Schema version, game build, data source (synthetic, CPU simulation or human playtest), recording authority and a random match ID independent of players and saves. For synthetic examples use stable IDs. For simulations add scenario, seed, side assignment and pairing key. Keep provenance through every filter and export.
- **Match.** Mode, ruleset, venue, difficulty, controls and human/CPU mix per side, scheduled duration, starting score, final score, winner, ending type, separate penalty result, actual live duration and completion status. Distinguish a quit, disconnect, unknown interruption and completed match. Reserve optional fields for fixture, attempt number, assistance, replay, tactic, roster slots and effective ratings, moves and evolution. Use game-defined codes only.
- **Timeline.** Ordered events with sequence, period, elapsed live milliseconds, side and actor slot when known. Pause during cutscenes, fights, replays and stoppages. Keep an elapsed counter during golden goal. Separate shootouts. Use the starting score plus goal events, including own goals credited to the scoring side. Link related events by IDs scoped to the match.
- **Shots.** Attempt ID, normalized origin and keeper position with both sides attacking right, shot flags, active move and terminal outcome. Keep chip, timing, volley and special as independent flags. Count a deflection and goal on the same kick once. A new rebound strike gets its own ID. Allow unknown outcomes and missing coordinates.
- **Fights.** Fight ID, initiator, winner, card, and actual departures and returns with side and slot. Derive numbers on the pitch from initial active slots and transitions. A second yellow can remove the winner too. A full bench can prevent a dismissal. Never infer time short-handed from a card alone.
- **Coverage.** Declare which event families are complete, partial or absent. Missing is unknown. Never invent a timeline from team totals. Reject malformed versions, unexpected identifying fields, impossible times, invalid references and inconsistent complete scores. Ignore exact duplicates and flag conflicting records with the same ID. Keep a count and reason for every skipped record.

### Decisions the report must support

| Question | Measure | Guard against misleading readings |
| --- | --- | --- |
| When was the game decided? | First goal, lead changes, time tied, margin at 25/50/75% of regulation, comebacks, late goals, overtime, quits and rematches when linked | Record the initial score. Keep penalty wins separate. Exclude unfinished games from win rates and show them in completion counts. |
| Did corner chips get easier? | Attempts, goals and conversion by shot type, origin and keeper depth. Select a cell to see its shots. | Use resolved attempts as denominator, show unresolved attempts, and omit unlocated shots only from the map. Compare ordinary shots and specials too. |
| Is starting a fight worth the risk? | Initiator success and cards, then shots and goals for and against per live minute by actual player counts | Split overlapping dismissals into disjoint intervals. Compare similar pre-fight scores. Distinguish association from a causal effect. |
| Did a build change help? | Counts, exposures, rates and percentage-point differences by build for comparable scenarios | Separate sources, modes, control methods and difficulty. Show unmatched games and sparse samples. No automatic balance verdict. |

**Proposed reporting defaults.** A lead change requires a different side to lead after the previous leader, even across a tie. A comeback win requires a deficit during play. Mark a late regulation goal within the final ten seconds. Report extra time independently. Show unavailable for zero exposure. Keep thresholds visible and covered by tests.

### Hand-checkable fixture

A synthetic 90-second game starts 0–0. Blue scores at 10 s. Red starts and wins a fight at 30 s, gets a first yellow and Blue loses a player until 45 s. Red equalizes at 40 s and scores again at 85 s. Give Blue two resolved shots and Red four, one of them a successful chip. No other shots are chips.

Expected output: Red wins 2–1, one lead change, one comeback, one late goal, tied at halfway. Red scores once in 15 seconds up a player (4 goals per live minute) and once in 75 seconds level (0.8 per minute). Red converts 2/4 and chips convert 1/1. Label this as arithmetic on invented data. It proves nothing about game balance.

Also cover a scoreless shootout, a nonzero start, golden goal, a quit, a double dismissal, a bin still open at the whistle, missing event families, an unmatched comparison, duplicate import and malformed input. Include paired synthetic builds with a known change and an unchanged control measure.

## 5B · Record once, locally

Built: [report](wave-5b-report.md). Since then the owner has decided that recording is on until somebody turns it off, so step 4's "off by default" no longer holds.

1. Trace the merged game paths. Start with `js/game.js`, `js/ending.js`, `js/tally.js`, `js/movetrack.js`, `js/rivaltrack.js`, `js/chemmatch.js`, `js/careermatch.js` and `js/crewmatch.js`. Preserve existing listeners and their order. The career scrapbook deliberately selects highlights. Use a separate record for each attempt.
2. Listen to actual events. Keep the recorder outside progression, physics, random draws and network snapshots. Reconcile ordinary shots reported before a kick and specials reported after it. Keep events in memory during play and defer expensive work. Test identical outcomes and random state on matched seeds with recording on and off.
3. Adapt the landed Wave 4A results through the same validator. Preserve actual field meanings. Distance and absolute width alone cannot recover which touchline a shot came from. Show partial coverage where necessary. Compare shared counters against the bench on a small paired run before scaling.
4. Start with explicit local playtest recording, off by default. Use a separate bounded IndexedDB store with a proposed limit of the latest 100 matches and a byte cap. Provide export, erase and status. A failed or full store cannot block play or evict saves. A stale start marker can indicate interruption, never a presumed loss. Exclude career backups, real names, user text, persistent player IDs, codes, addresses, raw input and replay frames.
5. Test normal completion, quit, rematch, reload, duplicate finish, storage denial, quota failure, old saves, offline upgrade and clear/export isolation. Run applicable Wave 4 checks plus tally, keeper, shot, ending, move, career, crew and smoke regressions. Check performance on touch hardware before enabling broader collection.

## 5C · Turn evidence into a balance decision

- **Multiplayer.** The host records peer play. The family server is authoritative for rooms. Design one explicit local export path for the authoritative record before enabling room capture. Guests, spectators and reconnects must not double-count. Verify CPU takeovers, disconnects, latency and host/guest outcomes. Leave room capture unavailable until authority and deduplication are proven.
- **Powers and builds.** Track eligibility → equipped → ready → used → effect. Compare non-mirror matchups at comparable budgets and levels. Show goals, saves, recoveries and team outcomes per use by role and evolution. Check chemistry, pass completion, possession and turnover outcomes when covered.
- **Career.** Compare first attempts, retries, assistance, levels, XP, upgrades and rival plans by fixture. Separate story replays and scouting. A last observed fixture alone cannot establish abandonment. Keep brief playtester feedback alongside measured effects.
- **Experiment.** Start with wide chips against a keeper and scoring after fights. State the intended effect, one proposed change and what must stay stable. For example, reduce wide-chip conversion while preserving ordinary and special shots. Use Wave 4A's paired, side-swapped runs, separate tuning and confirmation seeds, sample sizes and 95% intervals. Count each seed pair as one unit. Check human matches separately. Report inconclusive differences honestly. Make tuning a separate decision.

**Finish with evidence.** Give the owner a local report, the exact build IDs, test commands, observed results, missing coverage and the next question worth testing. Keep synthetic results visibly labeled throughout. No automatic uploads, publication, deployment or balance edits in this plan.
