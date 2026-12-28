# Road to Legend, Chapter 2 — Buenos Aires: No Rules

[Notebook](road-to-legend.md) · [Career interface](career-interface.md) · [Adding a chapter](chapter-interface.md)

Rio was about finding a crew. Buenos Aires is about being taken seriously: hostile streets, opponents who hit first, a player you have to choose, and a rival who has started following you around.

This chapter is content and match rules only. It never saves, never awards, never draws a pitch and never edits a shared file. The shared career engine does the saving and the awarding.

## Files

| File | Object | Job | Never does |
| --- | --- | --- | --- |
| `js/chapters/buenosaires-cast.js` | `FS.BueCast` | Who is who: characters, crews, legal squads, everything anybody says | Progress, matches, drawing |
| `js/chapters/buenosaires-track.js` | `FS.BueTrack` | Watches one match and says what happened in it, for the stars | Change the match |
| `js/chapters/buenosaires-rules.js` | `FS.BueRules` | The special rules of a match: coaching, short-handed, hot tempers, Big Moo's second half | Progress |
| `js/chapters/buenosaires.js` | `FS.CareerChapters.bue` | The eight events, stars, the cup, what comes next. Pure functions on a small JSON state | Storage, drawing |
| `js/chapters/buenosaires-art.js` | `FS.BueArt` | Drawing pieces: the street map, murals, posters, newspaper | Input, rules |
| `js/chapters/buenosaires-view.js` | `FS.BueView` | The chapter's screens and their input | Storage, rules, matches |

`js/chapters/buenosaires.js` loads last of them, after the engine's `js/roadchapter.js` and before `js/touch.js`: it is the one that calls `FS.CareerChapters.add`. At load time a file may use `FS.Legends`, `FS.STARS` and `FS.Match`; read everything else (`FS.Ladder`, `FS.UI`, `FS.Render`, the other chapter files) inside functions.

Development only, never loaded by the game:

| File | Job |
| --- | --- |
| `tools/buenosaires-preview.js` | A small local server: the real `index.html` with the preview helper put in |
| `tools/buenosaires-host.js` | Makes a real career that has cleared Rio and opens it here, with shortcuts for looking around |
| `tools/buenosaires-fixture.js` | One sample of each shape below |
| `tools/buenosaires-load.js` | The whole game plus the chapter in Node, with no screen |

Plain scripts, `'use strict'`, one IIFE each, no build step, no libraries. Everything is original: no real clubs, players, crests or slogans, and no jokes about a nationality. People are funny because of who they are.

## The eight events

`e` is the event's id. Level is the CPU's. All on the `bue` pitch, tied matches go to penalties.

| n | e | Title | Against | Level | Secs | Power-ups | Rule | Moves on |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `dirt` | WELCOME TO THE DIRT | Nina Polvo | easy | 90 | usual | `coach` | win or lose |
| 2 | `enforcers` | THE ENFORCERS | Don Perdón | easy | 90 | `fist`, `shield`, `turbo` | `temper` | win or lose |
| 3 | `scout` | TALENT SCOUT | Tito Diez | easy | 90 | usual | | win or lose, then the signing |
| 4 | `uninvited` | THE UNINVITED | your rival | normal | 90 | usual | | win or lose |
| 5 | `short` | SHORT-HANDED | Doña Tarjeta | easy | 90 | usual | `short` | win or lose |
| 6 | `cup` | NEIGHBORHOOD CUP | semi: Primo Nueve, final: Gala Chispa | easy, normal | 90 | usual, then `turbo`, `gol`, `banana` | | semi: a win. Final: win or lose |
| 7 | `revenge` | THE REVENGE MATCH | your rival | normal | 120 | usual | `heat` | win or lose |
| 8 | `moo` | BIG MOO | Big Moo (`toro` in `FS.Ladder.BOSSES`) | normal | 90 | `turbo`, `shield`, `banana` | `boss`, fights `moves` | a win |

