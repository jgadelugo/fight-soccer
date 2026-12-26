# Wave 3B · Personalities, celebrations and career memories

[Run guide and shared instructions](start-wave-3.md) · [3A gameplay](wave-3a-gameplay.md) · [Master plan](rookie-to-legend.md)

**Outcome.** Make progress visible without delaying the next match. Named players react in recognizable ways. Owners choose a custom captain's personality and display earned nicknames. A short highlight celebrates a real event, with lasting details in that career's Passport.

Start after 3A is in local main and the owner has playtested it. Read the actual 3A handoff, interfaces, simulation results and feedback. Reconcile them with the plan. Leave gameplay balance and the Tour rewards intact. Preserve Classic behavior. Keep all new personality, title, animation and accessory effects cosmetic.

## Parallel work

Follow [the shared lead instructions](start-wave-3.md#shared-instructions-for-both-leads). The lead agrees on stable player identity, event priority, pose IDs, title ownership, career versus permanent data, display models and test cases before the three workers branch.

| Owner | Responsibilities and boundaries |
| --- | --- |
| A · Character | New authored personality and reaction data, reusable pose and entrance art, captain picker and previews. Own the agreed creator component and reactions tests. Return display cues without touching the result layout. |
| B · Presentation | `js/careercards.js`, `js/careerview.js`, training feedback, rank frames, static alternatives and celebration layout. Own visual fixtures, touch and keyboard checks. Render A's cues and C's titles through the pinned interface. |
| C · Legacy | `js/careerhistory.js`, `js/careerstory.js`, Passport views, title catalogue, attribution, eligibility and reward deduplication. Own history, title selection, tests and memory details. |
| Lead | Shared creator routing, results, `js/road.js`, player profiles, gameplay presentation hooks, awards, save and backup integration. Coordinate overlap with `js/careerkeepsake.js`, power news and chemistry. Integrate, verify, capture and report. |

## Personalities

Give all 22 named stars a distinct voice, signature pose or gesture and a small set of authored lines, using four to six reusable animation styles. Keep a player's original name and star identity. A short family-friendly reaction should make sense for the actual play. Let a passed-over recruit react when they truly decide a derby. Rotate lines and avoid repeated taunts. Cover joining, scoring, saves, defensive stops, a decisive assist, facing a former teammate, promotions, championships and legendary unlocks. Give keepers, defenders and playmakers equal chances to appear. No morale meter, bench penalty, extra XP or modifier.

| Star | Trigger | Reaction example |
| --- | --- | --- |
| Becks | His curling pass assists the scorer | Points to the runner. “I knew you'd be there!” |
| El Loco | His crew recovers Pinball | Taps the cage. “Good pass, wall!” |
| Chipi | Triple Chipi scores | Decoys bow. “Which one of us scored?” |
| Oscar Alba | A successful giant play | Sheepish wave. “Sorry! I forget how big I get.” |
| Tarzán | Stops an attack | Guards the crew. “Nobody touches my crew!” |
| Magic Juan | Completes his timing trick | Tips his hat. “A magician never explains.” |

For a **custom Legend**, offer six free personalities during creation and later editing. The Showman plays to the crowd, the Joker gets a laugh, the Warrior pumps a fist, the Ice Man nods, the Captain credits teammates and the Hothead vents playfully. Preview the pose and a sample line. Let the player skip, change later and select their captain celebration. Preserve signed and imported designs, including a full shelf. Old designs default to a neutral reaction until chosen. Never force a personality onto a saved design or modify the shared ratings budget. Keep old share links readable and avoid transferring local achievements through a link.

## Show progress without interrupting play

Ranks already come from `FS.CareerRules.rank`. Use that one source on the card, profile, result and training views. Show level, name and an icon so color alone is never required. Keep collection rarity and rank as separate labels. Honor existing traits, actual rating caps, keeper values, pending choices and retraining.

| Level | Rank | Proposed card treatment |
| --- | --- | --- |
| 1–2 | Rookie | Street-print card, green trim |
| 3–4 | Prospect | Blue metallic edge |
| 5–6 | Rising Star | Purple reflection |
| 7–8 | Superstar | Animated gold accents |
| 9 | Elite | Red energy frame |
| 10 | Legend | Holographic frame and crown |

- Show true gains per participant, including automatic growth and capped gains. Show pending training separately until confirmed. Never announce a reset or re-pick as a new achievement.
- Feature **one** skippable highlight within the current full-time view. Prioritize the championship result on a final. Otherwise prefer a newly earned legendary move, then a promotion, a first power success or another standout contribution. Use deterministic ties. Summarize remaining news without masking the score, XP, injuries, buttons or earned rewards. Keep all qualifying memories accessible. No extra mandatory page.
- Level 10 earns the rank even if a challenge remains. Celebrate the legendary special once when both conditions hold, including a feat banked at 9. Attribute the easier path to the real actions completed. First successful use and the Wave 2 foil are distinct from unlocking the move.
- Target about one second for a celebration, with Continue responsive from the first frame. Deliver richly animated rank borders, earned goal celebrations, entrance poses, personal power accents and accessories, including the Tour reward from 3A. Respect existing presentation settings and offer a static reduced-motion path with no extra shake or flashes. Keep sound optional, avoid hiding the ball or counter warnings, and leave hitboxes, timing, RNG, AI and replays unchanged. Ensure short and long player names fit narrow touch and keyboard layouts.
- If a training pack awards a rank or a legendary move, show it where the player trains. No fake match, score or opponent.

## Earnable nicknames

Give each player a collection of earned titles, a free **Equip** choice and **None**. Show one selected title beneath the name on introductions, player card and Passport. Keep the player's name. Let players see progress and the unlock condition. The following are starting thresholds to validate for reachability, particularly long careers. Do not replace existing badges.

| Title | Proposed condition |
| --- | --- |
| The Goal Machine | 50 goals |
| The Street King | 25 fights won |
| The Untouchable | 20 clean sheets as keeper |
| The Acrobat | 15 bicycle-kick goals |
| The Rival Slayer | Take part in five rivalry wins |
| The Maestro | 100 assists |
| The Myth | Master every personal power on that player's collection page |
| The Immortal | Take part in winning all three city championships and the Legend Tour |

**Ownership default.** Earn each title from verified achievements for that player. Keep earned titles in the local collection across careers, selectable separately in each run. Evaluate thresholds within a career by default. Never sum imported saves or combine two players' histories. Use stable roster IDs and an identity local to each custom design. A replacement captain inherits the career slot's gameplay development, not another person's accomplishments. No matching by display name. Preserve prior title unlocks on retraining, benching or restarting. Keep titles separate from power ownership and the 110 entries. Show only attainable conditions, including an equivalent personal mastery rule for custom captains.

Count only attributable events. Check what `js/tally.js` and stored match facts truly distinguish. A volley is insufficient proof of a bicycle kick. Add bounded counters for missing facts going forward and clearly indicate when tracking starts. Use existing reliable aggregates where the subject is known. Never invent a date, event, participant or achievement for an old save. Keep the thresholds visible and test every title right below, at and above the threshold using fixtures.

## Passport integration

Reuse the [Passport history and match tickets](career-passport.md) and [Wave 2 powers interface](powers-interface.md). The current run's power state, chapter result, chemistry and saved history supply the facts. The cross-career Power Album can show lifetime collection status. It is never evidence that this player achieved a feat in this run.

1. Record genuine first power successes, promotions, legendary unlocks, title earnings, Tour results and first championships. Surface important rivalry wins, exceptional comebacks, best partnership and longest service from the existing records when supported. Preserve old memories and unknown fields. Link to a real ticket when available.
2. Process events once per committed attempt or grant. Key unique awards by player and milestone. Keep legitimate repeatable match histories. A restored backup, repeated result, slot change, app restart, captain replacement or re-signing cannot issue a duplicate. Bound new data and verify backup size.
3. Retain selection and ownership in backups, restore previews and recovery. Preserve cumulative collection semantics while keeping per-run memories isolated. Handle unavailable, unknown and removed titles gracefully. Practice and preview are read-only. Leave any real family save untouched.

## Acceptance and review

- Create fixtures for every rank transition, a promotion with multiple players, Tour championship plus chemistry and foil, level 10 without a feat, banked challenge, later easy-route success, loss, replay, abandoned game and training-only upgrade. Check overlap and single highlight priority. Replay and restore the same results.
- Demonstrate all 22 characters and six captain personalities. Verify all eight title unlocks, hiding and equipping, identical names, transfers, keeper history, old share links and a fresh career. Compare seeded matches with cosmetics on and off for identical gameplay.
- Run the [shared checks](start-wave-3.md#shared-instructions-for-both-leads), 3A regression checks, `node tools/passportcheck.js`, `node tools/passportroadcheck.js`, `node tools/passportviewcheck.js`, `node tools/legacyviewcheck.js`, creator and new title tests. Verify keyboard, touch, narrow layouts, sound off, static presentation, offline restart and old backup recovery.
- Capture representative screenshots of the personality picker, earned title, card progression, busy result and Passport on desktop and narrow touch layouts. Supply the owner with a working synthetic preview, route to each scenario, actual results and gaps. Stop before Wave 4.

## What was built

Integrated on 26 December 2026, on 3A as it was. No playtest notes on 3A existed. Details: [interface](wave-3b-interface.md). To try it: [the 3B preview](start-wave-3.md#session-2--presentation).

- **Characters.** All 22 stars have their own sign, celebration and lines, chosen without dice. In a match: four of yours introduced during the first countdown, a short bubble now and then, never over the ball or your own player.
- **Your captain.** Six personalities and None, with a goal celebration of your choice, on the fourth step of the creator and under STYLE on the captain's card. An old captain starts at None.
- **Cards.** Six frames from Rookie to Legend, each with its own name and icon as well as its color. The number and the rank come from the save.
- **Full time.** One highlight at a time, the biggest first: championship, legendary move, rank, first success, nickname, best player. The others are listed, and one tap skips it.
- **Nicknames.** The eight proposed ones at the proposed thresholds, free to wear or not, and kept on the device across careers.
- **Passport.** Ranks, moves, first successes and nicknames stand with the match they came from. New records for best partnership and rivalry wins.

Choices made here:

- The Myth needs all five entries of a star's page, the level 5 upgrade among them. A captain needs a move from each of the four levels, because that is all he has.
- Buttons at full time wait 0.6 seconds, as before, so that a button still held from the match does not skip the result.
- Old careers get what their numbers prove, in silence. What was never counted, such as bicycle kicks, starts now, and the screen says so.

## What was checked

- Six seeded matches with characters on and off: same score, same events, same number of dice.
- All eight nicknames right below, at and above the threshold. Same names, transfers, returning captains, restarted careers and repeated results.
- Backup, restore, undo and a backup from before 3B: a nickname is never lost by any of them. A full device still shows the result and says it was not saved.
- Weight: a career with everything won takes about 40,000 characters, 71,000 with every list full. The book of nicknames takes 6,000, and 76,000 with 200 captains of your own. A backup may have 900,000.
- Offline, in a real browser with the server gone: the game opens, a nickname can be put on, and it is still there after another restart.
- Looked at in a real browser at desktop size, at 740 × 360 and with reduced motion.

- The whole project: 77 check programs on the final code. 75 passed in one run. `roomcheck` measured too few snapshots a second while eight programs ran side by side, and passed alone. `itemcheck` fails now and then on "a fireball sends him flying": 4 of 60 runs on `main` before 3B, 1 of 60 after it.

How often the computer earns them, over six seeds: The Goal Machine around match 60 to 100, The Street King by the Tour if you fight a lot, The Untouchable near match 135, The Maestro at 150 to 200, The Immortal at the end of the Tour. **The Acrobat is out of its reach:** 0 to 4 of 15 bicycle kicks in 135 matches. A child who tries for them may do better. Only a playtest can tell.
