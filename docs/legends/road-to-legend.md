# Road to Legend

Design notebook · 25 December 2026 · [MVP handoff](mvp-handoff.md) · [Start a build session](start-mvp.md)

**Playing friends.** [Bring Your Crew](bring-your-crew.md) proposes sharing your starting four for a friendly against a friend's career lineup, with a return challenge and a later live option.

**The pitch.** Pick where you're from. Win a place on a street team. Open a pack, keep one player and watch your biggest rival sign one of the others. Build a team that can beat them, then take it around the world. Years later, the card you treasure might still be the keeper who saved your first derby.

The owner wants to explore player levels and ranks, mystery packs, recruiting stars, earning a created player and a personal rivalry based on where you come from. The rest of this notebook records proposals, including alternatives and rough tuning. The first build was the [first chapter](mvp-handoff.md); the next section says what is in the game now.

## What is built

| Update | In the game |
| --- | --- |
| 1.0 | Rio: five matches, four origins, packs, a captain of your own, the boss |
| 1.1 | An older tab can't overwrite newer progress, a backup always has the newest progress, a restore says all it replaces. You choose who makes room. Shorter full time. Cards you can enlarge |
| 1.2 | Ten levels with choices: training, traits at 3 and 7, a special move evolution at 5, a mastery at 10. XP for playing, winning and what you did, for every position, win or lose. Cards with a back |
| 1.3 | An album of all the stars with rarity and clues, Scout Packs with a theme to pick, Victory, Training, Rivalry, Boss and Champion Packs, scouting missions, a bench of six |
| 1.4 | A rival with a memory: record, heat, moments, banter, levels and signings of their own, and three kinds of challenge. Fourteen homes in seven rivalries, or a home and rival of your own |
| 2.0 | [Buenos Aires](buenos-aires.md): eight events, stars to earn, a talent scout, a cup and Big Moo |
| 2.1 | One career across both chapters. Every match says what it did for your crew, your rivalry and your prizes. Packs and training from the chapter's own map. Finished chapters show the stars still to get and can be played again. The Legends screen opens on your career |
| 2.2 | [Team chemistry](chemistry.md): a bond for every pair that plays together, four tiers, four signature duos and one for show, for your rival as well |
| 2.3 | [The Career Passport](career-passport.md): your whole journey with city stamps, a story, a trophy room and everybody who ever played for you. Players keep their memories after they leave, the rivalry has a timeline, and full time celebrates a milestone now and then |

Where the build differs from the ideas below:

- **Rarity has five steps:** Common, Rising, Star, Elite, Legend. Which star is which is a list in `js/collection.js`.
- **No second copies.** A pack only offers stars who can still join. Once nobody is left it becomes training.
- **A favorite can always be had.** Each star has a scouting mission, which gets easier after three tries. A star your rival took can be won from them. Your rival never signs the star you are scouting.
- **The album is for life, the crew is for one career.** Starting over keeps the album, your Legends, your powers and boss rewards.
- **Origins are identity only.** No crew is stronger than another.

Not built: street reputation, special editions, the home court, seasons and New Game+, and chapters 3 to 5.

## Where the career belongs

Keep **Legends** as the home of player creation and long-term play. **Road to Legend** is the campaign, with opponents, chapters and a final. The career is the team, collection, player growth and relationships you keep after the credits. Beating the final should never erase your squad.

| Door | What you do there |
| --- | --- |
| Road to Legend | Continue the next fixture, see your rival and travel the map |
| My Team | Pick a keeper and three outfield players, train them and explore chemistry |
| My Collection | Browse player cards, missing silhouettes, unlock clues and career memories |
| Open Packs | Reveal earned rewards and choose who signs |
| Create a Legend | Make or edit a player, try them in practice and share a link |
| Power Forge | Invent, keep and fuse powers |
| Boss Challenges | Replay the ladder and take on special rules |

These can be sections within Legends. The first version only needs one new entry. Keep quick play, local and online matches, family rooms, practice and regular drafts immediately playable with their existing rosters. Nobody should have to finish a campaign to pick Migueldinho with family.

