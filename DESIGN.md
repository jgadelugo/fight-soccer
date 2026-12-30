# Fight Soccer: brainstorm and design

Written 23 Dec 2026. The comparisons with other games below come from general knowledge of the genre, not from a fresh web search.

## The pitch

Street soccer with no referee to protect you, only one to punish you. Small sides, a cage, and a punch button. Every punch that lands turns into a fight, and every fight costs both teams something: the loser sits out, the winner is one card closer to sitting out too.

The career, Road to Legend, is in: growing players, a collection and a rival who remembers. For the wider plan and what of it is built see [Road to Legend](docs/legends/road-to-legend.md), and for how it is built the [career interface](docs/legends/career-interface.md) and [adding a chapter](docs/legends/chapter-interface.md).

## What makes it its own game

Arcade sports games already have tackles and items. What this one adds is a **price on violence that the player chooses to pay**:

1. Punching is the strongest move in the game. It removes an opponent for 15 seconds.
2. It is also a gamble. You can lose the fight and be the one sitting out.
3. Even winning costs a yellow. Win twice and you are off for 25 seconds.

So the question every few seconds is "is this worth a card?" That is the hook to protect as the game grows.

## Pillars

- **Readable chaos.** Lots happens, but you can always tell why. Big text for every event (ROBO!, SAVE!, BLOCK!).
- **Ten-second fun.** Someone who has never played should score or start a fight inside the first ten seconds.
- **Place matters.** Each street should look, sound and play differently.
- **No dead time.** Cage walls, no throw-ins, fast restarts.

## Games worth borrowing from

| Game type | What to borrow | What to avoid |
| --- | --- | --- |
| Street basketball and street soccer games of the 2000s | Small sides, trick-driven swagger, a meter that pays off in one unstoppable play, venues with personality | Long trick-combo lists that need a tutorial |
| Cartoon arcade soccer with items | Hits are legal, items change a match in a second, charged super shots | Items so strong that skill stops mattering |
| Over-the-top early-2000s arcade soccer | Fouls as a feature, big hit feedback | Fights with no consequence, which get old fast |
| 8-bit and 16-bit brawler-style soccer | Side-on camera where depth is a second axis, knockdowns, special shots | Unreadable crowds of sprites |
| Hockey games | The penalty box: a timed power play is more interesting than a free kick | Long stoppages |

## What is in the first version

- 4-a-side (keeper plus three), 1 player vs CPU or 2 players on one keyboard, optional gamepads
- Move, sprint with stamina, charged shots with a power bar and free aim, passes, player switching
- Jump, slide tackle, volleys and bicycle kicks on an airborne ball
- Punch, fight cutscene (first a mash tug-of-war, now a timing duel with optional punch / block / dodge), sin bin with on-screen timers, yellow and red cards
- Seven power-ups
- Three streets with different ball and footing physics
- Six made-up crews, three CPU levels, extra time and running penalties (or golden goal), full-time stats
- Synthesised music per street, sound effects, crowd
- Live CPU match behind the title screen

## Ideas for next, roughly in order of value

1. **Loco meter.** Passes, steals, headers and fight wins fill a meter. Full meter: the next shot is a guaranteed stunner with its own short cutscene. Gives clean play a reward to weigh against punching.
2. **Tricks.** A trick button on the ball: nutmeg, rainbow flick, wall pass off the cage. Beating a man with a trick stuns him briefly and fills the meter.
3. **The flop.** Dive with nobody near you to fake a foul. If the ref buys it, the nearest opponent gets the yellow. If he does not, you do.
4. **Street hazards.** One per venue: a moto crossing the Rio court, a dog that steals the ball in Buenos Aires, a slippery puddle patch and a passing metro rumble in Paris.
5. **Fight depth.** The timing duel is in, online too. Still to do: stamina and power-ups changing the zone.
6. **Crew stats.** Fast, strong and skilled players, so who you send into a fight matters.
7. **Tournament.** Win on all three streets, then a final on a rooftop.
8. **More streets.** Lagos beach, Tokyo rooftop cage, Naples alley, Brooklyn blacktop.
9. **Real art and voices.** The [hybrid player art](docs/art/approved-hybrid.md) is approved. The [Claude Code handoff](docs/art/claude-code-handoff.md) and [animation plan](docs/art/comic-players.md) outline a playable trial awaiting separate approval. A shouting commentator could follow.
10. **Online play.** Big job; only worth it once local play is clearly fun.

### Star draft, next steps

In: 15 nicknamed stars, one shared pool, player 2 picks first, a team star meter, fireworks, and a cash draft ($100 a team). The dearer stars are meant to be a little better. `tools/starcheck.js` checks that prices are fair: every star should win 40-60% of cash drafts. Not in yet:

- More stars.
- Bans: each side strikes one star before the draft.
- Chemistry: pairs who play better together.

### Legends, next steps

In: a creator, powers made from fixed lists, a forge for typed powers, five bosses, fusing, links, and a Legends draft. Legends stay in their own modes, so balance can be loose there: `tools/powercheck.js` wants every move and effect to win 35-65%. Not in yet:

- A boss that changes every week, the same for everyone.
- Sound made from the power's words, not one sound for all.
- A Legend who grows outside the career: small rewards for matches played with him.
- Road to Legend: Paris, the World Tour and the Legends Cup, pairs who play better together, and a home court that grows.

## Open questions

- Should keepers be punchable? Right now they are safe, because 15 seconds of empty net decides the match. A version where the puncher's own keeper also leaves might work.
- Is 15 seconds the right bin length for a 2:30 match? Shorter makes fights cheap, longer makes one fight decisive.
- Should a red card carry over (a third yellow costs more)?

## Why a browser game

It runs from a double-click on any laptop, so showing it to someone takes no setup. One canvas, plain JavaScript, no libraries. If the idea earns a bigger build, the match rules in `js/game.js` are separate from the drawing and could be ported to an engine.
