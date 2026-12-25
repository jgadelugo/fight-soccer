# Road to Legend: how the career fits together

[Notebook](road-to-legend.md) · [Adding a chapter](chapter-interface.md)

Files with one job each. They share the shapes below. `tools/careershape.js` checks a value against its shape, `tools/careerfixture.js` has a sample of each.

| File | Object | Job | Never does |
| --- | --- | --- | --- |
| `js/careerchapters.js`, `js/chapters/*.js` | `FS.CareerChapters` | What a chapter is | Progress |
| `js/careergrowth.js` | `FS.CareerGrowth` | Levels, XP, training, traits, special move evolutions, achievements. Pure functions on a Person | Storage, drawing, the rest of the career |
| `js/careerorigins.js` | part of `FS.Career` | The homes, their crews, kits and ready-made captains, and a home of your own | Progress |
| `js/careersave.js` | `FS.CareerSave` | The save's shape: reading, checking, moving old ones over, and never overwriting a newer one | Rules of play |
| `js/careerfeud.js` | `FS.CareerFeud` | The rivalry's rules: heat, meetings, their signings, challenges. `js/career.js` hands it what it needs | Save anything |
| `js/chemistry.js`, `js/careerchem.js`, `js/chemmatch.js`, `js/chemfx.js`, `js/chemview.js` | `FS.Chemistry` and others | Who gets on with whom, and signature duos: [its own page](chemistry.md) | |
| `js/careerhistory.js`, `js/careerstory.js`, `js/careerkeepsake.js`, `js/careerpassport.js` | `FS.CareerHistory` and others | What a career remembers, the words for it, and the Passport: [its own page](career-passport.md) | |
| `js/career.js` | `FS.Career` | The career's rules. The only thing that awards progress | Draw, touch `FS.App`, a match or `FS.Legends.store` |
| `js/tally.js` | `FS.Tally` | Who did what in one career match | Change the match |
| `js/careermatch.js` | `FS.CareerMatch` | A plan into a real `FS.Match`, a finished match into a result | Read or write the save, change `FS.App.cfg` or a shared star |
| `js/careercards.js` | `FS.CareerCards` | Draws a player card, front and back, at any size | Input |
| `js/careerview.js` | `FS.CareerView` | Draws the view model, turns taps and keys into actions | Storage, rules, matches |
| `js/careerprofile.js` | part of `FS.CareerView` | The profile and the training screen | Storage, rules |
| `js/careerreport.js` | part of `FS.CareerView` | The report after a match of a chapter that runs itself | Storage, rules |
| `js/roadchapter.js` | `FS.RoadChapter` | Goes between the career and a chapter that runs itself | Decide rules |
| `js/road.js` | `FS.Road` | The only one that passes things between the others, `js/main.js` and the creator | Decide rules, draw screens |

Load order: `careerchapters`, `chapters/rio`, `careergrowth`, `careerorigins`, `careerhistory`, `chemistry`, `careersave`, `careerfeud`, `careerchem`, `careerstory`, `career` after `forge.js`. `tally`, `chemmatch`, `careermatch`, `chemfx`, `careercards`, `careerview`, `careerkeepsake`, `careerpassport`, `careerprofile`, `chemview`, `road`, `roadchapter` after `offline.js`, before `touch.js`. `FS.Ladder`, `FS.UI` and `FS.Render` load after `career.js`: read them inside functions.

Plain scripts, `'use strict'`, one IIFE each, no build step, no modules, no new libraries. Everything on screen is original: no real clubs, crests or kits.

## Ids

- A star is its `FS.STARS[].id` (`'loco'`). Never save an index.
- `'captain'` is the key of the captain's place. XP and training belong to the place, not to who fills it.
- A ready-made captain is a key of `FS.Career.CAPTAINS`, or a boss id in `FS.Ladder.BOSSES`.
- Chapters, fixtures and objectives by their own ids. A reward's key is `'rio:first:done:0'`: chapter, fixture, when, which one.

## FS.CareerGrowth