A separate career entry becomes useful if the game later supports managing a club across seasons without a custom Legend. For now the creator, boss ladder and powers all belong in the same journey. Keep the free creator available from the start and let players **earn the right to captain their career team** with a custom Legend.

## Pick your roots, meet your rival

Choose a **city** or a **country**. Show the opponent before confirmation. City rivals meet in a derby. Country rivals meet in an international grudge match. Every pairing works in both directions.

| Your choice | Rival | Story idea |
| --- | --- | --- |
| Barcelona | Madrid | Two street captains argue over who deserves the last invitation to a showcase |
| Madrid | Barcelona | The other captain left you out of a pickup game. Now you pick the teams |
| Brazil | Argentina | After a cage match in Rio, both captains promise a return game in Buenos Aires |
| Argentina | Brazil | You go to Rio as the visitors. The rematch back home is personal |

Later pairings could include Milan and Turin, Lisbon and Porto, or Mexico and the USA. Offer a custom hometown and a player-picked rival for places outside the list. Origin, pitch and captain are separate choices. A player from Barcelona can enter a tournament in Rio. Use original street crews, colors, banners and chants. Give individuals their own personalities, with no national stat bonuses or stereotypes.

**Make the rival remember.** Give them a name, face, hometown, signature power, lineup and a record against you. Show these on a head-to-head card. Their first loss should produce different dialogue from their first win. A draw or a penalty shootout could become a recurring joke. Over time they can recruit, level up, learn counters to favorite tactics, surprise you with a new power or gatecrash a tournament. Bring them back in the final.

### The moment that should sell the game

1. Pick Barcelona. A Madrid captain challenges you in Rio. You lose 2–1.
2. Your first pack reveals Chipi, Oscar Alba and Magic Juan. You sign Chipi.
3. A little headline appears. **Madrid signs Oscar Alba.**
4. In the rematch you see Oscar on the other side. “Still think you picked the right card?”
5. Chipi scores the winner. Her card now has a memory on the back. *First derby winner, Rio, 2–1.*

Make that choice real on the pitch. Show which player went to the rival and why they're dangerous. A passed-over card can return through a later recruitment challenge. A single choice shouldn't lock a favorite away forever.

## The campaign map

Aim for a first reward in minutes and career captain creation around the first 10–15 minutes. Start with five fixtures. If that works, expand toward 20–30 matches across the existing cities before adding new locations.

| Chapter | Matches and story beats | Reward ideas |
| --- | --- | --- |
| 1 · The Neighborhood, Rio | Start with local players, choose a captain, meet your rival, play pickup, open your first pack, sign a star, face Capt. Salsa | Your own career captain, Salsa's power and eyepatch |
| 2 · No Rules, Buenos Aires | Survive an aggressive crew, score while a teammate is in the sin bin, win a neighborhood tournament, beat Big Moo in Block & Dodge | Advanced training and fighting abilities |
| 3 · [Under the Lights](paris.md), Paris | Score a trick goal, beat speedsters, play a Chicken Ball championship against Lady Pigeon | A guided first fusion or a special fusion recipe |
| 4 · [World Tour](world-tour.md) | Start with [Venezuela](venezuela.md), travel between courts, face Saint Selfie in 90 seconds and meet local crews | Destination stamps, team stickers, future rare recruits |
| 5 · Legends Cup | Knockout tournament, King Ribbit with no items, then a final showdown | Championship cards, harder tournaments and secret players |

The proposed [Venezuela preview](start-venezuela.md) can run separately from Wave 3's optional [Legend Tour](wave-3a-gameplay.md#the-legend-tour), which revisits earlier streets after Paris.

Possible new courts include Tokyo rooftops, Barcelona plazas, Brooklyn blacktops, Lagos beaches, Mexico City neighborhoods and Miami beach courts. Give each its own footing, walls, hazards or match rules.

Two endings worth testing are a final against the rival you've known since match one, and a secret mirror match against a twisted version of your favorite lineup and custom power. The mirror match could be a post-credits surprise so the rival gets the emotional finale.

## Cards worth keeping

