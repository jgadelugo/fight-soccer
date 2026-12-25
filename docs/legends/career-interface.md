# Road to Legend: how the career fits together

Four files, each with one job. They share the shapes below. `tools/careerfixture.js` has a sample of each.

| File | Object | Job | Never does |
| --- | --- | --- | --- |
| `js/career.js` | `FS.Career` | Rules and the save. The only thing that awards progress | Draw, touch `FS.App`, a match or `FS.Legends.store` |
| `js/careermatch.js` | `FS.CareerMatch` | A plan into a real `FS.Match`, and a finished match into a result | Read or write the save, change `FS.App.cfg`, change a shared star |
| `js/careerview.js` | `FS.CareerView` | Draws the view model, turns taps and keys into actions | Storage, rules, matches |
| `js/road.js` | `FS.Road` | The only one that passes things between the other three, plus `js/main.js` and the creator | Decide rules, draw screens |

Load order: `career.js` after `forge.js`. `careermatch.js`, `careerview.js`, `road.js` after `ladder.js`, before `touch.js`. `FS.Ladder` and `FS.UI` do not exist yet when `career.js` loads: read them inside functions.

Plain scripts, `'use strict'`, one IIFE, no build step, no modules, no new libraries. Everything on screen is original: no real clubs, crests or kits.

## Ids

- A star is its `FS.STARS[].id` (`'loco'`). Never save an index.
- A ready-made captain is a key of `FS.Career.CAPTAINS`: `{ mareo: 'DJ Mareo', chancla: 'Tía Chancla', siesta: 'Profe Siesta', beto: 'Yeti Beto', iman: 'Don Imán', nonna: 'Nonna Cañón' }`, the names in `FS.Rivals`. Do not add fields to `FS.Rivals`. Salsa is `'salsa'` in `FS.Ladder.BOSSES`.
- An origin is `'barcelona' | 'madrid' | 'brazil' | 'argentina'`.
- `'captain'` is the key of the captain's place (XP belongs to the place, not to who fills it).

## FS.Career (A)

```js
FS.Career.KEY = 'fightsoccer.career.v1'
FS.Career.ORIGINS        // { barcelona: Origin, ... }, see Origin below, plus rivalOrigin: 'madrid'
FS.Career.CAPTAINS
FS.Career.origins()      // [{ origin: Origin, rival: Origin, captain: Card, rivalCaptain: Card }] x4, for the first screen
FS.Career.levelOf(xp)    // { level: 1..3, next: XP total of the next level or null }
FS.Career.cards(legends)  // saved Legends as Cards, for the captain screen's shelf
FS.Career.create({ storage, random })  // storage: { getItem, setItem } or null, default localStorage inside try. random: default Math.random

c.load()            // 'none' | 'ok' | 'broken'. broken: unreadable or invalid. The bad text is kept until a new career is started
c.exists()          // true when there is a career
c.start(originId)   // new career over any old one. true, or false for an unknown origin
c.lineup([a, b])    // two different outfield ids out of team.out + bench. true / false
c.choose(starId)    // signs one card of the offer; the rival signs another. { you: Card, rival: Card, replaced: Card } or null
c.captain(legend)   // a Legend object, or null to keep the current captain. Only once unlocked, any time after. true / false
c.begin()           // Plan for the next match, or null when something else must be settled first (a pack, the captain).
                    // After the chapter is cleared: the final again, with replay: true
c.finish(result)    // Result in, Outcome out. null for anything but the open attempt, so calling it again is harmless
c.quit(attemptId)   // forgets the open attempt. No XP, no result, no pack
c.view()            // the view model, always a fresh object. null without a career
c.saved             // false when the last write failed (private browsing, full)
```

Rules:

- Every method that changes something writes the save before it returns. Choosing a card is one write with both signings. The offer is drawn and saved in the same write as the result of match 1, so no refresh can reroll it.
- Attempt ids are new for every `begin()`. The open attempt is only in memory, so one open when the page was closed is gone: same fixture, no result. Do not call `load()` between `begin()` and `finish()`.
- Loading validates everything, resolves the captain through `FS.Legends.clean`, and gives `'broken'` rather than guessing when ids are unknown, rosters are illegal or a player is in both teams.
- 20 XP to each of the four who played, +10 for a win. 40 XP is level 2, 80 is level 3. +2 per level gained: passing for outfield, throwing for keepers, at most 99. Bench players keep their XP and earn none. A replay of the cleared final gives nothing.
- Fixtures 1 to 4 move on when finished, won or lost. Fixture 5 only on a win. `winner` must be 0 or 1.
- The rival takes the card with the highest `ovr` of the two left (the first one on a tie). It replaces their lowest `ovr` outfielder.
- The offer: up to 3 different outfield stars out of everyone in neither roster, all equally likely. With 1 card left the rival signs nobody; with 0 the stage is skipped.