```js
G.MAX = 10
G.XP = [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080]   // where each level begins
G.levelOf(xp)            // { level, from, next }   next: null at the top
G.fresh(how)             // a new Person. how: How
G.read(raw)              // a Person, checked and copied, or null. Unknown picks and marks are dropped, never fatal
G.fromV1(xp)             // the Person a version 1 save's XP stands for: same level or better, and every point of passing it had
G.grow(star, picks)      // a copy of a rated star with the training in: { ...star, stats, ovr, perk, sig, traits: [{ id, name, tip, icon }], evo: [{ id, name, tip, icon }] }.
                         // The only place training becomes numbers: cards and matches both use it. Never changes its arguments
G.pending(person)        // how many choices are waiting (levels reached with nothing picked)
G.choice(person, star)   // the oldest one waiting: Choice, or null
G.pick(person, star, id) // a new Person with it picked, or null when it is not on offer
G.earn(person, ev)       // what one match does: { person, gained, parts, before, after, up, marks }.
                         // ev: { tally: Tally | null, pos, won, clean, potm, replay, chapter, fixture, title, xp: bool }. xp false: statistics only
G.profile(person, star)  // { picks: [{ level, name, icon, text }], st: [{ name, n }], marks: [{ icon, text, when }], badges: [{ icon, name, text }] }
G.badges(person)         // achievements out of the statistics: [{ id, icon, name, text }]
```

Levels: **2, 4, 6, 8, 9** train a stat (+3, never over 99, and the choice shows the true gain; one already at 99 is `off`). **3** and **7** a trait. **5** evolves the special move. **10** mastery. A keeper trains reflexes, diving and throwing.

XP: 20 for finishing, 10 for winning, up to 20 for what he did, 5 for player of the match. Every position can reach the 20 by doing its own job. Each kind of action counts a few times and no more, so there is nothing to farm. A replay gives none.

```js
Person = { xp: 0, picks: [{ l: 2, id: 'spd' }], st: { games, wins, goals, assists, saves, steals, blocks, fights, skills, specials, specialGoals, clean, potm, hat },
           how: How, marks: [{ k: 'hat', ch: 'rio', fx: 'turbo', n: 3 }], cups: ['rio'] }
           // picks with l: 0 came with an old save. marks: at most 12, the first of each kind and the best
How    = { k: 'start' | 'pack' | 'rival' | 'mission' | 'gift' | 'captain', pack, ch, fx }
Choice = { level, kind: 'stat' | 'trait' | 'evo' | 'mastery', title, left: 1,   // left: how many more after this one
           options: [{ id, name, icon, text, was, now, off: bool }] }             // was, now: numbers for a stat, else null. two to six
```

## FS.CareerSave

A Rookie career has its own key and the same shape: [rookie-interface.md](rookie-interface.md). `Save.open(storage, slot)`
and `C.create({ storage, random, slot })` take `'classic'` (the default) or `'rookie'`.

```js
Save.KEY = 'fightsoccer.career.v2'   Save.OLD = 'fightsoccer.career.v1'
Save.read(object)        // a state that can be played, or null. Takes version 1 too, and moves it over
Save.open(storage)       // a Box, the only thing that touches storage
Box.load()               // { how: 'none' | 'ok' | 'broken', s }
Box.write(s)             // 'ok' | 'failed' | 'newer'. newer: another tab has gone further, and nothing was written
Box.newer()              // the state another tab wrote since we last read or wrote, or null
```

- Version 2 has its own key. The version 1 text is **left where it is**, so an old tab still running the old game can never write over new progress. It is read only when there is no version 2.
- `rev` goes up by one with every write, `id` says which career it is. Before each write the box compares what is stored with what it last saw. If it changed, it does not write.
- A part it does not know is kept. A part that is missing gets its default. Only a save that cannot be played is `broken`.

