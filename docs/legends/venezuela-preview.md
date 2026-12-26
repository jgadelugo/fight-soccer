# Venezuela: the short preview

[Tour plan](world-tour.md) · [Eight-event design](venezuela.md) · [Contracts](venezuela-interface.md)

Three real matches on the real engine: the Caracas patio, the derby at night, and La Cascada in Canaima. One of two postcards stands in for the regional matches, and your rival plays the tactic of the one you leave. It is on the branch `claude/venezuela-world-tour-b1b1bc` only. The game does not load any of it.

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
| `?at=1` | the two postcards |
| `?at=1&pick=cabina` | you went to Mérida: the derby is RELÁMPAGO, the double press |
| `?at=1&pick=rayo` | you went to Maracaibo: the derby is ÚLTIMA CABINA, the shut middle |
| `?at=2` | Canaima |
| `?at=2&lost=1` | Canaima again, with Valeria's slower lesson |
| `?at=3` | the sheet full, and the last photo |
| `?match=patio`, `derbi:rayo`, `derbi:cabina`, `salto`, `salto&coach` | straight into one match |

## What to look for

- **Patio.** Two chase you. The arrow shows who is free. Does passing out of it feel good before anybody explains it?
- **RELÁMPAGO.** Three amber marks go out, then two press hard. Pass before that.
- **ÚLTIMA CABINA.** They crowd the middle. Go out to the lit side, then come back in.
- **La Cascada.** One pass, two, then Valeria, then the blue lane to your goal. Win the ball after two passes and their side is open.
- Does choosing a postcard feel like it matters, and do you want to see the town you left?

## Measured

Computer on both sides, normal level, 200 matches a line, the same seeds with the rules and without. A person plays differently, so read the differences more than the numbers.

| Match | You win, with the rules | Without | Worth knowing |
|---|---|---|---|
| Patio | 90% | 74% | an easy start, on purpose |
| Derby, RELÁMPAGO | 65% | 51% | the kinder of the two |
| Derby, ÚLTIMA CABINA | 43% | 51% | the harder of the two |
| La Cascada, first try | 60% | 40% | 1.2 waterfall shots a match; one that nobody blocks goes in about 1 time in 3 |
| La Cascada, with help | 77% | 40% | the same prize |

`node tools/venezuela-balance.js 200` prints this again in about a minute.

## Checked

`node tools/venezuela-verify.js` on 25 December 2026, with `main` at `121ecb4` (Wave 3A) merged in: **70 of 70 passed in 230 s**. Eight are Venezuela's and 62 are the game's own. Other checks in `tools/` that this work cannot reach, such as the family server's, were not run. `node tools/venezuela-verify.js ven` runs only Venezuela's.

What the checks play for real: both postcards with ENTER only and one trip by finger on an 844 × 390 phone, each from the sheet to the last photo with the computer playing the matches to the end; losing all three, the coached try and the same prize; a replayed derby that is not counted again; walking out of a match; a made-up home and captain; a Rookie final; and that the browser's own storage stays empty. Without a screen: every home in both kinds of career from a save that had cleared Paris, a reload after each step, tampered saves, all six orders of the full trip, matching shirts, and nothing left behind in an ordinary match.

A controller was tried once by script (sheet, match, stick, pause, postcards). Reduced motion was looked at in pictures.

## Not there, or not proven

- No person has played it yet: not the difficulty, the feel or the sound.
- No real controller, phone or tablet: a pretend pad, and Chrome dressed as a phone.
- The five other matches, their courts and their crews. The full chapter knows their order, stars and words, and refuses to start them.
- The sheet shows the five stops of the short trip. Eight need a new layout.
- Two people on one screen, and the family room.
- Music borrows Rio's and Buenos Aires's songs.
- The star for beating the tactic is close to free: the computer gets it in 99% of derbies. The clean sheet is about 10%.

## Still to join to the game

Nothing here was changed. When the short trip is approved, one session should do these together, after Wave 3B and Bring Your Crew:

1. `index.html`: the eight `js/chapters/venezuela*.js` after Paris, with the new script version, and the same list in `sw.js` for offline play.
2. `js/venues.js`: `ccs`, `ccn` and `sal` in the registry with their drawings (`FS.VenezuelaCourts`), not in the list anybody can pick from until that is wanted. It replaces `tools/venezuela-adapter.js`.
3. `js/audio.js`: songs of their own.
4. `js/careerchapters.js`: add `FS.Venezuela`, the full trip, after Paris (`n: 5`; the Legend Tour is 4). Not `tools/venezuela-short.js`.
5. `js/roadchapter.js` looks for a screen's name before an action's. That is why the postcard action is `pick` and its screen `post`.
6. Wave 3A gives a plan to any event with `who: 'rival'`. Ours say `foe`, so the postcard is the only tactic. Keep it that way.
7. The trophy, the foil sticker for all 24 stars and the kit trim, in the collection.

## From three matches to eight

1. **Playtest this first.** Change the patio, the two tactics and the final while there are three of them.
2. **Even out the derby.** ÚLTIMA CABINA should be about as hard as RELÁMPAGO, or the choice has a right answer. Ask for the tactic beaten twice, or a goal straight after beating it, so the star is earned.
3. **Mérida and Maracaibo next, together.** Their tactics already work, so they need a crew, a court and three stars each. The postcards then become the real matches, and the choice becomes two out of three.
4. **El Yaque after that.** It is the only stop with a tactic still to invent. Try the wind on the plain Caracas court before painting the beach.
5. **¡UNA FOTO! and PASE DE ENTRADA last.** Each is one idea long. The rooftop can keep the night skyline over a new floor, and the river match can be Canaima at dusk.
6. **Then the eight-stop sheet,** the way back for the town you skipped, and the foil for 24 stars.
7. **Join it to the game once,** at the end, with the list above.

I would not release five matches first. With two towns you pick one of two, and the saved route would have to change when El Yaque arrives.
