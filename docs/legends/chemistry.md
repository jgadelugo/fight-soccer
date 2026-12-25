# Road to Legend 2.2: Team Chemistry and Signature Duos

[Notebook](road-to-legend.md) · [Career interface](career-interface.md) · [Adding a chapter](chapter-interface.md)

**The point.** A player you signed in Rio should still have a reason to start in Paris: not because of a rating, but because of what the two of you have done together. Bonds come only from shared history. No nationality, purchase, draw or fixed pair ever matters, and any two people can become anything their jobs allow.

## The contract

### Files

| File | Object | Job | Never does |
| --- | --- | --- | --- |
| `js/chemistry.js` | `FS.Chemistry` | The rules: tiers, points, duos, what a match does to a bond, which duos play, reading a save. Pure functions on JSON | Storage, cards, drawing, matches, randomness |
| `js/careerchem.js` | `FS.CareerChem` | Chemistry in one career: line-ups, cards, the rival, the view. `js/career.js` calls it once with its helpers | Save by itself |
| `js/chemmatch.js` | `FS.ChemMatch` | What the duos do in one match, wrapped onto that match | Touch a prototype, a shared star, or a match that is not a career's |
| `js/chemfx.js` | `FS.ChemFx` | Draws the duos during a match, out of `m.chem` | Change the match |
| `js/chemview.js` | `FS.ChemView` | The screens `bonds` and `chemnews`, and what is added to `lineup`, `profile` and `rivalry` | Storage, rules |

The hooks in shared files are few and stay as they are: `js/career.js` (plan, finish, view, suggestion), `js/careersave.js` (one line), `js/careermatch.js` (two), `js/road.js` and `js/roadchapter.js` (screens), `js/main.js` (one draw).

`tools/careershape.js` has every shape below as code: `chem`, `bond`, `duo`, `chemnews`, `chemdone`, `chempreview`. Whoever makes one and whoever reads one both run it through there.

### Words

- A **key** is two ids in alphabetical order with a bar between: `'captain|loco'`. Ids are star ids and `'captain'`, which is the captain's place: a new captain takes over the bonds, the way he takes over the XP.
- The **four** of a line-up are `[gk, 'captain', out, out]`, six pairs.
- A **bond** is a number from 0 to `C.MAX`. Its **tier** is 0 to 3.

### What is saved

```js
state.chem = { v: 1, last: 'c12', lead: null | key, you: { key: Rec }, them: { key: Rec } }
Rec = { x, n, w, g, t, d, f, u, k }
// x: the bond. n, w: matches together, and won. g: goals one made for the other. t: skill moves both did.
// d: a keeper and somebody in front stopping things. f: fights won. u: times their duo has fired.
// k: the duo they play: an id of C.DUOS, or null until one is open
```

`last` is the last attempt counted: the same result again changes nothing. `lead` is the pair the player put first. A pair nobody has played together is not in there. Nothing the career already keeps (goals, saves, games of one player) is kept again.

`C.read(raw, state)` never throws and never says no: it returns a checked copy. Counts are whole numbers within limits (`x` to `C.MAX`, the rest to 9999), keys are sorted, made of two different well-formed ids and never two keepers. An id this game does not know is kept if well-formed, at most 400 pairs a side. An unknown `k` becomes null. The same input always gives the same text. With no `raw` at all (a career from before chemistry), whoever starts now is given a small head start: `x = min(30, 2 × the fewer games of the two)`, `n` and every story count 0. A new career starts from `C.fresh()`.

### FS.Chemistry

```js
C.TIERS, C.MAX, C.POINTS, C.DUOS, C.SLOTS          // the tables, in the file
C.fresh()                C.read(raw, state)
C.key(a, b)              C.ids(key)                  // [a, b]
C.tierOf(x)              // 0..3
C.kinds(a, b)            // the ids of the duos these two could be: with a keeper ['wall'], else ['engines', 'magic', 'force']
C.opened(rec, a, b)      // those of them that are open: tier 1 at least and the story told
C.earn(book, four, ev)   // book: { key: Rec }. A new book and what changed: { book, gains: [{ key, gained, parts: [{ text, n }], before: { x, tier }, after: { x, tier } }], news: [{ k: 'tier' | 'duo', key, tier, duo }] }
                         // ev: { report: Report | null, side: 0 | 1, won, rival: bool }
C.active(book, four, o)  // the duos that play: [{ id, a, b, tier, key }]. o: { lead: key | null, friends: [ids], down: bool }
C.pick(rec, a, b, id)    // a new Rec that plays id, or null when that is not open
```

