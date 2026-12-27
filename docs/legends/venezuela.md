# Venezuela · Falta una

[World Tour](world-tour.md) · [Start the preview](start-venezuela.md) · [Chapter interface](chapter-interface.md)

**“I have two of you. I'll trade you for a keeper.”** A kid at the fence in Caracas is swapping football stickers. Your captain has made it into the local album. Your rival is already on the cover.

The route is a foldout sheet of **barajitas**. Pick two of three regional stops. Your rival learns the third team's trick and brings it back to Caracas. The last empty space is a wide sticker with the whole crew in front of Salto Ángel. In the final scene the kid asks for your captain's autograph, flips the sheet over, then asks for the keeper's too.

## Five places, eight events

```text
                  CARACAS · La repetida
                            |
            Choose two in either order
       /                    |                  \
   MÉRIDA             LAKE MARACAIBO       EL YAQUE
    Lift                  Storm              Wind
       \                    |                  /
            Your rival takes the third
                            |
          CARACAS · The photo · The derby
                            |
         CANAIMA · The invitation · The final
```

Seven matches on a clean run. Play the unvisited stop later for all eight stickers and 24 stars. Every event offers a win star and two optional goals, earned independently across attempts. Finish the opening and two regional matches to advance, even after a loss. The poster invites everyone who turned up. Only the final requires a win. Replays can fill missing stars. No grinding to see the next location.

| Event and stable ID | What changes on the pitch | Two extra stars |
| --- | --- | --- |
| Caracas · **La repetida** · `patio` | On a sunset court under the cable cars, two defenders chase the ball carrier. A pass to the free player breaks the press. Teach the move with one arrow and a shouted “¡Pásala!” | Score from an assist · Score with two players |
| Mérida · **Última cabina** · `cabina` | The opposition squeezes into the middle. The outside lane lights up as a cable car climbs. Attack wide and cross back in. | Score from a cross-field pass · Get a defender assist |
| Lake Maracaibo · **Relámpago** · `rayo` | A storm rolls across the horizon. Three amber marks count down to a brief double press. Pass before it arrives and the chasers leave a gap. | Keep possession through a press · Score within five seconds of beating one |
| El Yaque, Margarita · **A favor del viento** · `viento` | Kites show which wing the locals are about to overload. Switch to the other side. The wind is a tell. Ball physics stay familiar. | Switch wings before a goal · Chip one in: tap shoot |
| Caracas · **¡Una foto!** · `foto` | Saint Selfie has booked 90 seconds on a lit rooftop. His camera frames the lane he is lining up for his signature shot. Block it or make him rush. | Save or block 3 of his specials · Score in the final 15 seconds |
| Caracas · **La que falta** · `derbi` | Your actual rival turns over the missing sticker. It shows the town where they trained. They use its tactic and announce the counter before kickoff. | Beat that tactic 3 times · Keep a clean sheet |
| Canaima · **Pase de entrada** · `pase` | A fictional riverside exhibition at dusk. The hosts mark the last scorer. Let that player draw the marker and set up someone else. | Assist with the previous scorer · Have the keeper make 4 saves |
| Canaima · **La Cascada** · `salto` | A dawn final with Salto Ángel and the tepuis in the distance. Break the hosts' passing sequence or punish the empty lane. | Interrupt a full sequence before the shot · Score after all three outfielders touch the ball in one possession |

**Example.** You play Mérida and El Yaque. On returning to Caracas, the sticker stuck to your rival's bag shows a bolt. “You should've come to the lake. We learned to run in pairs.” Three amber marks appear. Pass out of the double press for a one-on-one. Score it and the kid puts the bolt sticker upside down.

### The last opponent

**Valeria “La Cascada” Rojas**, an original playmaker, is the person mailing you stickers between stops. The clue is the same handwritten number 8 on every envelope. In Canaima she is wearing it.

