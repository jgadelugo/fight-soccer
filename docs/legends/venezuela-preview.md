# Venezuela: the preview

[Tour plan](world-tour.md) · [Eight-event design](venezuela.md) · [Contracts](venezuela-interface.md)

All eight stops, on the real engine: the Caracas patio, two of the three towns (Mérida, Lake Maracaibo, El Yaque), a rooftop with Saint Selfie, the derby at night, the river at Canaima, and La Cascada. Your rival brings home the trick of the town you left, and that town opens after the derby. One trip is seven matches; the eighth is there to go back for. Since 26 December 2026 it is part of the game: chapter 5 of a Rookie career and 4 of a Classic one, open once Paris is won. This page is still the quick way to any match of it, away from your own saves.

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
| `?at=3` | home again: the rooftop, ¡UNA FOTO! |
| `?at=4&skip=viento` | you left El Yaque: the derby is A FAVOR DEL VIENTO, the crowded wing |
| `?at=4&skip=rayo` | you left Maracaibo: the derby is RELÁMPAGO, the double press |
| `?at=4&skip=cabina` | you left Mérida: the derby is ÚLTIMA CABINA, the shut middle |
| `?at=5` | the river, PASE DE ENTRADA, and the town you left is open |
| `?at=6` | La Cascada |
| `?at=6&lost=1` | La Cascada again, with Valeria's slower lesson |
| `?at=7` | Canaima won, one sticker still upside down |
| `?match=patio`, `cabina`, `rayo`, `viento`, `foto`, `pase`, `derbi:rayo`, `derbi:cabina`, `derbi:viento`, `salto`, `salto&coach` | straight into one match |

## What to look for

- **Patio.** Two chase you. The arrow shows who is free. Does passing out of it feel good before anybody explains it?
- **Mérida, ÚLTIMA CABINA.** They crowd the middle. Go out to the lit side, then come back in. Stars: score from a pass across the pitch, and a goal set up by your defender.
- **Lake Maracaibo, RELÁMPAGO.** Three amber marks go out, then two press hard. Pass before that. Stars: keep the ball through three presses, and score within five seconds of beating one.
- **El Yaque, A FAVOR DEL VIENTO.** The kites lean over your wing, then all three of them run there and the other side is empty. Take the ball across. Do you see the kites in time, and does the switch feel like your idea? Stars: use both wings before a goal, and score a chip (a short tap on shoot).
- **¡UNA FOTO!** Saint Selfie stops and poses before his special, and a white frame shows where it will go. Step into the frame, save it, or take the ball off him. Then he checks the photo and his crew runs over to look: that is your moment. Crowd him early and he shoots in a hurry. Do you go for the block, or does it feel safer to stay back? Stars: save or block 3 of his specials, and score in the final 15 seconds.
- **PASE DE ENTRADA.** An eye floats over whoever scored your last goal (your captain, until somebody scores). Give that player the ball and two come; the arrow shows the free one. Pass, and they keep following the wrong player. Does it feel like a trick you are playing on them? Stars: an assist by your last scorer, and 4 saves.
- **The derby.** Does the trick feel familiar if you played that town, and new if you did not?
- **La Cascada.** One pass, two, then Valeria, then the blue lane to your goal. Win the ball after two passes and their side is open.
- Seven matches in one trip: is it too long in one sitting? Nothing is lost by stopping between matches.
- Do two postcards of three feel like a choice that matters, and do you go back for the town you left?

## Measured

Computer on both sides, normal level, 500 matches a line for the towns, the rooftop, the river and the derby, 300 for the patio, 200 for the rest. A line of 500 is good to about 4 points either way. A person plays differently, so read the differences more than the numbers.

| Match | You win, with the rules | Without | Worth knowing |
|---|---|---|---|
| Patio | 91% | 74% | an easy start, on purpose |
| Mérida | 56% | 51% | cross-field star 40%, defender star 41% |
| Lake Maracaibo | 55% | 44% | three presses 47%, quick goal 47% |
| El Yaque | 54% | 46% | both-wings star 26%, chip star 5% |
| ¡UNA FOTO! | 52% | 43% | 3 photos a match; his photo goes in about 1 time in 5; block star 98%, late goal 30% |
| PASE DE ENTRADA | 49% | 42% | two come 7 times a match, and you get out of it 2.7 times; assist star 26%, save star 100% |
| Derby, RELÁMPAGO | 60% | 51% | was 65% |
| Derby, ÚLTIMA CABINA | 54% | 51% | was 43% |
| Derby, A FAVOR DEL VIENTO | 56% | 48% | 37% of switches lead to a goal within 6 seconds, against 10% of other balls won |
| La Cascada, first try | 60% | 40% | 1.2 waterfall shots a match; one that nobody blocks goes in about 1 time in 3 |
| La Cascada, with help | 77% | 40% | the same prize |

