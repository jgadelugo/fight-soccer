# Rookie to Legend · the interface

What the files of Wave 1 promise each other. The plan and its reasons are in
[rookie-to-legend.md](rookie-to-legend.md), everything older in
[career-interface.md](career-interface.md).

## Two sets of rules

A career has `rules`. A save without it is **Classic** and keeps its growth, roster,
opponents, XP and ratings exactly. Nothing writes `rules` into a Classic save. A Rookie
save has `rules: 'rookie'`. Any other value means the save cannot be read: never an
empty place, never Classic. `FS.CareerRules.of(state)` is the only judge.

Classic must stay the same to the last number: every Classic path calls what it called
before, with the same arguments. Rookie code never writes to `FS.STARS`, to a Legend
handed in, or to anything shared.

| Key | What |
| --- | --- |
| `fightsoccer.career.v2` | The Classic career, as always |
| `fightsoccer.career.rookie` | The Rookie career, the same shape and `rules: 'rookie'` |
| `fightsoccer.career.slot` | The one played last: `classic` or `rookie` |
| `fightsoccer.career.rookie.before` | A Rookie career that was replaced, as it was. One that was never played does not push a played one out |
| `<career key>.bad`, `.bad.2`… | A career this game could not read, kept before something took its place |
| `<career key>.hold` | Only while two careers change places |

## `js/careerrules.js` · `FS.CareerRules` (worker A)

Numbers only, no storage. Loads after `stars.js`.

- `CLASSIC`, `ROOKIE`, `of(state)` → `'classic' | 'rookie' | null`
- `POINTS 375`, `LOW 65`, `HIGH 80`, `TOPS 1`, `OUT` (the five ratings), `PRESETS { id: { name, stats } }`
- `legal(stats)`, `fit(stats)`: any five ratings in, the rookie most like them out
- `cap(level)`, `CAPS`, `rank(level)`, `next(level)`, `EACH`, `FOCUS`, `FOCUS_AT`
- `rate(star)`: `FS.rateStar` for somebody who has never been rated, with the keeper curve.
  It leaves the ratings that are shown alone. Once per star: it multiplies into `perk`.

## `js/careergrowth.js` · `G.under(rules)` (worker A)

`G.under('classic')` is `FS.CareerGrowth` itself. `G.under('rookie')` has the same functions:

- `grow(star, picks, level)`: `star` is a rated level 1 rookie and is not changed. Level by
  level from 2: +1 to every rating, then that level's pick, each step held to the level's
  ceiling. Without `level`: 1. The answer is what Classic gives, plus `level` and `cap`.
- `choice(person, star)`, `pick(person, star, id)`, `profile(person, star)`, `pending(person)`:
  the level comes from `person.xp`. The `was` and `now` of an option are the ratings the
  player really has before and after it. An option that would change nothing is `off`.
- `earn(person, ev)`: with `ev.replay`, half of the whole, rounded down, as one part.
  Statistics and marks as in Classic. `ev.xp === false` is still nothing at all.
- `reconcile(person, star)`: the person with every pick this star cannot have taken out, so
  it waits to be chosen again. XP stays. Nothing to do: the same object.
- `retrain(person)`: a copy with no picks. XP, statistics, marks and cups stay.
- `preview(stats, key, level)`: five outfield ratings and the one always trained →
  `{ stats, ovr }` at that level, 10 when it is left out.

Reading a person (`read`, `fresh`, `XP`, `MAX`, `levelOf`, `badges`, `worth`) is the same for both.

## `js/legends.js` (worker B)

- A design made as a rookie has `rk: 1`. `L.clean` keeps it, and makes its ratings legal with
  `FS.CareerRules.fit` when they are not. Its power is any power the creator allows and costs
  no points. A design without `rk` goes through exactly the code it always did, and comes
  out with exactly the keys it always had.
- `L.isRookie(l)`, `L.toRookie(l)` (a copy; the power stays), `L.basic(power)` (a small one without
  a drawback: `grow` becomes `dash`, `wave` becomes `blast`; name, shout, colour and icon stay)
