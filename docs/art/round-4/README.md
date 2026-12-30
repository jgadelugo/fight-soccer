# Round 4 | The stars in batches, and faces for everybody else

The next step after the owner approved the look and the movement of [Round 3](../round-3/README.md) on 2026-12-30. Still a prototype on the branch `claude/comic-proto`: not merged, pushed or deployed, and no file of the shipped game is changed.

Batch one was approved on 2026-12-30. Batch two waits for the owner's verdict.

## Batch two

| | |
| --- | --- |
| A Rainha | A small gold crown, a high tail of heavy curls, painted lids and big hoops. Waits dancing samba |
| Josedelu | A tall quiff and a trimmed beard. A number nine's build. Waits with one arm holding off a defender and the other calling for the cross |
| Juancho | Cropped hair with a point on the forehead, a long black beard, wide eyes with small pupils and a grin that is too friendly. Broad. Waits by rising slowly with his fingers spread |

None of the three has an approved drawing: they come from their roster entry and their lines in `js/persona.js`.

`TRIAL` in the match has `PLAYERS` with three line-ups (`?team=0` the newest, `?team=1` the first six, `?team=2` mixed).

## Batch one, and the rest

| | |
| --- | --- |
| Oscar Alba's hair | Shoulder length, curl by curl, each on its own spring (`art/curls.js`). He asked for it shorter, curlier and bouncier |
| Magic Juan | Tilted top hat with the purple band, half-shut eye, long chin. Slim and upright. Waits with a hand on his hip and tips the brim |
| Migueldinho | Spiky hair and a headband in the team's second colour, its ends flying behind. The heaviest legs of the three. Waits planted wide, tapping his front boot |
| Caroloca | Wide eyes, all her teeth, long hair that streams behind her. Long light legs. Cannot stand still: she runs on the spot |
| Everybody else | Seven faces instead of one: lanky, boxer, kid, veteran, sharp, fierce, sunny |

## Pictures

| | |
| --- | --- |
| The three new ones | [batch-one.jpg](batch-one.jpg), moving: [actions.webp](actions.webp) |
| Batch two | [batch-two.jpg](batch-two.jpg), moving: [actions-two.webp](actions-two.webp) |
| All nine stars side by side | [nine-stars.jpg](nine-stars.jpg) |
| The first six in the colours of a match | [six-stars.jpg](six-stars.jpg) |
| Magic Juan next to the approved study | [magic-juan-reference.jpg](magic-juan-reference.jpg) |
| The seven plain faces with six haircuts | [plain-faces.jpg](plain-faces.jpg) |
| A match with nobody in the old style | [everybody.jpg](everybody.jpg) |

## Where the drawings come from

- **Magic Juan** is drawn by hand over the ink study in `docs/art/references/character-styles.jpg`. The study shows one expression; his laugh was made up to match it.
- **Migueldinho and Caroloca have no approved drawing.** Only their roster entry (hair, colours, position) and their lines in `js/persona.js` were there to go by, so face, build, boots and stance are proposals.
- The bodies, shirts and every clip except the three new waiting ones are the shared ones from Round 3.

## Tests

- `posecheck` 363,083 passed. It now also fails when a star's own colours change the team's: Magic Juan's dark boot stripes had turned the white stripes of the Buenos Aires shirt dark, and that is fixed.
- `framecheck` 72 fine, one page a player. `matchcheck` good on two seeds: the match is the same to the last number, old art or new.
- `shotcheck`, `passcheck`, `replaycheck`, `personacheck` and `cardcheck` pass. The other checks of the game were not run, as no shipped file differs.
- The top hat clears the player tag and stays inside its frame in every clip.

## Known weaknesses

- The six new stars shoot, punch and celebrate with everybody's clips. Only standing still is their own.
- Plain faces are more side on than the stars' and have smaller eyes. Two players with the same hair and beard have the same face.
- Goalkeepers and other plain players keep the old drawing unless `EVERYBODY` is switched on (`?generic`).
- No real phone has been measured. The owner has played it on an iPhone. Heads were missing there at first, because the preview had been started before their files existed; it now reads the list again for every page.
