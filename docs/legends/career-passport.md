# Road to Legend: the Career Passport

[Notebook](road-to-legend.md) · [Career interface](career-interface.md) · [Adding a chapter](chapter-interface.md)

The player's own record of a whole career: where it started, who was in the crew, which cups were won and how, and what the rival did about it. It is made of things the career already knew, plus one small, bounded history of what nobody else writes down.

## Who does what

| File | Its job | It never |
| --- | --- | --- |
| `js/careerhistory.js` | `FS.CareerHistory`. Writes down what happened, in `s.past`: matches worth remembering, firsts, who joined and left, where a trophy was won. Mends and recovers it in old saves | makes up words, awards anything, touches the rest of the save |
| `js/careerstory.js` | `FS.CareerStory`. Turns `s.past` and the career into what the screens show, words included | writes to the save, draws |
| `js/career.js` | Calls the two: one `track` on every commit, `c.passport()`, `profile.legacy`, `rivalry.past`, `milestones` | |
| `js/careerkeepsake.js` | How one memory looks everywhere: the row in a list, the match ticket held up close, the full-time stickers | decides what is worth remembering |
| `js/careerpassport.js` | The Passport's own screen: the page about you, stamps, timeline, trophy room, crew | reads the save |
| `js/careerprofile.js`, `js/careerrivalry.js` | The profile's MEMORIES and TROPHIES, the rivalry's MOMENTS, from the same memories | |
| `js/road.js` | The ways in and back | |

**There is no second set of statistics.** Appearances, goals, assists, saves, fights and clean sheets come from `people[key].st`, which was there already. `s.past` holds only what cannot be worked out from the rest.

## What the screens are given

Every text is ready to show. `day` is `'4 DEC 2026'`, or `''` when nobody wrote it down. `old: true` means it was recovered from before the Passport: it is never given a date, and never called a first. `tools/careershape.js` holds all of these as shapes (`passport`, `legacy`, `moment`, `trophy`, `match`, `rivalpast`, `milestone`), and the checks hold them against real careers.

```js
c.passport() → {
  origin, captain: Card, rival: { origin, captain, record }, captains: [{ name, day }],
  since, old: '' | 'v1' | 'v2', unknown,      // unknown: what is missing from before, in words, or ''
  counted,                                    // matches in the record
  totals: { games, wins, losses, goals, assists, saves, fights, clean, specials, hats },
  blank: ['goals'],                           // totals an older save never counted: shown as a dash, not as none
  highlights: [{ icon, label, value, text, match }],
  stamps: [{ id, n, name, place, venue, state: 'won' | 'visited' | 'ahead', now, first, won, old, done, of, stars, trophies, match }],
  timeline: [Moment],                         // oldest first
  trophies: [{ id, icon, name, kind: 'title' | 'cup' | 'boss' | 'trophy' | 'feat', text, how, chapter, place, day, old, who, match }],
  records: [{ id, icon, label, key, name, n, here, text }],   // longest-serving, favorite teammate, ...
  people: [{ key, name, card, here, captain, how, games, goals, assists, saves, cups, joined, left, titles }],
}
Moment = { id, icon, title, text, tone: 'gold' | 'rival' | 'crew' | 'city' | 'plain', day, place, keys, match: Match | null, also: [{ icon, text }], old, q }
Match  = { id, day, old, chapter, place, title, kind, foe, rival, replay, won, score, pens, cast, keeper, goals, winner, theirs, best, tags, lines }

c.profile(key).legacy → { here, joined: { text, day, place, back }, left, titles, derby, winners, bosses, moments, bonds, partly }
                                              // also for players who have left. Each moment has a `role`: what they did in it
c.rivalry().past → { timeline, passed, ruined, partly, tormentor }
c.finish(r).milestones, c.own.finish(...).milestones → at most two { id, icon, title, text, key }
```

## Showing a memory

`js/careerkeepsake.js` adds `keep` to `FS.CareerView.kit`. A list of memories is `K.keep.row(ctx, moment, x, y, w, h, hot)` inside a button; when `K.keep.can(moment)`, pressing it calls `K.keep.open(moment)`, and the screen then answers with `K.keep.items()` and `over: K.keep.over` while `K.keep.on()`. Anything with a `match` can be held up: a trophy, stamp or highlight is passed as a moment with its own icon and title.

`V.drawMilestones(ctx, t, list)` puts the stickers beside the full-time figures, for either kind of chapter.

## What the player sees

- **PASSPORT** on the career's own page opens it, on five pages. ME: home, crew, captain, rival, the numbers and up to six highlights. CITIES: one stamp per chapter. STORY: everything that happened, newest first. TROPHIES: championships first and then cups on top, then bosses, achievements and milestones; tap one to see how it was won. CREW: the records, and everybody who ever played for you.
- **A match worth remembering opens as a ticket**: the score, who scored and from whom, who decided it, who was in goal, and the four who played. Tapping one opens their profile, and BACK returns to the same page.
- **A player's MEMORIES** tell how they joined, what they are known for in the crew, and their matches. Somebody who leaves keeps all of it.
- **The rivalry's MOMENTS** are a timeline of the meetings that mattered. The players you passed over are listed with whom you took instead, and what they have done to you since.
- **Full time** celebrates a milestone now and then with a sticker beside the figures: two at most, nothing to press. The first goal, win and trophy come early; later ones are rarer. In careers of 600 matches fewer than one match in three has one, and they get rarer.

## The data

`state.past`, inside the career's one save. `js/careersave.js` passes it through `H.read` every time a save is read, `H.track` changes it inside the same commit as everything else.

