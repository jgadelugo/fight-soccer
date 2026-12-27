# Venezuela · Preview interface

[Design](venezuela.md) · [Preview prompt](start-venezuela.md) · [Chapter interface](chapter-interface.md)

What the parts of the Venezuela preview agree on. The lead owns this file. Change a shape here only through the lead.

## Rules for everybody

- New files only: `js/chapters/venezuela*.js`, `tools/venezuela*`, `docs/legends/venezuela-*.md`. **No other file in the repository changes.** Wave 3A, Wave 3B and Bring Your Crew are editing the shared ones right now.
- It joined the game on 26 December 2026: `js/chapters/venezuela.js` hands its courts to `FS.Venues.add` and itself to `FS.CareerChapters.add`. Nothing under `js/chapters/venezuela*` knows about the preview. The rules above and the owners below are how it was built.
- Style of the code around it: plain scripts, `'use strict'`, one IIFE, `window.FS`, no build step, no libraries, no image files, no network. Read `FS.UI`, `FS.Render`, `FS.Ladder` and each other's modules only inside functions.
- Words on screen: short, warm, funny, family friendly, plain English with Venezuelan Spanish where a person would really say it (chamo, épa, qué fino, vale). No politics, no real people, no real brands, no stereotypes about poverty or crime. Text up to 90 characters a line, four lines a scene.
- No match may need a duo, a power, a level or an item. Classic and Rookie both play.
- Effects stay on the match they were made for. Everything is wrapped onto `m`. No shared table is written to.

## Files and owners

| File | Global | Owner |
| --- | --- | --- |
| `js/chapters/venezuela-cast.js` | `FS.VenezuelaCast` | A |
| `js/chapters/venezuela.js` | `FS.Venezuela` (all eight events, pure) | A |
| `tools/venezuela-check.js` | state, routes, words | A |
| `js/chapters/venezuela-track.js` | `FS.VenezuelaTrack` | B |
| `js/chapters/venezuela-rules.js` | `FS.VenezuelaRules` | B |
| `tools/venezuela-rulescheck.js`, `tools/venezuela-balance.js` | rules and measured matches | B |
| `js/chapters/venezuela-courts.js` | `FS.VenezuelaCourts` | C |
| `js/chapters/venezuela-hud.js` | `FS.VenezuelaHud` | C |
| `js/chapters/venezuela-art.js`, `-view.js` | `FS.VenezuelaArt`, `FS.VenezuelaView` | C |
| `tools/venezuela-viewcheck.js` | screens, taps, keys, text that fits | C |
| `tools/venezuela-{sandbox,fixture,career,load,preview,host,shot}.js`, this file | the bench | lead |

They load in this order: cast, track, rules, courts, hud, art, view, `venezuela.js`. A file that is not there yet is left out.

## Ids that never change

Chapter `ven`. Events in order: `patio cabina rayo viento foto derbi pase salto`. Reward keys `ven:<event>:<what>`, trophy ids `ven-<what>`. Courts: `ccs` (Caracas patio at sunset), `ccn` (the same patio at night, for the derby), `mer` (Mérida above the clouds), `mar` (the pier on Lake Maracaibo at night), `yaq` (the beach at El Yaque, noon), `azo` (a rooftop over Caracas at night), `can` (the river at Canaima, dusk), `sal` (Canaima at dawn). Tactics carry the id of the stop they were learnt at: `cabina`, `rayo`, `viento`.

**Never call the opponent field of an event `who`.** Wave 3A gives any event with `who: 'rival'` an automatic plan in `plan.tactic`. Ours is `foe: 'rival'` in the event list, and the tactic is `plan.rules.ven.tactic`. One plan per match, never two.

## The trip

`patio` → two of `cabina`, `rayo` and `viento`, in any order → `foto`, and then the `reveal` of what the rival took → `derbi`, where the rival plays the tactic of the **third** → `pase` → `salto`. Finishing a town, won or lost, writes it in `route` for good; setting off and walking out writes nothing, and neither does a replay. The third town opens after the derby, with its own sticker and stars, and changes nothing else. Losing anything before `salto` still moves on. `salto` has to be won.

Eight events, 24 stars. One trip is seven matches; the eighth is there to go back for.

## Ctx

What the career hands every chapter: see `ctx()` in `tools/paris-fixture.js` and [chapter-interface.md](chapter-interface.md). `ctx.cast` exists in a Rookie career only. `ctx.record` and `ctx.meetings` are the truth about the rivalry; never keep a second count.

## Plan (A gives, B reads)

A Plan as Paris makes one, with `chapter: 'ven'`, `e`, `leg: ''`, `foe: 'rival' | cast id`, `venue: 'ccs' | 'ccn' | 'mer' | 'mar' | 'yaq' | 'azo' | 'can' | 'sal'`, `ending: 'pens'`, and

```js
rules: { ven: {
  kind: 'patio' | 'cabina' | 'rayo' | 'viento' | 'foto' | 'derbi' | 'pase' | 'salto',
  tactic: null | 'cabina' | 'rayo' | 'viento',   // derbi only
  coach: false,                                  // salto after a loss: slower steps, a longer ring
  stars: [{ id, text }],                         // the three of this event, for the HUD
} }
```

