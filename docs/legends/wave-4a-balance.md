# Wave 4A · Balance, campaign difficulty and power fairness

[How it is measured](wave-4a-method.md) · [Master plan](rookie-to-legend.md) · [Rival plans](rival-plans.md) · [Legend Tour](legend-tour.md) · [Venezuela](venezuela.md)

Branch `claude/wave4a-balance`, built on `main` at `7da63a3` (v37). Landed by Wave 4D: [the release report](wave-4-release.md). Numbers in brackets are 95% intervals, n is matches or tries. "Hold" seeds were never used for tuning.

## In short

- **Three things were broken, and are fixed.** Keepers saved chips that had already fooled them. The computer hid the ball with VANISHING BALL and then did not go and get it. Five first moves never counted when their goal was the thing a rival had to answer.
- **Three Venezuela stars were almost free.** They now ask for 3 saves or blocks, 3 beaten tactics and 4 saves, and show the count during the match.
- **The 22 stars are close.** At level 10 every star is between 43% and 60% against the other stars, and no interval lies wholly outside 45 to 55%.
- **The four difficulties are distinct.** No dominant trick, and no hidden help for the computer.
- **The biggest open question is slow players.** A beginner who loses to Big Moo or in the Legend Final mostly keeps losing: 41 of 48 careers got stuck there. A second step of help brings that to 1 of 48. It is ready in the preview and recommended, but it is the owner's choice, so it is **not in the game yet**.
- **XP is untouched:** 880 for level 9, 1,080 for level 10. No save, network or multiplayer change.

## What changed in the game

