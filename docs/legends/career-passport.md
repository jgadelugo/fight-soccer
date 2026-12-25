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
