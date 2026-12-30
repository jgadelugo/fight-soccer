# Road to Legend: adding a chapter

[Notebook](road-to-legend.md) · [Career interface](career-interface.md)

A chapter is one file in `js/chapters/` that calls `FS.CareerChapters.add(chapter)`. The career engine is never edited to add one. There are two kinds, and both end up at `FS.CareerChapters[id]`:

| Kind | Example | The chapter brings | The career does |
| --- | --- | --- | --- |
| **Told** | `rio` | Data: fixtures, opponents, talk, rewards | Everything else: order, matches, screens |
| **Runs itself** (has a `plan` function) | `bue`, `par` | Its own state, matches, rules and screens, as pure functions | Saving, awarding, attempts, going in and out |

Use the first unless the chapter needs its own map or cup. A told chapter can still bend a match with `dress`: [Colombia and Mexico](colombia-mexico.md) do.

`add` returns `false`, and says why on the console, when something is wrong. The game then goes on without that chapter. `node tools/chaptercheck.js` checks every registered chapter with the whole game loaded.

```js
FS.CareerChapters.add(ch)            // true or false
FS.CareerChapters.list()             // in order
FS.CareerChapters.get(id)            // or null. FS.CareerChapters.rio is the same object
FS.CareerChapters.info(ch)           // { id, order, name, place, venue, after, own } for either kind
FS.CareerChapters.fixture(id, fx)    // a told chapter's fixture, or null
FS.CareerChapters.captain(ch, id)    // the raw Legend an id stands for, or null
FS.CareerChapters.say(words, ctx, i) // words: a string, a list to pick from, or a function of ctx
FS.CareerChapters.problems(ch, late) // [what is wrong]. late: everything has loaded
FS.CareerChapters.drop(id)           // for checks only
```

**Ids never change once they have shipped.** A save remembers chapters, fixtures, objectives and badges by id. A save that mentions a chapter this copy of the game does not have keeps that part untouched.

## Loading

Script tags in `index.html`, which is also the list the offline copy is made from. Never add a tag for a file that does not exist.

- A told chapter goes right after `js/chapters/rio.js`, before `js/career.js`. One that needs its own courts or somebody from another chapter goes after those files instead, before `js/crewcode.js`.
- A chapter that runs itself goes after `js/roadchapter.js` and before `js/touch.js`, helpers first and the file that calls `add` last.

`FS.Ladder`, `FS.UI` and `FS.Render` load late. Read them inside functions.

## A told chapter