1. The hosts link three different outfielders without losing possession. Three blue steps fill beside their badge. Briefly mark the likely next receiver with a ring.
2. On step three, Valeria calls for the return and winds up a fast, low shot. The lane appears before the kick. Intercept, tackle, block or let your keeper save it. No automatic goal.
3. Win possession and the steps empty. Their wide runner is still forward. Counter down that side. On a coached retry slow the buildup and hold the ring longer. Make the first encounter readable before tuning difficulty.
4. The winning sticker uses the actual four at kickoff, with their kits and captain. On the back print the score and the decisive scorer if known. For penalties show the shootout score. A blank statistic is better than an invented hero.

## What makes it personal

- **Venezuela home.** Los Turpiales get a homecoming. “¡Épa! You went all the way to Paris and still owe me a ball.” Let a familiar neighbor recognize the captain. The Colombian rival comes as the visiting crew.
- **Colombia home.** La Cuadra arrives to find a Venezuelan rival everyone knows. Your victory photo has one suspiciously empty corner of the stands.
- **Other or custom origins.** Keep the real rival, e.g. Barcelona vs Madrid. The hosts lend them a court. Use the saved captain and current lineup, including any star you passed up only if still on that team. Reuse Maru Turpial and Nico Trueno where the existing career calls for them. No replacement rival, clone or home stat boost.
- **One event, one page.** Show a locally drawn sticker, earned stars and a truthful one-line memory after each match. Keep the travel sheet separate from the lifetime player Album. Put a single Venezuela stamp and the trophy in the Passport on completion. Proposed rewards are a vinotinto kit trim for winning and a foil team sticker at 24 stars. Test cosmetics before adding any permanent roster unlock.
- **Sound and motion.** A passing cable car, a kite line going taut, a low rumble and the waterfall reveal each get a quiet moment. Show the court unobstructed during play. No full-screen lightning flashes, hidden ball, audio-only timing or camera shake needed. Build the grounds as original illustrations. Canaima's pitch is fictional, with the landscape in the distance. No construction on a tepui or at the waterfall.

## Rules to pin before implementation

- Use a dedicated chapter ID such as `ven`, distinct from the origin `venezuela` and Wave 3A's `tour`. Recheck the registry before pinning. Store the two completed regional IDs in order and freeze the rival's route on the second finish. Unlock the third stop after the derby. Its first visit earns its own sticker and stars without changing the derby. Abandoning a match never commits a choice. No duplicate or stale finish may move the route twice.
- Track story completion separately from collection completion. Show **Champion · 7/8 events played · 16/24 stars** when accurate. Summary, replay and travel must work with an unvisited stop. Replaying a different route in an existing career must not rewrite its history. Offer alternative route presets in the preview.
- Only the first story derby emits a counted rival meeting. Read the actual record from the career. Do not stack a route tactic on Wave 3's automatic rival tactic. Pick one visible, counterable plan. Match rules live on the chapter's match instance. Respect existing XP, retry, replay, achievement and grant rules. No second copy of rival totals or parallel save system.
- Derive normal objectives from `FS.Tally.report`. For possession, switches, shot blocks, press windows or interceptions, capture small chapter-local facts during play. A final score cannot prove these. Define timing in match seconds, exclude stoppages and shootouts, reset on turnovers, and test the boundaries. For the press star, count a pass received by an unmarked teammate outside the trap. Make stars possible even with an ordinary lineup and no active duo.
- Keep an eye on the UI split between a chapter's home venue and each match's actual court. Do not change the existing online venue order. Keep all stops readable on a phone. Show one objective when it becomes relevant and make the rest available on pause.

## Location references

- [Venezuela's Ministry of Tourism on Caracas and Mérida](https://www.mintur.gob.ve/news/9e0bc837-119f-49ab-b82b-1955a0e7d849) informs the two cable-car silhouettes. Use a city skyline in Caracas and a climb through cloud in Mérida.
- [NASA's lightning map](https://science.nasa.gov/svs/a-new-look-at-earths-lightning-4/) inspired the Lake Maracaibo countdown.
- [Venezuela Tuya on El Yaque](https://www.venezuelatuya.com/kitesurf/playaelyaque.htm) inspired the kites and wing changes.
- [UNESCO's Canaima listing](https://whc.unesco.org/en/list/701) and [park landscape description](https://whc.unesco.org/document/218578#page=8) inform the tepuis and Salto Ángel backdrop.

All fixtures, opponents, routes and playable courts here are game proposals.