| Change | File | Before | After |
| --- | --- | --- | --- |
| A keeper fooled by a chip no longer turns round and runs it down | `js/game.js` | Chip from 150 px, fooled and still saved: beginner 58%, easy 75%, normal 92%, hard 98% | 0% on all four |
| The computer runs to the ball it hid | `js/moves/tricksters-c.js` | VANISHING BALL side wins 40% [33, 47] of 192. Never using it wins 50% | 47% [41, 54] |
| Goals from THE WALL, JUNGLE ROAR, NIGHTMARE, HEADBUTT and HOCUS POCUS count as a good use | `js/movetrack.js` | Never counted | Counted |
| ¡UNA FOTO!: save or block **3** of his specials | `js/chapters/venezuela*.js` | One was enough | [The table below](#venezuela) |
| LA QUE FALTA: beat their tactic **3 times** | same | One was enough | same |
| PASE DE ENTRADA: your keeper makes **4 saves** | same | One was enough | same |

Stars already earned stay earned, and the save has the same shape. One side effect: the sticker in the derby turns over on a win or on 3 beats, where it used to turn on the first.

## Match engine and keepers

### Chips

Goals from a chip at a keeper who has come out, 160 tries a cell, hold seeds:

| | Beginner | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| From 150 px, before | 32% | 10% | 3% | 1% |
| From 150 px, after | 67% | 48% | 46% | 32% |
| From 250 px, before and after | 70% | 59% | 56% | 39% |

- A keeper who reads the chip still catches it. The v37 idea stands: coming out is a risk, and the chip is the answer to it.
- A chip on the run has to start by about 200 px. Started at 150, the keeper is at his feet when the ball leaves, and takes it: 0% at every level, before and after.
- From beside the goal a chip scores 31, 7, 7 and 4%. It is no longer the easy way in.

### Difficulty

Computer against itself, 200 matches a level, hold seeds, after the changes:

| | Beginner | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| Goals a match | 1.10 | 2.77 | 3.01 | 2.25 |
| Shots a match | 6.8 | 10.0 | 11.6 | 11.4 |
| Shots on target | 70% | 52% | 48% | 53% |
| Of those, saved | 83% | 66% | 71% | 88% |
| Passes that arrive | 74% | 67% | 66% | 68% |
| Slides that win the ball | 41% | 38% | 36% | 35% |
| Won by 4 or more | 1% | 1% | 3% | 3% |
| 0-0 after normal time | 32% | 6% | 5% | 11% |
| Went to penalties | 47% | 30% | 28% | 32% |
| The computer's penalties that go in | 39% | 53% | 54% | 48% |

A side that plays at Normal wins 100% against beginner, 85% against easy, 48% against normal and 18% against hard. The steps are real, but not even: beginner to easy and normal to hard are the big ones.

On v37 the same seeds give the same table to within two points: the fixes did not move the difficulty. The largest change is Beginner, from 1.05 to 1.10 goals. The 22 stars moved by three points at most.

Both sides of a mirror match win equally often (46 to 55%, every interval holds 50), so there is no home advantage and no hidden help.

### Tricks

Fifteen single-minded ways to play, 40 matches each at every level.

- At Normal the best are shooting from anywhere (65% [50, 78]), charging near the keeper (63%) and shooting from 200 (54%). Playing sensibly gives 40%. None is a way to win every time.
- On Beginner everything wins. That is what Beginner is for.
- Punching everybody loses: 18% on Normal, 3% on Hard.
- **Passing works.** Cutbacks go in 40 to 94% of the time, square passes 42 to 87%, following up a parry 74 to 99%.
- A penalty hit from 340 px goes in 82, 69, 60 and 43% of the time. Running on to 220 gives 0%.

### Close to the keeper, a shot hardly ever goes in

Since v37 a keeper who comes out wins nearly every one-against-one. That was the point of v37, but it leaves little for a child who dribbles all the way. A gentler keeper is in the preview and **not** in the game. He comes out later, reaches less far and grabs less surely. On Normal, 60 tries a cell:

| | v37 | Gentler |
| --- | --- | --- |
| Walk it in | 0% | 20% |
| Roulette past him | 0% | 22% |
| Set shot from 100 px | 0% | 33% |
| Set shot from 150 px | 40% | 88% |

## Powers

### Star against star

Both squads the same but for one star, 192 matches each, sides swapped, hold seeds.

- **Level 10:** from 43% (El Loco, Chipi) to 60% [53, 68] (Juancho). Bicho 59, Dinho 59, El Diez 58.
- **Level 1:** one star is out of range. **Hombre Bala wins 38% [32, 44].** He is a defender whose power is a shot, and the computer only takes it within 430 px of goal. It uses it 0.15 times a match, where the others use theirs about once. At level 10 he is at 46%. A person can walk him forward, so his numbers were left alone.
- The presets for a custom Legend win 45 to 53%, and their moves 46 to 54%. The equal budget is equal.
- The keepers win 54 to 65% against an ordinary side, whichever move they carry. A keeper is not equal to a forward, so this is no fault.

### Do newer moves score half as often?

Yes, and it is not the computer missing its moment. It uses both kinds as often (1.00 and 1.04 times a match). A goal follows within five seconds for 41% of the first moves and 10% of the newer ones, because most newer moves win space, the ball or time and do not shoot.

It has a price. With a newer move in place of the first one, the six shooters win 11.4 points less (±4.8), the other thirteen outfield stars 7.3 less (±3.2). Of 88 moves screened, about four would look special by chance.

A player picks a newer move for what it does, and the computer is poor at using what it wins. So only VANISHING BALL, where a fault was found, was changed. Moves that ought to feel strong in a child's hands and measure weakest are on the playtest list.

## Campaign

Everything here is on hold seeds and on the finished branch, unless it says otherwise. The same tables on v37 give the same picture: apart from the stars, no difference stands out from chance. The widest gap is among only eight careers: the child got stuck in 4 on v37 and 7 here.

### Where a career gets stuck

Ten tries a stop, then the career counts as stuck. 24 careers each for the first two rows, 8 for the others:

| Player | Stuck | Where |
| --- | --- | --- |
| Beginner decisions, slower hands | 22 of 24 | Big Moo 17, Legend Final 5 |
| Beginner decisions, full speed ("child") | 19 of 24 | Legend Final 14, Big Moo 5 |
| Easy, normal, strong, and four other styles | 0 of 8 each | |

A career that gets through takes 29 to 46 matches to finish the Tour.

### The Legend Final, and a second step of help

Help starts after two defeats: the rival plays at Easy. Lady Pigeon already has a second step: after four defeats she plays at Beginner. The preview gives Big Moo and the Final the same step.

Final won by that try, 80 tries a row (normal and strong: 48):

| | First | By 3 | By 6, today | By 6, with the second step |
| --- | --- | --- | --- | --- |
| Beginner | 0% | 3% | 8% [3, 15] | **76%** [66, 84] |
| Child | 0% | 3% | 14% [8, 23] | **78%** [67, 85] |
| Easy | 13% | 60% | 96% [90, 99] | 100% [95, 100] |
| Normal | 46% | 98% | 100% | not measured |
| Strong | 92% | 100% | 100% | not measured |

Whole careers on the same seeds:

| | Today | With the second step |
| --- | --- | --- |
| Beginner, stuck | 22 of 24 | 1 of 24 |
| Child, stuck | 19 of 24 | 0 of 24 |
| Tries at Big Moo, on average (beginner / child) | 6.3 / 6.5, with 22 who gave up | 5.4 / 5.0, nobody gave up |

Nothing changes before the fifth try, so nobody who is winning today would notice. To switch it on:

- `js/chapters/tour.js`: `helped ? 'easy'` becomes `helped ? (s.finalLost >= 4 ? 'beginner' : 'easy')`
- `js/chapters/buenosaires.js`: `s.mooLost >= HELP_AFTER ? 'easy'` becomes `s.mooLost >= HELP_AFTER ? (s.mooLost >= 4 ? 'beginner' : 'easy')`

### Capt. Salsa

Wins for somebody who has lost to him twice, by how he plays then. 96 matches a cell:

| Salsa plays at | Beginner | Easy | Normal | Strong |
| --- | --- | --- | --- | --- |
| Normal, no help | 0% | 11% | 49% | 80% |
| Easy | 2% | 52% | 80% | 97% |
| Halfway | 26% | 79% | 100% | 100% |
| **Beginner, as today** | 48% [38, 58] | 96% | 100% | 100% |

It is nearly automatic only for players who hardly need it. For the ones the help is meant for it is about even. Every firmer version takes the win from them. **Left as it is.**

### Rival plans

- **How often a rival adapts:** he has a plan at 15 to 32% of the derbies, the most in the Tour. By player: beginner never, easy 13%, normal 13%, strong 41%, brawler 56%. The rest of the time he lost too little, or there is too little evidence of a habit.
- **Do the advertised weaknesses work?** Playing the answer against keeping the habit, with the plan on. 200 pairs a row:

| Plan | The answer is worth | |
| --- | --- | --- |
| Lane | +24.0 points [16.4, 31.6] | Works |
| Press | +6.0 [-1.8, 13.8] | Not shown |
| Receiver | +5.0 [-4.0, 14.0] | Not shown |
| Deep | -2.5 [-11.8, 6.8] | Not shown |
| Distance | -6.5 [-15.8, 2.8] | Not shown |
| Move | -18.0 [-27.4, -8.6] | Cannot be told: the scripted answer plays worse with or without the plan |

- On the tuning seeds "deep" looked worth +10. The hold seeds did not confirm it.
- **What the plan itself does to the habit:** from -9.5 points (receiver, distance) to +6.0 (deep). Only receiver, distance and lane cost anything that can be told from chance, and only just. It nudges, it does not punish.
- So one hint in six is proven good advice. The computer follows the words literally, and a person may do better. No plan was changed.

### Venezuela

Wins at the first try. 20 to 60 matches a cell:

| Stop | Easy | Normal | Strong |
| --- | --- | --- | --- |
| The patio | 72% | 98% | 100% |
| The three towns | 25-33% | 68-83% | 90-100% |
| ¡UNA FOTO! | 15% | 58% | 87% |
| LA QUE FALTA | 20-30% | 65-75% | 85-95% |
| PASE DE ENTRADA | 23% | 68% | 95% |
| LA CASCADA | 18% | 67% | 95% |
| LA CASCADA, with help | 72% | 97% | 100% |

It climbs as it should. A beginner wins 0 to 5% everywhere, and 3% of the last match with help.

Stars, share of matches in which it is earned:

| Star | Before: easy / normal / strong | After |
| --- | --- | --- |
| LA QUE FALTA with Relámpago, their tactic 3 times | 100 / 100 / 100 | 80 / 90 / 75 |
| LA QUE FALTA with the cable car's trick | 90 / 95 / 100 | 45 / 75 / 70 |
| LA QUE FALTA with the wind's trick | 100 / 100 / 95 | 80 / 75 / 80 |
| ¡UNA FOTO!, 3 of his specials | 100 / 97 / 95 | 53 / 52 / 47 |
| PASE DE ENTRADA, 4 saves | 100 / 98 / 98 | 87 / 73 / 55 |

The first three rows have 20 matches a cell, so read them as "no longer free", not as exact. The last two have 60.

**The chip star.** The computer chips once a match or less, and gets the star in 3 to 30% of matches. A player who sets out to chip gets it in 63% [47, 76] (57% on v37), n = 40. So it can be done by somebody who knows how. The card now says it: tap shoot.

### Nicknames

Matches to earn it, for easy, normal and strong players:

| Nickname | Matches |
| --- | --- |
| 50 goals | 102 / 63 / 52 |
| 25 street goals | 98 / 55 / 43 |
| 20 clean sheets | 67 / 53 / 31 |
| 5 rival wins | 173 / 79 / 29 |
| Maestro, 100 | 406 / 230 / 194 |
| **The Acrobat, 15 bicycle kicks** | about 900 for normal |

A player who hunts for bicycle kicks gets one every three matches, so 15 takes about 50 matches, longer than the whole story. Five would take about 17. Eight careers a style: read these as rough.

### Growing up

XP thresholds unchanged. All 36 simulated careers finished the Tour. Career match at which the level comes, the middle one of six careers:

| | Level 3 | 7 | 9 | 10 |
| --- | --- | --- | --- | --- |
| Captain | 3 | 12 | 19 | 24 |
| Keeper | 3 | 12 | 20 | 25 |
| Captain who seldom wins | 3 | 13 | 22 | 27 |
| Captain who mostly wins | 3 | 11 | 17 | 21 |

Somebody who joins late, at match 16, is level 9 at match 24 and level 10 at match 29, about when the story ends.

## For the owner to decide

Try them first: [the preview](#play-it).

| Question | Choices | Suggestion |
| --- | --- | --- |
| Keepers close up | v37 as it is, or the gentler one | Play both. It is a matter of feel |
| Help for Big Moo and the Final | One step, or a second after four defeats | **Add the second step.** 41 of 48 stuck careers become 1. The doubt is only whether a real child gets stuck the way the computer does |
| The Acrobat | 15, 8 or 5 bicycle kicks | Decided by the owner before this report: it stays 15 |
| Venezuela star counts | 3, 3 and 4, or 2, 2 and 3 | Keep 3, 3 and 4 unless a child gives up on them |
| Capt. Salsa's help | As it is, firmer, or in two steps | As it is |
| Venezuela's last match with help | Nearly automatic; could be softer help | Leave it: it is the end of the story |
| The rival's plans | Only the lane hint is proven advice, and the move plan does nothing measurable. Strengthen them, or leave them as talk | Leave until somebody has played against them |
| Newer moves | Leave, or make the weakest stronger | Leave until the playtest |
| Hombre Bala | Leave, or teach the computer to bring him forward | Leave: a person can do it |
| Beginner to Easy, Normal to Hard | Big steps | Leave |

## Only a person can tell

The Wave 3 playtest is still to be done, and nothing here replaces it.

1. Can a child beat Big Moo, and the Legend Final?
2. Does winning against the coached Capt. Salsa feel like winning?
3. Does a rival's plan make you play differently? Do you notice the hint?
4. Are the star counts readable in the middle of a match, and fun?
5. Can a child chip on purpose, with keys and by touch?
6. How often does a person score with a bicycle kick?
7. Does the trick in the Final feel fair, and do you see what beats it?
8. Do VANISHING BALL, Rei's crown, Dinho's invisible move, Chipi's false one and the captain's own powers feel worth picking?

## Play it

```
node tools/wave4a-preview.js
```

Then open `http://localhost:8953/try`. Sixteen short scenes with made-up careers, on an address of its own. It never touches a real career. The purple buttons go back to the list, swap a setting during play, and win or lose at once. The gentler keeper, the firmer Salsa and the second step of help exist **only** in this preview.

## Run it again

```
node tools/balance.js                          the four checks, about a minute
node tools/balance.js report                   every table
node tools/balance.js report --quick           small samples, to see that it works
node tools/balance.js report --only powers --against ../wave4a-base --seeds hold --out <folder>
node tools/w4kit.js                            did play change at all?  34133c4e
```

`--against <checkout>` measures an older version on the same seeds. `W4_THREADS` sets how many threads it uses (4 if left out).

## Checks

| Command | What it covers | Result |
| --- | --- | --- |
| `node tools/balance.js` | The four new checks | All pass, 47 s |
| `$env:JOBS=8; node tools/venezuela-verify.js` on v37 | The whole existing suite, before | 116 of 116, 650 s |
| `$env:JOBS=7; node tools/venezuela-verify.js` on this branch | The same, after | 115 of 116, 709 s |
| `node tools/rivaltalkcheck.js` | The one that failed, after its fix | Passes |
| `node tools/smoke.js 6` | Whole matches at every level | Passes |
| `node tools/wave4a-preview.js check` | Every scene and switch | 16 scenes, 3 switches, good |
| `node tools/w4kit.js` | Fingerprint | `34133c4e` |

**About the one failure.** `rivaltalkcheck` says a strong player may win at most 85% of the late matches against the rival, and measured that on ten careers. They stood at 84% on v37 and at 87% here. Sixty careers each on the same seeds say 78.7% and 80.0%, a change of +1.3 (±3.7): nothing got easier. The check now plays thirty careers for the strong player. The limit of 85 is the same.

`itemcheck` failed now and then before this wave, when a stray volley got into its fireball test. That is fixed in the test: 20 of 20.

In the browser, with made-up careers: the match card, the count during a match ("Beat their tactic 3 times · 1 of 3"), the keeper switch during play, and nearly every scene of the preview, with no errors in the console. Nobody has played whole matches by hand.

## Commits

On `claude/wave4a-balance`, from `7da63a3`:

| Commit | What |
| --- | --- |
| `165d849` | The bench and the method |
| `c3c14a7`, `0892390`, merged in `ec29f30` | The chip fix, the engine's bench and check |
| `a7c874b` | The fireball test |
| `9b14ea4`, `afd9efd`, merged in `f17e788` | First moves count as a foil, VANISHING BALL, the powers' bench and check |
| `260d844`, `1bb7050`, `cdcd60d` | One command for the suite, star against star, the preview |
| `d536874`, `fc44344`, `92a6ad7`, `ce8cba4`, merged in `1d31a3f` | The campaign's bench and check, the counted stars |
| `620297f` | Chips from inside the keeper's reach are not counted as wrongly saved |
| `42663bf` | Thirty careers in `rivaltalkcheck` |

This report and the links to it come after those.

## For Wave 4D

- Raise the version in `index.html` and `sw.js` **once**, after all three branches are in. This branch did not. Changed scripts: `js/game.js`, `js/movetrack.js`, `js/moves/tricksters-c.js`, `js/chapters/venezuela.js`, `js/chapters/venezuela-rules.js`, `js/chapters/venezuela-track.js`. No script was added.
- `js/game.js` has one changed place, in `aiKeeper`. Keep both sides if another branch touched the file.
- After the merge run `node tools/balance.js`. If another branch changed how play goes, the fingerprint changes too: check that the change was meant, then write the new one in [the method](wave-4a-method.md).
- A player on an old version and one on the new cannot tell from the save: nothing in it changed.

## Known limits

- Everybody here is a computer. It does not learn, get bored or look at the hint. Its beginner is a guess at a child, not a child.
- "Stuck" means ten tries in a row by a player who never changes. A child learns.
- The computer uses powers by simple rules. A move that needs an idea measures weaker than it is.
- Several campaign cells have 6 to 24 careers. They show where the trouble is, not the exact share.
- Touch controls were not measured.