```js
{
  id: 'rio', order: 1, name: 'THE NEIGHBORHOOD', place: 'Rio', venue: 'rio',
  unlock: null,                    // or { after: 'rio' }: that chapter must be cleared
  intro: Words,
  captains: { id: Legend },        // people only this chapter has. Must pass FS.Legends.clean unchanged
  dress: (m, plan) => {},          // optional: the last word on a match of its own fixtures, once it has been made
  fixtures: [Fixture],             // one to nine, in order
  done: { headline, line: Words }, // once it is cleared
  rewards: [Reward],               // once, when it is cleared
}
Fixture = {
  id, kind: 'rival' | 'local' | 'twist' | 'derby' | 'boss', title,   // up to 22 characters
  blurb: Words, twist: 'Only TURBO drops',                            // up to 40
  must: true,                      // only a win moves on. Left out: win or lose
  opponent: 'rival'                // whoever the player's rival is, with the team they have today
    | { captain: id, name, short: 'SIE', kit: { c1, c2, shorts, socks, gk }, gk: starId,
        out: [starId, ...],        // at least two, best first. Anyone in either crew is skipped, so the squad is always legal
        level: 1..10 },            // how grown their players are. Left out: 1
  rules: { venue, difficulty: 'easy', duration: 90, items: null | ['turbo'], ending: 'pens' | 'extra' | 'golden', fight: null | 'timing' | 'moves' },
                                   // left out: the chapter's venue, 'easy', 90, the usual items, 'pens', the player's own setting
  start: { score: [0, 1], meter: [0.5, 0], bin: [[0, 3, 20]], yellow: [[1, 2]] },
                                   // sides are [you, them]. bin: side, place 1 to 3, seconds
                                   // or (ctx) => one of those, or null: a second leg reads ctx.result('first')
  talk: { hello, again, won, lost: Words, heads: ['when you win', 'when you lose'] },
                                   // again: hello after a defeat in this fixture. A rival brings their own talk: leave it out
  scene: { who: 'rival' | captain id, lines: [Words] },               // before the match, up to four lines
  objectives: [{ id, text, test: (report) => bool, rewards: [Reward] }],  // up to three. Kept once earned, in the first match or a replay
  rewards: { done: [Reward], win: [Reward] },                         // once each, the first time
}
Words  = 'text' | ['one', 'of', 'these'] | (ctx) => 'text'
ctx    = { you: 'Barcelona', rival: 'Madrid', signed: 'Zizou' | null, won, lost, chapter, tries,
           result: (fixture) => null | { won, score, pens } }          // an earlier match of this chapter. A preview may leave result out
Reward = { k: 'pack', pack: 'scout' | 'victory' | 'training' | 'rivalry' | 'poach' | 'boss' | 'champion', must: bool, from: [starId] }
       | { k: 'xp', n: 1..60 }      // for each of the four who played
       | { k: 'star', id }          // or 30 XP when the player has that star already
       | { k: 'badge', id, name, icon }
       | { k: 'captain' }           // the player may bring a Legend of their own as captain
```

`must: true` on a pack means the player has to open it before the next match. Use it only where the story needs a new player. Every other pack waits in the hub.

Any played fixture can be played again. A replay gives no XP and no fixture reward, only objectives not yet earned.