**What a match is worth.** For each of the six pairs, from `FS.Tally.report` alone: played 4, won 3, won after being behind 2, won against the rival 3. Then what they did, 6 at the very most whatever their jobs: 3 for each goal one made for the other (two count), 1 for each stop both made (the smaller of their saves + steals + blocks, up to 4), 1 for each skill move both did (up to 2), 1 for a fight won, 2 for a clean sheet with a keeper or defender in the pair. No report: only played and won.

**The story.** `g` goals one made for the other. `t` the smaller of their skill counts, 3 a match at most. `d`, only for a pair with a keeper: the smaller of his saves and the other one's steals + blocks, 3 a match at most. `f` fights the two won, 2 a match at most.

**Opening a duo** takes CAGE MATES and `need` of its story. The first to open is the one they play; the player may choose another open one later. Two opened at once: the one furthest past its need, then the order of the table.

**Which duos play.** Of the six pairs, those with an open duo: the lead first, then the strongest bond, then the key. Nobody is in two, so never more than `C.SLOTS`. CHILDHOOD FRIENDS comes on top, one at most and only for show: the strongest pair at CAGE MATES or better of the captain and somebody in `o.friends`. `down`: every tier one lower, and what falls below 1 does not play.

**News**: a tier reached for the first time, a duo opened, and CHILDHOOD FRIENDS when the captain and an early signing become CAGE MATES (the career adds that one).

### FS.CareerChem

`FS.CareerChem(helpers)` gives `js/career.js`:

```js
yours(s)                 // [{ id, a, b, tier }] for a plan's side
theirs(s, down)          // the rival's, the same way
dress(s, plan)           // for a chapter that runs itself: puts `duos` on sides[0], and on sides[1] when that is the rival's own captain and crew. A side that has `duos` already is left alone
worth(s, gk, out)        // for the suggested crew: 3 for each duo that would play, no more than 6
why(s, gk, out)          // 'Keeps TWIN ENGINES together: X and Y.' when a duo decided it, else ''
finish(n, was, open, r, replay)  // puts one result onto n, both books. Returns outcome.chem, or null for a replay or a result already counted
view(s)                  // vm.chem
facts(s)                 // plain JSON for chapters and the Career Passport
api(get, change)         // c.chem
```

`finish` works out what kind of match it was: a **replay** gives nothing. A match past the career's limit for scouting and challenge matches between two story matches (`n.scouted > 2`) gives nothing either, exactly like XP. It was against the rival when the totals of `n` count one match more than those of `was`.

**The rival's crew** keeps its own book in `chem.them`, by the same rules, tables and limits.

- A match against you counts for the four who played it, from the same report, seen from their side.
- When you play any other story match they play one too, as they do for XP: each pair of their four gets `played`, `won` every second time, and one count for the story that suits the two (`d` with a keeper; else the best of pace and passing `g`, skill `t`, strength `f`, from their ratings). That way never takes a bond of theirs past your own strongest one.
- **The one you passed up** (`s.passed`) has something to prove: his bond with their captain grows half as fast again, and that pair is their lead.
- Nothing is hidden: `vm.chem.rival` says which duos they bring, before the match.

### c.chem

```js
c.chem.view()              // vm.chem
c.chem.pair(a, b)          // Bond or null
c.chem.preview({ gk, out })// { duos, gain, lose, bond, pairs } for a line-up that is not chosen yet. Changes nothing
c.chem.lead(key, duoId)    // puts this pair first, playing that duo (leave duoId out to keep theirs). key null: nobody first. true or false. Saved
c.chem.news()              // what has not been celebrated yet, once: [ChemNews]. In memory only
c.chem.tell(done)          // js/career.js puts outcome.chem in here
c.chem.facts()             // Facts
```

