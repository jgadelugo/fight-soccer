# Round 3 | Playable prototype of the comic players

One Rio match with Pipoca, Oscar Alba and Chipi in the approved hybrid style, on the game's own engine. It is on the branch `claude/comic-proto`, not merged, pushed or deployed. No file of the shipped game is changed.

## Play it

```
node tools/comic/preview.js 8951
```

- `http://localhost:8951/` is the match. `NEW ART` switches between the original and the new drawings; `TRIAL` opens the rest: live skeleton or prepared sprites, everybody in the new style, joints, smooth changes, slow motion, frame by frame, kits, still scenes.
- `http://localhost:8951/inspect` shows every character in every clip, next to the original.
- Saves are kept in memory only, there is no service worker, and the friends' rooms cannot be reached from it.

## Pictures

| | |
| --- | --- |
| Original and new, phone 740x340 | [Rio](rio-phone.jpg), [crowded dribble](dribble-phone.jpg), [punch](punch-phone.jpg), [at the wall](wall-phone.jpg) |
| Original and new, desktop | [Rio](rio-desktop.jpg), [crowded dribble](dribble-desktop.jpg) |
| Kits swapped | [Rio](kits-swapped.jpg) |
| Close-ups | [Pipoca](closeup-pipoca.jpg), [Oscar Alba](closeup-oscar.jpg), [Chipi](closeup-chipi.jpg) |
| Five actions of each, moving | [actions.webp](actions.webp) |
| A phone match | [phone-play.jpg](phone-play.jpg) |

Taken with `node tools/comic/capture.js <folder>`. `node tools/comic/record.js out.mp4 --seed 21 --secs 50` films a match that the computer plays against itself.

## How it is made

- A skeleton with a different build for each character, and clips that are pure functions of time. The match decides the moment of a shot or a punch; the drawing only follows.
- **Heads, hands and boots were digitised from the approved sheets** by `tools/comic/trace.py` into colour shapes. They were not redrawn by hand, and they are not pasted pictures: each colour is a slot that the kit, skin and hair fill. Limbs, trunk, shirts and shorts are drawn by code. The hair and beards of plain players are hand-written curves.
- [new-characters.md](new-characters.md) is the guide for new characters, kits, hair, movements and sprite sheets. [contract.md](contract.md) is the technical agreement.

## After the owner's first look (2026-12-30)

| Asked for | Done |
| --- | --- |
| Oscar looks bigger than the others | He covered 1.9 times Pipoca's area standing and now covers 1.4. Chipi, who was the smallest, is now level with Pipoca |
| Smoother movement | Players glide from one action into the next in 0.13 s (a shot in 0.045, a punch in 0.05). Turning round is quick, no longer instant. The run has longer, slower strides: 24 screen frames a cycle at full speed, before 18, with both feet off the ground between steps |

Jumps of a joint by more than 20 units from one screen frame to the next, two matches of 40 s, all three players: 193 before both changes, 38 now. What is left is mostly kicks and falls.

## Performance

*As it was at the end of Round 3. The store has been rebuilt since: see [Round 4](../round-4/README.md).*

Eight comic figures, 240 frames, milliseconds a frame for the whole drawing, done by the processor (`node tools/comic/bench.js`). Measured on one desktop computer (i9-14900KF, RTX 5070, Chrome 159, headless). **No real phone was measured**; the phone rows are that computer at 844x390, 3 dots a pixel, slowed down four times.

| | | first | median | p95 | worst | most memory |
| --- | --- | --- | --- | --- | --- | --- |
| Desktop 1920x1080 | original | 1.7 | 1.1 | 1.2 | 1.7 | |
| | live skeleton | 12.1 | 10.6 | 11.2 | 12.1 | |
| | sprites, none prepared | 13.5 | 12.7 | 14.2 | 15.3 | 17.9 MB |
| | sprites, prepared | 0.5 | 0.4 | 0.6 | 0.8 | 61.0 MB |
| Phone setting | original | 8.3 | 6.0 | 7.9 | 9.6 | |
| | live skeleton | 56.5 | 55.1 | 58.3 | 69.4 | |
| | sprites, none prepared | 72.7 | 64.5 | 74.6 | 81.4 | 16.0 MB |
| | sprites, prepared | 32.3 | 18.5 | 30.4 | 36.2 | 48.0 MB |

- On the desktop prepared sprites are quicker than the original art.
- **On the phone setting eight of them do not fit in the phone's 48 MB**, so 18% are drawn live and it takes three times as long as the original. That test is harsher than this prototype: eight figures, both kits, every action.
- The prototype's own match has three comic players. At the phone's limit, over 40 s, 2.3 to 2.6% of the drawings had no picture ready, and at most one picture was let go.
- Preparing takes 1.5 s on the desktop and 6.1 s on the phone setting, spread over the first seconds of the match.

## Tests

| | |
| --- | --- |
| `posecheck.js` | 116,250 checks passed: bones, feet on the ground, change of speed, reading the match |
| `framecheck.js` | 27 passed: sprites equal the live drawing, memory limit, prepared pictures are used |
| `matchcheck.js 4` | four matches end the same to the last number with old and new art; shipped files equal `main` |
| The game's own | `shotcheck`, `passcheck`, `replaycheck`, `personacheck`, `cardcheck` pass. The other game checks were not run: no shipped file changed |
| Character viewer | 7 characters in 24 clips, no errors |

An independent review before these last changes also confirmed: recognisable at phone and desktop size with the names hidden, the ball stays clear of feet and ring in a crowd, no second ball, no double mirroring, pause holds the picture.

## Known weaknesses

- Oscar's hair is longer and looser than wanted: shorter, curlier and bouncier is noted for the next round.
- Plain players in the new style share Pipoca's face.
- A planted foot slides up to 3.1 units in a sprint and 3.8 in a jog with sprites (113 units is one cycle); live at most 0.41.
- Pipoca's arms still overlap the trunk in the middle of a stride.
- The punch is quick into contact, and one that hits usually goes straight to the fight screen, so it is seldom seen whole.
- Small actions (scared, feint, keeper's dive) are one held pose. A keeper's kick looks like a throw.
- Close-ups above 5 pixels a unit are always drawn live.

## Not tested

A real phone's speed and memory; Safari in detail; a long match on a phone; the ink slashes of a hit in live play; reduced motion; a custom player in a live match; the original art in the prototype against an untouched page, pixel by pixel.

## Recommended for the next round

1. Oscar's hair, together with whatever the next playtest finds.
2. More faces for plain players.
3. The other stars in batches, each approved before the next.
4. Before eight comic players go on one phone: fewer or smaller pictures a player, then a measurement on real phones.
5. Into the game as a setting, off by default.