**No walls.** Only the semifinal and Big Moo must be won. After two lost semifinals the cousins are thrown out for fielding a fifth cousin and you go through. After two losses to Big Moo, Nina stuffs a sock in his bell: his level drops to easy, and the screen says so. After four it drops to beginner (since v39): a second sock and a whole cake.

**Stars.** Three an event, 24 in all. Star 1 is the win. Kept for good once earned, in the first match or any replay.

| e | 2 | 3 |
| --- | --- | --- |
| `dirt` | `slides`: Win the ball with 2 slide tackles | `green`: Score with a green shot |
| `enforcers` | `beat`: Win a fight against Don Perdón | `nored`: No red card for your crew |
| `scout` | `special`: Score with a special move | `tight`: Let in one goal at most |
| `uninvited` | `nopunch`: Win without throwing a punch | `first`: Score the first goal |
| `short` | `shortgoal`: Score while a teammate is in the sin bin | `hold`: Let nothing in while short-handed at the start |
| `cup` (either match) | `comeback`: Win a match you were losing | `clean`: Win a match without letting one in |
| `revenge` | `beat`: Win a fight against their captain | `flair`: Score a bicycle kick, a volley or a special |
| `moo` | `wall`: Make Big Moo charge into the wall | `beat`: Win a fight against Big Moo |

`nored`, `tight`, `nopunch`, `first` and `hold` need the match finished; `nored`, `tight` and `hold` do not need it won. A special is whatever the game itself celebrates as one. Winning the final in a replay still earns the cup.

**Rewards.** Each has a key and is given once in the career's life, however it is reached: on the first run or a later replay.

