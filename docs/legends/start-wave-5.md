# Start Wave 5A while Wave 4 runs

[Full Wave 5 plan](wave-5-analytics.md)

Open a fresh coding session in the **local Fight Soccer project**. Paste the block below once. The lead coordinates the workers. Leave the Wave 4 sessions running.

```text
Implement Wave 5A only in Fight Soccer. Read docs/legends/start-wave-5.md and docs/legends/wave-5-analytics.md and follow their scope, preflight, handoffs and verification. I authorize up to three parallel implementation subagents in separate worktrees where beneficial. Pin the shared contract and example first, then coordinate validation and fixtures, metrics, and the offline report. Own integration, independent checks, browser review and local Git landing yourself. Work only under tools/wave5/ with synthetic data. Keep Wave 4 and real gameplay, saves and networking untouched. Finish with a working local report I can open, the verified example results, commands, commits, merge status and remaining gaps. Stop before 5B. Do not push, publish or deploy.
```

## Lead instructions

### 1. Establish the starting point

- Follow the owner's Git and Windows instructions and any project instructions. Check `git branch --show-current`, `git worktree list`, `git status --short`, `git log main --oneline -20`, `git branch -a`, `git remote -v` and open PRs with `gh pr list` or the GitHub connector. Say what is already done, what is active and what remains. If another session has started 5A, avoid duplicate work.
- Start from committed local main in a dedicated lead worktree. Use the owner's ignored worktree location and tool-prefixed branch naming. Never copy changes from another checkout. Only the lead lands integrated work on main. Keep unrelated sessions, branches and worktrees intact.
- All deliverables go in `tools/wave5/`. Use plain Node and browser JavaScript, local assets and no new dependencies. No edits to game files, existing tools, server, save formats, caches or Wave 4 docs. Do not import unpublished code, run large simulations, use reserved seeds, open family saves or access live rooms. This stage requires no game server.

### 2. Make parallel work safe

The lead commits a small base first. Pin the exact input and output shapes, units, coordinate convention, completeness flags, validation diagnostics, filter behavior and function signatures in `contract.md`. Include `example.json`, a hand-calculated expected result, and an executable contract check. Decide how Node and a local browser load the same modules. Preserve a minimal way for the report worker to render the example before the metrics are integrated. Send all workers the same base commit, paths, commands and acceptance criteria.

Create a separate worktree and branch per independent worker from that pinned commit. Launch the following workers concurrently when useful. If resources are tight, combine roles or run them sequentially. Do not ask the owner to open more sessions. Keep CPU use light while Wave 4 is running.

| Owner | Exclusive paths inside tools/wave5/ | Return |
| --- | --- | --- |
| A · Inputs | `input/`, `fixtures/` | Strict validator and importer, duplicate handling, deterministic synthetic cases and error checks. Do not use real matches. |
| B · Measurements | `metrics/` | Pure functions for match flow, shot conversion, manpower exposure and comparison between builds. Verify independently against the pinned answers, including zero exposure. |
| C · Report | `report/` | Interactive local dashboard with a synthetic data banner, filters, linked match timeline and shot map, fight intervals, comparison and empty/error states. Use the shared result format. |
| Lead | All other new 5A files | Contract, example, CLI, local entry point, end-to-end checks, README and integration. Own every interface change and notify all workers. |

Each worker tests its own files, commits only named paths and returns its commit, changed files, test output and limitations. No worker merges to main, edits another lane, delegates further or waits for a sibling's code. While they work, build the runner, checks and instructions. Escalate contract mismatches to the lead and settle them once.

### 3. Integrate and demonstrate

Merge the worker commits into the lead branch, resolving conflicts there. Replace temporary examples used as stand-ins with the real importer and metrics. Keep the deterministic examples as selectable demo data. The CLI and report must share the same calculations.

From the repository root, deliver these commands.

```powershell
node tools/wave5/check.js
node tools/wave5/analyze.js tools/wave5/example.json
node tools/wave5/preview.js
```

- `check.js` runs every lane's checks plus an end-to-end pass. It fails on wrong results or invalid data unexpectedly accepted. Confirm deterministic output and that repeated imports never inflate counts.
- `analyze.js` emits machine-readable results with provenance, coverage, numerators and denominators. Check the 2–1 example against the independent expected values in the plan. Ensure two builds can be filtered and compared without mixing sources.
- `preview.js` serves only the report and its required assets on loopback, chooses a free port without disturbing Wave 4 and prints the URL. Load demo data by default. Keep any selected JSON local in browser memory. Render imported values safely. No remote requests, analytics SDKs or storage in the game's origin.
- In a browser, open the demo, filter builds, select the comeback game, select a shot and inspect the dismissal. Check that the display agrees with CLI results. Try a duplicate, a malformed file, an empty filter and a narrow viewport. Verify the report never presents invented results as evidence about players. Report any unverified step.
- Document the launch commands, port behavior, data limits, demo walkthrough and future adapter requirements in `tools/wave5/README.md`. Keep private exports and generated test output out of Git.

### 4. Land only 5A

Check the complete diff against the starting commit for out-of-scope changes. Review status, stage by name, inspect the staged diff, honor hooks and run applicable pre-commit checks. Recheck main before landing. If main moved, integrate it, review the combined result and rerun checks. Fast-forward main only when safe under the owner's rules. If a guard blocks landing, report the branch and blocker. Clean up only your own merged worktrees and branches using the owner's junction precautions. Ensure the final preview runs from a retained checkout.

Return a working local URL or exact launch command, the measured demo answers, verification results, branch and commit status, and a short handoff for 5B. Do not begin live capture, modify balance, send data elsewhere or start the next stage.
