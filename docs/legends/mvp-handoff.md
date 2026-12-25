# Road to Legend — MVP handoff

[Design and research](road-to-legend.md) · [New-window prompt](start-mvp.md)

**Build one playable, offline career chapter inside Legends.** The test is whether someone remembers their first signing, recognizes the one their rival took and wants the rematch. A five-fixture run should test that idea before we build seasons or an economy.

The owner explicitly wants origin-based rivalries, including Barcelona against Madrid and Brazil against Argentina. The fixture order, tuning and engineering split below are proposed defaults for the first playtest. Adjust them when the current code or playtesting warrants it. Preserve the experience and report meaningful changes.

## 1. Establish the baseline before editing

As of 25 December 2026, local `main` includes the Legends feature at `d70ae2a`. It has 22 stars, three streets, regular drafts, the creator, powers, Forge, fusion, six CPU rivals, five bosses, Legends draft, practice, sharing and saves. No open PRs were listed during planning. The career chapter is the new work.

1. Read applicable global and project instructions. Run `git branch --show-current`, `git worktree list`, `git status --short --branch`, `git log main --oneline -20`, `git branch -avv`, `git remote -v` and, for GitHub, `gh pr list`. Check for current Legends and career commits, open work and overlapping files. Say what's already done. Use committed work only.
2. Create an isolated integration worktree from current committed main per the owner's worktree rules. Confirm it contains `LEGENDS.md` and the modules below. The older `claude/legends*` branches were integrated already. Leave other sessions' checkouts alone.
3. Read `LEGENDS.md`, the Legends sections of `README.md` and `DESIGN.md`, and the actual match and save paths. Run baseline checks before changes so failures can be attributed. Pin one shared starting commit with the agreed interfaces for all workers.
4. Follow the owner's local Git rules. Recheck main for concurrent changes, integrate and retest if it moved, then land the tested branch and clean up only the worktrees and branches created for this run. Never push, publish or deploy without an explicit request.

## 2. What the player can do

**Start.** Add Road to Legend to the existing Legends screen, reachable on an empty save and with all six creator slots full. Show New Career or Continue, current fixture and rival. One local career is enough. Give the player a choice of Barcelona, Madrid, Brazil or Argentina. Preview the opposing origin before confirmation. Pair cities with cities and countries with countries in both directions. Use names on screen. The pitch is Rio for everyone.

**Give both sides a face.** Assign a ready-made, original outfield Legend as temporary captain and a different one as the persistent CPU rival. Reuse `FS.Rivals`. For example, DJ Mareo and Tía Chancla could captain the two street crews. Pick another pair for the international matchup. Reverse the assignments when the player chooses the opposite side. Store stable IDs. Show rival name, origin, head-to-head score and one short line that changes with the previous meeting. Make no assumptions about real national or club rosters.

**Start with a valid team.** Give the player a keeper and two outfield stars alongside the captain. For example, use El Loco, Tarzán and Becks if available. Give the rival a different keeper and two other outfield stars. Show the lineup, levels, special names and any bench card. Let the user swap their signing into either eligible outfield slot, including before a rematch. A one-tap suggested lineup should work. Keep the original four-a-side controls.

### The five fixtures

Use the existing short match length, CPU opponents, Rio and a decisive ending such as penalties. Keep the first matches approachable. A finished loss still earns experience. Quitting never grants XP, a pack or a result.

| # | Fixture | What changes at full time |
| --- | --- | --- |
| 1 | First meeting with the rival | Win or lose, record the score and reveal the first Scout Pack. The rival signs one of the players you pass up |
| 2 | Pickup against a different local captain | Try the recruit, see a starter level up and learn who joined the rival |
| 3 | Neighborhood challenge with a rule twist, such as Turbo only | Show the level bonus and a preview of the rematch |
| 4 | Derby or international rematch | The same rival fields the exact passed-over signing. Reference match one and update the record. Win or lose, earn the option to bring your own Legend to the finale |
| 5 | Capt. Salsa, with Fuego and Turbo only | Win to clear Rio and see a summary with record, favorite signing and levels. On a loss allow immediate retry with the same progress |