```js
Bond = { key, who: [Card, Card], x, tier: Tier, next: null | { name, at, left }, along: 0..1, games, wins, fired,
         story: [{ id, name, icon, color, text, counter, how, have, need, open }],   // the duos these two could be
         duo: null | id, on: bool, tips: [text] }                                     // tips: how to go on, best first
Duo  = { key, who: [Card, Card], id, name, icon, color, text, counter, tier: 1..3 }
vm.chem = { tiers, pairs: [Bond], duos: [Duo], lead: null | key,
            swaps: { benchId: { starterId: { gain: [Lite], lose: [Lite], bond } } },   // what that one change does. bond: the four's bonds added up, after minus before
            rival: { pairs: [Bond], duos: [Duo] } }
            // pairs: everybody in the crew. The six that start, and any other two who have a history. Strongest first
outcome.chem = null | { gains: [{ key, who, gained, parts, before, after }], news: [ChemNews], fired: [{ id, name, icon, n, you }] }
ChemNews = { k: 'tier' | 'duo', pair: Bond, tier: Tier, duo: null | Lite }
Facts = { v: 1, you: { duos: [{ id, a, b, tier }], pairs: [{ key, a, b, x, tier, games, wins, fired, duo, open: [id] }] }, rival: { ... the same } }
```

`facts` has every pair in the book, bench and people who left included. It is also `ctx.chem` for a chapter that runs itself.

### In a match

A plan's side may have `duos: [{ id, a, b, tier }]`. `FS.ChemMatch.apply(m, plan)` checks them (known ids, both on that side's pitch, nobody in two, two at most and one `friends`) and drops the rest without a word. No duos on either side: the match plays out exactly as it would without this file, random numbers included. No effect may use `Math.random`.

```js
FS.ChemMatch.TUNE          // every number, by duo: { speed: [t1, t2, t3], last, window, wait: [t1, t2, t3], ... }
m.chem = { duos: [Live], log: [{ team, id, key, clock }] }
Live   = { team, id, key, tier, a: player, b: player, fired: 0, wait: seconds until it may fire again, on: seconds left of what it is doing, max: { wait, on }, hint: 0..1 }
                           // hint: half done, e.g. the first pass of a one-two: how much of the window is left
FS.ChemMatch.report(m)     // { v: 1, duos: [{ team, id, key, tier, fired }], log } or null when there were none. In Result as `chem`
FS.ChemFx.draw(ctx, m)     // over a match being played, not over a replay
```

| Duo | What sets it off | What it does | How to stop it |
| --- | --- | --- | --- |
| TWIN ENGINES | a pass and the pass straight back, both arriving, nobody else touching it, within a few seconds | both run faster for a moment | cut out the return; a knock ends it for whoever is down |
| THE MAGICIANS | both beat somebody with a skill move while their crew keeps the ball | some star meter, never the last drop of it | win the ball in between |
| BRICK WALL | the one in front wins the ball or blocks a shot | the keeper reacts quicker and dives further for one shot, for a few seconds | wait, chip, or a special |
| THE ENFORCERS | one of them wins a fight | the other gets breath back and runs faster for a moment | do not take the fight; its winner is still booked |
| CHILDHOOD FRIENDS | a goal one makes for the other | a picture for the album: confetti and a banner | nothing to stop |

Each has a wait after it fires. A higher tier makes it a little stronger, the top one makes it come round sooner. Nothing adds up: a second speed-up does not add to a first one. Nothing works in a shootout, during a fight or in a break.

### Screens

| Screen | Needs | Shows | Actions |
| --- | --- | --- | --- |
| `bonds` | vm.chem, `extra: { key, who }` | your four and the six bonds between them; one bond up close: tier, progress, the duos it could be and how to get them. The others and the rival's on pages of their own | `{ a: 'duo', key, id }`, `back` |
| `chemnews` | `extra: { news: [ChemNews] }` | a new tier or a new duo, one after another | `{ a: 'bonded' }` after the last |
| `lineup` | vm.chem | the duos that are on, and with a bench player held up, what each swap would gain or lose. A button to `bonds` | `{ a: 'bonds' }` |
| `profile` | vm.chem | that player's best bond, a button | `{ a: 'bonds', who }` |
| `rivalry` | vm.chem.rival | the duos they bring | |

`FS.ChemView.drawResult(ctx, t, done)` draws over the full-time screen, after the career's own part of it. It decorates the shared screens from outside, through `FS.CareerView.kit.SCREENS`: those files are not edited.
