# Wave 3B interface

[Brief](wave-3b-presentation.md) · [Run guide](start-wave-3.md) · [Wave 3A interface](wave-3a-interface.md) · [Powers](powers-interface.md) · [Passport](career-passport.md)

What the four parts agree on. The lead owns this file, `index.html`, `js/career.js`, `js/careersave.js`, `js/careermatch.js`, `js/legends.js`, `js/render.js`, `js/tally.js`, `js/careershow.js`, `js/road.js`, `js/careerprofile.js`, `js/save.js`, `js/workshop.js`, `js/careeremblem.js` and `js/main.js`. A worker who needs one of them changed says so in the report.

## Rules for everything here

- **Rookie careers only.** A Classic career saves the same bytes, shows the same cards and plays the same.
- **Looks only.** Nothing may call `Math.random`, write to a match, a player or the ball, or change a stat, XP, chemistry, the computer or a replay. Pick a line with a sum over the seed. The match reads none of `look.show`.
- **Nobody is matched by name.** Two players may have the same one.
- **Calm.** `FS.PowerArt.silent()` is true for somebody who asked for less movement: one still picture, no shake, no flash, no less information.
- **Words** are for a nine-year-old: short sentences, no dashes as punctuation, friendly teasing at most, never about bodies, money or real people. `she` for Caroloca, A Rainha and Chipi, `he` for the other stars; a custom captain is spoken about without either. Nothing under 20 px (`C.MIN`). Never color alone.
- What a newer game wrote is kept and not shown.

## People

| Word | Meaning |
| --- | --- |
| `key` | the place in the crew: a star's id out of `js/stars.js`, or `captain` |
| `who` | the person: the star's id; `r:mareo` for a ready captain; `l:<lid>` for a design. On every Rookie card as `card.who` |
| `lid` | optional on a Legend: who he is on this device. Given in the creator, or by the career when he first leads it. Editing keeps it. A copy, a rookie version and a design out of a link are somebody new. Never in a link |
| `voice` | optional on a Legend: `showman joker warrior iceman captain hothead` (`L.VOICES`). None: neutral |
| `cel` | optional: how he celebrates, by one of the same names, when it is not his voice's own |

For a ready captain `voice` and `cel` are kept at `s.captain`, for a design in `s.captain.legend`. `L.bare(l)` is a design without all three. A match gets the bare design.

**`look.show`** is what a drawing may know about somebody, on `card.star` and on `p.look` in a Rookie match, both sides: `{ level, title, voice, cel, former }`. `title` is an id. `former`: he once played for the other crew. Any of them may be missing, and in a Classic career or a quick match there is no `show` at all.

## The highlight: `js/careershow.js` (lead)

`Show.diff(before, next, H)` compares two saves, inside every commit. So nothing is told twice after a reload, a restore or a second press. The kinds, in the order they win: `champ`, `legend`, `promo`, `first`, `title`, `star`. Ties: the higher level, the later power, the crew from the captain on, the id.

```js
c.finish(r).show, c.own.finish(...).show, c.grown() → null | {
  main: Event | null,          // the one highlight
  rest: [Event],               // everything else, in the same order
  list: [Event],               // both
  passed: null | { key, card, cue },   // a recruit you turned down who then decided the derby
}
Event = { k, key, who, id, from, to, slot, by, card: Card, icon, head, name, text, cue: Cue | null }
Cue   = { line, pose, style }  // what he says and does, or null
```

`head` is the kind in words (`NEW RANK`), `name` the thing (`SUPERSTAR`), `text` one short sentence. `by` on `legend` is `feat` or `easy`. `c.grown()` is what training packs and prizes did without a match, told once. The raw events without cards and words reach the history: `H.track(before, next, match, events)`.

## A · Personalities: `js/persona.js`, `js/personaart.js`, `js/personafx.js`, `js/personapick.js`

```js
FS.Persona.of(look) → { id, voice, name, text, style, sign, cel }   // never null: neutral when nothing is known
FS.Persona.VOICES → [{ id, name, icon, text, style, sign }]          // the six, in the order of L.VOICES
FS.Persona.cue(look, moment, seed, o) → Cue | null                   // same arguments, same answer
FS.PersonaArt.POSES = { id: (f) => ({ fa, fb, ha, hb, lean, bob }) } // limbs, as in figure() of js/render.js. f.t: seconds
FS.PersonaFX.start(m, plan), .pose(p, m) → pose | null, .draw(ctx, m, pr), .entrance(ctx, m)
FS.PersonaPick.items(area, at, set) → [{ id, x, y, w, h, label, act, sel, draw(ctx, it, hot) }]
FS.PersonaPick.draw(ctx, area, at)                                   // the preview: him, his pose, his line
```

