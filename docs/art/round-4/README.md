# Round 4 | The stars in batches, and faces for everybody else

The next step after the owner approved the look and the movement of [Round 3](../round-3/README.md) on 2026-12-30. Still on the branch `claude/comic-proto`: not merged, pushed or deployed.

All five batches, so all 23 stars, were approved on 2026-12-30. The same day the owner asked for the setting below, on this branch. **Merging it needs a separate yes.**

## The setting in the real game

SETTINGS has **Player graphics: original / new**, off for everybody who does not turn it on. The choice is kept on the device, in no save, and it can be changed at any moment, also during a match. It changes the drawing only: a match is the same match, also between two devices that chose differently.

To try it: `node tools/comic/preview.js`, then http://localhost:8951/game/ (the whole game, nothing is saved). Pictures: [setting.jpg](setting.jpg).

- The comic files moved from `proto/comic/` to `js/comic/`. `index.html` lists them with `<link rel="later">`; `js/graphics.js` loads them when somebody wants them. With the setting off the page neither loads nor runs them.
- `js/render.js` asks `Render.artist` first and draws the original figure when there is none. If the new files do not arrive, or something in them breaks, the original comes back and the game plays on.
- With the setting on everybody is new: stars, plain players, keepers, Legends and rivals, in matches, fights, the sin bin, menus, cards and all chapters.
- New for it: what players wear (cape, wings, chain, clasp, badge, shades, patch, mask, crown, horns, halo: `js/comic/art/wear.js`), the 39 gestures of the personalities (`js/comic/gestures.js`), the growing mane of OSCARZILLA and big heads.
- Small round portraits ask for `portrait: true`, because the new players lean forward and their heads are further to the front.
- The copy for playing offline holds the comic files too, so it grows by about 400 KB for everybody, setting or not.

## Faults found by an independent review, and fixed

Every check had passed, and still these were there. `node tools/graphicsfaultcheck.js` now fails for each of them on the version before (`FS_ROOT=folder` tries another checkout).

| What went wrong | What it does now |
| --- | --- |
| An imported Legend called "constructor" stopped the game: a table of faces found JavaScript's own word, and that cannot be sent to the worker. The same for hair and faces out of a design. | The tables know their own words only. The name stays allowed. What cannot be sent to the worker is made on the page; after three in a row, or an error in the worker, the page makes everything. |
| One comic file missing or broken stopped the game. | The files come one after the other, and none runs after one that did not come. The original stays, and the next press goes on where it stopped. The game's own guard against errors is as it was. |
| Of TRIPLE CHIPI's three only the real one turned smoothly, so she could be told from her copies. | All three get the same pose, turn, face and size of picture. The paler copies on her own side stay. |
| A drawing that broke off on an older Safari (no `ctx.reset()`) left its clip and scaling behind. | The canvas goes back to exactly where the figure began, and the original figure is drawn in its place. |
| Turning the setting off and on quickly left several loops running, and the worker stayed after off. | One loop and one worker while it is on, none when it is off or has failed. |
| The memory count went below zero without a worker, and far past its limit with one (85.7 MB of 40) when many hair colours were tried. | Colours are paid for while a picture uses them, and count towards the limit: 34.0 MB at most in the same test. |

The drawing did not change: 781 figures and 220 pictures of matches are the same to the last pixel as before, and with the setting off as before the new graphics came.

## Batch five, the last eight

| | |
| --- | --- |
| Kyky | Cropped hair with two lines shaved into the side, one brow up. Lime boots. Waits with his arms folded, tapping a foot |
| Becks | Fair hair up in points, a stud in the ear, a friendly smile. Green boots with white stripes. Waits by pointing where the run should go |
| Il Capitano | Long dark hair to the shoulders, a calm face, the captain's armband. Blue boots with white stripes. Waits low, holding the back line with both arms |
| Hombre Bala | Bald, heavy brow, clenched teeth, the thickest thighs of all. Grey boots with red stripes. Waits pawing the ground like a bull |
| Tarzán | A curly brown mane, green paint on the cheek, the broadest shoulders. Brown boots with green soles. Waits by gathering himself and roaring with his arms apart |
| Black Spider | Goalkeeper. Flat black cap with a small spider, narrow eyes, dark gloves. Waits low with long arms out and his fingers spread |
| El Loco | Goalkeeper. A heap of curls, a thick moustache, one eye bigger than the other. Lime gloves, yellow boots. Waits by kicking up a heel behind his back |
| Dibu | Goalkeeper. Short hair with a ragged fringe, a trimmed beard, his tongue out. Blue gloves and boots. Waits dancing on the line |