```js
past = { v: 1,
  from: { n, g, old },          // where the remembering began: match number, games played by then, and '' | 'v1' | 'v2'
  last: [n],                    // the last 8 attempt numbers counted: the same one again changes nothing
  matches: [Memory],            // at most 40, the most worth telling
  miles: [{ id, n, d, w, v }],  // at most 48: firsts, round numbers, and 'bond-<pair>' for the closest pairs
  cups: { badgeId: { n, d, ch, t, k, w } },            // where each trophy was won, and who scored the winner
  people: { key: { j, r, l, back, win, boss, rn, rw, rg } },
                                // joined, returned, left; winning goals, bosses beaten; derbies played, won, goals in them
  theirs: { key: { i, how, for, b, p, g, win } },
                                // joined the rival, how, whom you picked instead, back with you; matches, goals and winners against you
  places: { chapterId: { i, c } },                     // first visit, won
  captains: [{ n, d, name }],   // at most 8
  deeds: [{ k, who, key, id, n, d, to, by, nm, t }],
                                // at most 72, Rookie careers only: ranks, legendary moves, first tries, nicknames.
                                // Each once for one person. t: 1 when it came from training
  sums: { n, against, comebacks, late, pens: [w, l], run, best, bosses, ruined, top },
}
Memory = { n, d, ch, fx, t, k, f, cp, w, s, p, rp, rv, u, g, x, tx, sv, mv, tg, q, o }
// match number, day, chapter, fixture, title, kind, foe, their captain, won, score, pens, replay, against the rival,
// who played (the keeper first), goals [[scorer, assist]], who scored the winner, who scored theirs, saves,
// player of the match, tags, how much it is worth telling, recovered
```

A stamp is `{ n, d, ch, o }`: match number, day (days since 1970, on the player's own clock), chapter, and `o: 1` for something recovered from an older save.

**What is worth keeping.** Every match gets a weight from 0 to 100: a trophy 100, a boss 92, the first meeting 88, a cup the rival ruined 70, down to 30 for an ordinary derby. A quiet match has none and is not kept. When there are more than 40, the lightest goes, and of those the oldest. Milestones drop the oldest round number first; firsts are never dropped.

**What is not counted.** Leaving a match early is not a match. A replay counts in a player's appearances, as it always has, and moves nothing in `sums`, the derby numbers or the rivalry. A challenge and a scouting match count as matches and belong to no chapter.

**Once only.** `track` runs inside the career's commit. A result for an attempt that is not open is dropped before it gets there, a tab that has fallen behind cannot write, and `last` stops anything that gets past both. If the history ever fails, the match is still saved.

### Careers from before

`H.read` builds a past from what the old save says, and only from that: chapters visited and won, the scores of Rio's fixtures, the meetings the rivalry still lists with their tags, trophies, who came from where, and who the rival signed. All of it is marked `o: 1`: no day, no scorer, no line-up. The Passport says in one sentence what is missing. Things that must have happened already (a first goal, a first win) are ticked off, so they are never celebrated as firsts. The same save gives the same past every time, and it is written with the next thing that is saved.

Totals that save never counted show a dash, not a nought (`blank` in the view), until the first one is counted.

A damaged piece is dropped and the rest kept. A `past` with a higher `v` than this game knows is left exactly as it is, and the Passport shows what it can from the rest of the career.

A backup code carries the career with its past. The album stays the device's own and is not in here: a new career starts an empty Passport and keeps the album.

### What it weighs

| Career | Whole save | Of it the past |
| --- | --- | --- |
| New | about 2,000 characters | 300 |
| Both chapters won, 14 matches | 15,000 | 5,000 |
| 100 matches | 38,000 | 17,000 |
| 300 matches | 48,000 | 17,500 |
| 600 matches | 50,000 | 17,700 |

Deeds add a few thousand to a Rookie career. A backup may be 900,000 characters, so there is space for far more than the two careers it holds. `tools/passportcheck.js` prints the table and fails above a quarter of the limit.

## A new chapter

Nothing to write. Its stamp, its trophies, its boss and its matches come from what every chapter already gives: `info`, `cleared`, `summary`, `stars`, grants of the kind `trophy`, and the `Plan`. Four habits make its story better:

- `plan.kind` is `'boss'` for the last one, `'cup'` for a tournament match, `'rival'` against the rival. Only bosses go on the shelf by themselves.
- `plan.title` is what people will read years later: THE FINAL, not MATCH 8.
- `sides[1].captain` has a name, so that a win can say who was beaten.
- Trophy ids begin with the chapter's id and a dash, and its `view` may list `trophies: [{ id, text }]` with a line for each.

A save that has been in a chapter this game does not know keeps its places and trophies.

**Chemistry** is optional here. With it, a profile shows the best three bonds and the day a pair became as close as it gets is in the story. Without it, both are simply absent.

## Checking it

| | |
| --- | --- |
| `node tools/passportcheck.js` | The memory itself: new and old careers, repeats, reloads, two tabs, a full device, replays, side matches, departures, own captains, damage, a newer game, backup, a made-up chapter, chemistry, 600 matches |
| `node tools/passportviewcheck.js` | Every page of the Passport with those careers and with far too much of everything |
| `node tools/passportroadcheck.js` | The whole game, only tapped and typed at: in and out, profiles and tickets and back to the same page, full time in both cities, a reload |
| `node tools/legacyviewcheck.js` | Every player's profile and the rivalry, the same way |
| `node tools/passportpreview.js <folder> done/passport/tab:trophies` | Pictures, at three sizes |

`tools/passportkit.js` plays the careers they all use, through the real engine.