```js
State = { v: 2, id: 'k3f9a1', rev: 12, seq: 7, origin: 'barcelona' | { custom }, captain: { kind: 'ready', id } | { kind: 'custom', legend }, captainOpen, captainDone,
          team: { gk, out: [id, id], bench: [id] }, people: { captain: Person, loco: Person },   // everyone who was ever signed keeps his Person
          rival: { captain, gk, out: [id, id], bench: [id], people: { id: { xp } } },
          chapter: 'rio', chapters: { rio: { fx: { first: { plays, won, score, pens, lost } }, goals: ['pickup:clean'], cleared: false, state: null } },
          meetings: [Meeting], packs: [{ id, kind, offer: [id], must, ch, fx }], claimed: [key], signing: null | { you, rival, replaced }, badges: [{ id, name, icon }] }
Meeting = { ch, fx, seq, won, score, pens, ... }     // every match against the rival, oldest first
```

`fx[id].won`, `score` and `pens` are the first result that moved the story on. `lost` counts defeats in a fixture that must be won.

## FS.Career

```js
C.ORIGINS, C.CAPTAINS, C.origins(), C.cards(legends)     // as before
C.create({ storage, random })
C.live                   // the career the game itself is using, or null
C.newest()               // the text of the newest progress there is, for a backup: from memory when the last write failed

c.load(peek)             // 'none' | 'ok' | 'broken'. peek: write nothing, not even the album
c.exists()  c.saved      // saved: false when the last write failed
c.notice()               // text to show once, or '' (another tab went further, a result could not be kept)
c.sync()                 // looks for newer progress from another tab and takes it. true when it did. Safe any time
c.start(originId)
c.lineup({ gk, out })    // or [a, b]
c.begin(what)            // Plan, or null when something must be settled first. what: nothing for the next match, { fx } for one already played
c.finish(result)         // Outcome, or null for anything but the open attempt
c.quit(attemptId)
c.choose(starId, packId) // opens nothing by itself: { you: Card, rival: Card | null, replaced: Card | null } or null
c.choice(key)            // Choice or null
c.train(key, optionId)   // Card or null
c.captain(legend | null)
c.view()  c.profile(key) // Profile, or null
c.travel(chapterId)      // makes an open or finished chapter the current one. true or false

// For a chapter that runs itself (chapter-interface.md). js/roadchapter.js is the only caller.
c.own.view(id)              // ch.view(state, ctx), or null
c.own.begin(id, o)          // the chapter's Plan with a new attempt id and sides[0].up put in, or null
c.own.finish(result, facts) // { outcome, gains, rewards, training, rivalry, replay, record, challenge, cleared }, or null: "Update 2.1" below
c.own.act(id, action)       // the chapter's act, saved with its grants. true or false
c.own.signing()             // who your rival signed because of the last act: { you: Card | null, rival: Card, replaced } or null
```

Rules:

- Every method that changes something writes before it returns. An offer is drawn and saved in the same write as the result that earned it, so no refresh can reroll it.
- **Two tabs.** `begin` and every choice look first. If another tab went further they take its progress, do nothing else, return null and leave a notice. `finish` puts the result onto the newest progress when it is the same career and that fixture has not moved on. Otherwise the result is dropped, and the notice says so.
- The open attempt is only in memory. Closing the page forgets it: no result, no XP.
- Signing puts the new player **on the bench**. The player says who makes room.
- The suggestion looks at ratings with training in, the balance of defenders and attackers with the captain counted, and specials that work at different moments. It says why, in a few words.
- The rival signs the best of what was passed over, in place of their weakest outfielder.
- A fixture not marked `must` moves on win or lose.
- A reward is given once per key, however it is reached. A replay gives objectives not yet earned and nothing else.
- With one chapter cleared, the next one is `open`. `travel` goes there and back. The team, the rival and everybody's growth go along.
- Until update 1.3 only `scout` packs are given out. A fixture that owes another kind leaves its key out of `claimed`, so it can be made good later.

## FS.Tally and FS.CareerMatch

```js
FS.Tally.watch(m)        // starts counting: gives this one match its own credit()
FS.Tally.report(m)       // Report, in chapter-interface.md. null for a match nobody watched
FS.CareerMatch.start(plan, prefs)   // Match or null
FS.CareerMatch.result(m)            // Result or null
FS.CareerMatch.end()
Plan   = { v: 2, attempt: 'c3', chapter: 'rio', fixture: 'first', n: 1, kind, title, replay, venue, difficulty, duration, items: null | [key], ending, fight: null | 'timing' | 'moves',
           start: null | Start, sides: [Side, Side] }
Side   = { name, short, full, kit, captain: Legend, gk, out: [id, id], up: { captain: picks, loco: picks } }   // missing: nobody trained
Result = { attempt, score, pens, winner, report: Report | null }
```