`node tools/venezuela-balance.js 200` prints all of it again, and a second word (`town`, `derbi`) only a part. `TUNE='{"cabina":{"rest":5}}'` in front tries other numbers without touching the game.

The two derby tactics were 22 points apart and are now 6. In Mérida's trick the block slides across later, so the way back in stays open longer. In the lake's trick there are fewer presses, and the beaten pair recover sooner. They still play differently: their second man is more than 20% closer to the ball in a press. The wind is told apart by where all three of them are: on average about twice as far to one side as in the other two.

On the rooftop the first version did not work: your computer team-mates always ran at Saint Selfie, so every photo was hurried and spoiling one led nowhere. Now they step politely out of the picture unless one of them gets the idea, the keeper leans a little towards the frame, and his whole crew goes to look at a spoilt photo.

In the first version of the wind their three only drifted. Now the two without the ball go right out to that wing, and it only blows when you are out on one yourself.

## Checked

On 26 December 2026, with `main` at `f2f615a` (Challenge a Friend) merged in:

- `node tools/venezuela-verify.js ven`: **22 of 22 passed in 218 s**.
- `node tools/venezuela-joincheck.js`, added when it joined the game: old Classic and Rookie saves on the real page, by finger, over a reload, with no internet, and from the family server.
- `node tools/venezuela-verify.js game`, the game's own: **91 of 92 passed**, with both lists running at once. The one that failed, `roomcheck match`, measures real time, and passed when run alone.

What the checks play for real: three whole trips of seven matches with the keyboard only, so that each town is left once and each trick is met in the derby, and one by finger on an 844 × 390 phone, from the sheet to the last photo, with the computer playing the matches to the end; losing everything up to the final, the coached try and the same prize; the town you left, played after the final; a replayed derby that is not counted again; walking out of a match, and out of Mérida with all three towns still open; a made-up home and captain; a Rookie final; and that the browser's own storage stays empty. Without a screen: every home in both kinds of career from a save that had cleared Paris, a reload after each step, tampered saves, all six orders of the three towns, matching shirts, and nothing left behind in an ordinary match.

The lightning over the lake is checked too: at most one every four seconds, it swells and fades over a second and a half, and it never lights the whole screen. With reduced motion it holds still.

`node tools/venezuela-viewcheck.js --gallery <folder>` leaves 66 pictures, and measured no words off the screen, too small or on each other.

## Not there, or not proven

- No person has played it yet: not the difficulty, the feel or the sound.
- No real controller, phone or tablet: a pretend pad, and Chrome dressed as a phone.
- Two people on one screen, and the family room.
- Music borrows the songs of Rio, Buenos Aires and Paris.
- The chip star may be hard: the computer gets it in about 1 match in 20. A person who knows the short tap should do better.
- Three stars are close to free: beating the tactic (98% of derbies), blocking or saving a photo (98% of rooftop matches), and a save at the river (every match). The clean sheet is about 11%.
- The towns come out about as hard as the derby. A first stop should perhaps be kinder. That is for a person to say.

## How it joined the game

- `index.html` loads the eight `js/chapters/venezuela*.js` after the Legend Tour. `sw.js` reads its list from there, so the installed app has them offline too.
- `js/venues.js` has `FS.Venues.add`: a chapter brings its own courts. They are not in `FS.VENUE_ORDER`, so no menu and no online game offers them. Only the four pictures looked at last are kept, for the sake of phones.
- `js/audio.js`: a court may borrow a song (`song` in its entry). Venezuela borrows all of its music.
- `js/career.js` numbers the chapters as that kind of career has them, because Classic has no Legend Tour.
- `js/roadchapter.js` looks for a screen's name before an action's. No action of ours may be called `post` or `reveal`.
- Wave 3A gives a plan to any event with `who: 'rival'`. Ours say `foe`, so the town you left is the only tactic. Keep it that way.

## Next

1. **Playtest it**, all three towns and the derby after each, before a second country.
2. **The easy stars.** Ask for the tactic beaten three times, or a goal straight after beating it; three photos spoilt instead of one; a clean second half at the river.
3. **Songs of its own.**
4. **The foil** for 24 stars, the trophy in the collection and the kit trim.
