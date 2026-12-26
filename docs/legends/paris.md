# Road to Legend, Chapter 3 — Paris: Under the Lights

[Notebook](road-to-legend.md) · [Career interface](career-interface.md) · [Adding a chapter](chapter-interface.md) · [Buenos Aires](buenos-aires.md)

Rio is about building your team. Buenos Aires is about surviving the streets. **Paris is about expressing yourself.** Winning is not enough here: the city wants to know how you won.

This chapter is content and match rules only. It never saves, never awards and never keeps anything between calls. The shared career engine does that.

## The idea

**Canal Minuit** is a pirate TV channel. It broadcasts after midnight from a metro station that closed years ago, on electricity borrowed from the line above. Lulu Minuit films street football because it is the only thing in Paris nobody has reviewed yet. Everybody watches. Nobody admits it.

The map is her **line diagram**: Ligne M, eight stops, on a dark city. A stop is dead until you have played it, then its sign flickers on. **Every star lights a window or a lamp of the city**, 24 in all, and at the end of the line stands the tower. With all 24 it is lit from top to bottom.

After a match there is no newspaper. There is **the broadcast**: the picture cuts to the studio and three judges hold up their cards. Monsieur Bof has never gone above a seven. Madame Ourlet likes variety. The third judge is Gérard, a pigeon.

Tone: theatrical, vain, warm, silly. People here are ridiculous because they care too much. Never cruel, never about a nationality, no real people, brands, monuments' names, songs or films. "The tower" is only ever "the tower".

**Look.** Night. Deep blue-violet ink, wet reflections, neon tube and enamel sign. Buenos Aires is paint, paper and daylight; Paris is light on darkness. Nothing here is pasted, taped or torn.

| Colour | | For |
| --- | --- | --- |
| ink | `#0b0a1f` | the night |
| violet | `#6a3cff` | the line, frames, Canal Minuit |
| pink | `#ff3d9a` | flair, what is next, the main button |
| lamp | `#ffd36b` | windows, stars, anything earned |
| teal | `#19e6c8` | your side, a good result, help |
| cream | `#fff6e4` | words |
| plate | `#1d3fa8` | enamel station signs, white letters |

## Files

| File | Object | Job | Never does | Made by |
| --- | --- | --- | --- | --- |
| `js/chapters/paris-cast.js` | `FS.ParisCast` | People, crews, squads, everything said | Progress, matches, drawing | lead |
| `js/chapters/paris-chem.js` | `FS.ParisChem` | The one place that knows chemistry may exist | Rules of its own, saving | lead |
| `js/chapters/paris-flair.js` | `FS.ParisFlair` | The flair mechanic in one match, and its tables | Progress, drawing | match |
| `js/chapters/paris-track.js` | `FS.ParisTrack` | Watches one match, says what happened | Change the match | match |
| `js/chapters/paris-rules.js` | `FS.ParisRules` | The rule of each event, Lady Pigeon | Progress | match |
| `js/chapters/paris-hud.js` | `FS.ParisHud` | Paints flair, light and flocks on the match | Change the match | match |
| `js/chapters/paris-art.js` | `FS.ParisArt` | Drawing pieces | Input, rules | screens |
| `js/chapters/paris-view.js` | `FS.ParisView` | The screens and their input | Storage, rules, matches | screens |
| `js/chapters/paris.js` | `FS.CareerChapters.par` | The events, stars, state, rewards. Pure functions | Storage, drawing | state |

They load in that order, `paris.js` last, after `js/chapters/buenosaires.js` and before `js/touch.js`. At load time a file may use `FS.Legends`, `FS.STARS` and `FS.Match`; read everything else inside functions.

Development only:

| File | Job | Made by |
| --- | --- | --- |
| `tools/paris-load.js` | the whole game plus the chapter in Node | lead |
| `tools/paris-fixture.js` | one sample of each shape below | lead |
| `tools/paris-preview.js`, `tools/paris-host.js` | the real game in a browser, opened in Paris | lead |
| `tools/paris-check.js` | the whole chapter in the real career | lead |
| `tools/paris-rulescheck.js` | events, stars, state, rewards, damaged saves | state |
| `tools/paris-matchcheck.js`, `tools/paris-balance.js` | flair, rules, the boss, every match to a result; difficulty | match |
| `tools/paris-viewcheck.js` | every screen, button, key and tap | screens |

Plain scripts, `'use strict'`, one IIFE each, no build step, no libraries.

## Le Flair

Your crew has a **flair** meter from 0 to 100 and it is about *variety*. Do something stylish and it goes up. Do the same thing again and it is worth half, then a quarter, then nothing: DÉJÀ VU.

| Rank | From | |
| --- | --- | --- |
| 0 BOF | 0 | where everybody starts |
| 1 PAS MAL | 25 | |
| 2 CHIC | 55 | |
| 3 OVATION | 100 | the city stands up |