| | You | Rival |
| --- | --- | --- |
| Barcelona v Madrid | `mareo` | `chancla` |
| Madrid v Barcelona | `chancla` | `mareo` |
| Brazil v Argentina | `iman` | `beto` |
| Argentina v Brazil | `beto` | `iman` |
| Everyone | `loco`, `tarzan`, `becks` | `dibu`, `bala`, `rainha` |

| n | kind | Opponent | Level | Power-ups |
| --- | --- | --- | --- | --- |
| 1 | `rival` | the rival | easy | the usual ones |
| 2 | `local` | captain `siesta`, keeper `arana` | easy | the usual ones |
| 3 | `twist` | captain `nonna`, keeper `arana` | easy | `['turbo']` |
| 4 | `derby` | the rival, with the signing on the pitch | normal | the usual ones |
| 5 | `boss` | Capt. Salsa, keeper `arana` | normal | `['fuego', 'turbo']` |

Outfield team-mates in 2, 3 and 5 are stars in neither roster, the same ones every time that match is played. (Only if the star list ever shrinks to about seven outfielders does the rival lend theirs.) All in Rio, 90 seconds, `pens` when tied.

## FS.CareerMatch (C)

```js
FS.CareerMatch.start(plan, prefs)  // Match, or null when the plan is not legal. prefs: { fight: index of UI.FIGHTS, replay: bool }
FS.CareerMatch.result(m)           // Result, or null while it is not finished
FS.CareerMatch.end()               // sends both captains home (FS.Legends.enter(null, null)). Harmless twice
```

`start` sets the two captains with `FS.Legends.enter`, turns ids into numbers, checks them with `FS.Draft.squadsFit(squads, true)`, makes the match, gives the two teams their names and kits, adds the boosts, sets `m.career = plan.attempt`, `m.boss = ''` and `FS.Input.solo = true`. If anything fails it calls `end()` and returns null. The captain stands at slot 1 if he is a `def`, else slot 2; the two others fill the rest, defenders furthest back.

A boost changes copies that belong to this match only (`player.perk`, and the stats and `ovr` a card shows). `FS.STARS`, `FS.TEAMS`, saved Legends and share codes stay as they were. `FS.rateStar` multiplies into the `perk` it is given, so never run it on a star that has been rated.

`m.career` is what tells the rest of the game to leave a match alone: it never counts for the run of wins or the ladder.

## FS.CareerView (B)

```js
FS.CareerView.open(screen, vm, extra)  // show a screen from the start
FS.CareerView.refresh(vm, extra)       // new data, same screen, same focus
FS.CareerView.on = (action) => {}      // set by js/road.js
FS.CareerView.screen                   // the one on show
FS.CareerView.step(M, dt)              // FS.Input.menu, 120 times a second
FS.CareerView.tap(x, y)                // in the game's 1280x720 space
FS.CareerView.draw(ctx)
FS.CareerView.drawResult(ctx, t, outcome)  // the middle of the full-time screen: the box [250, 344, 780, 262]
FS.CareerView.items()                  // [{ id, x, y, w, h, label, off, on }] on show now, for the checks. on: Enter presses it
```

| Screen | Needs | Shows | Actions |
| --- | --- | --- | --- |
| `origin` | `extra.origins`, `extra.replace` (true: a career would be lost, so ask first), `extra.broken` | four choices, who each one meets, both captains; then confirm | `{ a: 'start', origin }`, `{ a: 'back' }` |
| `hub` | vm | the rival (face, line, record, last score), the five fixtures, the next match with its opponent and twist | `play`, `go` to `lineup`, `go` to `origin` (NEW CAREER), `back`. Stage `signing`: OPEN THE PACK is `go` to `pack`. Stage `captain`: `go` to `captain`. Stage `cleared`: `go` to `summary`, `replay` |
| `lineup` | vm | your four and the bench with levels, XP, specials. Pick a bench player, then who makes room. SUGGESTED in one tap | `{ a: 'lineup', out: [id, id] }`, `{ a: 'back' }` |
| `pack` | vm.offer | the reveal (a tap skips it), then the cards. Choosing asks once: SIGN HIM | `{ a: 'choose', id }`. BACK is `back`: the offer waits |
| `news` | `extra.signing` | who you signed and, big, who the rival signed and why he is dangerous | `{ a: 'next' }` |
| `growth` | `extra.outcome` | XP bars filling, who levelled up and what it gives, what the rival says | `{ a: 'next' }` |
| `captain` | vm, `extra.shelf` (Cards of saved Legends) | bring your own Legend: make one, pick one, or stay. Says the captain's XP stays with the place | `{ a: 'captain', how: 'create' }`, `{ a: 'captain', how: 'shelf', i }`, `{ a: 'captain', how: 'stay' }`, `back` |
| `summary` | vm.summary | Rio is yours: record, favourite signing, levels | `replay`, `back` |