The front shows a portrait, rarity, position, rating, name, special, level and XP bar. Flip it for ratings, perk, recruitment story, big moments and mastery progress. For example, an illustrative gold Oscar Alba card could show DEF, overall 91, speed 93, shooting 78, passing 90, skill 86, strength 90 and **Oscarzilla**. The overall is a mockup value. Keep the actual ratings grounded in the roster.

**Opening a pack.** Tap to shake, see light through the seams, then a hint of origin, position and silhouette. Let the player skip or reduce the animation. Try a reveal unique to each star.

| Star | Reveal |
| --- | --- |
| Oscar Alba | Oscarzilla bursts through the card |
| Chipi | Three cards appear. Which Chipi is real? |
| Migueldinho | A lightning strike splits the wrapper |
| Magic Juan | A hand pulls his card out of a top hat |
| Caroloca | Everything else slows to a crawl |
| Kenta | The Labrador runs off with the pack, then brings it back |

Kenta can be the mascot for a reward without taking a player slot. For a larger collection, try white Common neighborhood players, green Uncommon prospects, blue Rare stars, purple Epic specialists, gold Legendary superstars and red Mythic secrets or bosses. Start with fewer tiers for 22 stars. Label rarity in text as well as color. Even a common starter should be viable in the final once trained.

| Pack | Earned by | Reward concept |
| --- | --- | --- |
| Street | Finishing matches | Players, training or cosmetics |
| Victory | Three wins | A new player while any remain |
| City | Clearing a neighborhood | Local recruits |
| Scout | A challenge | Reveal three, sign one, rival takes one |
| Boss | Beating a boss | Exclusive accessories, powers or cards |
| Champions | Winning a tournament | Guaranteed high-rarity reward |
| Family | A special family challenge | Family characters or alternate versions |

Keep packs earned in play. Protect against duplicates, guarantee regular new players and set a visible maximum wait for a high-rarity reward if weighted packs arrive. Show what a pack can contain. Turn eventual duplicates into mastery or cosmetic progress. Never require a second copy to reach full potential. Give every favorite a deliberate route as well as a lucky one.

### Scout players by doing something memorable

- **Oscar Alba** — survive Oscarzilla and win.
- **Migueldinho** — hit three green shots in one game.
- **Magic Juan** — beat him in a penalty shootout.
- **Chipi** — stop Triple Chipi and win.
- **Kenta** — complete a fetch challenge for a mascot reward.
- **Tía Chancla** — win without getting hit by a slipper.

A defeated team might offer a signing. A fighter might demand a duel. A technical star might want to see a bicycle kick. Show the condition on the missing card so players know what to try next.

## Grow the players you love

Three kinds of progress can serve different purposes. **Level** rewards time on the pitch with training choices. **Mastery** rewards using a player's particular talents and unlocks special variants and cosmetics. **Team reputation** opens cities, tournaments, packs and features. Introduce them gradually.

A possible ten-level path for Chipi follows.

| Level | Reward |
| --- | --- |
| 1 | Triple Chipi |
| 2 | Improve speed or passing |
| 3 | New celebration |
| 4 | Faster skill recovery |
| 5 | Choose Chaos for longer copies, Speed for faster copies, or Deception for fake shots |
| 6 | Hairstyle or outfit |
| 7 | Improve shooting or stamina |
| 8 | Alternate passive ability |
| 9 | Exclusive card art, entrance or border |
| 10 | Ultimate evolution with a new visual effect |

For a later playtest, try 20 XP for finishing, 20 for winning, 10 per goal, assist or successful special, 5 per save, successful tackle or fight won, and 25 for player of the match. Cap repeated actions. Compare growth across positions, including automatic keepers. Losing should still make progress. Never make punching for points so attractive that the cost of a yellow card stops mattering.

### Your created captain

Choose a name, nickname, look, shirt number, personality, play style, signature power and celebration. Start with an archetype, then mix specialties. The existing creator already covers part of this.

