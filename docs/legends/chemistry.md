# Road to Legend 2.2: Team Chemistry and Signature Duos

[Notebook](road-to-legend.md) · [Career interface](career-interface.md) · [Adding a chapter](chapter-interface.md)

**The point.** A player you signed in Rio should still have a reason to start in Paris: not because of a rating, but because of what the two of you have done together. Bonds come only from shared history. No nationality, purchase, draw or fixed pair ever matters, and any two people can become anything their jobs allow.

**On this page:** [what the player sees](#what-the-player-sees) · [balance](#balance) · [for chapters and the Career Passport](#for-chapters-and-the-career-passport) · [the contract](#the-contract) · [checking it](#checking-it)

## What the player sees

**Every pair in the crew has a bond**, and it only ever goes up. It grows for the two who played a match together, and stays where it is while somebody sits on the bench or is let go.

| Bond | At | What it brings |
| --- | --- | --- |
| 👋 NEW FACES | 0 | |
| 🤝 CAGE MATES | 20 | their signature duo can open |
| 🔥 PARTNERS IN GRIME | 65 | the duo hits harder |
| 💛 RIDE OR DIE | 150, the most there is | the duo comes round sooner |

Playing together is worth 4, winning 3 more, beating your rival 3 more, winning after being behind 2 more. What the two did adds up to 6: goals for each other, stops, skill moves, a fight won, a clean sheet. A keeper and a defender reach those 6 as a pair of forwards does, by doing their own jobs.

**A signature duo** opens once two CAGE MATES have done what it is about, and never depends on who they are:

| Duo | Who | Opens after |
| --- | --- | --- |
| ⚡ TWIN ENGINES | any two outfield players | 2 goals made for each other |
| 🎩 THE MAGICIANS | any two outfield players | 5 skill moves each |
| 🧱 BRICK WALL | a keeper and anybody in front | 6 stops at both ends |
| 🥊 THE ENFORCERS | any two outfield players | 3 fights won between them |
| 📸 CHILDHOOD FRIENDS | the captain and somebody from the first chapter | becoming CAGE MATES. Only for show |

Two duos play in one crew and nobody is in two of them. With three outfield players that means one duo among them, and BRICK WALL with whoever is left. So a line-up has a choice in it: which pair leads, and which duo a pair with several open ones plays. What each does on the pitch, and how to stop it, is in [In a match](#in-a-match).

**Where it shows.** MY CREW has a TEAM CHEMISTRY button with the duos that are on, and says under each starter what a swap would gain or lose. TEAM CHEMISTRY shows your four with a line for each bond, how far each one is and exactly how to go on, the rest of the crew, and the rival's four with how to stop theirs. A player's card has their best bond. Full time has one line for it, and a new tier or duo is celebrated before anybody trains: three things at most after one match, the biggest first. In a match both sides' duos are named at the first kick-off and have a small dial beside the score.

**Your rival does the same.** They have a book of their own by the same rules, and it is on show before you meet. Whoever you passed up has something to prove: his bond with their captain grows half as fast again. When you play somebody else so do they, but that never takes them past your own strongest bond.

## Balance

A duo should be worth noticing and never worth more than playing well. `tools/chembalance.js` plays a CPU against a CPU with two crews of the same strength, taking turns with the duos and the ends. 3000 matches a row: one standard error is 0.9 points, so differences under about 2.5 say nothing.

| The crew with the duos | Wins | Fired a match |
| --- | --- | --- |
| no duos on either side | 49.6% | |
| BRICK WALL, tiers 1, 2, 3 | 52.0, 52.2, 52.1% | about 3 |
| TWIN ENGINES, tier 3 | 50.4% | 0.6 |
| THE ENFORCERS, tier 3 | 50.9% | 0.6 |
| BRICK WALL and TWIN ENGINES, tier 3 | 51.9% | |
| BRICK WALL and THE ENFORCERS, tier 3 | 51.6% | |

**A CPU does not play for its duos**, so that is what they are worth to somebody who takes no notice of them: next to nothing, or two points with BRICK WALL. It rarely plays a one-two and almost never strings two skill moves together. For the other end of the scale the trigger is done for the crew whenever it has the ball and the duo is ready. Nobody plays like that, so this is a ceiling:

| Set off every single time | Tier 1 | Tier 3 | Fired a match, tier 3 |
| --- | --- | --- | --- |
| TWIN ENGINES | 52.7% | 56.8% | 9.3 |
| THE MAGICIANS | 53.5% | 55.0% | 5.8 |
| THE ENFORCERS | 51.8% | 53.7% | 5.5 |

- **The choice is fair.** Only one of these three fits in a crew, and none is far ahead. BRICK WALL is the steady one, but it takes nothing from them: it is the only duo a keeper can have.
- **Selection still matters more.** The weakest crew there is against the strongest wins 37.6% without duos, and 39.3 to 39.6% with two at the top.
- **Skill matters most.** An easy CPU against a normal one wins 18.4%, and 19.0 to 19.9% with two at the top.
- **Nothing runs away.** Every duo has a wait, no two speed-ups add up, the last drop of a star meter is always earned, and the rival's duos follow the same numbers.

**What this does not say:** how much a person gets out of them. That is somewhere between the two tables, and only playing will tell.

**How fast.** In 180 CPU matches a pair that both start gets about 10.6 points a match, whatever their jobs. At that pace it is CAGE MATES after 2 matches, PARTNERS IN GRIME after 6 or 7, RIDE OR DIE after 14 or 15. Rio takes at least five matches and Buenos Aires more, so a pair from the first day is at the top around the end of chapter 2, and somebody signed on the way has Paris to get there. BRICK WALL and THE ENFORCERS open after about 3 matches together, TWIN ENGINES after 5, THE MAGICIANS after 8; for a person it depends on how they play.

To change any of it: `C.TIERS`, `C.POINTS` and `need` in `js/chemistry.js` for how fast, `FS.ChemMatch.TUNE` in `js/chemmatch.js` for how strong.

## For chapters and the Career Passport

**Paris, and any chapter after it, has nothing to do.** Its matches count, its captains and stars can bond, and your duos play in it. Nothing needs a pair: a chapter must be winnable with no bond at all.

- **A told chapter** gets all of it from `js/career.js`.
- **A chapter that runs itself** gets it as well: the career puts `duos` on the plan before `own.begin` returns it (yours, and the rival's when side 1 is the rival's captain and crew), `own.finish` counts the result, and its answer carries `chem`. Two things to keep: pass the career's Result on as it came, with `chem` and `report` in it, and start matches with `FS.CareerMatch.start`.
- **Rules of its own on a match** are wrapped after chemistry's, as Buenos Aires does. Call the function that was there before (`credit`, `speedOf`, `update`, `aiKeeper`, `knock`, `bin`, `startFight`, `kickoff`, `startBreak`) and both work.
- **A boss with a duo.** Put `duos: [{ id, a, b, tier }]` on that side yourself: a side that has it is left alone. Ids are `'captain'` and the star ids of that side. `duos: []` means none.
- **A story that knows.** `ctx.chem` is `Facts`, below: `ctx.chem.you.pairs.find((p) => p.tier === 3)`. Use it for a line or a scene, not to lock anything, and expect it to be missing in a fixture.
- **A match's own numbers.** `result.chem` is `{ v, duos: [{ team, id, key, tier, fired }], log: [{ team, id, key, clock }] }` or null.

**The Career Passport** reads `c.chem.facts()`: plain JSON, no cards, everything ever counted, people who left included.

```js
const { you } = c.chem.facts();
you.pairs                      // [{ key: 'captain|loco', a, b, x, tier, games, wins, fired, duo, open: ['wall'] }]
you.duos                       // the ones that play now: [{ id, a, b, tier }]
FS.Chemistry.TIERS[tier].name  // names, icons and colours are in FS.Chemistry.TIERS and FS.Chemistry.DUOS
c.chem.pair('captain', 'loco') // one pair with cards, progress and tips, to draw
FS.CareerView.on({ a: 'bonds', key }) // opens the screen on that pair. BACK comes back
```

`'captain'` is a place, not a person, so take the name from the career. Goals, saves and games of one player are in their own career stats and are not repeated here.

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
                         // ev: { report: Report | null, side: 0 | 1, won, rival: bool, keen: key | null, cap }. keen: this pair gains half as much again
C.away(book, four, o)    // a match nobody watched, for the rival. o: { story: { key: 'g' | 't' | 'd' | 'f' }, keen, cap: as far as this takes a bond }
C.active(book, four, o)  // the duos that play: [{ id, a, b, tier, key }]. o: { lead: key | null, friends: [ids], down: bool }
C.pick(rec, a, b, id)    // a new Rec that plays id, or null when that is not open
```

**What a match is worth.** For each of the six pairs, from `FS.Tally.report` alone: played 4, won 3, won after being behind 2, won against the rival 3. Then what they did, 6 at the very most whatever their jobs: 3 for each goal one made for the other (two count), 1 for each stop both made (the smaller of their saves + steals + blocks, up to 4), 1 for each skill move both did (up to 2), 1 for a fight won, 2 for a clean sheet with a keeper or defender in the pair. No report: only played and won.

**The story.** `g` goals one made for the other. `t` the smaller of their skill counts, 3 a match at most. `d`, only for a pair with a keeper: the smaller of his saves and the other one's steals + blocks, 3 a match at most. `f` fights the two won, 2 a match at most.

**Opening a duo** takes CAGE MATES and `need` of its story. The first to open is the one they play; the player may choose another open one later. Two opened at once: the one furthest past its need, then the order of the table.

**Which duos play.** Of the six pairs, those with an open duo: the lead first, then the strongest bond, then the key. Nobody is in two, so never more than `C.SLOTS`. CHILDHOOD FRIENDS comes on top, one at most and only for show: the strongest pair at CAGE MATES or better of the captain and somebody in `o.friends`. `down`: every tier one lower, and what falls below 1 does not play.

**News**: a tier reached for the first time, a duo opened, and CHILDHOOD FRIENDS when the captain and an early signing become CAGE MATES (the career adds that one). Four who always start together cross each tier together, so the career tells three things at most after one match: duos first, then the higher tiers, and of the new CAGE MATES only one. `gains` still has every step.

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
         duo: null | id, on: bool, tips: [text] }                                     // on: both start. Whether their duo plays is in vm.chem.duos. tips: how to go on, best first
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

## Checking it

| | |
| --- | --- |
| `node tools/chemistrycheck.js` | the rules, damaged and older saves, whole careers, swaps, captains, signings, duplicates, replays, two tabs |
| `node tools/chemmatchcheck.js` | each duo from built situations and near misses, waits, no trace in other modes, a match without duos unchanged |
| `node tools/chemviewcheck.js` | every screen and state, sizes, overlaps, keys and taps |
| `node tools/chembalance.js [matches a row] [row]` | the numbers under [Balance](#balance) |
| `node tools/chemview-preview.js` | serves the game and `tools/chempreview.html` (every screen with sample data) on port 8796 |

**A check that walks through a career** has to press `next` on `career/chemnews`, as on `career/news`. It comes after the match report and the training, up to three in a row after one match.

**Paris** (`codex/legend-paris` at `da55935`) was tried on top of this branch with 2.1 in both. One line clashes, in `ctxFor` of `js/career.js`: keep `claimed: s.claimed.slice(),` and `chem: chem.facts(s), saved, random,`. In `tools/paris-check.js` the controller gets 8 presses to reach the look, which the celebrations use up: allow 24. With those two, all nineteen career, chemistry, 2.1 and Paris checks pass.