Advance on completion for fixtures 1–4 so the story works even after an opening loss. Resolve the pack before moving to fixture 2. At captain unlock, let the player create or select an existing Legend or continue with the starter. Reuse the Workshop and return to career. Never make a full shelf force deletion. Keep the free creator and its existing unlocks available outside career. Allow the player to revisit their finished squad and replay the final for fun without repeating chapter rewards.

**Pack.** Sample three distinct, eligible outfield stars without replacement from outside both current rosters. Give them equal chances in this prototype. Reveal each card with portrait, name, position and special. One skippable reveal is enough. The player keeps exactly one. The rival takes exactly one different card, replacing an outfield teammate. Announce the signing immediately. Persist the offer before revealing it and commit both signings together. Refreshing, double tapping or pressing Back cannot reroll, sign twice or strand a career. Use deterministic test randomness. If the pool ever shrinks, handle a shorter offer safely and test that path.

**Growth.** Give every fielded player on the human team, including the keeper, 20 XP per finished match plus 10 for a win. Start at level 1. At 40 and 80 total XP gain a level, capped at 3. Show progress and a small measurable benefit, for example +2 passing per level for outfield players and +2 throwing for keepers, capped at 99. Apply to career match instances only. Keep the captain slot's earned progress when a created player takes over and explain it on screen. Bench players keep their own XP. Keep base star data, share codes and saved creator ratings unchanged. These are playtest numbers.

**Keep it small.** Defer additional cities, recurring packs, currencies, rarity odds, duplicate conversion, deep skill trees, combo powers, leagues, cloud accounts and multiplayer careers. Preserve these in the design notebook. No paid packs, external services or new build step.

## 3. Parallel implementation plan

Use one orchestrator and three implementation agents. The orchestrator owns shared files, scope, interface decisions, integration, validation and final Git operations. Give each worker an isolated linked worktree and a unique task branch based on the **same pinned integration commit**. The coordinator creates them from the repository root beside the integration worktree. Check ignore rules first. Share absolute paths, the commit SHA, boundaries and test commands in each assignment. Workers commit only their named files and report back. They never merge to main or remove another worker's tree.

| Owner | Exclusive files suggested | Deliverable |
| --- | --- | --- |
| A · Career rules and saves | `js/career.js`, `tools/careercheck.js` | Origin pairing, rival memory, fixtures, legal squads, collection, pack choice, XP, versioned local save, validation and deterministic tests |
| B · Career screens | `js/careerview.js`, `tools/careerviewcheck.js` | Canvas screens for origin, hub, lineup, reveal, rival signing, match preview, progress and finale. Keyboard, touch and existing gamepad navigation. Test with fixture data |
| C · Match adapter | `js/careermatch.js`, `tools/careermatchcheck.js` | Resolve IDs into legal squads, inject temporary captains, configure fixture rules, apply career-only boosts, summarize results, restore state on every exit. Exercise real matches with supplied data |
| Orchestrator | `index.html`, `js/main.js`, `js/workshop.js`, any other existing files, shared test fixtures, integration checks and docs | Entry and return routes, script order, dispatch, creator callback, guarded result and quit paths, end-to-end playtest, review and merge |

If workers need shared-file edits, they send the orchestrator a request and keep working against the agreed interface. Start A, B and C together. While they work, wire the outer routes, prepare acceptance tests and check compatibility. Integrate A, C and B one at a time, running checks after each. Review staged diffs and rerun against current main before landing.

### Agree on a small interface before the fork

Use the existing plain browser `window.FS` pattern. Write down exact names, return shapes and one sample save, view model and match plan in a shared file at the pinned commit. These are starting suggestions.