A grown player is a copy that belongs to one match. `FS.STARS`, `FS.TEAMS`, saved Legends and share codes stay as they were. `FS.rateStar` multiplies into the `perk` it is given, so never run it on a star that has been rated. `m.career` marks a career match for the rest of the game: it never counts for the run of wins or the ladder.

## What the screens get

```js
Card = { key, id, n, num, pos, legend, star,          // star: the grown copy, for FS.Render.figure's look. Read only
         ovr, stats, base: { ovr, stats },            // base: before any training
         special: { name, tip, icon }, evo: [{ id, name, tip, icon }], perk: 'text', traits: [{ id, name, tip, icon }],
         level: 1..10, xp, from, next, pending: 0 }   // pending: training choices waiting

VM = { saved, origin: Origin, stage: 'match' | 'pack' | 'captain' | 'cleared',
       chapter: { id, n, name, place, venue, intro, cleared, line, own, done, of, next, stars },
       chapters: [{ id, n, name, place, venue, own, state: 'now' | 'done' | 'open' | 'locked', done, of, stars }],
       rival: { origin, captain: Card, line, record: { w, l }, last: null | { won, score, pens }, team: [Card x4], signed: null | Card },
       fixtures: [{ id, n, kind, title, state: 'done' | 'next' | 'locked', result: null | { won, score, pens }, goals: { got, of } }],
       fixture: { id, n, kind, title, blurb, twist, retry, must, scene: null | { who: Card, lines: [text] }, goals: [Goal],
                  opponent: { name, kit, line, captain: Card, team: [Card x4] } },
       team: { captain: Card, gk: Card, out: [Card, Card], bench: [Card], suggested: { gk: id, out: [id, id], why: text } },
       pack: null | { id, kind, name, must, offer: [Card] },   // the next one to open
       packs: 0,                                                // how many are waiting
       signing: null | { you, rival, replaced }, captain: { unlocked, custom }, training: [key], badges: [{ id, name, icon }],
       summary: null | { record, played, won, stars, replay, favorite: Card, team: [Card] } }
Goal = { id, text, got: bool, reward: '+10 XP' }

Outcome = { attempt, chapter, fixture, n, kind, title, replay, won, score, pens, headline, line,
            opponent: { name, kit, captain: Card }, record: { w, l }, gains: [Gain x4], goals: [Goal + fresh: bool],
            rewards: [{ icon, name, text }], potm: null | { name, you: bool }, cleared: bool, next: stage, training: [key] }
Gain    = { card: Card, gained, parts: [{ text, n }], before: { level, xp }, after: { level, xp }, up: bool, marks: [{ icon, text }],
            badges: [{ icon, name, text }] }              // achievements this very match earned
Profile = { card: Card, how: 'Signed from the first pack in Rio', since: text, active: bool, picks, st, marks, badges, cups: [{ icon, name }] }
```

`score` and `pens` are always `[you, them]`. `record.w` is your wins.

## FS.CareerView

```js
V.open(screen, vm, extra)  V.refresh(vm, extra)  V.on = (action) => {}  V.screen
V.step(M, dt)  V.tap(x, y)  V.draw(ctx)  V.drawResult(ctx, t, outcome)
V.items()                  // [{ id, x, y, w, h, label, off, on }] on show now, for the checks
```

