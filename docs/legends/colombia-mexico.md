# World Tour · Colombia and Mexico

[Career notebook](road-to-legend.md) · [World Tour](world-tour.md) · [Adding a chapter](chapter-interface.md)

Two story chapters after Venezuela, asked for by the cousins. Both are open to Classic and Rookie careers, in the same save. Colombia opens when Venezuela is won, Mexico when Colombia is. Eight matches each; only the last one of each has to be won.

They are **told** chapters like Rio: data in [colombia.js](../../js/chapters/colombia.js) and [mexico.js](../../js/chapters/mexico.js), on the career's own screens. What is new is on the pitch: seven courts and a few rules.

## LA VUELTA · Colombia

| Match | Court | Against | What is different |
| --- | --- | --- | --- |
| Coffee First | Bogotá | Doña Tinto | Thin air, so the ball hardly slows down. Only TURBO drops |
| Tejo | Bogotá | Don Tejo | Two targets that go BOOM |
| Arepa War: Leg One | Medellín | Chela Mango's patio crew, from Venezuela | The score is kept |
| The Flower Parade | Medellín | Reina Flores | Only bananas drop |
| Arepa War: Leg Two | Cartagena | Chela again | Starts with what leg one left |
| Beach Ball Hour | Cartagena | Tuti Fruti | Beach ball and giant; golden goal |
| Sunset Derby | Cartagena | Your rival | One target |
| The Accordion King | Cartagena | Rey Acordeón | Three targets. Has to be won |

**Two legs.** Leg two starts with the goal difference of leg one: at most two ahead, at most one behind, level after penalties. A loss is never out of reach and a big win never makes the second match pointless.

## LA MÁSCARA · Mexico

A stranger with a sock for a mask keeps turning up. It is your rival.

| Match | Court | Against | What is different |
| --- | --- | --- | --- |
| Serenade | Guadalajara | Don Gallo | A piñata |
| Tag Team | Guadalajara | Primo Uno and eight cousins | One of each side's three always rests |
| Who Is That? | Puebla | El Calcetín | Nothing. Very suspicious |
| Lunch on the Volcano | Puebla | Doña Popo | Only FUEGO drops |
| The Floating Party | Xochimilco | Capi Chalupa | A piñata; golden goal |
| The Sock Comes Off | Xochimilco | Your rival | The derby |
| Lucha Night | The arena | Abuela Lucha, 78 | Every fight is one with moves |
| El Axolote | The arena | El Axolote | A piñata, and his crew's time in the sin bin is halved. Has to be won |

## The rules on the pitch

[trip-rules.js](../../js/chapters/trip-rules.js). The same for both sides, and the numbers are at the top of the file.

- **Tejo.** A loose ball rolling over a pink triangle sets it off: a third of a star meter for whoever sent it, and opponents standing by are knocked over. Carrying the ball over does nothing. A new target is laid after five seconds.
- **Piñata.** Three hits with the ball, a slide or a punch open it, whoever they come from. Three items fall out, only of the kinds that may drop in that match. The next one hangs after sixteen seconds.
- **Tag team.** Every eighteen seconds the next one of each side sits down. Nobody leaves with the ball at his feet.

What happened is counted in `report.extra`: `{ tejo: [you, them], pinata: [you, them] }`. The bonus goals read it.

## How hard

Matches played by the computer from saves of two Rookie careers, 24 for each number (12 a save). `node tools/tripcheck.js measure` makes the table again.

| Match | Beginner | Easy | Normal | Strong |
| --- | --- | --- | --- | --- |
| Colombia · `tinto` | 13% | 42% | 92% | 100% |
| Colombia · `tejo` | 0% | 21% | 71% | 92% |
| Colombia · `ida` | 0% | 21% | 58% | 92% |
| Colombia · `flores` | 0% | 21% | 63% | 83% |
| Colombia · `vuelta` | 0% | 46% | 58% | 83% |
| Colombia · `fruta` | 4% | 29% | 50% | 92% |
| Colombia · `derbi` | 0% | 13% | 50% | 75% |
| Colombia · `rey` | 4% | 21% | 67% | 83% |
| Mexico · `gallo` | 8% | 50% | 96% | 100% |
| Mexico · `relevos` | 0% | 25% | 75% | 92% |
| Mexico · `calcetin` | 0% | 29% | 58% | 92% |
| Mexico · `volcan` | 0% | 33% | 75% | 100% |
| Mexico · `canal` | 0% | 13% | 67% | 92% |
| Mexico · `derbi` | 0% | 25% | 50% | 92% |
| Mexico · `abuela` | 8% | 13% | 50% | 96% |
| Mexico · `axolote` | 0% | 13% | 46% | 88% |

The first match of each country is on Easy, the rest on Normal. A Rookie who has lost to a boss twice is offered a coached try, on Beginner, for the same prize.

## Checks

`node tools/tripcheck.js`: the rules by hand, the two legs, every court drawn, a Classic career through both, and three Rookie careers with every match really played.

Not tested: a real phone, and people. The questions for a playtest are the ones in [World Tour](world-tour.md#work-that-can-start-now): which court would you play again, and what was the match about?