| Archetype | Strength | Trade-off |
| --- | --- | --- |
| Speedster | Speed and dribbling | Strength |
| Enforcer | Tackling and fights | Agility |
| Sniper | Shooting | Defending |
| Playmaker | Passing and combinations | Fighting |
| Magician | Skills and powers | Physical strength |
| Wall | Defending and resistance | Shooting |

A personal milestone could be inventing a signature move in your own words, winning a boss power, then fusing the two. Respect the existing creator budget and the normal Forge unlock rules. Keep career bonuses local to career matches.

## More reasons to try different teams

**Chemistry.** Playing together, assisting each other and winning tournaments could unlock paired powers. Try requiring a full shared meter so using a combo competes with firing an individual special.

| Pair | Combination |
| --- | --- |
| Oscar Alba and Migueldinho | Thunderzilla electrifies Oscarzilla |
| Chipi and Magic Juan | Which One? puts copies on the pitch before a magic shot |
| Caroloca and Josedelu | Perfect Timing slows the defense for a one-timer |
| Juancho and Oscar Alba | Nightmare Fuel freezes the keeper as Oscarzilla charges |
| Kenta and any player | Good Boy retrieves a loose ball for a teammate |

**Street reputation.** The Artists win with tricks, passing and beautiful goals. The Bullies start fights. The Magicians use unusual power combinations. The Underdogs keep coming back against stronger teams. The Untouchables rack up streaks and clean sheets. Use these nicknames in commentary, rival banter, invitations and recruitment challenges.

**Special editions.** Young Oscar Alba, Prime Migueldinho, Evil Magic Juan, Golden Chipi, Christmas Caroloca and Super Kenta could have new looks or alternative powers with trade-offs.

**Home court.** Grow from a dirt pitch to a street arena. Improve goals, nets, graffiti, floodlights, banners, crowds, uniforms and trophy displays. Finish with a mural of the player who shaped your career.

## After the cup

- New Game+ with your collection and tougher opponents.
- Legends League seasons with promotion and relegation.
- Weekly rotating bosses with common rules for everyone.
- A collection album, secret variants and individual mastery challenges.
- Short draft tournaments using temporary squads from random cards.
- Optional family championships with agreed or normalized ratings. Preserve the existing family room as it is.

## What to learn before expanding

Play the first chapter with someone who hasn't seen it. Can they name their rival? Do they remember the player they passed up? Did a loss still feel worth playing? Can they explain how a level changed a player? Do they want one more match? Use those answers to decide whether to deepen rivalries, extend the map or add more rewards.

Suggested progression after the prototype is to stabilize saves, team selection and leveling, then expand the three-city campaign. Add pack variety and scouting, deeper captain development and fusion, then chemistry, tournaments, rival tactics and new courts. Keep the first test small enough to change direction.

## Research behind the ideas

These are design references. All numbers, story beats and proposed rewards above are Fight Soccer experiments.

- [FIFA Street 2 review, VideoGamer](https://www.videogamer.com/reviews/fifa-street-2-review/) describes the journey from individual development to leading a team of four and the value of changing match objectives.
- [FIFA Street review, GamesRadar+](https://www.gamesradar.com/fifa-street-review/2/) covers recruiting from beaten teams, local challenges and higher-stakes tournaments.
- [NBA Street Vol. 2 walkthrough](https://www.supercheats.com/playstation2/walkthroughs/nbastreet2-walkthrough01.txt) shows how a created player anchors Be a Legend alongside pickup play.
- [Inazuma Eleven Victory Road, story systems](https://www.inazuma.jp/victory-road/en/story/story-system/) describes recruiting through relationships and choosing characters for a team.
- [EA Sports FC Evolutions](https://help.ea.com/en/articles/ea-sports-fc/ultimate-team-evolutions/) ties permanent player improvements to gameplay objectives.
- [Brawl Stars, Starr Drops](https://support.supercell.com/brawl-stars/en/articles/starr-drops-5.html) illustrates surprise rewards earned through wins.
- [Hearthstone, March 2020 patch notes](https://hearthstone.blizzard.com/en-us/news/23357896/ashes-of-outland-patch-17-0-march-26) explains duplicate protection by rarity. For our smaller roster, start by offering only new signings.
