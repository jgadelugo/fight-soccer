# Venezuela: the short preview

[Tour plan](world-tour.md) · [Eight-event design](venezuela.md) · [Contracts](venezuela-interface.md)

Six real matches on the real engine: the Caracas patio, the towns of Mérida, Lake Maracaibo and El Yaque, the derby at night, and La Cascada in Canaima. You play two of the three towns, your rival brings home the trick of the third, and that town opens after the derby. One trip is five matches; the sixth is there to go back for. It is on the branch `claude/venezuela-world-tour-b1b1bc` only. The game does not load any of it.

## Play it

```text
node tools/venezuela-preview.js        then open http://localhost:8941
```

Every career on this page is made up and lives in memory. **Reloading the page starts the trip again**; use `?at=` to come back to a point. In a match, `]` wins it and `[` loses it, for testers only.

| Address after `http://localhost:8941/` | What it opens |
|---|---|
| `?new` | the whole trip, Barcelona |
| `?new&home=venezuela` or `colombia` | a home welcome, and the derby between neighbours |
| `?new&home=mine&custom` | a made-up crew and captain |
| `?rookie&home=colombia` | a Rookie career that has cleared Paris (opens in a few seconds) |
| `?at=1` | the three postcards |
| `?at=2` | one town played, one trip left |
| `?at=3&skip=viento` | you left El Yaque: the derby is A FAVOR DEL VIENTO, the crowded wing |
| `?at=3&skip=rayo` | you left Maracaibo: the derby is RELÁMPAGO, the double press |
| `?at=3&skip=cabina` | you left Mérida: the derby is ÚLTIMA CABINA, the shut middle |
| `?at=4` | Canaima, and the town you left is open |
| `?at=4&lost=1` | Canaima again, with Valeria's slower lesson |
| `?at=5` | Canaima won, one sticker still upside down |
| `?match=patio`, `cabina`, `rayo`, `viento`, `derbi:rayo`, `derbi:cabina`, `derbi:viento`, `salto`, `salto&coach` | straight into one match |

## What to look for

- **Patio.** Two chase you. The arrow shows who is free. Does passing out of it feel good before anybody explains it?
- **Mérida, ÚLTIMA CABINA.** They crowd the middle. Go out to the lit side, then come back in. Stars: score from a pass across the pitch, and a goal set up by your defender.
- **Lake Maracaibo, RELÁMPAGO.** Three amber marks go out, then two press hard. Pass before that. Stars: keep the ball through three presses, and score within five seconds of beating one.
- **El Yaque, A FAVOR DEL VIENTO.** The kites lean over your wing, then all three of them run there and the other side is empty. Take the ball across. Do you see the kites in time, and does the switch feel like your idea? Stars: use both wings before a goal, and score a chip (a short tap on shoot).
- **The derby.** Does the trick feel familiar if you played that town, and new if you did not?
- **La Cascada.** One pass, two, then Valeria, then the blue lane to your goal. Win the ball after two passes and their side is open.
- Do two postcards of three feel like a choice that matters, and do you go back for the town you left?

## Measured

Computer on both sides, normal level, 500 matches a line for the towns and the derby, 300 for the patio, 200 for the rest. A line of 500 is good to about 4 points either way. A person plays differently, so read the differences more than the numbers.

| Match | You win, with the rules | Without | Worth knowing |
|---|---|---|---|
| Patio | 91% | 74% | an easy start, on purpose |
| Mérida | 56% | 51% | cross-field star 40%, defender star 41% |
| Lake Maracaibo | 55% | 44% | three presses 47%, quick goal 47% |
| El Yaque | 54% | 46% | both-wings star 26%, chip star 5% |
| Derby, RELÁMPAGO | 60% | 51% | was 65% |
| Derby, ÚLTIMA CABINA | 54% | 51% | was 43% |
| Derby, A FAVOR DEL VIENTO | 56% | 48% | 37% of switches lead to a goal within 6 seconds, against 10% of other balls won |
| La Cascada, first try | 60% | 40% | 1.2 waterfall shots a match; one that nobody blocks goes in about 1 time in 3 |
| La Cascada, with help | 77% | 40% | the same prize |

`node tools/venezuela-balance.js 200` prints all of it again, and a second word (`town`, `derbi`) only a part. `TUNE='{"cabina":{"rest":5}}'` in front tries other numbers without touching the game.