`dress(m, plan)`: `FS.VenezuelaTrack.watch(m, plan)`, `FS.VenezuelaRules.apply(m, plan)`, `m.paint = FS.VenezuelaHud`. `report(m)`: `FS.VenezuelaTrack.facts(m)`.

## m.ven (B writes, C draws)

Everything in seconds of match time and pitch coordinates (`FS.PITCH`, `FS.project`). Any part may be `null`. The HUD never writes here.

```js
m.ven = {
  kind, tactic, coach, stars,
  arrow: null | { p },                 // the free team-mate to pass to: one arrow, once it matters
  press: null | {                      // patio and rayo
    phase: 'count' | 'on' | 'gap',     // three marks run down, two of them chase, they are out of place
    marks: 0..3,                       // how many amber marks are lit
    t, of,                             // into this phase, and how long it lasts
    on: [player, player],              // who chases
    r },                               // how close is inside the trap
  lane: null | {                       // cabina: the middle is shut, this wing is open
    side: 'far' | 'near', x0, x1, y0, y1, t, of,
    stage: 'wide' | 'cross' },         // go out there; now bring it back in
  wind: null | {                       // viento: the kites lean over the wing they are about to crowd
    side: 'far' | 'near', t, of,
    phase: 'tell' | 'crowd' | 'open',  // lean; all three of them are there; you are across and they are turning
    x0, x1, y0, y1, o0, o1 },          // that wing is y0..y1, the side they leave is o0..o1
  photo: null | {                      // foto
    phase: 'pose' | 'flash' | 'look',  // he stands and frames it; it is on its way; he looks at the screen
    p, t, of,                          // him, into this phase (look: seconds left), how long it lasts
    show,                              // spoilt, and the whole crew has gone to see it
    x0, y0, x1, y1, half },            // the lane of his shot, and half its width at his feet
  mark: null | {                       // pase
    p, scored,                         // whom they follow; false: nobody has scored, it is your captain
    phase: 'watch' | 'lure' | 'open',  // one stays close; two come; the ball has gone and they have not noticed
    by: [player], t, of },
  seq: null | {                        // salto
    n: 0..3,                           // steps filled
    next: null | player, ring: 0..1,   // the likely next receiver, and how much of the ring is left
    shot: null | { p, x0, y0, x1, y1, k: 0..1 },   // the lane she is about to shoot along, k: wind-up
    gap: null | { y0, y1, x0, x1, t, of } },       // you won it: the side their runner left open
  call: null | { txt, sub, kind, t, of },   // one shout at a time: '¡PÁSALA!'. kind: 'tip' 'warn' 'good'
  goal: null | { id, text, got },      // the star that matters right now
  got: { [starId]: true },             // stars already certain in this match
}
```

A call is one short line and one plain English sub line, at least 2.5 s apart from the next. Nothing full-screen, nothing that hides the ball, nothing told by sound alone.

## Facts (B gives, A judges)

Plain JSON, fresh every time, `null` when the match was not watched. The shootout never counts. `team` 0 is the player's.

```js
{ v: 1, attempt, score: [2, 1], pens: null | [3, 2], winner: 0 | 1, conceded: 1, kind, tactic, coach,
  goals: [{ team, own, by: 'captain' | starId, assist: '' | 'captain' | starId, clock, special, chip, green,
            trio,            // all three outfielders touched it in the possession that scored
            tactic,          // scored through the hole in their tactic
            quick,           // within 5 s of beating a press, the ball never theirs in between
            switch,          // the ball was on both wings in the possession that scored: 30% of the pitch from each touchline
            cross,           // straight from a pass that went at least 170 across the pitch
            relay,           // set up by whoever scored your last one
            late,            // yours, with 15 s or less on the clock (T.LATE)
            def }],          // set up by the one at the back, or by a defender by trade
  escapes: 0,                // passes received by a free team-mate outside a double press
  tactic_runs: 0, tactic_beaten: 0,   // every match but the patio and salto: how often they tried it, how often you got through
  kept: 0,                   // presses you came out of with the ball still yours when they were back in place
  saves: 0,                  // by your keeper
  photo: { taken: 0, rushed: 0, saved: 0, blocked: 0, goals: 0 },   // foto
  seq: { runs: 0, full: 0, cut: 0, shots: 0, saved: 0, goals: 0 } }   // salto. cut: full, and you had it before the shot
```

## Stars

| Event | 1 | 2 | 3 |
| --- | --- | --- | --- |
| `patio` | `win` Win the match | `assist` Score from an assist | `two` Score with two players |
| `cabina` | `win` | `cross` Score from a cross-field pass | `def` Get a defender assist |
| `rayo` | `win` | `keep` Keep the ball through three presses | `quick` Beat a press, score within 5 seconds |
| `viento` | `win` | `switch` Switch wings before a goal | `chip` Chip one in: tap shoot |
| `foto` | `win` | `block` Save or block 3 of his specials | `late` Score in the final 15 seconds |
| `derbi` | `win` | `beat` Beat their tactic 3 times | `clean` Keep a clean sheet |
| `pase` | `win` | `relay` Assist with the last scorer | `save` Your keeper makes 4 saves |
| `salto` | `win` | `cut` Interrupt a full sequence before the shot | `trio` Score after all three outfielders touch the ball in one possession |