| Key | For | Grant |
| --- | --- | --- |
| `bue:scout:sign` | choosing in event 3 | `recruit` a star |
| `bue:cup:trophy` | winning the final | `trophy` THE DENTED CUP |
| `bue:revenge:page` | beating the rival in event 7 | `trophy` THE FRONT PAGE |
| `bue:revenge:page:xp` | the same win. Its own key, so an engine that skips repeated keys keeps both. Not in `claimed` | `xp` 30 for the captain |
| `bue:moo:power` | beating Big Moo | `power` COWBELL (not Stampede, and not the horns: those stay the ladder's) |
| `bue:moo:title` | beating Big Moo | `trophy` CHAMPIONS OF BUENOS AIRES |
| `bue:friend:<who>` | all three stars in that person's event | `captain`: that Legend may captain your crew (`nina`, `perdon`, `tito`, `tarjeta`, `chispa` for the cup) |

Ordinary match XP is the engine's: the chapter never gives it.

**The signing.** The scout's crew fields the *target*: the best outfield star nobody has. Win and the target is in the offer. Lose and the offer is one other free star instead. Star 2 in that same first match (a special goal) adds one more card to choose from. Choose one, or walk away. Whoever is left in the offer is reported as `passed`, for the engine's rival to pick up. The offer is part of the state, so a reload never rerolls it. While it waits, `plan` gives null for every match, replays too. Nobody comes back after you walk away: a replay makes no new offer.

### The rules in a match

- `coach`: tips as the thing happens for the first time, never more than one at a time: the ball dies on dirt, slides run on, a green shot beats the drag.
- `temper`: they punch and tackle more than the level says. Don Perdón apologises first. A shown card is explained once.
- `short: { you: 20, them: 12 }`: one of your outfield players (never the captain) starts in the bin for 20 seconds. When they come back they are furious: TURBO for 5 seconds. Doña Tarjeta is strict but fair: her own player sits out the first 12 seconds of the second half.
- `heat`: both star meters start half full, and the crowd is louder.
- `boss`: Block & Dodge fights. In the second half he sees red: every 14 seconds or so he paws the ground for 1.4 seconds (he stops, a warning is shown, dust flies) and then charges at whoever has the ball, in a straight line. Counterplay: step out of the line or flip over him, and he hits the tin wall and is dizzy for 2.5 seconds. Beat him in a fight and he is too embarrassed to charge for 15 seconds. Never charges in a shootout, near a goalkeeper with the ball, or while anyone is fighting.

## Characters

Each has a nickname, a look and a way of talking. Legends obey `FS.Legends.clean` and the creator's budget. Names fit 12 characters.

| id | Name | Who |
| --- | --- | --- |
| `nina` | Nina Polvo, THE DUST DEVIL | Runs the pitch bookings from an upturned crate. Keeps a ledger of everybody who owes her a bus fare. Fast, small, never stops talking. Opponent in event 1, then your guide for the rest. Always on the make, always on your side |
| `perdon` | Don Perdón, THE POLITE ONE | An enormous, gentle enforcer who apologises before, during and after hitting you. Bakes. Hates mess |
| `tito` | Tito Diez, THE AGENT | Represents everyone, including people he has not met. Two phones, neither charged. Ten percent of everything |
| `tarjeta` | Doña Tarjeta, THE LAW | Bought a whistle in 1987. Nobody ever made her referee. Books people for laughing, for not laughing, and for weather |
| `primo` | Primo Nueve, COUSIN Nº 9 | From a family with so many cousins that they use numbers. Cannot remember which ones are playing |
| `chispa` | Gala Chispa, THE ELECTRICIAN | Fixes the street's lights and turns them off when she is losing. Calm, dry, a bit dangerous |
| `moo` | Big Moo, THE BOSS | The ladder's boss, exactly as he is. Speaks of himself in the third person. Deeply sensitive about the bell |

Tito's name must be spelled so that `FS.Legends.clean` keeps it (`Tito Diez`; "ten percent" is his joke, not his name).

**The rival** is whoever they were in Rio. Their talk uses what really happened: the opening score, penalties, the record, the player they signed and the one you did, chapter 2's own matches. If the player is from Argentina this is a homecoming, and if the rival is, they are on their own streets: the talk must fit all four homes and never call a local a visitor.

The paper is **EL CHISME** ("the gossip, daily"). Headline up to 34 characters, one line under it.

Dialogue: at most four lines a scene, at most 90 characters a line, in English with a sprinkle of Spanish anybody can guess.

## The contract

This is "a chapter that runs itself" in [chapter-interface.md](chapter-interface.md), which wins where the two differ. The shapes are spelled out here.

```js
FS.CareerChapters.add({
  id: 'bue', v: 1, n: 2, name: 'NO RULES', city: 'Buenos Aires', venue: 'bue', after: 'rio', next: 'par',
  ui: () => FS.BueView,
  EVENTS,                       // the table above, as data
  fresh()                       // State, a new chapter
  read(raw)                     // State, checked and copied, or null for anything it does not trust
  view(state, ctx)              // VM
  plan(state, ctx, attempt, o)  // Plan, or null when something must be settled first. o: { e, leg } to replay a done event
  dress(m, plan)                // puts the rules and the watcher on a match FS.CareerMatch.start has just made
  report(m)                     // Facts, plain JSON, once the match is over
  finish(state, ctx, plan, result, facts)  // { state, outcome, grants } or null when that attempt is not for this state
  act(state, ctx, action)       // { state, grants, passed } or null. action: { a: 'sign', id } | { a: 'walk' } | { a: 'seen', what }
  stars(state)                  // { got, max: 24 }
  cleared(state)                // bool
})
```

All pure: they never change what they are given, never keep anything between calls and use no randomness except `ctx.random`. The engine owns attempts, storage and undo. It saves `state` and applies `grants` in one write.

Safety: `state.last` is the last finished attempt, and `finish` returns null for it, so a repeated full time is harmless. Reward keys already in `state.claimed` are never granted again. The engine should also ignore a grant key it has already applied.

```js
Ctx = {
  origin: Origin, rivalOrigin: Origin,        // as in career-interface.md
  you: { captain: Legend, name, gk: starId, out: [starId, starId], bench: [starId], owned: [starId] },
                                              // owned: everybody in the collection, fielded or not
  rival: { id: captainId, captain: Legend, gk: starId, out: [starId, starId], up, signings: [starId] },   // as they are today. up: their training
  meetings: [{ chapter: 'rio', n, won, score, pens }],   // every rival match that counted, oldest first, this chapter's and side challenges too
  record: { w, l },                                      // how often: the only count there is
  signing: null | { you: starId, rival: starId | null },  // Rio's pack
  saved: true, random: () => 0..1,
}

State = { v: 1, at: 0..8, last: '', played: 0,       // at: events behind you. played and won below are counts
  events: { dirt: { played, won, best: null | { score, pens }, stars: [bool, bool, bool] }, ... },  // only events played
  cup: { leg: 'semi' | 'final' | 'over', lost: 0, bye: false, won: false, semi: null | R, final: null | R },  // R = { won, score, pens }
  meetings: [{ e, won, score, pens }],               // how the story went, first runs only: 'uninvited', 'revenge'. Not the record
  offer: null | { cards: [starId], target: starId, sharp: bool },   // one or two cards, as dealt
  signed: null | starId, target: null | starId,
  mooLost: 0, claimed: [key], seen: [string] }

Plan = career-interface.md's Plan (FS.CareerMatch.start takes it as it is), with
  v: 2, venue: 'bue', fixture: 'dirt' .. 'cup-semi', 'cup-final' .. 'moo', n: 1..8, title, start: null, kind: 'local' | 'rival' | 'cup' | 'boss', and
  chapter: 'bue', e, leg: '' | 'semi' | 'final', foe: 'nina', fight: null | 'moves',   // null: the player's own setting
  target: starId | null,   // the scout's match only: the star on offer
  rules: { coach, temper, short: { you, them }, heat, boss: { charge: 14, warn: 1.4, daze: 2.5, sulk: 15 } }   // only those that apply

Facts = { v: 1, attempt, score: [2, 1], pens, winner,
  goals: [{ team, own, by, special, strike, green, short, start, clock }],  // in play only, no shootout.
      // strike: '' | 'volley' | 'bicycle'. short: your side had somebody in the bin. start: while `short.you` was still running
  fights: [{ won, you, foe, byYou }],    // yours only. you, foe: 'captain' or a starId. byYou: your side threw the punch
  punches, slides, reds, yellows,        // yours. punches: by a person. slides: won the ball
  trailed: 0, conceded, wall: 0 }        // most goals behind at any time, goals let in, times Moo hit the wall

Outcome = { attempt, e, n, leg, replay, won, score, pens,
  stars: [{ text, had, got }],           // had: before this match. got: now
  news: { title, sub }, lines: [{ who, text }], foe: Foe,
  rewards: [{ key, kind, name, icon, text }], // words for the grants. What was really given comes back from the career
  meeting: bool,                         // the engine should add this to the rival's record
  cup: null | Cup, moved: bool, next: 'map' | 'offer' | 'bracket' | 'champion' }

Grant = { key, kind: 'recruit', star } | { key, kind: 'captain', id, legend } | { key, kind: 'power', power }
  | { key, kind: 'trophy', id, name, icon, text } | { key, kind: 'xp', who: 'captain', amount }

Face = { id, n, num, pos, legend: bool, star, ovr, stats, special: { name, tip, icon }, perk, nick }   // a Card without the levels
Foe  = { id, name, nick, kit, captain: Face, team: [Face x4], bio, style }

VM = { id: 'bue', name, saved, stage: 'match' | 'offer' | 'cleared', at,
  you: { origin, captain: Face, team: [Face x4] }, rival: { origin, captain: Face, record: { w, l }, last, line },
  events: [{ e, n, title, icon, state: 'done' | 'next' | 'locked', won, best, stars: [{ text, got }], foe: Foe,
      blurb, twist, reward, retry: bool, help: '' | text, scene: [{ who, text }], legs: ['semi', 'final'] | null }] x8,
  stars: { got, max }, cup: Cup, offer: null | { cards: [Face], target, sharp, line },
  trophies: [{ id, name, icon, text }], news: { title, sub }, champion: null | { news, lines, played, won, record, stars, mvp: Face } }

Cup  = { leg, lost, bye, won, rounds: [{ id: 'semi', a: Side, b: Side, r }, { id: 'other', ... }, { id: 'final', ... }] }
Side = { name, kit, you: bool, known: bool }   // r: null | { score, pens, won: 0 | 1 }, 0 when `a` won
```

`who` in a scene line: `'you'`, `'rival'`, or a character's id.

### FS.BueCast

```js
FS.BueCast.PEOPLE        // { nina: { id, n, nick, role, bio, style, icon, short, crew, kit, prefer: { gk, out: [ids] } }, ... } the seven
FS.BueCast.legend(id)    // a clean copy of the Legend, ready for a plan
FS.BueCast.squad(id, { you: Ctx.you, rival: Ctx.rival, want })  // { gk, out: [id, id] }: legal, the same every time.
    // Never one of your four. Then avoids, in order: your collection, the rival's players. want: a star that must play
FS.BueCast.free(ctx)     // outfield star ids in neither collection nor the rival's team, best first
FS.BueCast.scene(e, when, info)   // [{ who, text }]. when: 'before' | 'after' | 'offer' | 'champion'
FS.BueCast.news(e, info)          // { title, sub }
FS.BueCast.blurb(e, info)         // one line for the map
Info = { leg, retry, lost, help,  // lost: this match, this one included once it is over
  won, score, pens, replay, you: origin name, rival: origin name, captain, rivalCaptain: names,
  home: '' | 'you' | 'rival',     // who is from Argentina
  first, last: null | meeting, record: { w, l }, count,   // every rival match before this one
  signedYou, signedRival, target: names or '', stars }
```

### FS.BueTrack and FS.BueRules

```js
FS.BueTrack.watch(m, plan)   // starts watching. Only wraps methods on this one match
FS.BueTrack.facts(m)         // Facts
FS.BueRules.apply(m, plan)   // the rules. Sets m.bue = { wall: 0, short: null | player, startT, mad: '' | 'warn' | 'charge' | 'daze', ... }
```

`dress` calls `watch`, then `apply`. Nothing on `FS.Match.prototype`, `FS.DIFF`, `FS.STARS` or a shared legend is ever written to.

### FS.BueView

The same shape as `FS.CareerView`: `open(screen, vm, extra)`, `refresh(vm, extra)`, `on`, `screen`, `step(M, dt)`, `tap(x, y)`, `draw(ctx)`, `drawResult(ctx, t, outcome)` (the box `[250, 344, 780, 262]`), `items()`. Presses in a screen's first 0.25 s are ignored, each action is sent once, buttons are at least 56 high, text is never under 15, arrows walk between buttons, Enter presses, Escape is back.

| Screen | Needs | Shows | Actions |
| --- | --- | --- | --- |
| `map` | vm | the street map, eight stops, stars, rival, news | `{ a: 'open', e }`, `{ a: 'crew' }`, `{ a: 'back' }`, stage `offer`: `{ a: 'offer' }`, cleared: `{ a: 'champion' }` |
| `event` | vm, `extra: { e }` | the poster: who, their four, the rule, stars, the talk, the reward. `moo` and `revenge` get their own, bigger version | `{ a: 'play', e, leg }`, `{ a: 'crew' }`, `{ a: 'bracket' }` (cup), `{ a: 'map' }` |
| `bracket` | vm | the cup: two semifinals and the final, on a painted wall | `{ a: 'play', e: 'cup', leg }`, `{ a: 'map' }` |
| `paper` | vm, `extra: { outcome }` | after a match: the front page, stars stamped on, rewards, who says what | `{ a: 'next' }` |
| `offer` | vm | the signing: one to three cards, SIGN asks once, or walk away | `{ a: 'sign', id }`, `{ a: 'walk' }`, `{ a: 'map' }` |
| `champion` | vm | the celebration, then the Paris teaser | `{ a: 'map' }` |

## How it is connected

Six script tags in `index.html`, straight before `js/touch.js`, `buenosaires.js` last. That is all: `js/roadchapter.js` opens the chapter once Rio is won, and `sw.js` reads its list from `index.html`, so it plays offline too. Take the six lines out and the game is as it was; a career that was here keeps its progress and shows Rio.

What to know before changing either side:

- **`start` stays null.** The opening sin bin and the half-full meters are put on by `dress`. The watcher knows who started short because `dress` sends them off after it began watching; done earlier, the `hold` star would be judged wrong.
- **`finish` goes by `e` and `leg`**, never by `fixture`, and gives null for an attempt it has had.
- **While the signing waits**, `view().stage` is `'offer'` and `plan` gives null. The map leads the player there.
- **The offer is never rerolled.** Only a star who has signed elsewhere since (the rival signs players too) gives the place to the best one still free.
- **Kits** go through `FS.CareerChapters.kit`, on the pitch and on every screen, so a local crew never looks like the player's, whatever their home.
- **Grants** are given once a key by the career. The chapter keeps its own list as well.

### Trying it without playing Rio

```
node tools/buenosaires-preview.js
```

Then http://localhost:8791. It is the real game with `tools/buenosaires-host.js` in the page, which makes a career that has won Rio and opens Buenos Aires. The game itself never loads that file, and the preview has an address of its own, so it cannot touch a real save. In the address: `?new`, `?home=milan`, `?home=mine` (a home the player made up), `?custom` (your own captain), `?at=5` (events already done), `?auto` (the CPU plays your side), `?fast=8`, `?show=map:mid` (one screen with sample data). In a match `]` wins it and `[` loses it.

### In a Rookie career

`FS.BueRules` adds lessons when `plan.ruleset` is `'rookie'`; Classic plays as it always did (`tools/citycheck.js`).

- Slipping a tackle with a skill move gives 2.5 s of TURBO, and a pass that arrives with no rival within 110 px gives 1.2 s. Two tips say so.
- Big Moo stays dizzy for 3.5 s and sulks for 22 s. When he hits the wall your crew gets 3 s of TURBO.
- Before `uninvited` and `revenge` the rival may have a plan: [Wave 3A](wave-3a-interface.md).

### Checks

| Command | What |
| --- | --- |
| `node tools/buenosaires-rulescheck.js` | Events, stars, cup, offers, rewards, damaged states, legal squads |
| `node tools/buenosaires-matchcheck.js` | Cast, everything said, the match rules, every fixture to a result |
| `node tools/buenosaires-viewcheck.js` | Every screen, button, key and tap |
| `node tools/buenosaires-check.js` | The whole chapter in the real career, with reloads, losses, replays and a full match of everything |
| `node tools/buenosaires-balance.js 240` | How often a CPU wins each match. Numbers, no pass or fail |

How often the player's side wins with the CPU playing it, 200 matches or more a line. Level is the CPU's, not a person's. This is with nobody trained on either side:

| Match | Normal | Easy |
| --- | --- | --- |
| `dirt` | 74% | 48% |
| `enforcers` | 71% | 43% |
| `scout` | 76% | 42% |
| `uninvited` | 47% | 17% |
| `short` | 79% | 42% |
| `cup`, semifinal | 72% | 46% |
| `cup`, final | 44% | 17% |
| `revenge` | 50% | 15% |
| `moo` | 53% | 16% |
| `moo`, with the sock in | 79% | 51% |

In the real career, with a crew that won Rio and trained on the way, the normal CPU wins 87, 81, 76, 50, 87, 88 (the semifinal), 51 and 59% of the eight events, 160 matches each.

Not tried: a real phone, a real gamepad, and a person playing it from start to end.