- `FS.Career` owns data. Expose load, new career, select lineup, choose card, set captain, prepare fixture, finish once, quit and view model operations. Pass randomness and storage as testable dependencies. Save IDs, never mutable global star objects or roster array positions.
- Save under a separate versioned key such as `fightsoccer.career.v1`. Include origin, rival identity and roster, record and last score, current fixture, team and bench, captain snapshot, XP, pending offer or completed signing, attempt ID and resolved rewards. Validate on read. Handle corrupt or unavailable storage gracefully and report when progress cannot persist. Leave `fightsoccer.legends` intact.
- `FS.CareerView` draws the view model and emits actions for select, confirm, swap, play, choose, create, retry and back. No direct storage or match mutation. Test with keyboard and landscape phone touch targets. Avoid browser-only text inputs outside the existing creator.
- `FS.CareerMatch` takes a plan with attempt ID, participants, stable player IDs, level bonuses, venue, difficulty, items and ending. It prepares the existing match, applies bonuses to local instances and returns a normalized result with attempt ID, score, winner and completion status. Restore setup on result, quit or cancellation.
- Only the orchestrator dispatches actions between these modules. Only the rules module awards progress. Repeated full-time callbacks for the same attempt are harmless. A new retry gets its own ID. Loading an interrupted match returns to the same fixture without a free win.

### Existing code worth reading

- `js/legends.js` handles `FS.Legends.clean`, `enter`, the creator budget and save. `js/rivals.js` and `js/ladder.js` supply CPU captains and `FS.Ladder.BOSSES`. Reuse the Salsa definition and rule twist.
- `js/stars.js` and `js/draft.js` validate squads. Resolve stable star IDs to indices at kickoff. Use `FS.starAt`, `FS.squadsOk` and `FS.Draft.squadsFit`. A keeper belongs in slot zero, one Legend per side uses `FS.LEGEND + team`, and no star appears twice across both sides. Avoid mutating shared definitions.
- `js/main.js` contains `App.startMatch(seeds, squads)`, `App.legendDraft` and full-time, replay, quit and input routes. Supply predetermined squads using the validated Legends path. Reopening the draft every fixture would discard the career lineup. Never weaken ordinary draft or network checks.
- `js/workshop.js` controls creator navigation and win counting. `js/ladder.js` owns normal boss rewards and settings restoration. Keep the career finale distinct from a ladder result. Avoid accidentally incrementing a normal streak, unlocking unrelated rewards or consuming a ladder win twice. Never send career state to the family server or peers.

## 4. Definition of done

- [ ] From a fresh save, start all four origins. Each pairing reverses correctly. The selected origins and captain survive a reload. Existing Legends saves, shared links and a full creator shelf still work.
- [ ] Complete a loss-first and a win-first run. Check the opening score, changing dialogue, real opposing signing in match four, record after the rematch and a playable created captain in the final. Check skipping creation too.
- [ ] Test refresh before and after a pack choice, repeated clicks, exhausted pool, bench swaps, replay, quit, retry, stale callbacks, missing IDs, corrupt saves and disabled storage. Prove no double reward or cross-mode change.
- [ ] Compare actual match attributes at levels 1 and 2 for a keeper and outfielder. Verify a subsequent standard match uses original values and settings.
- [ ] Beat Salsa, see the chapter summary and resume it after reload. Lose and retry Salsa too. Confirm the original ladder, Forge, workshop and drafts still work independently.
- [ ] Run each new Node check plus the current equivalents of `node tools/smoke.js`, `legendcheck.js`, `legenddraftcheck.js`, `workshopcheck.js`, `laddercheck.js`, `powercheck.js`, `forgecheck.js`, `draftcheck.js`, `starcheck.js`, `endcheck.js`, `replaycheck.js`, `netcheck.js` and `familycheck.js` under `tools/`. Read file headers for prerequisites. Record exact pass/fail and skips.
- [ ] Play through the actual browser UI with keyboard and a phone-sized landscape touch layout. Check gamepad controls when available. Inspect results, card text, navigation, visible focus and clipped buttons. Report simulated versus physical testing honestly.
- [ ] Update player instructions, technical notes and test commands. Report the starting commits, delivered files, checks, known limitations, branch and local merge status. Leave the design notebook available for the next chapter.