## View model (A gives, C draws)

`Face`, `Foe`, `you`, `rival`, `trophies`, `stars` are what Paris uses (`tools/paris-fixture.js`). Draw without `vm.career`.

```js
vm = {
  id: 'ven', name: 'FALTA UNA', saved, stage: 'post' | 'match' | 'cleared', at,
  you, rival,                                     // as Paris: rival.record, rival.last, rival.line
  status: '2/8 events played · 4/24 stars',       // 'Champion · ' first once cleared
  talk: [{ who, text }],                          // the kid at the fence, on the map
  events: [{ e, n, place, title, icon, court, state: 'done' | 'next' | 'open' | 'locked', won, best: null | { score, pens },
             stars: [{ id, text, got }], foe: Foe, blurb, twist, reward, retry, coach, help, scene: [{ who, text }],
             tactic: null | Tactic, memory: '' | 'one true line' }],
  //  next: the story's next match, never a town. open: a town you may play now, to choose it or to come back for it
  posts: [{ e, place, title, icon, line, learn, state: 'open' | 'picked' | 'taken', tactic: Tactic }],
  letter: { from: '8', text },                    // she signs with the number only
  stickers: [{ id, e, state: 'empty' | 'got' | 'taken' | 'flipped', title, text }],
  //  taken: on your rival's bag. flipped: you beat it, and the kid put it in upside down
  stars: { got, max }, trophies,
  champion: null | { lines, photo: Photo, played, won, record: { w, l }, stars },
}
Tactic = { id, icon, name, line, warn, weak }     // line: the rival's words. warn: what they do. weak: the way through. 60 each
Photo  = { team: [Face, Face, Face, Face], kit, origin, foe: 'La Cascada', score, pens, scorer: null | 'name' }  // null: say nothing
outcome = { attempt, e, n, replay, won, score, pens, stars: [{ id, text, had, got }], lines, foe, rewards, meeting, moved, next,
            sticker: { id, e, state, title, text }, memory, tactic: null | { id, name, beaten }, coach }
```

Screens: `map event paper champion` and `SCREENS: ['post', 'reveal']`. No `ACTS`: a postcard is `{ a: 'open', e }`, and playing the match makes the choice. `reveal` comes after `foto`: it shows the sticker your rival took, its tactic and the way through, and leads on to `event` `derbi`. `outcome.next` is one of `map post reveal champion`. The button in focus always leads on.

People: `kid` (at the fence, swaps stickers), `valeria`, the captain of each crew (`chela merida lago yaque selfie ribera`), `rival`, `you`. `selfie` is the ladder's own Saint Selfie, read from `FS.Ladder.BOSSES`. A names them in `FS.VenezuelaCast.PEOPLE` in the shape of `FS.ParisCast.PEOPLE`; `FS.VenezuelaCast.legend(id)` gives a Legend for a face. Anybody without a legend draws from `look`.

## Courts (C gives, `js/venues.js` reads)

```js
FS.VenezuelaCourts = {
  VENUES: { ccs, ccn, mer, mar, yaq, azo, can, sal },             // same fields as FS.VENUES in js/data.js
  draw(key, ctx, rng),                             // the still picture, 1280 by 720, onto a canvas scaled by the caller
  live(ctx, m),                                    // what moves behind play: a cable car, falling water. HUD.under calls it first
}
```

Same geometry as `js/venues.js`: `FS.project`, the pitch from `FS.PITCH`, far line at y 318, the wall band the crowd stands on at `crowdY`, goals and markings where the engine expects them. Ball physics stay familiar: `friction` 0.8 to 1.2, `bounce` 0.5 to 0.62, `grip` 11 to 12. Reduced motion: `live` holds still. `stormAt(t)` is how bright the lightning is: never more than half, one every 4.2 s, 1.6 s from dark to dark.

## The bench

```text
node tools/venezuela-preview.js            http://localhost:8941
  /?new                                    the trip from the start
  /?home=venezuela|colombia|barcelona|mine  /?custom  /?rookie
  /?at=0..7                                skip that many events (won)      /?skip=cabina|rayo|viento   the town left
  /?lost=1                                 then lose the next one that often
  /?match=patio | cabina | rayo | viento | foto | derbi:<town> | pase | salto  [&coach]   straight into the match, from the fixture
  /?show=<screen>:<sample>[:<home>][:<event>][&lost]            one screen, from the fixture
  &auto  the CPU plays your side      &fast=8  eight times as fast
```

In a match `]` wins it and `[` loses it, for testers only. The page keeps its storage in memory: nothing is read from or written to the browser's own.

```text
const { load, cpu, play, ok, same, section, done } = require('./venezuela-load.js');   // node, no screen
node tools/venezuela-shot.js <out.png> '<query>' [seconds] [WxH] [js to run first]      // a real picture, headless Chrome
```
