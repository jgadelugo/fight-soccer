# Wave 3A · Interface

What the four parts of [Wave 3A](wave-3a-gameplay.md) agree on. The lead owns this file, `js/career.js`, `js/careertactic.js`, `js/careerfeud.js`, `js/careerchapters.js`, `js/careermatch.js`, `js/careersave.js`, the road and shared screens, `index.html` and the service worker. Everything new asks for Rookie rules first. A Classic career plays, saves and shows exactly what it did.

## The test bench

- `tools/w3kit.js` plays whole Rookie careers through the real engine, with real CPU matches: `open`, `career`, `until`, `log`, `spread`, `pool`, `serve`. One road through Paris takes about 15 s in one thread. Read its header first. Styles are in `STYLES`; add one when a question needs it.
- `tools/w3careers.json` holds 18 made-up careers, each stopped where something can be tried (`rematch salsa dirt derby short revenge moo paris guests night pigeon champion struggler explorer latecomer revengetour final toured`). `require('./w3careers.js').read().derby.save` is the text of the save. Put it under `FS.CareerSave.ROOKIE` in the store that `open` gets.
- `node tools/w3careers.js` makes them again from the recipes in that file. Same recipe, same career.

## A · The rival's plan

`js/careertactic.js` (lead) works out one answer when a derby becomes the next event of a chapter that runs itself, keeps it in `s.tactics['bue:uninvited']`, and never asks again for that fixture. `null` is an answer: an ordinary rival. It gives none after two straight losses, or while `chapter.helping(state)` is true. The derbies are `bue:uninvited`, `bue:revenge`, `par:guests` and `tour:revenge`.

`js/careerrival.js` (A), pure and never throwing on odd input:

- `R.plan(q)` → a plan or `null`. `q = { key, seed, team: { captain, gk, out: [id, id] }, levels: { captain, [gk]: n, [out]: n }, meetings }`. `meetings` are the last two that count, older first: `{ ch, fx, seq, won, score, habits | null }`. The same `q` always gives the same plan. `null` for missing, mixed or weak evidence.
- A plan is small plain JSON: `{ v: 1, id, facts, swap, target }`. `id` is one of `receiver`, `press`, `distance`, `deep`, `move`, `lane`. `swap` is `null` or `{ key, id }`: one of their four and a move that `FS.MoveList.fits(key, id, level)` allows. `target` is `null` or the key of the one who dominates. `facts` holds the numbers the preview quotes. Never a rating, a speed or an accuracy.
- `R.planOk(plan)` → whether this game understands it. It guards the save.
- `R.tell(plan)` → `{ id, icon, title, why, warn, weak }`, words for the preview. `why` is what they saw (“Four of your last six goals had an assist.”), `warn` what they will do, `weak` the way through. One short sentence each: up to 60 characters for `warn` and `weak`, 90 for `why`, 24 for `title`.

`js/rivaltrack.js` (A), after `js/tally.js`, Rookie matches only:

- `T.watch(m)` listens, `T.report(m)` → habits, `T.sound(h)` → whether a habits object from a save can be used. Habits are counts of **your** side in that match, small plain JSON with `v: 1`. The save keeps them on the meeting as `meeting.habits`. No list of inputs or positions.

`js/rivalplan.js` (A):

- `P.apply(m, plan)` wraps methods of that one match for team 1. The chapter's own `dress` wraps after it, so chapter rules have the last word. It also says what they are doing once, early in the match, in the way banners are said. No change to `m.diff`, ratings, `speedOf`, accuracy, meters or keeper timing.

The engine puts the plan on `plan.tactic` and a swap on `plan.sides[1].mv`. The meeting keeps `meeting.tactic = id`. `ctx.tactic` is what the screens show: `{ key, id, icon, title, why, warn, weak }` or `null`. The lead builds the “they have a plan” screen that comes before every derby.

## B · Cities

- Told chapters (Rio): a fixture with `must: true` may have `coach: { after: 2, hint, rules }`. In a Rookie career, after that many losses, the hub offers the coached try and `c.begin({ coached: true })` plays the fixture with `rules` on top of its own. `vm.fixture.coach` is `{ hint }` or `null`. Losses, prize and claim keys are the fixture's own. Turning it down costs nothing.
- Chapters that run themselves: `ctx.rookie` is `true` in a Rookie career. Anything that changes the play of a Classic career is wrong. The shape of `state` may not change, because `read` turns down any other. New optional: `helping(state)`, true while the player gets help in the next event.
- Difficulty before ratings: `K.foeLevel` stays as it is.

## C · The Legend Tour

A chapter that runs itself ([contract](chapter-interface.md)): `id: 'tour'`, `n: 4`, `after: 'par'`, `ruleset: 'rookie'`, `side: true`. Files: `js/chapters/tour-cast.js`, `tour-rules.js`, `tour-art.js`, `tour-view.js`, `tour.js`, already listed in `index.html` in that order.

- `ruleset: 'rookie'` keeps it out of Classic. `side: true` means no champion's pack and no extra championship.
- Five events, `EVENTS[i].e`: `rio`, `kings`, `encore`, `revenge`, `final`. These and the grant keys `tour:<e>:<what>` never change again. `EVENTS[3].who === 'rival'`, and its plan has `foe: 'rival'` and `e: 'revenge'`; its outcome has `meeting: true`.
- `EVENTS.length` is what the engine uses for the length. `level({ kind, n })` → 1 to 10 says how far along a crew is, instead of the city bands.
- New grant: `{ key, kind: 'pack', pack: 'training' }` puts a pack in the hub. Stop 2 uses it. XP is `{ key, kind: 'xp', who: 'four', amount }`.
- The trophy is `{ key: 'tour:final:trophy', kind: 'trophy', id: 'tour-cup', name, icon, text }`. Owning `tour-cup` in the album is what unlocks the emblem; the lead draws and saves the emblem (`js/careeremblem.js`).
- Each event in the view has what a first completion gives and whether it is still to be had: `bonus: { text, once: true, got }`.

## Facts for 3B

What a later stage can read, and where. None of it needs a new save format.

| Fact | Where |
| --- | --- |
| Career | `s.id`. Classic and Rookie are separate saves with their own ids. |
| Attempt | `attempt` on what `c.finish` and `c.own.finish` return. A second finish with the same attempt gives `null`. |
| Player | the key in `s.people`: a star's id out of `js/stars.js`, or `captain` |
| Reward | the key in `s.claimed`, such as `tour:final:xp`. Never given twice in a career. |
| XP before and after | `gains[]`: `before` and `after` are cards with `level`, `rank` and `ovr`; `gained` is all of it |
| From the match or not | `gains[].parts`. The part called `Reward` did not come from the match. A training pack comes later, in the hub, and has no attempt. |
| Challenge route | `c.powers(key).challenge`, and `powers` on the result. See [powers](powers-interface.md). |
| Tour | `s.chapters.tour` in the save; `c.own.view('tour')` for the screens. Trophies `tour-rio` and `tour-cup`. |
| Emblem | `s.emblem` is `'tour'` or absent. `FS.CareerEmblem.draw(ctx, id, x, y, r, dim)`. The cup is in the shared album, so a new career may wear it too. |
| The rival's plan | `tactic` (an id) on the meeting, `s.tactics` for the fixtures. The habits behind it are on `meeting.habits`. |

Synthetic histories: `toured` and `explorer` are rich, `rematch` and `salsa` are sparse, `struggler` lost a lot, `latecomer` has a signing from the middle of the Tour.