| Screen | Needs | Shows | Actions |
| --- | --- | --- | --- |
| `origin` | `extra.origins`, `.replace`, `.broken` | who you are; asks first when a career would be lost | `{ a: 'start', origin }`, `back` |
| `hub` | vm, `extra.notice` | the rival, the fixtures, the next match | `play`, `{ a: 'replay', fx }`, `{ a: 'go', to }`, `back` |
| `lineup` | vm, `extra.fresh`: a new signing | your four and the bench. SUGGESTED says why. A card opens the profile | `{ a: 'lineup', gk, out }`, `{ a: 'profile', key }`, `back` |
| `pack` | vm.pack | the reveal (a tap skips it), then the cards. Choosing asks once | `{ a: 'choose', id, pack }`, `back` |
| `news` | `extra.signing` | who you signed, and who the rival did | `next` |
| `train` | vm, `extra: { key, card, choice }` | one training choice: what it was, what it becomes | `{ a: 'train', key, id }`, `{ a: 'later' }` |
| `profile` | vm, `extra: { profile, from }` | the card, big; its other side; next and previous player | `{ a: 'profile', key }`, `{ a: 'go', to: 'train', key }`, `back` |
| `captain` | vm, `extra.shelf` | bring a Legend, or stay | `{ a: 'captain', how: 'create' \| 'shelf' \| 'stay', i }`, `back` |
| `summary` | vm.summary | the chapter is yours | `{ a: 'replay', fx }` or `{ a: 'replay', e, leg }`, `back` |

After full time there is no second screen of the same news: `drawResult` shows the XP, then CONTINUE goes to the first training choice, a new pack, the captain, or the hub.

Presses in the first 0.25 s of a screen are ignored. Every action is sent once per press. **On a phone held sideways the whole 1280x720 is about 13 cm wide**: buttons at least 60 high, nothing anybody needs to read under 20, names and numbers 24 and up. The arrow keys walk between the same buttons, Enter presses, Escape is back (on `news` and `train` it carries on), and the focus is always visible once a key is used. Emoji through `FS.Render.emoji`, people through `FS.Render.figure`.

## FS.Road

`open()`, `preview()`, `news()`, `step(M, dt)`, `tap(x, y)`, `draw(ctx)`, `finished(m)`, `quit(m)`, `after(m)`. The screens are App state `'career'`.

## Update 1.3: collection and recruitment

| File | Object | Job | Never does |
| --- | --- | --- | --- |
| `js/collection.js` | `FS.Collection` | The album: every star ever signed, on this device, over all careers | Progress in a career |
| `js/careerscout.js` | `FS.CareerScout` | What is in a pack, what a mission asks, who plays in a scouting match. Pure functions | Storage, drawing |
| `js/careeralbum.js` | `FS.CareerAlbum` | Draws the album and the scouting board, for `FS.CareerView` | Storage, rules |

`collection` loads after `careergrowth`, `careerscout` after it, `careeralbum` before `careerview`.

### FS.Collection

```js
Col.KEY = 'fightsoccer.collection.v1'
Col.RARITY = { common, rising, star, elite, legend }   // each { id, name, color, icon, n: 1..5 }
Col.rarity(starId)          // one of those ids
Col.clue(starId)            // one line under a locked silhouette: how to get him
Col.REWARDS                 // [{ id, at: 6, icon, name, text }] how many different stars, and what that gives
Col.read(raw)               // checked and copied, never null: anything unusable is left out
Col.merge(a, b)             // everything that is in either. Order does not matter, nothing ever goes down
Col.open(storage)           // the album:
al.load()
al.saved
al.sign(starId, { career, origin, ch, how })   // { fresh: bool, times, frame }. The same career counts a star once
al.best(starId, level)  al.cup({ id, name, icon })  al.note(career, { origin, chapters })
al.has(starId)
al.view()                   // Album
al.data()                   // the newest text, for a backup
Album = { got, of, stars: [{ id, card: Card, rarity, got: bool, times, frame: 0..3, best: level, clue }], rewards: [{ id, at, icon, name, text, got: bool }], next: null | reward,
          cups: [{ id, name, icon, times }], careers: 0 }
```

Every write reads what is stored first and merges, so two tabs only ever add. It is never cleared by a new career, by a restore, or by a damaged career save. Signing somebody again in a later career is not a loss: his frame goes from plain to bronze, silver and gold (1, 2, 4 and 7 careers).

### Packs

A pack is `{ id, kind, must, ch, fx, themes: null | [themeId x3], theme: null | id, offer: null | [starId] }`. Themes and offer are drawn and saved at once, so nothing can be rerolled.

