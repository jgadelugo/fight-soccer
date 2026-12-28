# The Legend Tour

Five optional matches after Paris in a Rookie career. It is a self-running chapter
(`docs/legends/chapter-interface.md`): `id: 'tour'`, `v: 1`, `n: 4`, `after: 'par'`,
`ruleset: 'rookie'`, `side: true` (no champion pack). Classic does not list it.

| File | What |
|---|---|
| `js/chapters/tour.js` | state, plan, finish, grants, view model (`FS.CareerChapters.add`) |
| `js/chapters/tour-cast.js` | crews, legends, squads, words (`FS.TourCast`) |
| `js/chapters/tour-rules.js` | each crew's trick and the match facts (`FS.TourRules`) |
| `js/chapters/tour-art.js` | drawing pieces, the cup and the emblem (`FS.TourArt`) |
| `js/chapters/tour-view.js` | map, event, paper, champion (`FS.TourView`) |

Checks: `node tools/tourcheck.js`, `node tools/tourviewcheck.js`.
Measurements: `node tools/pacing.js stops | tricks | routes`.

## The stops

Stops 1 to 4 move on once finished, won or lost. The final has to be won. Each
stop's one-time bonus is told on its screen before kickoff. A replay
(`replay: true`) gives no bonus and no meeting; the career's own half XP applies.

| # | id | Title | Crew | Level | Trick | Way through | Bonus (claim key) |
|---|---|---|---|---|---|---|---|
| 1 | `rio` | Return to Rio | Capt. Salsa | 8 | a low wall that does not come out and slides slowly | a pass 230 px or more across the pitch leaves it standing 0.8 s | Rio Bottle Cap, trophy `tour-rio` (`tour:rio:keepsake`) |
| 2 | `kings` | Street Kings | King Kilo | 8 | a second player chases your ball; more punches and slides | pass as they rush in: they run on for 0.8 s | training pack (`tour:kings:training`) |
| 3 | `encore` | Paris Encore | Mme Ourlet | 9 | Paris's crowd meter for both sides | variety, assists, defending | +50 XP (`tour:encore:xp`) |
| 4 | `revenge` | Rival's Revenge | your rival | 9 | only what the career announces (`ctx.tactic`) | its `weak` line | +60 XP (`tour:revenge:xp`) |
| 5 | `final` | The Legend Final | Coco Corona | 10 | everybody attacks, slow to get back | win it and pass long | +80 XP and trophy `tour-cup` (`tour:final:xp`, `tour:final:trophy`) |

XP is `who: 'four'`. All crews play `normal`. Nobody is quicker, stronger or more
accurate than usual: each trick is a change of choice, wrapped onto the one match
in `dress`. Being wrong-footed (stops 1 and 2) is said on the pitch.

Stars (three a stop):

| Stop | Stars |
|---|---|
| rio | win; score from a pass; let in one at most |
| kings | win; win without throwing a punch; no red card |
| encore | win; two ovations; score from a pass |
| revenge | win; score first; win by two |
| final | win; score within 4 s of winning the ball; let nothing in |

**Help.** After two losses in a row in the final, the final is played on `easy`
and your star meter starts half full. After four it is played on `beginner`, as with
Lady Pigeon (since v39). The event screen says so. Same prize. Stops 1 to 4 need no
help, since they move on anyway.

**Crews.** `FS.TourCast.squad` picks a keeper and two outfielders who are not among
your four: first the crew's favorites you do not own and your rival does not
field. No dice, so a reload agrees. Salsa's and Madame Ourlet's legends are the
ones from Rio and Paris; King Kilo and Coco Corona are new and within budget.

## State

```js
{ v: 1, at: 0..5, last: '<attempt>', played: n, finalLost: n,
  events: { rio: { played, won, best: { score: [y, t], pens: null | [y, t] }, stars: [b, b, b] }, ... } }
```

`read` accepts only this shape, with counts that agree, and never throws.

## For the career

- The Tour is cleared when the final is won (`at === 5`). Its id goes into the
  profiles' cups like any chapter.
- The emblem drawn here (`FS.TourArt.emblem`) is what the Tour's own screens show.
  Wearing it on the shirt is not part of this chapter.

## Measured

`node tools/pacing.js stops 102`: the computer plays your side, the three saved
careers that have won Paris, 102 matches a cell, step 60. Win rates:

| stop | easy | normal | strong |
|---|---|---|---|
| rio | 26% | 73% | 86% |
| kings | 34% | 66% | 84% |
| encore | 25% | 51% | 79% |
| revenge | 26% | 52% | 81% |
| final | 12% | 37% | 71% |
| final, helped | 46% | 75% | 94% |

`node tools/pacing.js tricks 150`: a normal player against the same stop with the
trick and without it, and one who does what the screen says (win rate with / without):

| stop | plays as usual | does what the screen says |
|---|---|---|
| rio | 68% / 52% | 64% / 53% |
| kings | 63% / 62% | 70% / 45% |
| final | 36% / 53% | 45% / 51% |

At Rio the wrong-footing also happens to somebody who switches play without
meaning to, so the wall makes the stop easier than no wall, and doing it on purpose
adds nothing the computer can show. A person should try it.

How fast XP comes in over a whole career: [measured pacing](wave-3a-gameplay.md#measured-pacing).
