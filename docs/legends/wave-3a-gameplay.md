# Wave 3A · Campaign, rivals and the Legend Tour

[Run guide and shared instructions](start-wave-3.md) · [Master plan](rookie-to-legend.md) · [3B handoff](wave-3b-presentation.md)

**Outcome.** In a Rookie career, the rival learns a habit, announces a plan and leaves a way through. Each city asks something different of the crew. After Paris, five optional matches give regular starters a practical route to Legend rank. Keep the arcade controls, current ten levels and 110-entry Power Album.

The owner selected automatic tactical adaptation, city-specific challenges, mastery shortly after Paris and a distinct five-match Tour. Thresholds, opposition and XP values below are starting points for measured tuning. Preserve the direction and report adjustments. Leave personalities, permanent titles and visual upgrades for 3B. Carry the facts needed by 3B now.

## Split the work

Follow [the shared lead instructions](start-wave-3.md#shared-instructions-for-both-leads). The lead pins sample states, a common test harness and the API before launch.

| Owner | Responsibilities and boundaries |
| --- | --- |
| A · Rival | New pure tendency and response rules, focused rival AI hooks and tests. Own `js/careerrival.js` and agreed match behavior files. Return one plan with evidence, warning and weakness. |
| B · Cities | Existing Rio, Buenos Aires and Paris modules, chapter-specific rules and their tests. Measure current difficulty with and without help. Keep the new Tour outside these files. |
| C · Tour and XP | A new Tour module, its event data, map, opponents, reward schedule and route simulations. Own Tour-specific tests. Deliver pure progress and grant requests. |
| Lead | Own `js/career.js`, match plan adapters, `js/careerfeud.js`, shared growth, chemistry, persistence, UI routes and results. Integrate the three paths. Exercise old and new careers and leave 3B a documented interface and fixtures. |

## One fair rival response

`js/careerrival.js` already handles training, form and banter. Wave 2 selects legal moves in `js/careerpowers.js`. Extend those paths. Apply adaptation automatically after Rio in Rookie story derbies and the Tour rivalry only. Before squad selection, preview a line grounded in what happened and a plain hint, for example “They’re marking your receiver. Carry it yourself.”

- Examine the last two completed eligible meetings with this rival. Use reliable match facts, e.g. at least two assisted goals, three fights won, repeated special goals or repeated goals by one scorer. Prefer evidence across both games. Require a clear dominant signal. With missing, mixed or weak evidence use the ordinary rival. Never infer a tendency from the user's live input or current lineup changes.
- Pick **one** modest position change or one legal, earned power swap. Preserve the roster, the rival's training cap, original boss and scouting moves, chapter overrides, power eligibility, chemistry, normal team meter and keeper timing. No secret changes to ratings, CPU speed, accuracy or rewards.
- Save the selected response for the fixture before the lineup decision. Retries and reloads cannot reroll it. Suppress adaptation after two straight derby losses and respect chapter assistance. Once the next fixture arrives, recalculate from the rolling window. Plans expire and never stack. Exclude abandoned games, practice, ordinary replays and duplicate submissions. An old save without sufficient facts starts neutral.

| Observed tendency | Response to test | Opening left to the player |
| --- | --- | --- |
| Assisted goals | Cover the receiver | Carry through the middle |
| Repeated long shots | Close down the shooter early | Pass behind the press |
| Fights won | Keep distance from the ball carrier | Build possession unchallenged |
| Fast breaks | Drop the last defender deeper | Shoot from outside |
| Repeated special attacks | Choose one eligible defensive alternative | Change timing or move |
| One scorer dominates | Shade that star's lane | Find the free teammate |

Use signals the current tally actually records. Add minimal Rookie-only summaries for missing evidence such as shot distance or breakaways if implementing those counters. No frame-by-frame input history. Test the response visibly changes match behavior, including when its intended target is benched. Fall back neutrally when no eligible counter exists.

## Three cities, three skills

Keep existing opponent level bands (Rio 1–3, Buenos Aires 3–6, Paris 6–8, bosses generally one level higher). Tune tactics, encounter rules and optional goals before ratings. Preserve existing save IDs, mandatory wins, accessibility assistance, rewards and the ability to revisit a chapter.

| City | Play experience | Required test |
| --- | --- | --- |
| Rio | Teach passing, training and powers in the opening games. Preserve the rematch and captain transfer. After two losses to Capt. Salsa offer an optional coached retry with a clear hint and easier pressure, identical prize. | Lose twice, decline or accept help, reload, then win. Confirm one award. |
| Buenos Aires | Teach spacing, evasion and counterattacking against physical crews, including the shorthanded start and Big Moo. Keep current cup and retry help. | Complete the no-punch objective, win through passing and compete with a fighting squad. |
| Paris | Reward variety, assisted finishes, defensive contributions, saves and flair. Respect strict no-repeat rules and help for struggling players. | Finish with passing, physical and defensive teams without requiring mid-match power changes. All three night shows and the finale must still work. |

## The Legend Tour

Unlock a separate, optional **Legend Tour** entry for Rookie careers that have beaten Paris, including old cleared saves. The campaign ending, map, unfinished stars and existing replay rewards stay available. Use a stable Tour ID and five stable fixture IDs without adding a requirement to an already-earned championship. Follow the [chapter contract](chapter-interface.md). Check `EVENTS_OF_OWN` in `js/career.js`, which assumes eight events for self-managed chapters. Derive the Tour's actual length or isolate its scheduling. Do not register a compulsory fourth city for Classic.

| Stop | Encounter and tactical test | First-clear reward in addition to normal match XP |
| --- | --- | --- |
| 1 · Return to Rio | Face the original opposition rebuilt for late play. Break a compact defense through teamwork. | Tour progress and a keepsake |
| 2 · Street Kings | Survive a physical crew with space for the passing route. | Tour progress and a training opportunity |
| 3 · Paris Encore | Mix creative moves, assists and defending for a live crowd. | +50 training XP |
| 4 · Rival's Revenge | Face the developed rival with one announced adaptation. | +60 training XP |
| 5 · The Legend Final | Face a championship crew with a recognizable, counterable plan. | +80 training XP, Tour trophy and exclusive cosmetic |

**Proposed rules.** Finish the opening four to progress, win the final to take the trophy. Let optional performance goals reward skill. Allow lineup changes between matches, a prompt retry and visible help after repeated losses. Keep the Tour short. The primary prize must be visible in 3A, e.g. a wearable Tour emblem. Give 3B stable award IDs for richer presentation. Do not grant a second permanent title system here.

- On the first eligible completion of each stop, give full ordinary match XP to fielded players, chemistry credit, challenge progress and its one-time grant. Show exact XP and the one-time nature before kickoff. Keep match XP separate from bonus XP. At stop 2 offer a targeted training choice, using current training rewards. Never grant chapter prizes again. Use stable claim keys and commit results with progress atomically.
- Normal retries of an uncleared mandatory game follow existing loss rules. No trophy, all-clear credit or repeated first-clear bonus until the qualifying result. After clearing, give ordinary half-rate replay XP and existing power challenge behavior. Preserve current replay rules for chemistry, story rewards and rivalry. No rewards for quitting. A new run starts fresh Tour progress. Keep the player's earned cosmetics available under the existing local collection semantics.
- Preserve the existing recruit catch-up rule of roughly one level below the starters with no loss of earned XP. Let a late signing build chemistry in fresh Tour matches. Keep bench XP. Test replacing a player mid-Tour and re-signing one. Keep post-Tour mastery challenges achievable in replays.

## Pacing and evidence

Target **level 9 around the Paris finale and level 10 within 3–5 more matches for regular starters**. Rank 10 needs 1,080 XP. The legendary move separately requires the personal or easier challenge. Never auto-award challenge success. A faster finish from scouting, strong play or training is fine.

A clean story has 21 events but 24 matches (5 Rio, 9 Buenos Aires including the two cup games, 10 Paris including the three shows). At a constant 30 XP per game and a first boss bonus of 20, a starter would have 740 XP. Five full games and 190 bonus XP give 1,080. At 40 XP they start the Tour at 980 and reach 1,150 after three games with the first 50 bonus. These illustrations omit packs, optional rewards, head starts and retries. Verify in actual routes. At 30 XP a starter is still below level 9 in Paris. Examine that gap before adding more rewards.

**Acceptance report**

1. Run complete Rookie routes through the real career engine using Wave 2 powers and chemistry. The older chapter balance scripts and `tools/rookiegrowthcheck.js` alone do not model the Tour. Measure story-only, scouting, low-win, mixed and strong runs. Report counts, seeds, median and spread of XP and matches to 3, 7, 9 and 10 by position, including keeper, late signing and captain. Include runs with and without album head starts.
2. Compare paired seeds with sides swapped, adaptation on and off, power users and original moves, deliberate passing, brawling and defense. Report derby outcomes, boss retries, optional stars, saves, chemistry triggers and misses against pacing targets. Show the tactic can be beaten by its stated weakness. Keep a playable beginner route and note where human playtesting is still needed.
3. Exercise all five Tour stops, old cleared and unfinished Paris saves, reloads, quitting, loss, help, final retry, restored backups and double taps. Verify no repeated XP bonuses, chemistry, trophies or rivalry records. Run `node tools/chaptercheck.js`, the [shared checks](start-wave-3.md#shared-instructions-for-both-leads), existing chemistry and Passport checks and new targeted tests.
4. Give 3B stable career, attempt, player and reward IDs, actual before/after ranks and ratings, match or non-match origin, challenge route, Tour progress and rich and sparse synthetic histories. Add no fake historical moments. Show the owner how to reproduce each [3A playtest](start-wave-3.md#session-1--gameplay). Stop after 3A for feedback.

## What was built

Integrated on 25 December 2026. Details: [interface and facts for 3B](wave-3a-interface.md), [rival plans](rival-plans.md), [the Legend Tour](legend-tour.md), [Buenos Aires](buenos-aires.md), [Paris](paris.md). To try it: [the 3A preview](start-wave-3.md#session-1--gameplay).

- **Rival.** Six plans, one at a time, shown before the lineup with what they saw, what they will do and the way through. The plan is kept in the save for that fixture.
- **Cities.** A coached try at Capt. Salsa after two losses, spacing and evasion lessons in Buenos Aires, and saves and clean tackles as flair in Paris. Rookie careers only.
- **Tour.** Five matches after Paris. The first four move on won or lost, the final has to be won. Stop 2 gives a training pack, stops 3 to 5 give 50, 60 and 80 XP, each once.
- **Emblem.** Winning the Tour unlocks a shirt emblem in MY CREW.

Differences from the brief: `deep` keeps their last man home only while they attack, and the wall at Return to Rio makes that stop easier than no wall at all.

## Measured pacing

`node tools/pacing.js routes 12`, seeds 1 to 12, step 1/60: 144 whole careers and 4,814 matches. Every career finished the Tour. Median (10th to 90th percentile), no head start.

| Route | XP at the Paris finale: captain | keeper | outfield | Level 9, career match | Level 10, career match | Finale, career match |
| --- | --- | --- | --- | --- | --- | --- |
| Story | 1268 (1136–1314) | 1151 (1095–1209) | 1105 (1028–1225) | 19 / 20 / 21 | 23 / 25 / 26 | 26 (24–28) |
| Scouting | 1429 (1295–1469) | 1301 (1205–1417) | 1272 (1148–1398) | 19 / 20 / 20 | 23 / 24 / 25 | 29 (28–32) |
| Low win | 1187 (1121–1232) | 1185 (1136–1239) | 1102 (998–1166) | 21 / 20 / 24 | 26 / 26 / 29 | 28 (27–30) |
| Mixed | 1183 (1124–1228) | 1153 (1053–1239) | 1104 (1014–1171) | 20 / 20 / 21 | 24 / 25 / 27 | 26 (25–29) |
| Strong | 1286 (1241–1319) | 1144 (1112–1208) | 1162 (1078–1250) | 17 / 19 / 19 | 20 / 23 / 23 | 24 (24–26) |
| Late signing | 1304 (1245–1419) | 1234 (1161–1249) | 1121 (1069–1179) | 19 / 20 / 22 | 23 / 25 / 27 | 27 (26–29) |

The three numbers for a level are captain, keeper and outfield. Level 3 comes at match 2 to 3 and level 7 at 11 to 14. The late signing starts at 567 XP around match 17, has 1,019 at the finale and reaches level 10 two matches after it. The 40 XP head start brings every level about one to two matches forward.

**This misses the target on the fast side.** On the story route everybody is level 9 about six matches before the finale, and 77% are level 10 by then. The target was level 9 around the finale and level 10 three to five matches later. A match gives about 45 XP, not 30 to 40, and retries add about 130. The Tour's bonuses therefore change nothing for most starters. They still matter to a late signing.

No reward or threshold was changed. A higher threshold would take levels away from careers that already have them. From the medians above, 1,100 XP for level 9 and 1,300 for level 10 would put a story starter at level 9 around the finale and at level 10 on Tour stop 1 (captain), 3 (keeper) or 4 (outfield). It would have to apply to new careers only. **Decided on 2026-12-26: the owner keeps the levels as they are** (880 XP for level 9, 1,080 for level 10), for every career.

## Measured difficulty

- **Cities**, 24 seeds for each of seven styles, first try won, before → after: easy 38 → 38%, normal 68 → 69, strong 86 → 90, passing 49 → 52, combining 65 → 70, brawling 73 → 75, defending 59 → 64. Before, 7 of 168 careers were still stuck at Capt. Salsa after ten tries. After, none. The most tries needed went from ten to four.
- **Coached try** at Capt. Salsa: won 94 to 100% of the time. It is close to a sure win.
- **Tour**, 102 matches a cell on the merged game (`node tools/pacing.js stops 100`):

| Stop | easy | normal | strong |
| --- | --- | --- | --- |
| Return to Rio | 26% | 73% | 86% |
| Street Kings | 34% | 66% | 84% |
| Paris Encore | 25% | 51% | 79% |
| Rival's Revenge | 26% | 52% | 81% |
| The Legend Final | 12% | 37% | 71% |
| The final, helped after two losses | 46% | 75% | 94% |
- **Plans on and off, new moves and original ones.** `node tools/derbybalance.js 16`: 240 careers, seeds 1 to 16 for each of five styles, the same seeds in every column.

| All styles | Plans on | Plans off | Plans on, newest moves equipped |
| --- | --- | --- | --- |
| Derbies won, 320 each | 48% | 49% | 43% |
| Those against a plan | 44% of 93 | none | 40% of 83 |
| Tries at Salsa / Moo / Pigeon / Tour final | 1.8 / 1.8 / 1.7 / 2.8 | 1.8 / 1.8 / 1.6 / 2.7 | 1.8 / 1.7 / 1.8 / 2.4 |
| Every match won | 62% | 63% | 59% |
| Goals, saves, duos fired in a match | 1.58, 3.39, 1.69 | 1.58, 3.40, 1.68 | 1.45, 3.39, 1.69 |
| Stars: Buenos Aires / Paris / Tour | 14.7 / 16.0 / 8.3 | 14.6 / 16.0 / 8.2 | 14.2 / 14.4 / 7.3 |

  One standard error on the derby numbers is about 3 points, and about 6 for one style. Brawlers lose the most to a plan: 64% of derbies without, 53% with. In the computer's hands the newer special moves lead to half as many goals as the originals. It may simply use them badly, so that needs a person.
- **How often a plan appears.** In 18, 15 and 17 of 80 careers at the three story derbies, and 43 of 80 on the Tour. Most of the time the evidence is mixed and the rival plays as usual.
- **Does the way through work?** With the plan on, the player who answers it usually does better than the one who keeps the habit, most clearly for `receiver` and `lane`. `press` and `distance` are close to a tie, and `move` could not be modelled. Tables: [rival plans](rival-plans.md).

## Needs a person

The computer cannot tell whether a child notices these things:

- the plan at work on the pitch, above all `distance` and `lane`;
- the wrong-footed moments at Return to Rio and Street Kings;
- the bursts and tips in Buenos Aires, and how Big Moo and the Paris rush feel;
- the Tour final for a weaker player, before and after the help;
- whether the coached try at Capt. Salsa feels like a win of one's own.

## Checks

All 71 `tools/*check.js` pass on the merged game, and `node tools/smoke.js 6`. `roomcheck` counts snapshots a second and failed once while simulations had the processor; alone it passes. New: `tacticcheck`, `tacticroadcheck`, `citycheck`, `tourcheck`, `tourviewcheck`, `tourroadcheck`. Offline loading was tried in Chrome with an empty profile: with the server stopped the game opens from its copy, and a Tour match starts.