| kind | When | What is in it |
| --- | --- | --- |
| `scout` | the first match, and now and then | choose one of three packs by its theme, then one of three players |
| `victory` | every third win | one of two players |
| `training` | a chapter's reward | one of three of your own players gets 30 XP |
| `rivalry` | beating the rival when it matters | one of two, better odds of a star |
| `poach` | beating a crew | one of the two who just played against you |
| `boss` | beating a boss | one of three, at least one elite |
| `champion` | winning a chapter | one of three, at least one legend |

Never anybody who is in the crew or with the rival. With nobody left to offer, a pack turns into 30 XP for the whole crew. The rival signs the best of those passed over from `scout`, `boss` and `champion` packs. Their bench holds two; the weakest goes free.

The crew holds the captain, a keeper, two on the pitch and a bench of six. With a full bench, signing asks who leaves. Whoever leaves keeps his level and his record and may be signed again.

### Scouting

Every star has a mission: a small match with one condition. One target at a time. Win and meet the condition, and he signs, without luck. After three tries the condition is dropped and a win is enough: nobody is out of reach. A star with the rival is a **challenge** instead (update 1.4). Scouting matches give XP for the first two between story matches, then none.

```js
Mission = { star: Card, title, text: 'Survive Oscarzilla and win', tries, easy: bool, state: 'open' | 'on' | 'done' | 'rival' | 'mine' }
```

```js
Sc.PACKS[kind]                 // { id, name, icon, text, n, rival }   n: how many cards. rival: they sign the best of those passed over
Sc.THEMES[id]                  // { id, name, icon, text }
Sc.themes(ctx, random)         // three theme ids for a scout pack, each with somebody in it
Sc.offer(kind, ctx, random)    // [starId], none twice, never empty while somebody fits
                               // ctx: { free: [starId], crew: [starId], beaten: [starId], theme: id | null, from: [starId] | null, target: id | null }
Sc.mission(starId)             // { id, title, text }
Sc.fixture(starId, tries)      // a Fixture as in chapter-interface.md, kind 'side', with him in the other team
Sc.met(starId, report, tries)  // did they do it. Always a win at least; after Sc.EASY tries only that
```

### New in FS.Career

```js
c.theme(packId, themeId)         // draws the offer. true or false
c.choose(starId, packId, leaves) // leaves: who goes when the bench is full. For a training pack, who trains
c.drop(starId)                   // lets somebody on the bench go. true or false
c.target(starId | null)          // whom you are scouting
c.begin({ scout: true })         // the match for the target
c.missions()                     // [Mission], the target first
c.album()                        // Album
c.start(originId, friendId)      // friendId: somebody from the album comes along, once that reward is won
```

VM adds: `team.full: bool`, `pack.themes: null | [{ id, name, icon, text }]`, `pack.text`, `packList: [{ id, kind, name, icon }]`, `album: { got, of, fresh: [id] }`, `scouting: null | Mission`. A Card adds `rarity` for a star. Outcome adds `scouting: null | { star: Card, met: bool, signed: bool, text }`. `kind: 'side'` is a scouting match.

### New screens

| Screen | Needs | Shows | Actions |
| --- | --- | --- | --- |
| `pack` | vm.pack | themes first (`{ a: 'theme', pack, id }`), then a reveal worth watching and easy to skip, then the choice. Full bench: who leaves | `{ a: 'choose', id, pack, leaves }` |
| `packs` | vm.packList | what is waiting | `{ a: 'open', pack }`, `back` |
| `album` | `extra.album` | silhouettes and clues, frames, progress and rewards | `{ a: 'card', id }`, `{ a: 'go', to: 'scouting' }`, `back` |
| `scouting` | `extra.missions` | the board: pick a target, play for him | `{ a: 'target', id }`, `{ a: 'scout' }`, `back` |
| `lineup` | | LET GO for a bench player, asked once | `{ a: 'drop', id }` |

## Update 1.4: rivalries

