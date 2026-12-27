# Wave 4A · How balance is measured

Pinned on 27 December 2026, before any tuning. The results are in [the balance report](wave-4a-balance.md). Baseline: `main` at `7da63a3` (v37).

## Rules for a number

- **Bench.** `tools/w4kit.js`. Every match is a real one on the real engine, both sides played by the computer, 120 steps a second. `node tools/w4kitcheck.js` checks the bench.
- **Seeds.** Try things on `B.seeds('tune', n)`. When a change is settled, ask `B.seeds('hold', n)` once and report that. A change that only works on the tuning seeds has not worked.
- **Pairs.** Before and after on the same seeds. Two sides compared: every seed twice, with the sides swapped, and the two matches count as one number.
- **Uncertainty.** 95% intervals: `B.rate` for a share, `B.mean` for one number a seed, `B.diff` for before and after. Always with n. A difference whose interval holds 0 is reported as not shown.
- **Many comparisons.** Out of 88 moves four or five look special by chance. Screen on `tune`, confirm only what stands out on `hold`, and say how many were screened.
- **How many.** 100 matches are good to about 10 points either way, 400 to 5, 1,600 to 2.5.
- **Before and after.** `FS_ROOT=<folder>` measures another checkout with the same tools. The untouched baseline is `.claude/worktrees/wave4a-base`. Never edit it.
- **Did play change at all?** `node tools/w4kit.js` prints a fingerprint of 24 matches. Baseline: `0742371f`. Since the first moves count towards a foil the match report says more, and the same play prints `34133c4e`.

## What counts as fair

- Equal budget means the same level, the same ratings budget, the same meter, the same difficulty on both sides.
- 45 to 55% is the target for matchups that are really equivalent. A keeper against a forward is not one. Do not flatten a personality to reach a number.
- The computer is not a child. Where the numbers depend on how the computer plays, say so and leave the choice to the owner.
- First ask whether the computer uses a thing badly. Then ask whether the thing is weak. Only then change a number.
- Fixed by the owner: 880 XP for level 9 and 1,080 for level 10. No XP, save format, network or storage change in this wave.
- Classic careers and other modes keep their feel. A change to `js/game.js` reaches everybody, so it needs a defect behind it.

## Who owns which file

| Owner | Files |
| --- | --- |
| A · Powers | `js/moves.js`, `js/moves/*.js`, `js/movelist.js`, `js/movetext.js`, `js/movetrack.js`, `js/stars.js`, `js/powers.js`; `tools/w4powers.js`, `tools/w4powercheck.js`, `tools/movebalance.js`, `tools/movecases-*.js`, `tools/movecheck.js`, `tools/movematchcheck.js` |
| B · Engine | `js/game.js`, `js/ending.js`; `tools/w4engine.js`, `tools/w4enginecheck.js`, `tools/runcheck.js`, `tools/keepercheck.js`, `tools/rookiekeepercheck.js`, `tools/shotcheck.js`, `tools/passcheck.js`, `tools/endcheck.js`, `tools/smoke.js` |
| C · Campaign | `js/chapters/*.js`, `js/careerrival.js`, `js/rivalplan.js`, `js/rivaltrack.js`, `js/titlebook.js`, `js/careertitles.js`; `tools/w4campaign.js`, `tools/w4campaigncheck.js`, `tools/pacing.js`, `tools/citybalance.js`, `tools/tacticbalance.js`, `tools/derbybalance.js`, `tools/venezuela-balance.js`, `tools/citycheck.js`, `tools/tacticcheck.js`, `tools/tourcheck.js`, `tools/titlecheck.js`, `tools/venezuela-*check.js` |
| Lead | everything else: `tools/headless.js`, `tools/w3kit.js`, `tools/w4kit.js`, `tools/w3careers.*`, `tools/balance.js`, `js/career.js`, `js/careermatch.js`, `js/careertactic.js`, `js/chemmatch.js`, `index.html`, `sw.js`, `README.md`, `docs/` |

Needed something in a file that is not yours? Write it in the report: the file, the exact change, and the measurement behind it. `index.html` keeps its version number: whoever lands the three branches raises it once.

## This computer is shared

Three Wave 4 sessions run at once. The bench runs at low priority with 4 threads for each owner; do not raise that. A script should answer in about a minute; split a bigger question into parts, or run it in the background. `roomcheck`, `lagcheck` and `netcheck` measure real time: a failure under load is run again alone before anybody calls it a defect.

## What the suite has to give

Each owner's tool is `node tools/w4<area>.js <part> [n] [--seeds hold] [--json file]`, prints plain tables with n and intervals, and exits 0. Each owner's check is `node tools/w4<area>check.js`: fast, seeded, with bounds wide enough that only a real change breaks it. `node tools/balance.js` runs all of them. `node tools/balance.js report` prints every table at the size the balance report uses; `--quick` only shows that they work.
