# Wave 2 · Switchable Star Powers and the Power Album

[Launch prompt and overall plan](rookie-to-legend.md#start-a-build-session) · [Wave 1 interface](rookie-interface.md) · [Career](career-interface.md) · [Chemistry](chemistry.md) · [Passport](career-passport.md)

**Player promise.** Take Becks into a packed defense. Trade his steerable shot for a curling pass. Bend it around the first defender, watch a teammate volley it home and find that assist on Becks's card. Next match, take Bend It back for free. A favorite starter should still be worth choosing at level 10.

## Decisions for this wave

This brief supersedes the earlier five-independent-moves proposal and individual charge-speed ideas. Build the entire collection for Rookie careers. Preserve Classic behavior and existing modes. Use arcade fantasy with readable warnings, humor and occasional outrageous mastery moments. Keep the pitch, ball, direction of play and defending team's response visible even at the peak of an effect.

| Level | What the player gets | Album entries per named star |
| --- | --- | ---: |
| 1 | Original signature, guaranteed | 1 |
| 3 | First alternative, guaranteed alongside the first trained passive | 1 |
| 5 | Existing evolution choice, tied to its compatible move | 1 |
| 7 | Second alternative, guaranteed alongside the second trained passive | 1 |
| 9 | A personal challenge opens. Show progress and an accessible alternative | 0 |
| 10 | A playable legendary variant after completing either challenge route | 1 |

- **22 × 5 = 110 entries.** There are 66 core moves including the 22 existing signatures, 22 evolution milestones and 22 legendary variants. The 44 new alternatives must change a tactical decision. Count a level-5 choice once regardless of retraining. Discovery, foil finishes and custom powers never inflate the denominator.
- **Equip one.** The player can choose one core move or its unlocked legendary variant for free before a match. A variant replaces its parent for that game. Two trained passive slots, the original innate perk and existing level-10 mastery choice keep their roles. No extra button, extra passive slot, stacked actives, lost ratings or paid unlocks.
- **Evolve safely.** Carry forward the existing level-5 pick on its original signature. Show what the pick affects. Suspend it on incompatible alternatives, restore it on return and keep free retraining. An effect that removes Oscarzilla's dizziness, for example, must never erase Freight Train's recovery. Validate refund, immunity and duration combinations with mastery, chemistry and power-ups.
- **Earn mastery.** Guarantee the three core moves by level. Offer a signature feat and an easier cumulative route for each legendary variant. At level 9 bank success until 10. At level 10 leave the challenge playable until achieved. Keep existing level-10 training even before the feat. No random drop, reset, grind for a second copy or requirement to own the locked move. A failed match can still count a valid feat.
- **Separate collection and use.** Keep discovery, best earned finish and honest memories across local careers. Re-earn gameplay eligibility in each new Rookie run. Preserve eligibility already earned in the same run through benching, re-signing, retraining and reload. Classic keeps its current rules, XP, powers and ratings. Never rewrite an original design or an old share link.

## Power Album and player screens

Add a **Power Album** beside the existing star album, with a total **unlocked / 110**, per-star progress **0–5**, and a separate mastery count. An unseen entry shows a mystery silhouette and a useful clue. On actually seeing a move in a completed career match, reveal its identifying illustration and discovery details. Unlocking also implies discovery. Show a full-color card when earned, and an animated foil with a readable static badge when mastered. Use text and icons as well as color.

**One card tells a story.** Record the first earned city and opponent, first meaningful use, uses and role-specific results such as assists or saves, plus the mastery moment. Show only known facts. Base and alternate foils come from a relevant successful play, the evolution foil from that play with the evolution applied, and the legendary foil from successfully using the earned variant. A foil grants no extra match strength. Retain firsts and prevent duplicated totals on re-import. Keep records bounded. Wave 3 can surface them in the Passport and add celebrations.

**My Crew → player → Powers** shows equipped, owned, available this run, locked, and challenge progress. Show a short effect description, activation, warning, weakness, what beats it, and active evolution. A persistent album card can say “Collected · Reach level 7 this career.” Show current and alternative moves side by side. **Try in Practice** allows testing locked moves on temporary copies. **Equip** validates availability and returns to the same card. Support touch, keyboard, back, small screens and the game's existing language conventions. No practice, preview, abandoned match or repeated result may award discoveries, XP, progress or records.

**Custom Legends and captains.** Give the captain a useful path from the existing basic move to alternatives at 3 and 7, a compatible evolution at 5 and a challenge variant at 10. Offer adapted techniques from earned sources while reserving named signatures, trademark transformations and exclusive legendary forms for their stars. For instance, a custom captain can learn a bending cross with their own color and shout. Becks keeps his steerable Bend It. Keep boss rewards, owned Forge designs, unlock rules and fusion. Allow earned options subject to career eligibility. Respect existing keeper protection, power limits and recovery costs. Keep custom cards outside the 110 count. Explain any choice needing a re-pick on captain succession. Preserve captain XP and earned history. Defer new cross-star fusion recipes, secret duo attacks and extra collectible sets.

## Proposed roster for playtesting

Use the current signature from `js/stars.js` at level 1 and its existing evolution family at 5. Each row proposes the other two core moves, a playable mastery variation of the signature and a feat attainable before that variant is equipped. The six detailed concepts from review guide the first prototypes. Names and tuning are design defaults. Improve a move that duplicates a teammate, lacks counterplay or requires an unavailable input. Document substitutions. No generic stat boost with a new name counts as an alternative.

### Automatic keepers

| Star | Level 3 | Level 7 | Legendary variant | Example challenge |
| --- | --- | --- | --- | --- |
| Black Spider | **Spider Web** catches a low ball dead but has little high reach | **Corner Thread** stretches to the far post, exposing a central rebound | **Web Dome** expands once across the goalmouth, then retracts early | Secure two low shots without a rebound |
| El Loco | **Cat Nap** smothers a shot but delays distribution | **Pinball** banks a clearance off the cage for either side to chase | **Flying Circus** acrobatically launches a high clearance with a longer cooldown | Regain a banked clearance |
| Dibu | **Fake Dive** feints on the first shot and springs back for a rebound, sacrificing initial reach | **Stare Down** waits on the line for a chip, vulnerable to low drives | **Mirror Dance** projects two false dives, with a short real dive | Save a shot and its rebound |

### Defenders

| Star | Level 3 | Level 7 | Legendary variant | Example challenge |
| --- | --- | --- | --- | --- |
| Il Capitano | **Lockdown** guards a passing lane, stationary | **Clean Sweep** angles a tackle toward touch, conceding a loose ball | **Last Rampart** slides through a longer lane but takes time to stand | Win a tackle and complete the next pass |
| Hombre Bala | **Ricochet Rocket** banks once off a marked wall | **Fuse Ball** skids slowly before bursting forward, easy to intercept early | **Corkscrew** doubles the bend but signals the final corner | Score from a bank shot |
| Tarzán | **Gorilla Leap** lands on a marked circle and leaves his old lane | **Jungle Call** projects a long, narrow roar that can be sidestepped | **King of the Jungle** sends out a delayed ground wave opponents can jump | Stop a shot attempt late in a match |
| Oscar Alba | **Drawbridge** grows wide and plants his feet, vulnerable to chips | **Freight Train** lowers his head, then charges straight with a slow stop | **Infernozilla** leaves brief volcanic footsteps during a shorter transformation with longer recovery | Send three different opponents flying in one transformation |
| Juancho | **Haunted Ball** sends a false bounce ahead of a readable real ball | **Boo!** pops up beside a nearby passing lane after a visible shadow marks the spot | **Midnight** briefly haunts the keeper's view with false shot trails, without freezing them | Turn a trick into a teammate's goal |
| Caroloca | **Rewind** returns her alone to a marked recent position, leaving the ball live | **Rush Hour** grants a brief speed burst to a pass receiver, ending on a shot | **Time Tunnel** slows a narrow marked lane briefly for both teams | Recover possession after returning to a marked spot |

### Forwards

| Star | Level 3 | Level 7 | Legendary variant | Example challenge |
| --- | --- | --- | --- | --- |
| O Rei | **Royal Volley** jumps early to meet a cross, exposed on a miss | **Crown Flick** pops the ball over one defender for a teammate | **Solar Bicycle** hangs in the air before a flaming kick, revealing its line | Finish an assisted volley |
| El Diez | **Sneaky Switch** fakes a shot and heels the ball backward | **Street Lawyer** slips the ball past a challenge with a visible risk of a whistle | **Divine Lob** hides a high flick behind a jump, with referee risk | Assist with a backheel |
| La Pulga | **Nutmeg Tunnel** threads one defender but leaves a loose ball beyond | **Stop on a Dime** lets a sliding opponent overshoot, sacrificing momentum | **Firefly Slalom** makes short illuminated cuts, ending at the first shot or pass | Beat two defenders and score in one possession |
| El Bicho | **Meteor Header** drives a high ball down for a dangerous rebound | **Hang Time** waits in the air to redirect a cross, with a slow landing | **Orbital Header** leaps dramatically along a visible flight path | Win an aerial ball and score |
| Dinho | **Invisible Pass** disguises the initial direction with a fake touch, keeping the ball visible | **Backwards Samba** dribbles backward into space but cannot shoot during it | **Carnival of Eyes** projects false passing cues without reversing controls | Assist two different teammates across matches |
| Zizou | **Counterattack** braces for a punch, wasting the stance if ignored | **Shoulder Turn** rolls past a nearby marker but exposes the ball behind | **Bull Ring** calls a visible challenge with a smaller timing advantage and longer reach | Win a fight and create the next shot |
| Kyky | **Afterimage** sends a decoy straight ahead during one cut | **Slingshot** arms a brief burst on the next received pass, expiring if marked out | **Sound Barrier** commits to a spectacular straight sprint with a slow stop | Carry from your own half and score |
| A Rainha | **Samba Circle** draws nearby defenders toward a marked dance step, leaving the exit open | **Offbeat** delays a chip by a beat, giving a defender time to close | **Parade** leaves a moving rhythm trail that opponents can step around | Chip the keeper after a skill move |
| Becks | **Around the Corner** curls a pass around one defender, exposing the receiver | **Backspin** drops a chip short for a runner, vulnerable to a rushing keeper | **Satellite Kick** takes a long visible windup for a deep curling strike | Assist with Around the Corner |
| Josedelu | **Double Volley** sets up his own second touch, open to interception | **Crash the Post** commits to a near-post run for a teammate's delivery | **Thunderclap** strikes a first-time cross with a very narrow timing window | Score first-time from a teammate's pass |
| Magic Juan | **Vanishing Ball** disappears into a hat and emerges on a telegraphed side nearby | **Pick a Card** turns the existing aim input into a choice of passing lanes | **Grand Finale** gambles on tighter timing for a spectacular trick shot, still saveable | Hit both timing windows across three attempts |
| Chipi | **False Delivery** shows three passing paths, only one with a real receiver touch | **Mirror Escape** sends clones wide until her first cut reveals her | **Chipiverse** floods the lane with brief decoys at the cost of a delayed shot | Create a goal with two different illusions across matches |
| Migueldinho | **Chain Lightning** jumps between tightly grouped defenders with a short, capped effect | **Ground Wire** skims along a bright lane opponents can jump or avoid | **Thunderhead 21** builds a giant storm shot more slowly and leaves a rebound if blocked | Score a lightning strike through two defenders |

For an easier parallel route, use attainable cumulative results in that role, such as three saves, three clean recoveries or three shots on target across completed matches. Let the owner see both routes. Credit only attributable actions. Track difficult feats explicitly or replace them with measurable equivalents. Never ask for a teammate, event, win streak or unavailable opponent that can permanently lock out mastery.

## Match rules and balance

1. **One shared team meter.** Keep the existing fill events, rates, full-meter threshold, Skill button and current legal refunds. Selecting or controlling a player cannot speed up or slow down team charge. An unavailable move keeps the meter and normal controls. Show why it cannot fire. Keepers act automatically on their own cooldown against ordinary shots, using no team meter and respecting the existing special-shot exemption.
2. **Give defenders a response.** Telegraph powerful effects by pose, visible lane, landing circle or flight path with enough time to respond. Balance through preparation, duration, recovery, accuracy, positioning, conditions and counterplay. Avoid compulsory goals, unavoidable stun chains and permanent denial of controls. Preserve Classic and existing skill checks. Do not introduce guaranteed finishes. Keep knockbacks, ball ownership, wall rebounds, keeper immunity, whistle resets and simultaneous moves deterministic. Rewind never reverses the clock, score, cards, XP or another player's actions.
3. **Keep the game playable without extra buttons.** Use current movement, pass, shoot and Skill inputs. Give the CPU valid targeting and reasons to choose or delay each option. Apply equivalent level and selection rules to normal rivals. Preserve scripted boss overrides, fixed Oscarzilla and Triple Chipi scouting encounters, and a reachable special-shot option for Becks's scouting mission. Check Paris flair, chapter-specific captain powers, replay visuals, chemistry, counters and the existing keeper curve.
4. **Check incentives.** Compare each alternative with the original at equal level, switching ends and using reproducible seeds. Try packed defenses and fast counters. Track valid opportunities, uses, meter spent by player, turnovers, assists, goals soon after use and keeper saves. Compare easy and normal play. Report sample sizes. Investigate a move chosen over 75% of the time when alternatives are genuinely available. Separate bot results from voluntary player choices. Ask during playtesting whether players switched back to a starter and why. No remote telemetry.

## Build in parallel

Follow [the Git, preflight and verification instructions](rookie-to-legend.md#parallel-work). The lead checks current committed main, worktrees, branches, local instructions and open PRs. Report what's landed before edits. Use one isolated integration worktree. Commit a shared interface and synthetic fixtures before splitting three worker branches from that same commit. Give each worker an exclusive worktree and explicit file ownership. Workers commit focused changes and tests and report back to the lead. Only the lead integrates and lands tested work locally.

| Owner | Assignment |
| --- | --- |
| A · Collection | New pure catalogue and progression modules. Stable IDs, compatibility, personal and custom pools, locks, counters, fallback challenge routes, album merge and tests for all 22 stars. No storage writes or rendering. |
| B · Match | Match effects, CPU logic, keeper triggers, warnings, signatures and match-level tests in `js/stars.js`, `js/powers.js`, new move modules and assigned rendering hooks. Emit deterministic results through the lead's agreed interface. |
| C · Screens | `js/careerprofile.js` and new album, card and comparison views. Equip and preview requests, clue states, keyboard, touch and screenshot checks. Use fixture views until integration. |
| Lead | Save and backup changes, `js/career.js`, growth and evolution compatibility, match plan and result adapters, menu routing, practice sandbox, captain, Forge, fusion, boss integration, shared loaders, script versions, offline cache, end-to-end tests and updated docs. |

**Contract before parallel work.** Use stable star and move IDs, a parent for each variant, unlock rules, activation condition, warning, counter, recovery and compatible evolution IDs. Agree on one derived player view for eligibility, equipped selection and card details. Snapshot the effective move in the Rookie match plan at kickoff. Validate IDs against player, rules and level, using a safe compatible starter for a missing selection. Record attempt, player, move, city, opponent and qualifying outcomes once at match completion. Each worker gets the same example views, match plans and events. Keep the base `FS.STARS` and saved designs immutable.

**Save safety.** Read [the Wave 1 contract](rookie-interface.md). Migrate missing Rookie fields without resetting XP, training, progress or prior powers. Infer level-earned entries and compatible existing evolutions for returning players, including those already at 10. Never fabricate first uses or mastery feats. Preserve unknown or unreadable data safely. Keep a permanent local collection and per-run equipment and challenge state. Include collection data in backups and the restore preview, with safe merge, undo behavior and stale-tab protection. Restoring an older file must not erase newer collection history. Repeated restore, replayed events and duplicate results must not inflate rewards. Preserve Classic, both slots, previous Rookie recovery, creator inventory and imported codes. Test only with synthetic data from `tools/rookiefixture.js` in a fresh profile and isolated local origin.

## Pilot, finish and verify

**First prove the whole loop.** Becks tests pass versus shot, El Loco tests autonomous saves, a custom captain tests adapting earned moves, and Oscar Alba tests defense, charge warnings and incompatible evolutions. Exercise earning, switching, first use, reload, challenge, mastery and restarting a career. Fix problems in this slice, then complete the rest of the roster without a second kickoff. Leave a playable local preview and an explicit test route using synthetic data for the owner.

**Release checks for this wave**

- Validate the exact 22 roster IDs, 66 core choices, 22 evolution entries and 22 playable legendary variants. Require working opponent responses and AI use for every move. Cover locked states and a legal activation, failure and reset for each, including keeper cooldowns and captain substitution. Reject illegal selections even when imported. No placeholders.
- Prove the shared meter is identical before and after changing equipment, previews are isolated, the original works on return, trained ratings are unchanged and the level-5 choice survives switching. Check levels 1, 3, 5, 7, 9 and 10 with the harder and easier routes.
- Demonstrate an old Classic save unchanged beside an upgraded Rookie save, backup round trip, full shelf, denied storage, stale tabs, old links and a fresh Rookie run retaining collection history while eligibility resets. Check re-signing and retraining. No access to a family member's browser data.
- Run [the existing check suites](rookie-to-legend.md#verification) and focused new tests. Include `node tools/NAME.js` for each of `rookiecareercheck`, `rookiecreatorcheck`, `rookiegrowthcheck`, `rookiekeepercheck`, `rookieroadcheck`, `rookierostercheck` and `rookieslotcheck`. Verify offline reload and a versioned script update. Playtest touch and keyboard on narrow and wide layouts with sound off as well as on.
- Report actual results, failed checks, substitutions, remaining risks, local commit and merge status. Give the preview address, instructions to try the four pilots and a short playtest checklist. Stop for the owner's review before Wave 3. No push, publication or deployment.