The points are the *style* the judges count. On the meter a point is worth half (0.75 in a match of a minute or less), so an ovation is an event and not a habit.

It never drops below the rank you have reached, so a beginner never loses ground. At 100: **OVATION**, 10 seconds. The lights come up, your star meter gets 0.35, your crew runs TURBO for 4 seconds, and a Chicken Ball does not struggle at your feet. Then flair goes back to 25.

| Move `id` | Family | Points | What |
| --- | --- | --- | --- |
| `roulette`, `rainbow`, `elastico`, `flip` | `feet` | 12 | that trick, and it beat somebody (the game's own OLÉ) |
| `olay` | `feet` | 12 | an OLÉ without a trick: a slide skilled past |
| `green` | `boot` | 6 | a shot let go in the green |
| `chip` | `boot` | 8 | a chipped shot |
| `volley` / `bicycle` | `boot` | 10 / 16 | a strike out of the air |
| `special` | `boot` | 12 | a special move used |
| `combo` | `heart` | 9 | three passes in a row that arrive, with at least two different receivers |
| `duo` | `heart` | 10 | a signature duo of yours fires. The rival's counts for them only when you have one too |
| `goal` | | 15 | any goal of yours that is not their own goal. Never stale |
| `goal:assist` | `heart` | +10 | a crewmate made it |
| `goal:trick` | `feet` | +15 | within 6 seconds of the scorer's or the maker's OLÉ |
| `goal:chip` / `goal:volley` / `goal:bicycle` / `goal:special` | `boot` | +10 / +15 / +25 / +10 | |

- **Freshness.** A move is worth `stale[n]` of its points, `n` being how often it is among your last five moves. `[1, 0.5, 0.25, 0]` as a rule. The base 15 of a goal is always whole and is not remembered.
- **The crowd wants…** One wish at a time on the screen ("THE CROWD WANTS: A CHIP"), 25 seconds, then another after 5. Granted, that move counts double and always fresh: MERCI! Never the same wish twice running. `wants: 1` asks only for `skill` (any `feet` move), `combo` and `green`; 2 adds `chip`, `special`; 3 adds `volley`, `assist`. From 2 on a crew with TWIN ENGINES or THE MAGICIANS may be asked for `onetwo` or `tricks`, only while that duo could go off.
- **Your look** (below) makes one family worth 1.5.
- **A mark** from 1 to 10 for each goal of yours: `clamp(round(3 + 7 × (its goal points with extras, freshness applied, before look and gain, − 15) / 35), 1, 10)`. A tap-in is a 3.
- Small print, so that nothing can be farmed: `boot` moves count from the attacking half only, one trick is one move, and the backflip counts only over a slide or a punch.
- Nothing counts in a shootout. Knocking people over is worth nothing. Lulu shows it in slow motion anyway.
- Some matches have flair for `both` sides. Theirs has no wishes and no look.

`gain` multiplies everything. It is 1, and 1.4 when Lulu helps.

## The eight events

`e` is the id. All on the `par` pitch, tied matches go to penalties. Level is the CPU's.

| n | e | Station | Title | Against | Level | Secs | Power-ups | Rule | Moves on |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `train` | FANTÔME | THE LAST TRAIN | Lulu Minuit | easy | 90 | usual | `coach` | win or lose, then your look |
| 2 | `critic` | PLACE DU BOF | EVERYBODY'S A CRITIC | Monsieur Bof | easy | 90 | usual | `critic` | win or lose |
| 3 | `rush` | CORRESPONDANCE | RUSH HOUR | Odile Vroum | normal | 90 | `turbo`, `shield`, `banana` | `rush` | win or lose |
| 4 | `roof` | LES TOITS | LIGHTS OUT | Jo Projo | normal | 90 | usual | `spot`, both | win or lose |
| 5 | `guests` | TAPIS ROUGE | THE GUEST LIST | your rival | normal | 120 | usual | both, and the crowd is warm for whoever won last time | win or lose |
| 6 | `duo` | DEUX PAR DEUX | TABLE FOR TWO | Dédé Duo | easy | 90 | usual | `duo` | win or lose |
| 7 | `night` | NUIT BLANCHE | THE SLEEPLESS NIGHT | Chef Beurre, Mime Boum, Mme Ourlet | easy, easy, normal | 60 each | see below | `butter`, `wall`, `strict` | after three shows, whoever won them. Then the atelier |
| 8 | `pigeon` | LA TOUR | LADY PIGEON | Lady Pigeon (`pigeon` in `FS.Ladder.BOSSES`) | normal | 120 | `gallina` | `boss`, both | a win |

**The night** (`night`) is three short shows, legs `chef`, `mime`, `ourlet`, in that order. Two of three wins the night. All three are always played. Items: `chef` `banana`, `playa`, `turbo`; `mime` `shield`, `gol`; `ourlet` usual, both sides have flair.

**No walls.** Only Lady Pigeon must be won. Each of these is said on the screen, and it is for the story: replays are played as they are.

- **Two matches lost in a row**, any two (`cold >= 2`): Lulu turns the lights up. `gain` 1.4 and easy wishes until you win.
- **Two lost to Lady Pigeon**: Gérard is bribed with a croissant and tells Lulu where the flock will land. Her level is easy, her flocks take longer to arrive, and the screen says so. **After four**: beginner level. A weak CPU then wins 85% of the time, so nobody is kept from the ending.

**Stars.** Three an event, 24 in all. Star 1 is the win. Kept once earned, first match or replay.

| e | 2 | 3 |
| --- | --- | --- |
| `train` | `chic`: Reach CHIC | `merci`: Give the crowd what it wants |
| `critic` | `trick`: Score a trick goal | `eight`: Get an 8 for a goal and watch him faint |
| `rush` | `dodge`: Beat a rushing courier with a skill move | `tight`: Let in one goal at most |
| `roof` | `lit`: Score from inside the spotlight | `ovation`: Earn an ovation |
| `guests` | `outshine`: Finish with more style than your rival | `range`: Show seven different moves |
| `duo` | `made`: Score two goals with an assist | `chain`: Score within 5 seconds of three passes in a row |
| `night` (any show) | `sweep`: Win all three shows | `encore`: Score during an ovation |
| `pigeon` | `unpecked`: Win over the flock: nobody of yours is pecked | `chicken`: Score with the Chicken Ball |

`tight` and `outshine` need the match finished, not won. The `night` star 1 and `sweep` go by the best result of each show, so replaying one lost show can still win the night.

### The rules in a match

- **`coach`** tips as the thing happens for the first time, one at a time: what flair is, a wish, DÉJÀ VU, the rank reached.
- **`critic`** After each goal of yours Monsieur Bof holds up the mark, large. 8 or more: he faints, and is dizzy for 3 seconds from the next kickoff.
- **`rush: { every: 20, warn: 2, secs: 4.5 }`** The 6:42 runs under the pitch. The ground shakes and the doors beep for `warn` seconds, then every courier has TURBO for `secs`. *Counterplay:* a skill move that beats one of them during the rush makes that courier miss the stop: down for a moment, rush over for them.
- **`spot: { r: 125 }`** One spotlight wanders slowly over a dark pitch. In it, flair counts double and, for whoever has the ball, the star meter fills. In the second half Jo turns the rest of the lamps down. Always dark enough for the mood, never so dark that a player, the ball or a goal is hard to see.
- **`duo`** Three passes that arrive and the third receiver is IN TUNE: TURBO for 3 seconds and a little star meter. Both crews. `combo` and `goal:assist` count double. With [chemistry](#chemistry-in-paris), a one-two of your TWIN ENGINES or two tricks running of THE MAGICIANS does the same as three passes.
- **`butter`** Somebody buttered the pitch. Turns are slow, stops are long, for everybody.
- **`wall: { every: 14, warn: 1.2, secs: 6 }`** Mime Boum builds an invisible wall in front of his own goal, a few metres wide. He says so, loudly. Low balls and players bounce off it. *Counterplay:* chip it, go round it, or wait. It is drawn faintly, with gloves, so that nobody is cheated.
- **`strict`** Madame Ourlet's dress code: `stale: [1, 0]`. Nothing twice.
- **`boss: { every: 13, warn: 1.8, r: 100, peck: 1.5, mob: 3, last: 30 }`** Lady Pigeon and her flock.

**Lady Pigeon.** Where Big Moo runs at you in a line, she never dirties her shoes. She raises a hand and the birds come down.

1. *The call.* She stops and lifts an arm: COO. A shadow with a crumb in the middle appears where the ball is, and fills up over `warn` seconds.
2. *The landing.* Anybody of yours inside is pecked: dizzy for `peck`. A ball inside, free or at somebody's feet, becomes the **Chicken Ball**.
3. *The way out.* Leave the circle. When none of yours is in it, the flock is offended, sees who promised it bread, and **mobs her**: `mob` seconds of feathers in which she can do nothing.
4. *Second half.* Two shadows: the second where the ball is heading, 0.7 seconds behind the first. Both must miss.
5. *The bouquet.* The last `last` seconds of the second half, and golden goals of it: the lights go down to one spotlight on her, the ball is a Chicken until the whistle, and the flock comes every 9 seconds.

An ovation of yours sends the flock away and she sulks for 10 seconds, because it was not for her. So flair is the answer to her, chicken included. Never a flock in a shootout, in a fight, or where a goalkeeper holds the ball. Her own special stays BREADCRUMBS.

### Your look

After the first match Madame Ourlet asks how you want to be remembered. Change it whenever you like, free, on the map.

| `look` | Name | Family worth 1.5 | |
| --- | --- | --- | --- |
| `feet` | THE MAGICIAN | `feet` | skills |
| `boot` | THE THUNDER | `boot` | shots, chips, volleys, specials |
| `heart` | THE MAESTRO | `heart` | passes, assists, duos |

### The atelier: a first fusion

After the sleepless night Lady Pigeon's invitation arrives and it has a dress code. Madame Ourlet takes **the thread**, THE LAST TRAIN, a power that exists nowhere else, and sews it to **a cloth** you choose:

- `bell`: COWBELL, from Big Moo.
- `own`: your captain's own power.
- `rival`: your rival's. "Borrowed. Do not ask."

`FS.Forge.fuse(cloth, thread, 'Mme Ourlet')` gives three cuts; you choose one. It is a copy: the thread, the cloth and every power you own stay as they are. The fused power goes in the forge box like any other. **Wear it tonight** puts it on your captain for the finale only. Skipping is fine: the atelier stays open, and works once.

## Rewards

| Key | For | Grant |
| --- | --- | --- |
| `par:guests:pass` | beating your rival in event 5 | `trophy` THE GUEST LIST |
| `par:guests:pass:xp` | the same win. Not in `claimed` | `xp` 30 for the captain |
| `par:night:thread` | playing the three shows | `power` THE LAST TRAIN |
| `par:night:trophy` | winning the night | `trophy` THE GOLDEN HANGER |
| `par:atelier:power` | the fusion | `power`, the cut you chose |
| `par:pigeon:title` | beating Lady Pigeon | `trophy` CITY OF LIGHTS |
| `par:tower` | all 24 stars | `trophy` THE TOWER, LIT |
| `par:friend:<who>` | all three stars of that person's event | `captain`: `lulu`, `bof`, `odile`, `projo`, `dede`, `ourlet` (for the night) |

Lady Pigeon's wings and BREADCRUMBS stay the ladder's. Ordinary match XP is the engine's.

## What came before matters

- **The guest list.** Whoever won your last rival match arrives to applause: 25 flair to start with. The talk uses the record, scores, penalties, signings.
- **The front row.** In the finale each `par:friend` you have made in Paris starts you with 5 flair. At most 30.
- **Buenos Aires.** `ctx.claimed` tells whether you won the dented cup or have Nina as a friend. It is spoken about, and missing it changes nothing.
- **Your pair.** Dédé talks about the two of yours who belong together, and moves they make together are worth 1.25: [chemistry in Paris](#chemistry-in-paris).
- **How you play.** The state adds up your style. Lulu's intro in the finale uses it.

## Chemistry in Paris

[Chemistry](chemistry.md) is a second way to things here, never the only one. No event, star or reward needs a bond, a duo or anybody in particular.

**Who your pair is**, the first of these that there is: a duo that plays now (two outfield players before BRICK WALL), whoever made the most goals for each other in Paris (`pairs`, out of the match reports), the two of the four with the strongest bond from CAGE MATES up, nobody. Dédé has a line for each, "nobody yet" included.

| Where | With a duo | Without |
| --- | --- | --- |
| Any match | its `duo` move, 10 points; moves of that pair are worth 1.25 | the same 1.25 for the pair of the reports or the strongest bond |
| The crowd, from event 3 | may ask for A ONE-TWO or TWO TRICKS RUNNING when that duo is ready | never asks for it |
| `duo`, IN TUNE | TWIN ENGINES and THE MAGICIANS do it their own way too | three passes |
| `duo`, third star | "…three passes in a row, or a one-two" | "…three passes in a row" |
| `guests` | the rival says what they and their mate are called, first of all the one you passed up; the poster says how to stop it; your crew answers | what they said before |
| `guests`, their style | their duo earns them flair when you have a duo too | it does not, even when they have one |
| Full time, `duo` and `guests` | a duo that went off is talked about, theirs when it beat you | the usual words |
| The ending | YOUR PAIR has the duo's name | the bond's, or only theirs |

The rival's own duo is the career's to give, by the rules of chemistry, so they may have one before you do. Lady Pigeon and the locals have none. Dédé has none on purpose: he is half of one.

## Characters

`who` in a scene line: `'you'`, `'rival'`, or an id.

| id | Name | Who |
| --- | --- | --- |
| `lulu` | Lulu Minuit, THE VOICE | Runs Canal Minuit alone: camera, sound, weather. Whispers when she is excited. Your guide |
| `bof` | Monsieur Bof, THE CRITIC | Has given one good review in his life, to a chair |
| `odile` | Odile Vroum, THE COURIER | Delivers croissants hot. Conversations with her happen at speed, going past |
| `projo` | Jo Projo, THE LIGHTING MAN | Believes a thing nobody lit did not happen |
| `dede` | Dédé Duo, HALF OF A DUET | His partner left. He still passes to him |
| `chef` | Chef Beurre, THE BUTTER KING | The recipe is butter |
| `mime` | Mime Boum, THE LOUD MIME | Thrown out of mime school. Narrates everything |
| `ourlet` | Mme Ourlet, THE SEAMSTRESS | Can sew anything to anything. Severe, kind underneath |
| `pigeon` | Lady Pigeon, THE QUEEN OF THE NIGHT | The ladder's boss, as she is. Grand. Touchy about bread |
| `gerard` | Gérard | A pigeon. A judge. Says only "Coo." He means it |

Dialogue: at most four lines a scene, at most 90 characters a line. Titles on the broadcast at most 34, the line under it at most 80.

## The contract

This is "a chapter that runs itself" in [chapter-interface.md](chapter-interface.md), and it follows Buenos Aires in everything not said here.

```js
FS.CareerChapters.add({
  id: 'par', v: 1, n: 3, name: 'UNDER THE LIGHTS', city: 'Paris', venue: 'par', after: 'bue',
  ui: () => FS.ParisView, SCREENS: ['night', 'look', 'atelier'], ACTS: ['dress', 'sew', 'wear'],
  EVENTS, fresh, read, view, plan, dress, report, finish, act, stars, cleared,
})
```

`SCREENS` and `ACTS` are Paris's own words, which `js/roadchapter.js` lets through. An action's `to` names the screen that opens after it: `{ a: 'dress', id, to: 'map' }`. A screen name wins over an action, so choosing a look is called `dress`.

```js
Ctx = as in buenos-aires.md, and
  claimed: [key] | undefined,          // every reward key of the career. Missing: nothing is known, nothing breaks
  chem: Facts | undefined              // chemistry.md. Only FS.ParisChem may look at it

R = { won, score: [a, b], pens: null | [a, b] }
State = { v: 1, at: 0..8, last: '', played: 0,
  events: { train: { played, won, best: null | { score, pens }, stars: [bool x3] }, ... },    // only events played
  night: { chef: null | R, mime: null | R, ourlet: null | R },   // the best result of each show
  meetings: [{ e: 'guests', won, score, pens }],                 // the first run only
  look: '' | 'feet' | 'boot' | 'heart',
  sewn: null | { cloth: 'bell' | 'own' | 'rival', cut: 0..2, power: Power }, wear: bool,
  lost: 0,                    // to Lady Pigeon, before beating her
  cold: 0,                    // matches lost in a row, any match, replays not counted. At most 99
  style: { total, best, ovations },    // all matches together; best: most in one match. Whole numbers
  pairs: { 'captain|loco': n },        // who has made goals for whom in Paris. FS.ParisChem.fold
  claimed: [key], seen: [string] }

Plan = career-interface.md's Plan, with v: 2, venue: 'par', chapter: 'par', n: 1..8, title, start: null, ending: 'pens', fight: null,
  fixture: 'train' .. 'night-chef' .. 'pigeon', kind: 'local' | 'rival' | 'cup' | 'boss',
  e, leg: '' | 'chef' | 'mime' | 'ourlet', foe: id | 'rival',
  rules: {
    flair: { gain: 1, start: [0, 0], both: false, look: '', wants: 1..3, stale: [1, .5, .25, 0], pairs: [[idA, idB]] },   // always there. pairs: two at most, [] for none
    coach, critic, rush: {..}, spot: {..}, duo, butter, wall: {..}, strict, boss: {..} }          // only those that apply
  // wants: 1 for the first two events and whenever Lulu helps, 2 up to event 5, then 3
  // strict only says it out loud: `stale` is what counts
  // pigeon and wear: sides[0].captain is your captain with the sewn power, through FS.Legends.clean

Facts = { v: 1, attempt, score, pens, winner, conceded, trailed,
  goals: [{ team, own, by, assist, clock, special, strike: '' | 'volley' | 'bicycle', chip, green, trick, chain, lit, ovation, chicken, mark }],
      // by, assist: 'captain' | starId | ''. in play only. mark: 0 for theirs and own goals. chain: within 5 s of a combo
  style: [yours, theirs],     // points earned, whole numbers. theirs 0 without `both`
  rank: 0..3,                 // the highest you reached
  ovations, wants,            // earned; wishes granted
  moves: [{ id, n, pts }],    // yours, most points first, without `goal`. n: times it was worth something
  dodges,                     // couriers beaten during a rush
  mobbed, pecked,             // Lady Pigeon mobbed; times yours were pecked
  duos }                      // chemistry duos of yours that fired

Outcome = as in buenos-aires.md, `cup` left out, and
  night: null | Night, rank, style: [a, b],
  show: { marks: [bof, ourlet, gerard], moves: [{ id, name, n }],  // the three best moves
          best: 0..10,                 // your best goal
          up: bool },                  // your best match for style so far
  next: 'map' | 'look' | 'night' | 'atelier' | 'champion'
  // look: after the first match when none is chosen. night: between shows. atelier: once, after the third show

// The judges, 0..10 each, whole numbers. x = min(1, style / 220)
//   bof     = min(7, round(1 + 7x)), but 8 when a goal got 8 or more: he fainted. He leaves the room afterwards
//   ourlet  = min(10, round(2 + 5x + (different moves)/2)), at most 10
//   gerard  = 0 against Lady Pigeon unless you beat her, then 10. Else min(10, 2 × wishes granted + 3 × ovations + 2)

VM = as in buenos-aires.md with id 'par', stage 'match' | 'cleared', without `cup` and `offer`, and
  events[]: also station, legs: ['chef', 'mime', 'ourlet'] | null, friend: name
  foe of `night`: whoever is next (replay: the last lost show, else ourlet)
  look: { id, lines: [{ who, text }], choices: [{ id, name, icon, text, on }] },       // at 0 there is nothing to choose yet: choices still there
  lights: 0..24, cold: bool,                                   // cold: Lulu is helping
  night: Night,
  atelier: { open: bool, thread: Pow, cloths: [{ id, from, pow: Pow, cuts: [Pow x3] }], sewn: null | Pow, cloth: '' | id, wear: bool, lines },
                                                               // a cut and sewn also: drop, how many rating points your captain gives up while wearing it
  duo: null | { a: Face, b: Face, name, bond, n },             // your pair. name of the duo, bond of the tier: '' without
  call: '' | 'a one-two' | 'two tricks running',               // what your duo does instead of three passes
  rival: also duo: null | { a: name, b: name | '' for their captain, name, counter, star },   // star: the one you passed up is in it
  style: { total, best, ovations }
  champion: also style, duo
Night = { leg: '' | 'chef' | 'mime' | 'ourlet',   // the one to play next; '' when all three are played
  won: bool, over: bool, wins: 0..3, shows: [{ id, title, icon, foe: Foe, rule: text, r: null | R }] }
Pow = { name, icon, color, text, shout, power: Power }          // text: FS.Legends.describe

act: { a: 'dress', id: look } | { a: 'sew', cloth, cut, wear } | { a: 'wear', on: bool } | { a: 'seen', what }
```

`plan(state, ctx, attempt, { e, leg })`: a replay of `night` needs a `leg` (default: the first lost show, else `ourlet`); during the first run only the show that is next. `finish` gives `trophy`, `power` and `captain` grants by re-deriving what the state has earned, as Buenos Aires does.

`read` trusts nothing: exactly the keys above, values in range, `claimed` exactly what the state has earned, `sewn.power` through `FS.Legends.cleanPower` again, no more than 12 `pairs`. A state it does not trust is null and never an exception.

### FS.ParisCast

```js
PEOPLE, legend(id), squad(id, { you, rival }), THREAD, BELL
scene(e, when, info)   // when: 'before' | 'after' | 'look' | 'atelier' | 'sewn' | 'champion'. e for the night: 'chef' | 'mime' | 'ourlet'
news(e, info), blurb(e, info)
Info = Buenos Aires' Info without home and target, and
  home: '' , cold, friends: n, look, duo: null | { a: name, b: name, name, bond, n }, theirs: null | VM.rival.duo (guests only), fired, foeFired: null | { name, n }, dented: bool, nina: bool,   // from ctx.claimed
  wins: shows won so far, rank, marks: [3] | null, best, power: '' | name of the sewn one, wear, style: total
  lost, help: about Lady Pigeon
```

### FS.ParisChem

```js
ParisChem.best(ctx, pairs)     // null | { a, b, n, name, bond, from: 'chem' | 'report' | 'bond' }: your pair. ids. n: goals made here
ParisChem.pairs(ctx, pairs)    // [[a, b]]: whose moves together are worth more. Two at most
ParisChem.duos(ctx)            // [{ id, a, b, tier, name, counter }] of yours that play
ParisChem.theirs(ctx, four)    // the rival's, among the four they line up with
ParisChem.call(ctx)            // 'a one-two' | 'two tricks running' | ''
ParisChem.fold(pairs, report)  // a new `pairs` with this match's assists. report: Result.report, may be null
ParisChem.fired(m)             // how often duos of yours have fired in this match
ParisChem.news(m, seen)        // [{ team, id, pair }] that fired since it was last asked. seen: {} of the caller's
ParisChem.yours(m), ready(m, id), shown(m)   // one of yours is on; that one could fire now; there are badges to make room for
ParisChem.told(result)         // { you, them }: null | { name, n }, out of Result.chem
```

### FS.ParisFlair

```js
FS.ParisFlair.RANKS, MOVES, WANTS, LOOKS     // the tables, for the screens too. MOVES: { id: { name, family, pts } }
FS.ParisFlair.start(m, rule)                 // sets m.par.flair and wraps this one match
FS.ParisFlair.add(m, team, id, p)            // a move happened. p: the player
m.par = { flair: [Side, Side | null], want: null | { id, text, t, of }, rush, spot, wall, flocks, act, dark, tips... }
Side = { v: 0..100, rank, total, ovation: seconds left, recent: [id], pop: { txt, pts, t } , moves: {id: {n, pts}}, ovations }
```

`dress(m, plan)`: `ParisTrack.watch`, `ParisRules.apply` (which starts the flair), then `m.paint = FS.ParisHud`. Nothing on `FS.Match.prototype`, `FS.DIFF`, `FS.STARS`, `FS.VENUES` or a shared legend is ever written to. The career's own wrappers (`FS.Tally`, chemistry) are already on the match: wrap `m.credit`, always call through.

`m.paint = { under(ctx, m), over(ctx, m), hud(ctx, m) }` is called by `js/render.js`: on the ground under the players, over them inside the shaking picture, and with the scoreboard. Never in a replay, a fight or the shootout's own screen.

### FS.ParisView

As `FS.BueView`: `open(screen, vm, extra)`, `refresh`, `on`, `screen`, `step(M, dt)`, `tap`, `draw`, `drawResult(ctx, t, outcome)` in the box `[250, 344, 780, 262]`, `items()`. The first 0.25 s ignores presses, each action is sent once, buttons at least 56 high, text never under 15, arrows walk, Enter presses, Escape is back.

| Screen | Needs | Shows | Actions |
| --- | --- | --- | --- |
| `map` | vm | Ligne M over the night city, eight stops, the tower, the rival, Canal Minuit's ticker | `{ a: 'open', e }`, `{ a: 'crew' }`, `{ a: 'back' }`, `{ a: 'look' }` from event 2, `{ a: 'atelier' }` when open, cleared: `{ a: 'champion' }` |
| `event` | `extra: { e }` | the poster in lights: who, their four, the rule and how to beat it, stars, talk, reward. `guests` and `pigeon` get their own, bigger | `{ a: 'play', e, leg }`, `{ a: 'crew' }`, `{ a: 'night' }` for the night, `{ a: 'map' }` |
| `night` | vm | three shows on three theatre fronts, who won | `{ a: 'play', e: 'night', leg }`, `{ a: 'map' }` |
| `paper` | `extra: { outcome }` | **the broadcast**: judges, headline, stars, rewards, who says what | `{ a: 'next' }` |
| `look` | vm | three looks on your own captain | `{ a: 'dress', id, to: 'map' }`, `{ a: 'map' }` |
| `atelier` | vm | cloth, then cut, then wear it tonight or keep it in the box. Sewn already: what you made | `{ a: 'sew', cloth, cut, wear, to: 'atelier' }`, `{ a: 'wear', on, to: 'atelier' }`, `{ a: 'map' }` |
| `champion` | vm | the tower, the crew, the numbers, then the teaser | `{ a: 'map' }` |

The engine calls the after-match screen `paper`, so that is its name here too. After it comes the career's own report (update 2.1), which reads Paris through `summary`.

**The ending.** The lights of the whole city come on, stop by stop. Lady Pigeon applauds, once. Then the picture breaks up: another channel, another city, no name, only two scarves on one hook and a voice: "Two crews. One street. Nobody sleeps." No place, no date, nothing more.

## How it is connected

The chapter registers itself, so the career finds it like any other. The nine scripts are in `index.html`, and `sw.js` takes its list from there. Everything else that had to change outside Paris's own files is one commit, `fe088a6`, and is there for any chapter:

| File | What | Why |
| --- | --- | --- |
| `js/roadchapter.js` | a chapter's own `SCREENS`, `ACTS`, and `to` in an action | the night, the look, the atelier |
| `js/render.js` | `m.paint { under, over, hud }` | shadows under the players, light over them |
| `js/career.js` | `ctx.claimed` | Paris can speak of what happened in Buenos Aires |
| `js/legends.js`, `js/road.js` | `keepPower(w, won)` and `WON_POWERS` | **a won power never pushes out one the player owns.** Won ones have twenty places of their own, far more than there are to win |

`tools/legend21check.js` got two lines: its made-up third chapter now stands in for the real one.

## Play it

```
node tools/paris-preview.js        then http://localhost:8792/?new
```

It is the real game with a career that has Rio and Buenos Aires behind it. It is never saved over a real one: the preview has its own address, and so its own storage.

| In the address | |
| --- | --- |
| `?new` | start over. Without it the last career goes on, as after a reload |
| `at=0` .. `at=8` | so many events done. 7 is the finale, 8 is all of it |
| `home=turin`, `home=mine` | any of the fourteen homes, or one of your own |
| `custom` | a captain of your own |
| `duos`, `duos=magic`, `duos=force` | both crews have made signature duos on the way: TWIN ENGINES, or that one |
| `lost=2`, `losing` | lost to Lady Pigeon so often; lost so far |
| `look=feet`, `sewn` | look chosen, power sewn |
| `auto`, `fast=8` | the CPU plays your side; faster |
| `show=map:mid` | one screen with sample data: `screen:sample:home:event` |

In a match: `]` wins it now, `[` loses it, `=` gives 30 flair.

## In a Rookie career

`rules.flair.rookie` and `ROOKIE_RUSH` in `js/chapters/paris.js`. Classic plays as it always did (`tools/citycheck.js`).

- Your saves, blocks and clean tackles are flair: 9, 8 and 7 points. The first of each move in a match gives 4 more, and a goal from a pass counts 1.5 times.
- In RUSH HOUR the trains come every 22 s for 3.5 s, and then the couriers are out of breath for 6 s.
- Before `guests` the rival may have a plan, unless the crew is being helped (`helping(state)`).

## Checks

| | |
| --- | --- |
| `node tools/paris-check.js` | **the whole chapter in the real game.** All fourteen homes and one of your own on ENTER alone, with a reload after every match; every match played for real; losing everything; a controller alone and fingers alone; damaged and old saves; nothing left behind in other matches. About half a minute. `losing`, `odd`, `hands`, `passport`, `leaks` run one part |
| `node tools/paris-rulescheck.js` | events, stars, rewards once only, replays, help, damaged states |
| `node tools/paris-matchcheck.js` | flair, each rule, the boss, the time there is to walk out of a shadow |
| `node tools/paris-viewcheck.js` | every screen, button, key and tap; no text cut off or too small |
| `node tools/paris-castcheck.js` | everybody's lines fit and are clean; every crew is legal |
| `node tools/paris-chemcheck.js` | with chemistry, without it, and with a broken one: the lines, stars and wishes, real duos under every rule, careers that made theirs |
| `node tools/paris-balance.js [n] [event]` | the table below |

## How hard it is

240 matches a line. Your side is played by the CPU, which never tries to be stylish and does not know the rules, so a person who does will do better. *Beginner* is the CPU at easy, *trained* a crew at level 5, *helped* what losing twice gives.

| | Wins: beginner | normal | trained | helped | Star 2 | Star 3 |
| --- | --- | --- | --- | --- | --- | --- |
| `train` | 48% | 81% | 83% | 83% | 70% | 85% |
| `critic` | 45% | 79% | 85% | 77% | 46% | 29% |
| `rush` | 12% | 38% | 40% | 45% | 78% | 44% |
| `roof` | 17% | 51% | 62% | 50% | 17% | 26% |
| `guests` | 18% | 40% | 55% | 49% | 54% | 65% |
| `duo` | 46% | 76% | 78% | 77% | 40% | 23% |
| `night`: chef | 48% | 70% | 70% | 72% | | 7% |
| `night`: mime | 54% | 77% | 84% | 81% | | 12% |
| `night`: ourlet | 22% | 46% | 53% | 47% | | 2% |
| `pigeon` | 26% | 48% | 51% | 62% | 69% | 32% |

Stars are for the normal player, in one match. A beginner who loses to Lady Pigeon wins about half the time after two losses and 85% after four. Buenos Aires for comparison: its easy events 74% and 45%, its normal ones 47% and 16%.

With duos, 200 matches a line, a normal player and then a beginner. One standard error is about 3.5 points, so the wins say only that nobody is worse off without one. What a duo adds is style and the third star.

| | Wins | Star 2 | Star 3 |
| --- | --- | --- | --- |
| `duo`, no duo | 74%, 44% | 42%, 17% | 19%, 9% |
| `duo`, TWIN ENGINES and BRICK WALL | 78%, 44% | 43%, 20% | 33%, 19% |
| `guests`, no duos | 46%, 10% | 62%, 36% | 70%, 51% |
| `guests`, only theirs | 50%, 16% | 62%, 42% | 63%, 48% |
| `guests`, both crews | 51%, 20% | 68%, 54% | 88%, 74% |

## With the rest of the career

**Career 2.1, chemistry 2.2 and the Passport 2.3** are in: this branch has `main` merged into it. If the shape of `ctx.chem`, `m.chem` or `Result.chem` changes, change `js/chapters/paris-chem.js` and `tools/paris-chemcheck.js`, nothing else. Should it stop fitting, Paris goes by the match reports and nothing breaks.

**The Passport** needs nothing from here: the stamp, THE GUEST LIST, THE GOLDEN HANGER, CITY OF LIGHTS and Lady Pigeon on the shelf come from the trophies and the `Plan`. Each show of the night has its own `plan.title`, so three memories are not all called THE SLEEPLESS NIGHT. The state's `style` (total, best match, ovations) is not shown there.

**The next chapter** opens with `after: 'par'`. The teaser promises only two crews and one street.
