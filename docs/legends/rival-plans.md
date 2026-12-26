# Rival plans (Wave 3A, part A)

What the rival learns, what they answer with and what it costs. The contract is [wave-3a-interface.md](wave-3a-interface.md). Code: `js/rivaltrack.js` (counting), `js/careerrival.js` (choosing and words), `js/rivalplan.js` (playing it). Check: `node tools/tacticcheck.js`. Measurements: `node tools/tacticbalance.js`.

## Habits

Counts of your side in one Rookie match: goals, assisted goals, shots, long shots and long goals (from more than 360 px), fast-break goals (the ball won in your own third or so, scored within 4 s), fights won, specials and goals per scorer. Kept on the meeting as `habits`.

## Choosing

The last two meetings that count, both games added up. `need` is the number when both games show it, `alone` when only one does, `share` is how much of the whole it has to be. The strongest has to beat the next by 1.2, or there is no plan.

| id | Habit | need | alone | share | What they do |
| --- | --- | --- | --- | --- | --- |
| `receiver` | assisted goals | 3 | 4 | 60% of goals | one man stands in the pass, in your attacking half |
| `press` | long shots | 8 | 9 | 35% of shots | a second man steps into the shooting lane |
| `distance` | fights won | 6 | 6 | — | nobody of theirs punches first; the chaser stays off |
| `deep` | fast-break goals | 2 | 3 | 40% of goals | their last man stays back while they attack |
| `move` | specials used | 5 | 5 | — | one of theirs switches to a defensive move |
| `lane` | goals by one scorer | 4 | 4 | 65% of goals | one man shadows him, or your front player |

A plan never changes a rating, a speed, accuracy, a meter or a keeper.

## Measured

The real derby of a made-up career, the same seeds with the plan off and on. "shows" plays the habit, "answers" is the same player doing what the words say (for `receiver` he never passes, for `move` he is simply a passer). Win % for your side. Roughly ±2.5 points per 400 matches and ±3.5 per 200, one standard error.

`node tools/tacticbalance.js receiver,press,distance,deep,move,lane 400 derby` (Buenos Aires, first derby, step 1/60), then the same with `200 derby` and `W3_STEP=120`, then `200 guests` (Paris derby, step 1/60). Each cell below is off → on.

| Plan | Player | derby 400 | derby 200, step 1/120 | guests 200 |
| --- | --- | --- | --- | --- |
| `receiver` | shows | 35.0 → 29.3 | 37.0 → 31.0 | 26.0 → 21.0 |
| | answers | 44.3 → 47.0 | 48.5 → 44.0 | 29.0 → 34.0 |
| `press` | shows | 59.8 → 54.0 | 61.0 → 55.5 | 50.5 → 48.0 |
| | answers | 61.8 → 55.3 | 62.0 → 60.5 | 50.0 → 48.5 |
| `distance` | shows | 58.8 → 58.8 | 59.0 → 54.5 | 42.5 → 50.5 |
| | answers | 59.0 → 58.0 | 53.5 → 57.5 | 50.5 → 48.5 |
| `deep` | shows | 52.8 → 52.3 | 57.0 → 55.5 | 51.0 → 51.0 |
| | answers | 56.8 → 64.8 | 61.5 → 62.5 | 55.5 → 55.5 |
| `move` | shows | 52.8 → 57.0 | 57.0 → 56.0 | 51.0 → 52.5 |
| | answers | 35.0 → 31.5 | 37.0 → 40.0 | 26.0 → 26.0 |
| `lane` | shows | 16.8 → 10.8 | 17.5 → 12.0 | 12.0 → 5.5 |
| | answers | 38.3 → 41.3 | 38.0 → 36.0 | 29.0 → 29.0 |

Seen on the pitch (derby 400, average px, off → on): `receiver` man nearest your receiver 200 → 174; `press` second man to your carrier 207 → 168; `distance` chaser to your carrier 99 → 112, fights a match 7.4 → 5.6; `deep` their last man from his line while they attack 432 → 378; `lane` man nearest your star 146 → 127.

Where it falls short:

- `lane` costs the one-star player about a third to a half of a small win rate (6 points or so). That player passes to one man only, which is harsher than a person.
- `move` shows no measurable cost, and nothing here models "change your timing or your move".
- `distance` is a weak plan: the visible part is that they stop punching.
- `press` answered and `press` ignored come out about the same on the Paris derby.