None of the eight has an approved drawing: they come from their roster entry and their lines in `js/persona.js`. The three keepers wear their own gloves with the keeper's shirt of the team.

## Batch four

| | |
| --- | --- |
| O Rei | Close cropped hair, tall with a straight edge, and a smile for everybody. Gold boots with purple stripes. Waits by opening his arms to the stadium and thanking it with a small bow |
| El Diez | A heap of tight black curls, a strong jaw, a grin that is up to something. Short, broad, hard to push over. Orange and black boots. Waits by beating his chest twice with his fist |
| Zizou | Bald with a ring of dark hair, stubble, lids low, a mouth that hardly moves. Long and upright. Silver boots with navy soles. Waits with both hands on his hips and nods once |

None of the three has an approved drawing: they come from their roster entry and their lines in `js/persona.js`.

## Batch three

| | |
| --- | --- |
| El Bicho | Black hair combed up into points, a square jaw, a stud in the ear and a smile that knows. Built in the gym. Red and gold boots. Waits with his feet wide and shows one arm |
| Dinho | A band in the colour of the team, long heavy curls tied behind, and the biggest smile of all. White and gold boots. Waits bouncing to a song in his head |
| La Pulga | Brown hair brushed to one side, a short reddish beard, a small smile. Shorter in the leg. Blue boots with orange soles. Waits looking at the grass, brushes it with a boot, then looks up |

None of the three has an approved drawing: they come from their roster entry and their lines in `js/persona.js`.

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
| Batch five | [batch-five.jpg](batch-five.jpg), moving: [actions-five.webp](actions-five.webp) |
| All 23 stars | [all-stars.jpg](all-stars.jpg) |
| Batch four | [batch-four.jpg](batch-four.jpg), moving: [actions-four.webp](actions-four.webp) |
| The first fifteen | [fifteen-stars.jpg](fifteen-stars.jpg) |
| Batch three | [batch-three.jpg](batch-three.jpg), moving: [actions-three.webp](actions-three.webp) |
| The first twelve | [twelve-stars.jpg](twelve-stars.jpg) |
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

## Phone memory

Eight comic players did not fit in a phone's memory in Round 3. Pictures are now kept packed, only the ones on the screen are unpacked, and a worker draws them beside the match, so the picture never waits for one. Where there is no worker they are made on the page, as before.

Phone setting: this computer slowed down four times, limit 48 MB, seed 21. "Before" is Round 3's store over 30 s, measured before batch two; "now" is with the nine stars over 15 s.

| | before | now |
| --- | --- | --- |
| All eight comic: memory | 48 MB, 440 pictures thrown away | 22 MB, none thrown away |
| All eight comic: no picture ready after 5 s | 13.2% | 1.0% |
| All eight comic: median frame (the original art: 38 ms) | 59 ms | 44 ms |
| Six stars: memory | 48 MB | 18 MB |
| Six stars: median frame (the original art: 37 ms) | 49 ms | 42 ms |

- These are whole screens drawn by a slowed processor, not frame rates of a phone. **No real phone and no Safari was measured.**
- All pictures of a line-up are there after 8 to 11 s. Until then a neighbouring moment stands in, or the figure is drawn live.
- What is left of the difference is mostly the gliding between actions, which is drawn live (6 to 10% of the figures). Gliding only the player on the ball would save it, and was not done: smoother movement was asked for.
- With the last eight, checked on two line-ups of eight comic players: 19 MB, none thrown away.
- With 24 MB, the limit for a device with little memory, eight players stay under it, but pictures are thrown away and made again.

## Tests

- `posecheck` 1,277,493 passed. It now also fails when a star's own colours change the team's: Magic Juan's dark boot stripes had turned the white stripes of the Buenos Aires shirt dark, and that is fixed.
- `framecheck` 234 fine, one page a player. `matchcheck` good on two seeds: the match is the same to the last number, old art or new.
- `graphicscheck` (new) tries the setting in real Chrome: off and on, during a match, remembered, a failed download, no storage, no internet, the family server, a phone's size and memory, and 242 looks in every pose.
- `graphicsfaultcheck` (new) tries what can go wrong: names, files, the worker, Chipi's copies, an older Safari, a hundred quick presses, memory, every special shot, and a design of your own, compared as pictures. Two browsers at a time, about two minutes.
- With the setting off, 874 drawings (every star and crew, 19 poses) come out pixel for pixel as on `main`.
- All 105 other checks of the game pass. Two had to learn that the page now names files it does not run at once: `savecheck` and `w4d-upgradecheck`.
- The top hat clears the player tag and stays inside its frame in every clip.