`Report` is what happened in the match. A test reads it and changes nothing. See [Report](#report).

## A chapter that runs itself

The contract the Buenos Aires team wrote in `docs/legends/buenos-aires.md`, taken over with two additions: call `add` instead of assigning the object, and `ui`.

```js
FS.CareerChapters.add({
  id: 'bue', v: 1, n: 2, name: 'NO RULES', city: 'Buenos Aires', venue: 'bue', after: 'rio',
  ui: () => FS.BueView,          // its screens. A function, so the file order does not matter

  fresh()                        // State, plain JSON
  read(raw)                      // State, checked and copied, or null
  view(state, ctx)               // its own view model
  plan(state, ctx, attempt, o)   // Plan, or null when something must be settled first. o: { e, leg }
  dress(m, plan)                 // optional: its own rules, on the match FS.CareerMatch.start has just made
  report(m)                      // Facts, plain JSON, once m.done
  finish(state, ctx, plan, result, facts)   // { state, outcome, grants } or null
  act(state, ctx, action)        // { state, grants, passed } or null
  stars(state)                   // { got, max }
  cleared(state)                 // bool
  summary(state)                 // optional, but bring it: { played, won, done, of, next, finale }
})
```

All pure: never change an argument, keep nothing between calls, no randomness but `ctx.random`.

- **Ctx** is the one in `buenos-aires.md`. `boost` in it is each player's level minus one. `ctx.record` `{ w, l }` and `ctx.meetings` `[{ chapter, n, won, score, pens, challenge }]` are everything that ever counted against the rival, this chapter's matches and side challenges included. Show those. A chapter's own state may remember how its story went, never a second count.
- **`ctx.cast`** is there in a Rookie career only: `cast.star(id, at)` is how good a star is here, with `at` whose he is: `'you'`, `'rival'` or the event he plays in. A card that shows ratings asks it first, and `FS.STARS` when there is none. The engine puts the plan in Rookie shape itself, after `plan`.
- **Summary** is where the player stands: matches `played` and `won`, stops `done` `of` how many, the title of the `next` one (`''` at the end), and `finale`: null until cleared, then `{ label: 'REPLAY BIG MOO', e, leg }`, the match YOUR CUP offers again. All zeros, `''` or null in a new chapter are fine.
- **Outcome.rewards** `[{ key, icon, name, text }]` puts words to grants with the same `key`. The career decides what was really given, adds its own (packs), and hands the finished list back as `outcome.rewards` to `paper` and `drawResult`. Show that list, all of it.
- **Plan** is the Plan in [career-interface.md](career-interface.md). Leave `up` out of `sides[0]`: the engine puts the player's training there. `sides[1].up` may come from `ctx.rival.up`.
- **The engine** makes the attempt id, starts the match, calls `dress`, then `report` and `finish` at full time, and saves `state` with the grants in one write. A finish for an attempt that is not open is dropped before the chapter sees it.
- **Ordinary XP, statistics and the rival's record are the engine's.** `finish` returns `outcome.meeting: true` when the match was against the rival, and that adds it to the rivalry.
- **Grants** are given once per `key`, for the whole career:

| kind | What the engine does |
| --- | --- |
| `recruit`, `star` | Signs him: into the bench, into the collection |
| `captain`, `id`, `legend` | That Legend may captain the crew: offered on the captain screen |
| `power`, `power` | The power goes in the player's forge box |
| `trophy`, `id`, `name`, `icon`, `text` | A badge in the career and in the collection. Begin the id with the chapter's own and a dash (`bue-cup`): an old career's Passport then knows where it was won |
| `xp`, `who`, `amount` | XP for `'captain'`, a star id, or `'four'`: everybody who played |

- `act` may return `passed: [starId]`: the rival signs the best of them.

### Its screens

`ui()` has `open(screen, vm, extra)`, `refresh(vm, extra)`, `on`, `screen`, `step(M, dt)`, `tap(x, y)`, `draw(ctx)`, `drawResult(ctx, t, outcome)` and `items()`, the same shape as `FS.CareerView`. `js/roadchapter.js` opens `map` first, sets `on`, and answers these actions:

| Action | What happens |
| --- | --- |
| `{ a: 'play', e, leg }` | `plan`, then the match |
| `{ a: 'open', e }` | screen `event` with `{ e }` |
| `{ a: 'map' }`, `'bracket'`, `'offer'`, `'champion'` | that screen |
| `{ a: 'next' }` | what the match did for the career (`report`), training, then the screen named by the outcome's `next` |
| `{ a: 'sign', id }`, `{ a: 'walk' }`, `{ a: 'seen', what }` | `act`, saved, then the map |
| `{ a: 'crew' }` | the shared line-up screen, and back |
| `{ a: 'packs' }` | the packs that wait, and back. Nothing when there are none |
| `{ a: 'train' }` | the training choices that wait, one after another, and back |
| `{ a: 'rivalry' }` | the rivalry, with its challenges, and back |
| `{ a: 'travel', id }` | another open or finished chapter |
| `{ a: 'back' }` | the career hub |

After a match the full-time screen draws `drawResult(ctx, t, outcome)` in the box `[250, 344, 780, 262]`. CONTINUE opens `paper` with `{ outcome }`. Both get the chapter's outcome with `replay`, `gains`, `rewards`, `rivalry`, `record`, `challenge` and `cleared` from the career put in ([career-interface.md](career-interface.md), Update 2.1).

Every view model handed to `ui()` also has

```js
vm.career = { packs: 0, training: 0,                   // how many wait
              challenge: null | { kind, title },       // the rival is asking for something
              next: null | { id, place } }             // an open chapter, not won yet
```

The map must offer the packs and the training when there are any, and the way to the next chapter once this one is cleared. A cleared chapter keeps its map: say how many stars are missing and where. **Draw without `vm.career` too:** a preview host may leave it out.

The button in focus always leads on. A replay is there to be chosen, never where ENTER lands after a match is settled: whoever only presses ENTER must reach the end of the chapter.

### Words and pictures of its own

[Paris](paris.md) uses all of these. None is needed.

- `SCREENS: ['night']` next to the other fields: more screen names that buttons, `outcome.next` and `to` may use.
- `ACTS: ['sew']`: more actions that go to `act(state, ctx, q)`. Afterwards the map opens, or the screen in `q.to`. A screen name wins over an action.
- `m.paint = { under, over, hud }`, set in `dress`: each `(ctx, m)`, any may be missing. On the ground under the players; over them; with the scoreboard. Not in replays or fights.
- `ctx.claimed`: every reward key of the career so far. For talk, never as the only way to something.
- A `power` grant never pushes out a power the player owns. Won powers have twenty places of their own.

## Report

`FS.Tally.report(m)`, for any career match once `m.done`. All sides are `[you, them]`.

```js
Report = {
  v: 1, score: [3, 2], pens: null | [3, 2], won: true,
  team: [Sums, Sums],            // the counts of Tally, added up
  players: [Tally],              // all eight
  goals:  [{ team, key, assist: key | null, own, clock, special, green, chip, volley, score: [1, 0] }],  // not the shootout. team: who it counts for
  fights: [{ team, key, foe: key, clock }],         // team, key: who won it
  cards:  [{ team, key, red: bool, clock }],
  trailed: 0, led: 2,            // the most goals you were behind, and ahead
  comeback: bool,                // you won after being behind
  late: bool,                    // the goal that decided it came in the last 10 seconds, or after normal time
  clean: bool,                   // you let nothing in
  potm: { team, key },           // player of the match
  extra: { ... },                // only when the chapter put m.extra on the match: what it counted there
}
Tally = { key: 'captain' | starId, team, place: 0..3, pos, legend: bool,
          goals, assists, own, shots, saves, steals, blocks, fights, lost, skills, specials, specialGoals, green, greenGoals,
          chips, volleys, items, touches, yellow, red, hurt }
```

`clock` is seconds played. `green` counts perfect shots, `greenGoals` the ones that went in.

## What the career does around a chapter

Every chapter gets these for free. One that runs itself should know about them, because they change what it is handed.

- **Homes.** `ctx.origin` is one of fourteen or a home of the player's own (`id: 'custom'`), with any name of 12 characters and any two of eight kits. Never list origins by hand.
- **Kits.** `FS.CareerMatch.start` gives the other side an away kit when the two are hard to tell apart. A check of a chapter's own kits should look at `FS.CareerChapters.kit(theirs, yours)`.
- **Squads.** The bench holds up to six. Stars have grown, and so has the rival's crew. Take both from `ctx`; never build them from `FS.STARS`.
- **The rival.** The outcome of a match against them says `meeting: true`. It then counts in the record, the heat and what they say later, and is in `ctx.record` the next time. `replay: true` never counts. What changed comes back as `outcome.rivalry`.
- **Signings.** A `recruit` grant with `passed` lets the rival take the best star passed over. They never take the one being scouted.
- **Packs.** Packs a chapter earns wait on the career's front page and in `vm.career.packs`. A Scout Pack is closed until a theme is picked: `pack.offer` is null until `c.theme(packId, themeId)`.
- **Challenges and scouting matches** run in the player's current chapter, on its pitch, without the chapter being asked.
- **Chemistry.** Bonds grow and signature duos play in every chapter's matches, on both sides, and `ctx.chem` says who gets on with whom. A chapter must be winnable without any. [What to know](chemistry.md#for-chapters-and-the-career-passport).
- **Going on.** A chapter whose `after` is cleared opens by itself.

## Checking a chapter

1. `node tools/chaptercheck.js`: the definition is legal, every squad can be made for every origin, all words come out as text, and every fixture's plan starts a real match.
2. `node tools/roadcheck.js`: whole careers. `node tools/legend21check.js`: the way through a chapter that runs itself, from the Legends menu, with no preview host.
3. Play it. `FS.CareerChapters` is there in the browser console.