- `of`: a star by `look.id`; a captain (`look.legend`) by `look.show.voice`. `sign` is his signature pose, `cel` the pose he celebrates with.
- Moments: `join hello goal special assist save stop fight former champ legend promo power title star passed`. `o`: `{ id, line, move, to, foe }`, all optional: the id of the event or move, his line of the match report, names to put in. Everybody has something for every moment that can happen to him, and nobody says the same thing twice in a row on one page.
- Four to six `style`s (how a gesture moves) are shared. A pose id is one of `figure()`'s or of `POSES`.
- `start` is called for every Rookie career match, after the tally watches. It may wrap `m.credit` the way `js/chemmatch.js` does, and keeps its own notes in a `WeakMap`, never on `m` or a player. `draw` puts a small bubble over somebody now and then: one at a time, never over the ball, the ring of the player in control or a warning, at least 6 seconds apart, shared fairly between keepers, defenders, forwards and the captain. `entrance` draws only during the countdown of the first kick-off, over nothing that matters, and shows names with their titles (`FS.CareerTitles.get(id)`). `pose(p, m)` is asked while somebody celebrates a goal.
- `at` is `{ voice, cel, look, kit, name, t, focus }`, `set(patch)` gets `{ voice }` or `{ cel }` with an id, or null for none. `area` is `{ x, y, w, h }`: 852 by 530 in the creator and as wide on the career's own screen. Items are buttons of at least 56 px. NONE is always there.

## B · Cards and celebrations: `js/careerrank.js`, `js/careerhighlight.js`, `js/careercards.js`, `js/careerview.js`

```js
FS.CareerRank.of(level) → { id, name, icon, color, ... }             // name out of FS.CareerRules.rank, always
FS.CareerRank.frame(ctx, level, x, y, w, h, t), .chip(ctx, level, x, y, o)
V.drawShow(ctx, t, show, o)     // the highlight on the full-time screen. o: { won, replay, milestones, powers, chem }
V.skipShow() → boolean          // a press that hit no button: the celebration is over at once
V.drawGrown(ctx, t, show)       // the same for training, on the screen where it is chosen. No match, no score
```

- `card.rookie` is true on every card of a Rookie career: `card.level`, `card.rank`, `card.cap`, `card.title` (`{ id, name, icon }` or missing), `card.who`. A card without `rookie` is drawn exactly as today.
- Rarity and rank are two labels. The rank's label has its icon and name. The title goes under the name.
- `drawShow` replaces what `beside()` in `js/road.js` draws now, when there is a `show`: it gets the milestones, the power news and the chemistry and decides what is seen, without covering the score, the XP, a red card or injury, a reward or a button. What does not fit is counted (`+3 more in the Passport`). It is over after about a second and what stays is still. Both kinds of chapter use it, so it must work beside `js/chapters/*-view.js`' own results (`drawResult`) as well.
- `show.main.cue` gives the pose and the line. `show.passed` speaks in place of the rival's captain.
- `V.drawResult` shows what each player really gained. A gain at the ceiling says so. Training that waits is not counted as gained.

## C · Nicknames and memories: `js/titlebook.js`, `js/careertitles.js`, `js/careertitleview.js`, `js/careerhistory.js`, `js/careerstory.js`, `js/careerpassport.js`, `js/careerkeepsake.js`

```js
FS.CareerTitles.LIST → [{ id, name, icon, text, ... }]   FS.CareerTitles.get(id) → one of them or null
FS.CareerTitles.read(s)                 // repairs s.titles of a save that is being read. An old save gets one here
const T = FS.CareerTitles(H)            // H: { has, obj, star, members, whoOf }
T.fresh() → s.titles of a new career
T.count(next, keys, r, match)           // one finished match, before the commit. r: from FS.CareerMatch.result
T.sync(next)                            // in every commit: tenures, and what has been earned by now
T.worn(s, key) → { id, name, icon } | null
T.view(s, key, book) → { key, who, name, worn: id | null, list: [{ id, name, icon, text, n, need, state: 'locked' | 'open' | 'on', got, can, since }] }
T.equip(next, key, id | null, book) → boolean
FS.TitleBook: KEY, VERSION, merge(a, b), read(raw), count(data), open(storage) → { saved, load(), add(careerId, titles), take(raw), of(who) → [ids], data() → text }
```

- `s.titles` needs `got: { who: { titleId: {...} } }`: that is where `Show.diff` sees a new one. The rest of its shape is C's. An event is told only when `got` grows in a commit, so what an old save has earned already goes in through `read`, in silence.
- Ids: `goals street clean acrobat rival maestro myth immortal`. Thresholds are of one career and one person. The captain's numbers are his own: what the place had when he came does not count, and what he did is his again when he comes back. When nobody can say, counting starts now and the view says so (`since`).
- `report.goals[].bici` is true for a bicycle kick: a first-time strike with both feet off the ground, when the game shouts BICICLETA, or one of O Rei's two bicycle moves. `volley` alone is not one.
- The book is over all careers, only grows, and is keyed by `who`. A newer game's text is never written over. It goes in backups like `js/poweralbum.js`: the lead does that part.
- The screen `titles` gets `extra.titles` (a view) and `extra.card`, and sends `{ a: 'title', key, id }` with an id or null.
- The history gets `events`. It keeps at most 72 of them, each once for one `who`, and in the Passport they stand with the match they came from. A captain's own go with the captain who did it.

## The test bench

- `tools/w3bfixture.js`: 16 scenes, each one step before something worth showing. `require('./w3bfixture.js').make('many').show`. Read its header.
- `node tools/w3bshot.js out.png draw.js` makes a picture of anything the game can draw, in a real browser with an empty profile. Look at everything you draw.
- `tools/w3careers.json`: whole made-up careers. `tools/careershape.js`: the shapes the view checks hold; add to it what is new in yours.
- Made-up data only. Never a real save.