- `L.full(l)`: the design with the old budget, for ladder, draft, online, two players and
  Classic careers. A design without `rk` comes out as `L.clean` gives it. A rookie gets the
  points his power leaves, spread in the shape of his ratings, and no `rk`. The same every
  time, on every device.
- The share code has one more element for a rookie. An old code reads as it did, and so
  does one from a friend with the old game.
- `FS.CareerRules` is only read inside functions, and only for a rookie: several checks load
  this file without it.

`W.makeFor(done, rules)`: the creator for a career captain, under that career's rules. A new
design on the shelf is a rookie. Editing an old design stays under the old rules, and its
rookie self is always a second design, shown before it is made.

## `js/careerrookie.js` · `FS.CareerRookie` (worker C)

- `star(id)`: a star's rookie self, rated, in the shape of an entry of `FS.STARS`, or null
- `captain(legend)`: a design as a captain in a Rookie career: rookie ratings and `L.basic` of
  the power. Always a copy, always what `L.clean` would give back.
- `boss(legend)`: the same with his whole power
- `recruitLevel(levels)`, `foeLevel({ order, kind, n, of })` (a chapter's `order`, the fixture's
  `kind`, its number and how many there are), `picks(star, level)` (what somebody with nobody
  to choose for them has picked: `[{ l, id }]`)
- `dress(plan, who)`: a v2 plan from any chapter in Rookie shape, as a new plan, or null.
  `who = { you: { key: { level, picks } }, rival: the same or null, level, boss }`. The captain is `'captain'` on
  both sides. With `rival` the other side is your rival. Without it everybody there is at
  `level`, with picks of their own. `boss`: the captain keeps his whole power. Your captain's
  power is left as the plan has it: a chapter may have sewn him a better one.

A Rookie plan has `ruleset: 'rookie'` (and `rules: 'rookie'` where the chapter keeps nothing there) and on each side `lv: { captain: 3, tarzan: 2, … }` for all
four, and `up` with the picks. `FS.CareerMatch.start` builds all eight players from
`FS.CareerRookie.star` and the captain designs, grown with `G.under('rookie')`. What a card
says is what plays. A plan with neither is a Classic one. Any other word
is refused, and so is a Rookie plan with a captain who is no rookie or a level missing.

`FS.CareerRival.up(rival, key, base, rules)` and `grow(rival, ev, random, rules)` take the rules last. Without
them they do what they always did.

## The lead

`js/career.js`, `js/careersave.js`, `js/careerfeud.js`, `js/careerchem.js`, `js/careerstory.js`, `js/save.js`, `js/road.js`,
`js/roadchapter.js`, `js/workshophome.js`, the chapters, every `js/career*view*`, `careerprofile.js`, `careercards.js`,
`index.html`, `sw.js` and the documents. `FS.Career.create({ slot: 'rookie' })`; without a slot it is Classic.

- `c.rules`, `c.rookie`, `view().rules`. `c.retrain(key)`: every choice of that player back, or null when there is none.
- `C.lives` `{ classic, rookie }` are the careers the game is using, `C.live` the one played last, `C.newest(slot)`.
- `Road.open(slot)`, `Road.preview()` with `slots: { classic, rookie }`. The screens only ever start Rookie careers,
  so they never replace a Classic one. `S.kept(store)` lists every career
  kept aside, `S.swap(store, key)` brings one back, and `S.doomed(store)` names the one a new start would lose for good.
  What an undo keeps, and what older games make of it: [wave-4b-compatibility.md](wave-4b-compatibility.md).
- A box never writes over text it cannot read or that another game wrote: `write` says `'failed'` and the progress stays in memory.
- A Rookie plan says so in `ruleset: 'rookie'`: a chapter may keep its match rules in `rules`.

## Samples

`tools/rookiefixture.js`, after the game's files are loaded: `classic()`, `rookie()` and `long()` saves, `keeper()`,
`imported()` Legend, `rival()`, `pending()`. All made up. Never use a real save.