## After the second look of the review

- **Special shots.** The wind-up of a special shot was the one moment that still showed the original figure: seven stars, a Legend with a shot, and all 27 switched moves that are wound up. They now lift both arms in the new drawing, as the original does.
- **Your own Legend.** A Legend named after a star, or after Pipoca, Nonna or Titi, was drawn as that player. Now only the id says who somebody is; a name counts only for the players of a crew, who have no id.
- **Hair.** A cap was drawn as short hair, and a ponytail as a tail. A big mane had the hair of an afro, on another face. Each has a drawing of its own now: a dome with a peak, a short high tail, and ringlets down the neck. A cap goes on over a mask, and a crown or a halo sits on top of it. Nobody else had changed: of 386 looks only those with one of the three, and no star. The owner did not like the hair, so all of it was drawn again: see the next part.
- **The checks.** `matchcheck` now really plays out of kept frames, with all eight players new, and fails when it does not. `savecheck` also reads the version of the files that are loaded later. `w4d-upgradecheck` takes those files from `index.html` and turns the graphics on with no internet after an update; it opens two browsers at a time, no longer five. `framecheck` fails when a drawing is missing, and uses the stand-in figure only when it is asked to. `graphicscheck` draws and counts every pose, and looks for a second of match time and players who move.

## Hair for everybody without a drawing of his own

The owner asked for better hair, after real players and other games. All of it but the bald head is new or finer: [custom-hair.jpg](custom-hair.jpg), before and after. **Approved on 2026-12-31.** Merging it needs a separate yes. No star has changed.

- **What the look at players and games taught.** One big shape that can be told as a shadow; a few pointed locks of different size, never a row of equal bumps; ink only where two locks part; one light; and more of everything than in life.
- **Short, curls, quiff, mohawk** have clipped sides, with the skin showing through his own colour of hair.
- **Afro** is one round ball with a fine edge. **Mane** is a bell of long curls down to the shoulder (Valderrama, David Luiz).
- **Long ponytail** is tied low, hangs far down and has its white headband back, as in the original figure. **High ponytail** stands up off the crown and falls open, with a fringe.
- **Long hair, dreads and the mane** fall over the shirt (`fall` in `art/plain.js`); they used to vanish behind it.
- A crown and a halo sit on the new height of each hair (`HIGH` in `art/wear.js`).

## After the third look of the review

It is being prepared as [v45](../../legends/release-v45.md). No star has changed, and of the other players only where a halo or a mohawk's crown sits.

| What went wrong | What it does now |
| --- | --- |
| In the Legend maker tall hair and halos were cut off in the small pictures, and a halo covered the line over the big one. | The maker measures the head with its hair and hat and frames it whole (`Comic.room`), and keeps him under the words (`Comic.top`). The padlock of what is not won yet is in a corner. Only with the setting on. |
| A match that was over kept its pictures, beside those of the match behind the title. | They go as soon as no screen shows that match: pictures, queue, jobs of the worker and its colours. A rematch keeps its players'. |
| Somebody seen through showed the layers under one another, and his clipped sides came out solid. | He is painted whole, then put down once at his opacity. |
| A mohawk went through its halo and crown. | They sit higher on it. |
| `graphicsfaultcheck` compared a live drawing with itself when no kept one came. `posecheck` took its list of hairs from the drawings, so one that was missing was not missed. | A kept picture counts only when the store says it is that one. The hairs come from the maker's own list. |
| A worker that fell over at several jobs at once stopped the match. | Its last errors stay its own. |
| Graphics turned on long after the page was opened could be those of a newer version. | The offline copy goes first for these files, if it has the very version (`sw.js`). |

## Known weaknesses

- The twenty new stars shoot, punch and celebrate with everybody's clips, and the three keepers dive alike. Only standing still is their own.
- El Loco has no scorpion save: his heel kick is only how he waits.
- Plain faces are more side on than the stars' and have smaller eyes. Two players with the same hair and beard have the same face.
- In the trial match (not in the game with the setting) plain players keep the old drawing unless `EVERYBODY` is switched on (`?generic`).
- The owner has played it on an iPhone. Heads were missing there at first, because the preview had been started before their files existed; it now reads the list again for every page.