| File | Object | Job | Never does |
| --- | --- | --- | --- |
| `js/careerrival.js` | `FS.CareerRival` | What the rival remembers, says, becomes and wants. Pure functions | Storage, drawing |
| `js/careerrivalry.js` | part of `FS.CareerView` | The rivalry screen | Storage, rules |

`careerrival` loads after `careerscout`, `careerrivalry` after `careerprofile`.

### Origins

`C.ORIGINS` holds fourteen crews in seven pairs: Barcelona and Madrid, Brazil and Argentina, Portugal and Spain, Mexico and USA, Colombia and Venezuela, Milan and Turin, London and Manchester. All are made-up street crews with kits and captains of our own, and no pair is stronger than another. `C.origins()` gives all fourteen, each pair next to each other.

A home of your own: `c.start({ custom: { name, crew, kit, rival, rivalCrew, rivalKit } }, friendId)`. Names go through `C.cleanName` (12 characters, crews 18, the creator's word list). Kits are indexes into `C.KITS`, which hold eight each easy to tell from the others. In the save, `origin` is that object, and its `id` on screen is `'custom'`.

The rival stays the same person in every chapter.

### FS.CareerRival

```js
R.HEAT                        // five steps: [{ at: 0, name, icon, text }]
R.level(heat)                 // { n: 0..4, name, icon, text }
R.tags(report, won, pens)     // what was memorable, strongest first: ids of R.TAGS. Works without a report, from the score
R.TAGS[id]                    // { icon, text, you: bool }   you: it flatters you
R.heatAfter(heat, meeting)    // 0..100. Cools a little with every match against somebody else
R.grow(rival, ev, random)     // a new rival after one of your matches: XP, now and then a signing of their own, and who starts.
                              // ev: { story: bool, meeting: bool, yourLevel, free: [starId], chapter }
R.up(rival, key, base)        // picks for one of theirs: the way that crew trains
R.talk(when, ctx)             // when: 'hub' | 'hello' | 'won' | 'lost' | 'signed' | 'challenge'. won, lost: how it went for you
                              // ctx: { you, rival, captain, meetings, heat, signing, tries, chapter, seq }
R.challenge(ctx)              // null, or { id, kind: 'revenge' | 'dare' | 'stake', title, text, reward, star: starId | null, fixture: Fixture }
R.profile(ctx)                // the parts of Rivalry that are words and counts
Meeting = { ch, fx, n, seq, won, score, pens, tags: [tagId], hero: key | null, fights: [2, 1], cards: [1, 0], challenge: null | kind }
```

What they say comes from what happened: thrashings, late winners, penalties, fights, red cards, hat-tricks, signings, streaks, a comeback, a clean sheet. A line stays until you have met them again, so quitting a match never changes it.

**The rival grows with you.** They earn XP for every story match you play, are never above your level nor more than one below it, and train to a plan of their own. Now and then they sign a free star by themselves (never your scouting target). The star you passed up last keeps the shirt, so you do meet them again.

**Challenges.** One at a time, and a new one only after another match in between:

- `revenge`: you lost the last one and want it back. A win gives a rivalry pack.
- `dare`: they lost, and pick a silly rule. A win gives 30 XP for the four who played.
- `stake`: win, and one of their stars joins you. You name the star. After three tries for the same star they play a level down. This is how a star with the rival can always be had.

After two lost meetings in a row, every challenge is on easy. Losing one costs nothing but pride. XP counts as for a scouting match.

### New in FS.Career

```js
c.rivalry()                 // Rivalry
c.stake(starId | null)      // whom you want from them. true or false
c.begin({ challenge: true })
```

VM adds `rivalry: { heat, level: { n, name, icon, text }, streak: { you: bool, n }, challenge: null | { kind, title, text, reward, star: null | Card } }`. Outcome adds `rivalry: null | { before, after, level, tags: [{ icon, text }], signed: null | Card, theirs: null | Card }` (signed: a star you won from them; theirs: a signing of their own). `kind: 'challenge'` is such a match.

```js
Rivalry = { origin, rival: Origin, captains: [Card, Card], heat, level, record: { w, l }, goals: [9, 7], fights: [3, 2], pens: { w, l }, streak: { you, n },
            best: null | { score, place }, worst: null | { score, place },
            matches: [{ place, title, won, score, pens, tags: [{ icon, text }], hero: name | '' }],   // newest first
            moments: [{ icon, text, when }], team: [Card x4], bench: [Card], signings: [{ card: Card, text }],
            challenge: as in VM, stakes: [Card] }                                                     // stakes: who may be asked for
```

| Screen | Needs | Shows | Actions |
| --- | --- | --- | --- |
| `rivalry` | `extra.rivalry` | heat, the record, matches, moments, their crew, the challenge | `{ a: 'challenge' }`, `{ a: 'stake', id }`, `back` |
| `origin` | `extra.origins` | seven rivalries, then which side; or a home of your own | `{ a: 'start', origin: id \| { custom }, friend }` |

## Update 2.1: one career, whatever the chapter

Nothing outside a chapter's own files may ask which chapter it is. What the shared screens need to know comes in one shape for both kinds.

### Where a chapter stands

```js
Stars  = null | { got, max }
Replay = null | { label: 'REPLAY THE FINAL', fx } | { label: 'REPLAY BIG MOO', e, leg }

vm.chapter      // + own: bool, done, of, next: 'THE TITLE' | '', stars: Stars. done and of count stops on the map
vm.chapters[i]  // + done, of, stars. of is 0 when the chapter does not say
vm.summary      // + stars, replay. played and won are null when the chapter does not say
```

A told chapter's stars are its objectives. One that runs itself has `stars(state)` and, for the rest, the optional `summary(state)` ([chapter-interface.md](chapter-interface.md)). Without it, or if it throws, the career hides those numbers and YOUR CUP has a way in instead of a replay. `vm.fixtures` is empty for such a chapter: never index into it. `{ a: 'replay' }` sends back what `replay` holds.

### One record

`vm.rival.record` is **the** record against the rival: every story match and side challenge that counted, wherever it was played. Replays never count. It is kept as a count, because the list of meetings is capped. Chapters get the same two things as `ctx.record` and `ctx.meetings` and must not keep a count of their own beside it.

### What was earned

`rewards` in what `c.own.finish` returns is the list of what the save really got, from the chapter's grants and from the career (packs) together, once each. The chapter's `outcome.rewards` only lends words: an entry with the `key` of a grant gives it a name, an icon and a text. Nobody adds the two lists up.

### After a match of a chapter that runs itself

full time → the chapter's `paper` (its story, its stars, **all the prizes**) → the shared `report` → training choices → where the chapter's outcome says.

```js
V.open('report', vm, { report: Progress, seen: bool })     // seen: they have been here before (back from a pack): no animation
Progress = the chapter's own outcome +
  { won, replay, gains: [Gain x4], rewards: [{ icon, name, text }],
    rivalry: null | { before, after, level, tags: [{ icon, text }], signed: null | Card, theirs: null | Card },
    record: { w, l }, challenge: null | Challenge,         // challenge: only when this match brought it
    cleared: bool }                                        // this match finished the chapter, for the first time
```

It shows XP, levels, achievements, the rivalry, a new challenge and what waits (`vm.packs`, `vm.training`). It does not list the prizes again. Actions: `{ a: 'next' }` (also Escape), `{ a: 'go', to: 'packs' | 'pack' | 'rivalry' }`, `{ a: 'profile', key }`. Whatever is opened from it comes back to it. A replay in which nothing happened skips it.

When a chapter's `act` lets the rival sign somebody, the shared `news` screen tells it, then the map.

### Where BACK goes

`FS.Road` remembers one **camp**: the screen the shared ones lead back to. The hub, unless they were opened from a chapter's own screen or from the report. A side match started from a chapter ends on that chapter's map. A cleared chapter keeps the line-up, its captain, its packs and training.

### The way in

`FS.Road.preview()` gives the Legends screen `{ state: 'none' | 'broken' | 'ok', news: 'STOP 3 OF 8  ·  TALENT SCOUT', vm }`. `vm` is the whole view model, or null. It reads the save and writes nothing.
