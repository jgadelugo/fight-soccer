# Run Wave 3 in two sessions

[Master plan](rookie-to-legend.md) · [3A gameplay](wave-3a-gameplay.md) · [3B presentation](wave-3b-presentation.md)

## For the owner

Open the **Fight Soccer** project in a fresh coding session on the computer with the local repository. Use one session per stage. Each lead starts its three workers for you. Let the lead integrate all three before adding another stage. A cloud checkout may lack local commits. There is no need to push.

**Before 3A.** Wave 2 landed locally at `221a629`. Complete the power playtest first. If needed, ask the Wave 2 session to run `node tools/powers-preview.js` from its own worktree and open [the simulated careers](http://localhost:8877/try). Try switching a move, a keeper, a mastery unlock and a pre-powers save. Include any problems in the 3A chat. Leave actual family careers alone. A personal backup is available from **Saves → Save a Copy** in the browser or installed app that holds that save.

### Session 1 · Gameplay

Paste this once in a new project chat.

```text
Implement Wave 3A only in Fight Soccer. Read docs/legends/start-wave-3.md and docs/legends/wave-3a-gameplay.md, then follow their preflight, save safeguards and local Git workflow. I authorize three parallel implementation subagents in separate worktrees for rival tactics, city difficulty and the Legend Tour with XP pacing. Lead integration and verification yourself. Finish with a playable isolated preview, measured results, commits and merge status. Stop for my playtest before 3B. Do not push, publish or deploy.
```

**Playtest before 3B.** Use the preview link and made-up scenarios the lead supplies. The short route should let you check these without playing an entire season.

**The 3A preview.** Made-up careers only, on an address of its own. It refuses to touch an address where somebody has already played.

```powershell
node tools/wave3a-preview.js
```

Run it from a checkout that has Wave 3A and open [the made-up careers](http://localhost:8931/try). Each button on that page replaces the Rookie career at that address, says what to do, and opens the game. The page shows the levels, plans and Tour prizes the save holds, so go back to it after a reload to compare. Two small purple buttons in a match end it, won or lost. They are not in the real game. **Ctrl+C** in that terminal stops the preview. If the port is taken, add another one: `node tools/wave3a-preview.js 8932`.

| Check | Buttons on the page |
| --- | --- |
| 1 | `they have seen all your passes`, then `they have seen you fight` and `they have seen your long shots` |
| 2 | `Capt. Salsa has beaten you twice`, `a player down`, `Big Moo`, `the first night`, `the three shows` |
| 3 | `Paris is won`, `In the middle of the Tour`, `Tour, stop 4`, `Tour, stop 5`, `The Tour is won` |
| 4 | Leave the box about the Classic career on. In the game, LEGENDS shows both careers. |

1. Try a derby with a passing-heavy history. Can you see the rival's plan, exploit the gap and retry without the plan changing?
2. Try a struggling Rio team, a no-punch win in Buenos Aires and a defensive or passing performance in Paris. Record any moment that feels unfair.
3. Open a completed Paris career. Play the Tour with a favorite starter, a keeper and a late signing. Check level progress, the last opponent, and the Tour prize after reload.
4. Switch between simulated Classic and Rookie saves. Verify stats, powers and the Power Album. Report any lost progress to the 3A lead and resolve it before 3B.

Keep the 3A session for fixes. Once you are happy and its work is in local main, open a second fresh session in the same project. Copy your feedback into the last line. No feedback is assumed from a merge alone.

### Session 2 · Presentation

```text
Implement Wave 3B only in Fight Soccer. Read docs/legends/start-wave-3.md and docs/legends/wave-3b-presentation.md. Verify 3A is on main and use my playtest feedback below. I authorize three parallel implementation subagents in separate worktrees for personalities, cards and celebrations, and Passport memories and titles. Lead integration, save compatibility and visual testing yourself. Follow the local Git workflow. Finish with a playable isolated preview, screenshots, tests, commits and merge status. Stop before Wave 4. Do not push, publish or deploy.

My 3A feedback: [replace with your playtest notes or “Approved as played”]
```

**Playtest before Wave 4.** Choose a captain personality, earn and equip a nickname, then watch a named star react. Compare a level-10 player who still has a challenge with a player who has earned the legendary move. Try a busy result with a promotion and a trophy, skip the highlight, then find both in the Passport. Check a narrow touch screen, sound off, reduced motion, save reload and a new career. Leave the game unpublished. Wave 4 handles broader balance and multiplayer verification.

**The 3B preview.** Made-up careers only, on an address of its own. It refuses to touch an address where somebody has already played.

```powershell
node tools/wave3b-preview.js
```

Run it from a checkout that has Wave 3B and open [the made-up careers](http://localhost:8977/try). Each button starts one step before something worth showing. In a match, the small purple buttons win it, lose it or SHOW THE ENDING of that scene. They are not in the real game. **Ctrl+C** in that terminal stops the preview. If the port is taken, add another one: `node tools/wave3b-preview.js 8978`.

| Check | Buttons on the page |
| --- | --- |
| Captain personality | `A ready captain`, then MY CREW, the captain, STYLE. For the creator: LEGENDS, then the fourth step |
| Earn and wear a nickname | `Becks scores his 50th goal`, then his card and NICKNAME |
| Watch a star react | `A derby in Buenos Aires`, then play it |
| Level 10 with and without the legendary move | `Level 10, with the special challenge still open`, then `Level 10 with the challenge done before` |
| A busy result, skipped, then found again | `The final of the Legend Tour` and `Four new ranks at once`, then PASSPORT |
| A career from before 3B | `Everything won` |

## Shared instructions for both leads

**Preflight.** Read global and project instructions, the [master plan's parallel-work checklist](rookie-to-legend.md#parallel-work), [Rookie rules](rookie-interface.md), [Powers](powers-interface.md), [chapter contract](chapter-interface.md), [chemistry](chemistry.md) and [Passport](career-passport.md). Run the checklist including recent main commits, branch, status, worktrees, remotes and open PRs. Report what exists and build only the remainder. Confirm the required stage is in committed main by inspecting behavior and history. If it is still in another session, identify the missing integration and leave its worktree alone.

**One lead, three workers.** Use an isolated integration worktree from current main, never the primary checkout for edits or tests. Follow the owner's exclusion and worktree rules. Run baseline tests, pin one interface and a synthetic fixture commit, then create three separate worker worktrees from that commit. Assign absolute paths, exclusive files and focused tests. Workers commit on their branches and return hashes, test results and risks. Only the lead handles shared navigation, saves, result sequencing, loaders, script versions, service worker, documentation, end-to-end tests and landing. Resolve file ownership before parallel edits.

**Protect the family saves.** Work in Rookie paths. Preserve Classic behavior, existing Rookie saves and training, the previous Rookie recovery slot, both albums, powers, old share codes, chapter IDs and unrelated game modes. Handle missing fields and unknown future formats safely. Test blocked storage, stale tabs, duplicate submissions, interrupted writes, backup, restore, undo, full shelves and upgrade from before each wave. Do not use real saves. No analytics or external services.

**Preview.** Provide a local-only preview with selectable, clearly labeled synthetic scenarios for the stage's checklist. Reuse the isolation pattern in `tools/powers-preview.js`. Refuse to replace pre-existing play data. Use a clean test browser profile and unused origin for each stage. Include the command, working directory, URL, steps and stop instructions. Serve from a worktree that remains available until the playtest, or relaunch from a dedicated temporary preview worktree at the landed commit. Keep preview helpers out of production. Verify normal offline loading separately.

**Regression checks.** In the integration worktree run the [baseline and relevant suites](rookie-to-legend.md#verification), stage-specific tests and these Wave 1–2 checks. Record commands, results and any pre-existing failures.

```powershell
$checks = @('rookiecareercheck','rookiecreatorcheck','rookiegrowthcheck','rookiekeepercheck','rookieroadcheck','rookierostercheck','rookieslotcheck','movecheck','movematchcheck','poweralbumcheck','powersavecheck','powerviewcheck')
foreach ($check in $checks) {
    node "tools/$check.js"
    if ($LASTEXITCODE -ne 0) { throw "Failed $check" }
}
```

**Finish.** Review worker diffs, integrate and retest. Follow local Git instructions including named staging, hooks, rechecking main immediately before landing, retesting if main moved and cleaning up your own merged worktrees. Include implementation notes and actual test results in the stage handoff for the next lead. Report remaining risks, local commit and merge status, and the playtest link. Stop at the stage boundary. No push, publishing or deployment.
