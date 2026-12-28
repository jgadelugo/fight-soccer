# Fight Soccer · Rookie to Legend

Implementation plan and handoff · Waves 1 to 4 built and integrated · nobody has playtested Waves 3 and 4 yet · Bring Your Crew: [Play Live](play-live.md) is built and waits for a playtest

**[Release report for Wave 4](wave-4-release.md)** · [Start Wave 3 and copy the prompts](start-wave-3.md) · [3A gameplay](wave-3a-gameplay.md) · [3B presentation](wave-3b-presentation.md) · [Verification](#verification)

## Start a build session

Use the [two-session run guide](start-wave-3.md). After the Wave 2 playtest, run 3A with three parallel workers. Review its playable build and land any fixes before launching 3B in a fresh session. Use the 3B review to decide what needs attention in Wave 4. Keep this sequence even when worker slots are available.

**Wave 2 is on local main** at `221a629`, including the keeper and move fixes. See the [powers interface](powers-interface.md) for existing challenges, level-10 moves, foils, permanent collection and career-specific records. The 3A and 3B briefs supersede earlier Wave 3 suggestions. Their tuning values are proposals for testing.

**Wave 3A is on local main.** See [what was built and measured](wave-3a-gameplay.md#what-was-built) and [how to playtest it](start-wave-3.md#session-1--gameplay). Starters reach levels 9 and 10 earlier than planned, and the owner decided on 2026-12-26 to keep it that way.

**Wave 3B is on local main.** See [what was built and checked](wave-3b-presentation.md#what-was-built) and [how to playtest it](start-wave-3.md#session-2--presentation). It was built without playtest notes on 3A, because there were none yet.

**Wave 4 is on local main** as v38: [balance](wave-4a-balance.md), [saves](wave-4b-compatibility.md), [multiplayer](wave-4c-multiplayer.md) and [the release report](wave-4-release.md) with the evidence, the risks and what the owner still has to decide. It was built and landed without the owner's playtest of Wave 3, which had not happened. Play Waves 3 and 4 together: `node tools/wave4-playtest.js`, then `http://localhost:8961/try`.

**Release v40** shares match statistics by themselves, for the family only: [what is in it and how to go back](release-v40.md).

**Release v39 is live:** Play Live, match recording and a second step of help for Big Moo and the Legend Final. [What is in it, how to put it live and how to go back](release-v39.md).

**Goal.** Make a rookie fun in the first match. Earn a recognizable specialty, interchangeable powers and a memorable level 10 without forcing anyone to abandon a career. Keep the arcade controls, short matches, offline play and rewards earned through play.

**Baseline.** Wave 1 landed on local main at `cc96563`. See [the implemented Rookie interface](rookie-interface.md) for separate Classic and Rookie careers, 75-overall custom rookies, creator compatibility, training, retraining, match projections and the measured keeper curve. Treat the Wave 1 sections below as design history and regression targets. Preserve the implemented behavior where it differs from early estimates. Leave potential grades for a later review.

**Wave 2 decisions.** The [detailed brief](wave-2-powers.md) governs powers, the album and mastery. Keep one equipped move and two trained passive slots. Make the level-10 variant playable. Carry album history across careers while each Rookie run earns its own usable moves.

## Keep existing careers playable

**Recommend keeping every existing career.** A family member should open the updated game, press Continue and recognize their team, ratings, next fixture and achievements. A fresh run is optional. The current game has one career per browser and starting over replaces it. Implement protection before exposing the new start action.

1. Recognize old careers by their original format and missing progression rules. Load those under **Classic** rules, including their original growth, roster, opponents, XP, captain, powers and ratings. A newly created career explicitly uses **Rookie** rules. Persist the rules per career separately from the storage format. Never infer a rules change from level or current ratings. An unreadable or unknown save must not look like an empty slot.
2. Offer **Continue Classic** and **Start Rookie Career** to returning players, showing home, city and progress. Preserve the old career in its existing slot and use a separate durable slot for Rookie. Once both exist, offer Continue for each and remember the last selection. Fresh installs need only the Rookie entry. Replacing an occupied slot needs explicit confirmation naming that career. Never clear the other slot. Keep six creator slots available independently.
3. Keep XP, picks, squad, pending packs, rival, chapter stars, claimed rewards, chemistry, milestones and Passport history per career. Keep existing shared collection semantics for the album, cups, saved designs and earned powers. A shared unlock can be owned while its use in a new run is level-gated. Existing Legends and imported links preserve their full designs. Derive balanced match copies where required. Editing a legacy design into a rookie must offer a preview and preserve the original.
4. Preserve v1 and v2 reads, stale-tab protection, revision checks, unsaved in-memory progress, export, restore preview, undo and album merging. Extend backup collection, size limits and validation for both careers. Label what will be replaced. Restoring an older single-career file must leave the other slot intact. Keep a recoverable original before any migration. Validate writes and reloads. On failure show a warning, allow export and keep the last good state. Test older clients and mixed cached versions.
5. Use generated fixtures and an isolated browser origin. Never experiment with a relative's real save. Check two tabs, denied storage, quota failure, damaged or newer saves, duplicate inputs, interrupted writes, full creator shelf and backup round trips. A failed save-protection check blocks release.

**Advice for players on today's build.** On the device and browser or installed app where they actually play, open the title screen, choose **SAVES → SAVE A COPY** and keep the dated file somewhere safe. Keyboard shortcut **B** opens Saves. **COPY AS CODE** is another option. Confirm the panel lists the expected data. Do not choose New Career to try the update until separate slots are verified. A shared Legend link only transfers that design.

## Progression

### Build a rookie

New outfield Legends spend exactly 375 points across five attributes, from 65 to 80 each, with at most one 80. Show remaining points, caps, next unlock and a level-10 preview. Preserve manual adjustment, Help Me, appearance options and the existing captain unlock after Rio's rematch. A custom captain inherits the captain position's XP and earned progress. Reconcile incompatible choices with a free re-pick. No XP reset or extra rewards.

| Preset | Speed | Shooting | Passing | Skill | Strength |
| --- | ---: | ---: | ---: | ---: | ---: |
| Speedster | 80 | 75 | 73 | 79 | 68 |
| Striker | 78 | 80 | 72 | 77 | 68 |
| Playmaker | 74 | 73 | 80 | 79 | 69 |
| Enforcer | 72 | 76 | 72 | 75 | 80 |
| Magician | 76 | 74 | 77 | 80 | 68 |

Use the same validation for sliders, presets, automatic builds, randomization, duplication, imports and captain selection. Separate the new stat budget from the cost of powers. Preserve older design decoding and boss construction. Do not globally lower the legacy maximum or mutate shared roster data.

Apply rookie profiles to both crews, ready captains, rivals, scouts, album recruits and imported stars in a new career. Target 72–76 overall for named outfield rookies with distinctive strengths and a maximum of 80. Keep homes equally viable. Use the same values on cards, in lineup suggestions and in matches. Show career rank separately from card rarity.

**Keepers** need their own curve. The engine uses 88 as a neutral reference for saving, versus 80 for outfield play. Test a rookie keeper cap of 80 with career-only tuning of reaction and diving to preserve playable goal rates. Keep reflexes, diving and throwing, weighted overall and automatic specials. Verify weak shots, long shots, saves, counters and shootouts against the baseline before accepting the curve.

### Ten levels

| Level | Rank | Attribute ceiling | Earned choice or unlock |
| --- | --- | ---: | --- |
| 1 | Rookie | 80 | One basic signature |
| 2 | Rookie | 83 | Train |
| 3 | Prospect | 85 | First passive and second move |
| 4 | Prospect | 88 | Train |
| 5 | Rising Star | 90 | Signature evolution |
| 6 | Rising Star | 92 | Train |
| 7 | Superstar | 94 | Second passive and third move |
| 8 | Superstar | 96 | Advanced training |
| 9 | Elite | 98 | Train and open ultimate challenge |
| 10 | Legend | 99 | Mastery, exclusive variant and cosmetic challenges |

- Each level after the first grants +1 to each attribute. At levels 2, 4, 6, 8 and 9 add +2 to one chosen attribute. Apply the ceiling after each step. Only one attribute may reach 99. Show actual gains and prevent wasting a choice. Allow free retraining between matches by replaying legal picks from the original profile. No compounding on reload or reallocation.
- Example for the Striker who always trains shooting, in table order. Level 1 is **78 / 80 / 72 / 77 / 68** (75 OVR), level 5 is **82 / 88 / 76 / 81 / 72** (80), level 10 is **87 / 99 / 81 / 86 / 77** (86). Shooting earns 80 + 9 + 10 = 99. A ceiling is a limit, not an automatic award.
- This formula adds 11 overall to an outfielder who spends every point. The earlier B/A/S/S+ idea of 84/87/90/92 would require a distinct growth rule. Preview achievable results only. Revisit extra potential after the first playtest so a favorite starter stays viable.
- Keep traits at 3 and 7, evolution at 5 and mastery at 10. Use the existing choices until new moves arrive in Wave 2. Mastery should not grant a third passive slot or a second active. Preserve automatic keeper behavior.

### Earning progress

Start with the current thresholds of 0, 40, 100, 180, 280, 400, 540, 700, 880 and 1080 XP. Reward each fielded player with 20 for finishing, 10 more for winning, up to 20 for varied position-specific contributions and 5 for player of the match. Keep 30 XP training rewards. Trial a one-time 20 XP first boss win bonus. Respect existing story-specific exceptions. Prevent duplicate rewards on reload, double taps and abandonment.

Give a **completed event replay** 50% of ordinary match XP, rounded down, without repeating first-clear rewards, story progress, rival signings, packs or bond rewards. Distinguish a retry after a loss from replaying a cleared event. Preserve anti-farming limits on scouting. Bench players retain progress. For a new recruit, trial one level below the rounded average of the starters, minimum level 1, with legal training choices. Preserve any greater earned progress on return. Apply equivalent rules to rivals.

Target the first upgrade in 1–2 matches, the first alternate in 3–5 and mastery in 25–35 for a regular starter. Check a fresh album and the existing album head start separately. Rio has five fixtures, Buenos Aires and Paris eight events each. Plan for retries, side activities and postgame replays. Target levels 1–3 in Rio, 3–6 in Buenos Aires and 6–8 in Paris. Treat these as playtest estimates. Calibrate with actual XP distributions and difficulty, including low-win runs.

## Power collection and modes

Use the [Wave 2 catalogue and acceptance checks](wave-2-powers.md) for the 22 stars and custom Legends. Each named star gets three core moves, a move-specific evolution and a playable legendary variant. Award the core moves at levels 1, 3 and 7. Open the personal mastery challenge at 9 and make the variant usable from 10 after success. Preserve earned progress through retraining and save upgrades.

Show a **Powers** page with the equipped move, previews, trade-offs, lock clues and counters. Switch freely between games without changing trained stats. Keep a single shared outfield meter at the current team charge rate. Keepers use their automatic cooldown. Balance abilities through preparation, duration, recovery, accuracy, counterplay and conditions.

| Mode | Policy |
| --- | --- |
| Classic career | Preserve current progression and earned ratings |
| Rookie career | New growth and earned powers on both sides |
| Quick Match and ordinary drafts | Existing roster and feel |
| Legends Draft and competitive online play | Equal match budgets and equivalent move access for both sides, independent of career age |
| Family | Balanced by default. Offer unrestricted local fun only where supported and intentionally selected. Preserve existing room restrictions |
| Practice | Allow temporary full ratings and locked move previews without saving rewards |

Use temporary normalized copies for competitive play. Apply the same rules to imported designs and both peers. Check existing room and protocol restrictions before changing network behavior. Do not introduce a new multiplayer mode or expose a player's career save. Preserve the current boss ladder and non-career opponents unless specifically balancing that mode.

## Parallel work

Each wave uses one lead and three workers. The lead reads applicable instructions, checks the current checkout and compares the handoff with committed code. Start with these read-only checks in PowerShell.

```powershell
git branch --show-current
git worktree list
git status --short --branch
git log main --oneline -20
git branch -avv
git remote -v
gh pr list --state open
git check-ignore .claude/worktrees/
```

Use the owner's worktree and exclusion rules. Branch an isolated integration worktree from current committed main. Never edit or test in the primary checkout. Leave other sessions alone. Read [the career interface](career-interface.md), [chapter rules](chapter-interface.md), [chemistry](chemistry.md), [Passport](career-passport.md), [Paris](paris.md), [Legends](../../LEGENDS.md) and [the README](../../README.md). Capture baseline results before changes.

**Before launching workers**, pin a shared integration commit with the interface and fixtures. Give each worker its own branch and absolute worktree path from that commit. Workers own their listed files and focused tests. They report changed paths, commit IDs, test results and outstanding risks to the lead. They must not merge into main, push, deploy or edit another worker's worktree. Reassign overlapping files to one owner before edits.

The lead owns shared state, navigation, loader order, service worker cache, integration tests and documentation. Agree on immutable inputs for rules, base profile, level, picks and equipped move. Produce one derived career card with current stats, caps, legal choices and effective move for both the UI and match engine. Commit example fixtures for Classic, Rookie, keeper, imported Legend, rival and a pending choice. Match completion awards progress once. Keep storage, drawing and simulation separate.

### Wave 1 · Playable foundation and save protection

| Owner | Deliverable |
| --- | --- |
| A · Growth | `js/careergrowth.js` and isolated new rules module. Versioned growth, ceilings, XP, replay treatment, training, retraining, keeper curve and progression tests |
| B · Creator | `js/legends.js` and `js/workshop.js`. Presets, sliders, Help Me, validation, basic move, preview, old design and share-code preservation, creator tests |
| C · Roster | New career profile conversion module, `js/careerrival.js` and `js/careermatch.js`. Starter projections, both teams, recruit catch-up, lineup and match parity tests |
| Lead | `js/career.js`, `js/careersave.js`, `js/save.js`, `js/workshophome.js`, `js/road.js` and shared screens. Slot selection, safe backups, captain succession, current training UI, replay plumbing and end-to-end tests |

**Review build.** Continue an old fixture unchanged, start a separate 75-rated rookie, earn a training choice, sign a player, reach the rematch, bring in a custom captain and play Capt. Salsa. Reload after each step and return to Classic. Demonstrate an old backup restore without losing Rookie. Show a level-10 simulation and measured progression. Stop for playtest feedback before expanding powers.

### Wave 2 · Switchable powers and Power Album

Follow [the full Wave 2 handoff](wave-2-powers.md). The lead pins the data contract, owns integration, save safety, preview isolation and tests the complete flow. Workers A, B and C own collection rules, match behavior and screens respectively.

**Built.** What the files promise each other is in [the powers interface](powers-interface.md). Try it with `node tools/powers-preview.js`, which uses made-up careers on an address of its own. Wave 3 starts after the owner's playtest.

**Review build.** Pilot Becks, El Loco, a custom Legend and Oscar Alba. Then finish all 22 stars. Verify 66 core moves, 22 evolution milestones, 22 playable legendary variants and 110 album entries. Show discovery, equipping, mastery, restart, backup and Classic parity. Stop for playtesting before Wave 3.

### Wave 3A · Campaign, rivals and the Legend Tour

Use the [3A handoff](wave-3a-gameplay.md). A owns automatic rival responses with an announced weakness. B tunes city-specific tactics and help. C creates the five-match post-Paris Legend Tour and measures XP pacing. The lead integrates chemistry, late recruitment, power behavior and safe saves. Aim for regular starters to reach Legend rank shortly after Paris.

**Review build.** Test one rival response, all three city identities, a late recruit, a keeper and a full Tour. Check measured progression and save recovery. Pause for the owner's playtest and record feedback for 3B.

### Wave 3B · Character, celebrations and career memories

Use the [3B handoff](wave-3b-presentation.md). A owns named reactions and custom personalities. B owns evolving cards, true gains and skippable celebrations. C owns the Passport, nicknames and permanent cosmetics. The lead integrates one highlight per result, accessibility, attribution, persistence and visual checks.

**Review build.** Try an earned title, a promotion, a challenge completed on either route, a busy championship result and a new career. Confirm no lost or fabricated memories and no gameplay bonuses. Stop for the owner's review before Wave 4.

### Wave 4 · Fair play and release checks

| Owner | Deliverable |
| --- | --- |
| A · Balance | Reproducible CPU simulations and tuning report by archetype, position, city and power |
| B · Compatibility | Independent regression fixtures for old saves, two slots, full shelves, import, restore, undo, interrupted writes and stale tabs |
| C · Multiplayer | Draft, existing room and online match adapters, normalization, compatible options and peer agreement tests |
| Lead | Integrate, retest, verify offline upgrade, update user documentation, report evidence and remaining risks |

**Built.** A: [the balance report](wave-4a-balance.md) and [how it was measured](wave-4a-method.md). B: [saves that last](wave-4b-compatibility.md). C: [fairness and peer agreement](wave-4c-multiplayer.md). Lead: [the release report](wave-4-release.md). `node tools/verify.js` runs every check there is.

**Review build.** Compare a veteran's design against a fresh rookie on equal budgets. Check both sides see identical ratings and match outcomes. Demonstrate the original saved designs are unchanged. No publication or deployment.

## Verification

Run from the integration worktree. Use Node and PowerShell. Confirm the current scripts and add focused tests for every new rule. Run these baseline and integration checks, plus the relevant suites below. Preserve existing Classic expectations.

```powershell
$checks = @('savecheck','careersavecheck','legendcheck','workshopcheck','growthcheck','careercheck','careermatchcheck','careerviewcheck','collectioncheck','scoutcheck','rivalcheck','roadcheck','legend21check')
foreach ($check in $checks) {
    node "tools/$check.js"
    if ($LASTEXITCODE -ne 0) { throw "Failed $check" }
}
node tools/smoke.js 6
```

- Powers and previews — `powercheck`, `specialcheck`, `forgecheck`, `laddercheck`, `practicecheck`, `keepercheck`.
- Campaign — `buenosaires-check`, `buenosaires-matchcheck`, `paris-check`, `paris-matchcheck`, `paris-chemcheck`, `chemistrycheck`, `chemmatchcheck`, `passportcheck`, `passportroadcheck` and view checks.
- Multiplayer — `legenddraftcheck`, `draftcheck`, `familycheck`, `roomcheck`, `netcheck`. Run each as `node tools/NAME.js`. Check dependencies before starting.

**Playable preview.** In the integration worktree run `node server/server.js --port 8796`. Open `http://127.0.0.1:8796/` in a clean test profile, then **Legends → Road to Legend**. If that origin has ever held real play data, choose a fresh local port and profile instead. Keep the server loopback-only. Stop with Ctrl+C. Use fixture data, touch and keyboard, test reload and offline cache updates, and check narrow screens. A server started on another origin does not automatically show someone's usual saves.

**Evidence for acceptance**

1. Validate every preset and generated build. Illegal 99s, repeated edits, imports and re-picks cannot bypass limits. A level-10 specialist can legitimately reach 99. Cards, team suggestions and match values agree.
2. Measure median match counts to levels 2, 3 and 10 for wins, losses and mixed results. Compare XP by role, power activations, scoring, save rate, shot accuracy, skill cooldowns, blowouts and difficulty against the old game. Report the sample sizes and any changes to the proposed timings.
3. For even CPU matchups use reproducible seeds, swap sides and compare at equal levels. Aim for roughly 45–55% wins per archetype across enough games. Report uncertainty. Investigate dominant move choices above 75% when alternatives are actually available. Human preference requires human playtests. Do not treat bot choices as player telemetry.
4. Compare old and new save round trips using synthetic fixtures. Verify safe switches in both directions, failed restores, undo, stale tabs and old links. Confirm Classic and non-career modes retain their expected results. Show an offline start after update.
5. The lead reviews each worker's diff, integrates commits, resolves conflicts and checks staged paths explicitly. Run hooks and relevant tests. Recheck main, integrate any movement and retest before landing locally under the owner's Git rules. Clean up only worktrees and branches created by this run after their changes have landed. Report exact commands, results, gaps, commit, local merge status and how to play. No push, deployment, shared messages or production data changes.

## Design references

These are precedents for the design choices. The numeric targets above belong to Fight Soccer.

- [EA Sports FC 26 Clubs](https://www.ea.com/games/ea-sports-fc/fc-26/news/pitch-notes-fc26-clubs-deep-dive) describes archetype limits, signature abilities and progression.
- [Supercell's Star Powers](https://support.supercell.com/brawl-stars/en/articles/star-powers-3.html) illustrates choosing between character-specific alternatives.
- [Riot's item choice analysis](https://www.leagueoflegends.com/en-au/news/dev/quick-gameplay-thoughts-feb-26/) explains why a dominant selection rate is worth investigating.