The two derby tactics were 22 points apart and are now 6. In Mérida's trick the block slides across later, so the way back in stays open longer. In the lake's trick there are fewer presses, and the beaten pair recover sooner. They still play differently: their second man is more than 20% closer to the ball in a press. The wind is told apart by where all three of them are: on average about twice as far to one side as in the other two.

In the first version of the wind their three only drifted. Now the two without the ball go right out to that wing, and it only blows when you are out on one yourself.

## Checked

On 26 December 2026, with `main` at `f2f615a` (Challenge a Friend) merged in:

- `node tools/venezuela-verify.js ven`: **20 of 20 passed in 149 s**.
- `node tools/venezuela-verify.js game`, the game's own: **91 of 92 passed**. `familycheck` failed once and then passed six times out of six; it throws unseeded dice, and no file of the game differs from `main` here. The list now has the four Challenge a Friend checks too.

What the checks play for real: three whole trips with the keyboard only, so that each town is left once and each trick is met in the derby, and one by finger on an 844 × 390 phone, from the sheet to the last photo, with the computer playing the matches to the end; losing everything up to the final, the coached try and the same prize; the town you left, played after the final; a replayed derby that is not counted again; walking out of a match, and out of Mérida with all three towns still open; a made-up home and captain; a Rookie final; and that the browser's own storage stays empty. Without a screen: every home in both kinds of career from a save that had cleared Paris, a reload after each step, tampered saves, all six orders of the three towns, in the short trip and the full one, matching shirts, and nothing left behind in an ordinary match.

The lightning over the lake is checked too: at most one every four seconds, it swells and fades over a second and a half, and it never lights the whole screen. With reduced motion it holds still.

`node tools/venezuela-viewcheck.js --gallery <folder>` leaves 50 pictures, and measured no words off the screen, too small or on each other.

## Not there, or not proven

- No person has played it yet: not the difficulty, the feel or the sound.
- No real controller, phone or tablet: a pretend pad, and Chrome dressed as a phone.
- The two other matches, ¡UNA FOTO! and PASE DE ENTRADA, their courts and their crews. The full chapter knows their order, stars and words, and refuses to start them.
- The sheet shows the six stops of the short trip. Eight need a new layout.
- Two people on one screen, and the family room.
- Music borrows the songs of Rio, Buenos Aires and Paris.
- The chip star may be hard: the computer gets it in about 1 match in 20. A person who knows the short tap should do better.
- The star for beating the tactic is close to free: the computer gets it in 98% of derbies. The clean sheet is about 11%.
- The towns come out about as hard as the derby. A first stop should perhaps be kinder. That is for a person to say.

## Still to join to the game

Nothing here was changed. When the short trip is approved, one session should do these together, after Wave 3B and Bring Your Crew:

1. `index.html`: the eight `js/chapters/venezuela*.js` after Paris, with the new script version, and the same list in `sw.js` for offline play.
2. `js/venues.js`: `ccs`, `ccn`, `mer`, `mar`, `yaq` and `sal` in the registry with their drawings (`FS.VenezuelaCourts`), not in the list anybody can pick from until that is wanted. It replaces `tools/venezuela-adapter.js`.
3. `js/audio.js`: songs of their own.
4. `js/careerchapters.js`: add `FS.Venezuela`, the full trip, after Paris (`n: 5`; the Legend Tour is 4). Not `tools/venezuela-short.js`.
5. `js/roadchapter.js` looks for a screen's name before an action's. No action of ours may be called `post` or `reveal`.
6. Wave 3A gives a plan to any event with `who: 'rival'`. Ours say `foe`, so the town you left is the only tactic. Keep it that way.
7. The trophy, the foil sticker for all 24 stars and the kit trim, in the collection.

## From six matches to eight

1. **Playtest this first.** All three towns, then the derby after each. Change them while there are six.
2. **The derby star.** Ask for the tactic beaten three times, or a goal straight after beating it, so it is earned.
3. **¡UNA FOTO! and PASE DE ENTRADA next.** Each is one idea long. The rooftop can keep the night skyline over a new floor, and the river match can be Canaima at dusk.
4. **Then the eight-stop sheet** and the foil for 24 stars.
5. **Join it to the game once,** at the end, with the list above.

The choice and the saved `route` are now the full trip's own. A short save is still marked `short` and the full chapter does not read it, so this preview should not be released as it is.