`vm.saved === false` shows a short warning on the hub that progress will not outlive the page. `go` is `{ a: 'go', to }`. On the hub a CAPTAIN button stays once the place is open, and on `news` and `growth` Escape means carry on (`next`). Presses in the first 0.25 s of a screen are ignored, so a finger still down from the last one cannot choose. Every action is sent once per press. Buttons are at least 56 high, so a phone held sideways can hit them. The arrow keys walk between the same buttons, Enter presses, Escape is back, and the focus is always visible once a key is used (a gamepad comes in through the same `FS.Input.menu`). Emoji through `FS.Render.emoji`, people through `FS.Render.figure`.

## FS.Road (orchestrator)

`FS.Road.open()`, `.news()` (one line for the button on the Legends screen), `.step(M, dt)`, `.tap(x, y)`, `.draw(ctx)`, `.finished(m)`, `.quit(m)`, `.after(m)`. The screens are App state `'career'`. `App.enter(m)` puts a ready-made match on the pitch, `UI.after(m)` asks the career and then the ladder what the full-time screen shows, and `FS.Workshop.makeFor(done)` opens the creator for a career captain.

## Shapes

```js
Origin  = { id, name: 'Barcelona', kind: 'city' | 'country', short: 'BCN', crew: 'Rompeolas', kit: { c1, c2, shorts, socks, gk } }

Card    = { key: 'captain' | starId, id: starId | captainId | 'custom', n, num, pos: 'gk' | 'def' | 'fwd', legend: bool,
            star,            // for FS.Render.figure's look. Read only
            ovr, stats,      // with the boost in
            special: { name, tip, icon }, perk: 'Reads shots early',
            level: 1..3, xp, from, next,    // from: XP total where this level began. next: total for the next one, null at the top
            boost: { stat: 'PASSING' | 'THROWING', plus: 0 | 2 | 4 } }

Plan    = { v: 1, attempt: 'c3', fixture: 1..5, kind, replay: bool, venue: 'rio', difficulty: 'easy' | 'normal', duration: 90,
            items: ['turbo'] | null,   // null: FS.ITEMS_ON, the usual ones
            ending: 'pens', sides: [Side, Side] }   // [0] is the player
Side    = { name, short, full, kit, captain: Legend, gk: starId, out: [starId, starId], boost: { captain: 2, loco: 0 } }  // missing: 0

Result  = { attempt: 'c3', score: [2, 1], pens: null | [3, 2], winner: 0 | 1 }

Outcome = { attempt, fixture, kind, replay, won, score, pens, line, headline,
            opponent: { name, kit, captain: Card }, record: { w, l },     // against the rival
            gains: [{ card: Card, gained, before: { level, xp }, after: { level, xp }, up: bool }],
            next: 'match' | 'signing' | 'captain' | 'cleared' }

VM      = { saved, origin: Origin, stage: 'match' | 'signing' | 'captain' | 'cleared',
            rival: { origin: Origin, captain: Card, line, record: { w, l }, last: null | { n, won, score, pens }, team: [Card x4], signed: null | Card },
            fixtures: [{ n, kind, title, state: 'done' | 'next' | 'locked', result: null | { won, score, pens } }] x5,
            fixture: { n, kind, title, blurb, twist: '' | text, retry: bool, opponent: { name, kit, line, captain: Card, team: [Card x4] } },
            team: { captain: Card, gk: Card, out: [Card, Card], bench: [Card], suggested: [id, id] },
            offer: null | [Card], signing: null | { you: Card, rival: Card | null, replaced: Card | null },
            captain: { unlocked: bool, custom: bool },
            summary: null | { record: { w, l }, played, won, favorite: Card, team: [Card] } }
```

`score` and `pens` are always `[you, them]`. `record.w` is your wins.
