# Bring Your Crew · the interface

What the files of Bring Your Crew promise each other. The design is [bring-your-crew.md](bring-your-crew.md).
Everything under **pinned** changes only in this file first, by the integrator.

A friendly awards nothing and writes nothing. Nothing here may call a career's `begin`, `finish`,
`quit` or any other method that saves, nor `FS.Collection…add`, `FS.Legends.save/keep…`, `FS.Workshop.count` or `FS.Ladder`.

## Files

| File | `FS.` | Whose | What |
| --- | --- | --- | --- |
| `js/crewcode.js` | `CrewCode` | A | A challenge into a code and back, everything checked |
| `js/crewcareer.js` | `CrewCareer` | integrator | The starting four, read out of a career save |
| `js/crewmatch.js` | `CrewMatch` | B | Two crews into cards, a comparison, a match and a result |
| `js/crewart.js`, `js/crewview.js` | `CrewArt`, `CrewView` | C | The screens |
| `js/crew.js` | `Crew` | integrator | Which screen when, links, sharing, rematch, return |
| `tools/crewhooks.js` | | integrator | The lines in the shared files. The preview and the checks put in what is missing |
| `tools/crewgame.js`, `tools/crewfixture.js` | | integrator | The game with this in it, and made-up careers, for the checks |

Load order: `crewcode, crewcareer, crewmatch, crewart, crewview, crew`, after `js/road.js` and the chapters, before
`js/touch.js`. Other `FS` parts may be read at load only if they load earlier; the crew files see each other only inside functions.

## The data (pinned)

**Key**: a star's id, or `'captain'`. **Four**: `[gk, 'captain', out[0], out[1]]`. JSON only, never shared by reference.

```
Crew {
  v: 1, rules: 'rookie' | 'classic',
  name (≤ 12), short (≤ 3), full (≤ 18), kit: { c1, c2, shorts, socks, gk } '#rrggbb',
  emblem: null | id        // reserved: Wave 3A sews one on. A game that does not know it shows none
  captain: Legend,         // as FS.Legends.bare(clean) gives it back: no lid, voice or cel. Rookie: rk 1 and the whole power
  gk, out: [a, b],
  lv: { key: 1..10 }       // all four, both rule sets
  up: { key: [{ l, id }] } // training picks, only who has any. Classic may hold up to two { l: 0, id: 'pas' }
  mv: { key: moveId }      // Rookie: the captain always, others only when switched. Classic: {}
  duos: [{ id, a, b, tier 1..3 }]  // a < b. At most 2 that play, nobody in two of them, and at most one 'friends' (with the captain)
}
Challenge { v: 1, crew: Crew, format: 'trained' | 'level', venue: 'rio' | 'bue' | 'par', claim: null | { you: n, them: n, pens: null | [n, n], name } }
```

`claim` is only in a return: the score the sender says they got (`you`: the sender's goals), against the crew called `name`.
It is a friendly claim, shown as one, and nothing is decided by it. The first crew is never inside the second code.

## `js/crewcode.js` · `FS.CrewCode` (pinned names)

- `VERSION` 1: the shape. `GAME` 1: the game rules a crew was made under; goes up when an old crew would no longer be a fair or legal one.
- `encode(challenge)` → `'FS-C1-' + base64url of a compact JSON array + a checksum`, or null when it is not a legal challenge. The same challenge is always the same code. Ends in a letter or a digit, and holds nothing but `A-Z a-z 0-9 - _`, so chat apps take all of it.
- `link(code, base)` → `base + '#crew=' + code`. `find(text)` → the code in a link, a code, or a whole pasted message with line breaks in it, or `''`.
- `decode(text)` → `{ ok: true, challenge }` or `{ ok: false, why }`. why: `empty` nothing like a code, `big` too long, `broken` cut or changed on the way, `old` / `new` made by another version of the game, `rules` a crew no career could have.
- `check(crew)` → `{ crew, why }`: a clean canonical copy, or null and why. Used on what comes in and on what goes out.

Lengths are looked at before anything is decoded. Text goes through `FS.Legends.text`, the captain through `FS.Legends.clean` and `bare` and must come back as he was,
stars must exist, keep goal or not, and be different from each other. Training is replayed under the crew's own rules and must be choices that were on offer at that level.
Moves through `FS.MoveList.fits`, duos through `FS.Chemistry.kinds`. Unknown keys in the data are refused or dropped, never passed on. Ratings are never in a code.

## `js/crewmatch.js` · `FS.CrewMatch` (pinned names)

- `cards(crew, format)` → the four as career Cards (the shape `js/careercards.js` draws, as `mine()` in `js/career.js` makes them), in the order of the Four. `special` is what he plays with. Ratings are worked out here. `level`: their Rookie starter selves, level 1, small powers, no picks.
- `team(crew, format)` → **TeamVM** `{ name, short, full, kit, emblem, rules, captain, cards, ovr, top, duos }`. `ovr` mean of the four, rounded. `top` the key of the strongest. duos: `[{ id, name, icon, color, text, tier, a, b, who: [name, name] }]`, empty in `level`.
- `formats(you, them)` → `[{ id, name, text, off }]`, `off` `''` or why it cannot be played (`you` may be null). `suggest(you, them)` → `{ id, why }`: Level Field when the rules differ or the teams are far apart.
- `changes(crew)` → what Level Field leaves out for this crew, short lines for a player of nine: `[{ key, n, icon, text }]`.
- `start({ you, them, format, venue, attempt }, prefs)` → a Match, or null. You are team 0, they are team 1. `prefs`: `{ fight, replay }` as for `FS.CareerMatch.start`, and `humans` (default `[0, null]`) for later. 90 seconds, normal, no items, penalties. Both sides may have the same stars and the same captain: each has their own copies.
- `result(m)` → null until it is over, then `{ attempt, score, pens, winner, report, chem, moves, highlights }`. `report`, `chem`, `moves` as in `FS.CareerMatch.result`. highlights: at most 4, best first, only what really happened: `[{ id, icon, title, text, team, key }]`.
- `end()` puts the shared captains back (`FS.Legends.enter(null, null)`).

On the match: `m.crew = attempt` (true-ish), **no** `m.career`, `m.boss = ''`, `m.counted = true` so that no Workshop win comes of it. Nothing of `FS.STARS`, `FS.CareerRookie.star` or a given crew is changed.
A crew with nobody twice plays the same match, to the last random number, as `FS.CareerMatch.start` with the same two sides (90 s, normal, no items, penalties).

## `js/crewview.js` · `FS.CrewView` (pinned names)

Draws and says what was asked for. It decides nothing, keeps no crew and never touches storage or a career.

- `open(screen, vm)`, `refresh(vm)` (same screen, focus stays), `close()` (typing boxes away), `screen`.
- `on`: set by js/crew.js, called with one act `{ a, ... }`.
- `step(M, dt)` keyboard and controller (`FS.Input.menu`), `tap(x, y)` on pointer down, `click(x, y)` on the real click after it, `draw(ctx)`.
- `items()` → `[{ id, x, y, w, h, off }]`, what can be pressed now, for the checks.
- Acts `share` and `copy` come only out of `click` or a key press, because a browser allows them nowhere else.

| Screen | vm | acts |
| --- | --- | --- |
| `poster` | `{ you: TeamVM, format, formats, venue, venues: [{ id, name }], slots, reply, share }` | `share` `copy` `format {id}` `venue {id}` `slot {id}` `lineup` `paste` `back` |
| `received` | `{ you: TeamVM or null, them: TeamVM, format, formats, suggest, changes: { you, them }, venue: { id, name }, said, slots, share }` | `play` `format {id}` `slot {id}` `lineup` `road` `copy` `back` |
| `paste` | `{ error }`: `''` or a kind of trouble | `code {text}` `back` |
| `result` | `{ you, them, format, venue, score, pens, winner, highlights, duos: [{ team, name, icon, color, n }] }` | `rematch` `return` `done` |
| `trouble` | `{ kind, them: TeamVM or null, acts: [ids], share }` | those in `acts`: `paste` `road` `copy` `back` |

- `slots`: `[{ id: 'rookie' | 'classic', name, captain, on }]`, empty unless this device has two careers.
- `reply`: null, or `{ to, message }`: a return. The four are those of the kickoff, format and street are settled, and there is only `share`, `copy` and `back`.
- `share`: `{ can: bool, state: '' | 'busy' | 'copied' | 'shared' | 'failed', code, message? }`. `can`: there is a code to give. `message`: other words than the screen's own for that state. `failed`: the code in a box to copy by hand.
- Every act but `share` and `copy` must be answered with `open` or `refresh`: until then the screen takes no other.
- `you: null` in `received`: no career here. Their four, `copy`, `road` (start or go on with Road to Legend) and that the game must be opened in the browser or app that has the career.
- `said`: what the sender claims, a sentence, or `''`. It is shown as something they say.
- kinds of trouble: `empty big broken old new rules` from `decode`, `save` (a career that cannot be read), `match` (it would not start), `none` (no career and nothing to look at).

Text is 20 px or more, buttons 64 px high or more, and everything works at phone size held sideways (740 × 360 of real pixels).
A nine-year-old reads it: short sentences, no dashes as punctuation. The shared names, the power's words and who made it are shown before sharing.
What the CPU plays is always said: `CPU PLAYS THEM`.

## `js/crewcareer.js` · `FS.CrewCareer`

`list()` → `[{ slot, state: 'ok' | 'none' | 'broken', crew }]`, the career played last first. `crew(slot)` → a Crew or null. `from(save, albumStars)` for the checks.
Only reads. It is the same four, training, moves and duos `c.begin()` gives a story match, without beginning one.

## The shared files

`js/career.js`, `js/careermatch.js`, `js/careerview.js`, `js/careercards.js`, `js/careerreport.js`, `js/careersave.js`, `js/road.js`, `js/roadchapter.js`, `js/render.js`, `sw.js`
need no change. `index.html`, `js/main.js` and `js/careerview.js` have the lines in `tools/crewhooks.js`. My Crew gets its button from outside, as `js/chemview.js` does it.

## The code, byte by byte

`js/crewcode.js` writes it and `tools/crewcodecheck.js` pins three whole codes, so a change of format cannot slip in.

```
FS-C1-<body><sum>
body  base64url, no '=', of the UTF-8 bytes of the JSON array below
sum   FNV-1a, 32 bits, over the characters of body, in base 36, padded with 0 to 7 characters
```

The `1` after `C` is `VERSION`. The sum catches damage, not cheating: anybody can work it out, so every field is checked again after it.

The **four** are always in the order keeper, captain, first outfielder, second outfielder. Colours have no `#`.

| At | What |
| --- | --- |
| 0 | `GAME` |
| 1 | rules: 0 classic, 1 rookie |
| 2, 3, 4 | name, short, full |
| 5 | kit: `c1 c2 shorts socks gk`, 30 hex characters in one string |
| 6 | emblem: 0, or an id |
| 7 | captain: `[n, num, pos (0 def, 1 fwd), look, stats, perk, power, rk (0 or 1)]` |
| | look: `[skin, hair, hc, beard or '', stache (0 or 1), acc, ac]` |
| | stats: `[spd, sho, pas, skl, str]` |
| | power: `[act, fx, size, cost, name, shout, color, icon, by]` |
| 8 | `[gk, out, out]`, star ids |
| 9 | the four levels, one character each: `1`..`9`, `a` for 10 |
| 10 | four strings of picks: a `~` for each old passing pick (level 0), then pick ids joined by `.`, the first for level 2, the next for level 3, and so on. A level still waiting is empty, nothing waits at the end |
| 11 | four strings: the move without its `key.` (`c.` for the captain), or `''` |
| 12 | duos: `'engines.132'` is the id, the two places in the four (of `a`, then `b`) and the tier |
| 13 | format: 0 trained, 1 level |
| 14 | venue id |
| 15 | claim: 0, or `[you, them, pens (0 or [n, n]), name]` |

`[1,1,"Barcelona","BCN",…,["dibu","oscar","becks"],"9877",["ref.read.ref.wait.ref.sweeper.ref.ref",…],["stare","cross","","corner"],["engines.312",…],0,"rio",0]`

**Limits**, all looked at before the next step: 10000 characters pasted, 2200 for one code, 1600 bytes inside. Order of reading: pasted length, `find`, version, code length, sum, inside length, JSON, `GAME`, every field.

**Measured** (link on `https://example.com/fight-soccer/`, 39 characters more than the code):

| Crew | Code | Link |
| --- | --- | --- |
| typical (level 7 to 9) | 643 | 682 |
| longest of 450 made at random | 856 | 895 |
| longest possible: every text full, in 4-byte letters, all at level 10 | 1284 (953 bytes inside) | 1323 |

**Reading what is not quite legal.** An id this game has not got (star, pick, move, duo, street, part of a captain) is `new`. A wrong shape is `broken`, a wrong value `rules`.
Two things are wider than a first reading of the rules above, because real careers need them:

- A home of your own is called by its first three letters, which can grow (`aß` becomes `ASS`) or spell something. `check` then shortens them or puts `YOU`, and does not refuse the crew.
- A Classic captain may have been swapped for another after training, so his picks are only checked to be picks somebody could have taken. `FS.CareerGrowth.grow` leaves out whatever does nothing on him. Stars are replayed choice by choice.

`find` reads past line breaks, spaces and hidden characters inside a code, and takes as much after `FS-C1-` as the sum agrees with.

**Making a version 2.**

- A new star, move, pick, duo, street or power word: nothing to do. An older game says `new`.
- A new emblem: nothing to do once it is in `FS.CareerEmblem.LIST`. An older game shows none.
- Something added that an older game may safely not know: put it after the last place of the top array. Inner arrays have exact lengths.
- An old crew would no longer be fair or legal (ratings, training, an id renamed or gone): raise `GAME`. Both sides are told `old` or `new`.
- The array itself changes: raise `VERSION` (the prefix becomes `FS-C2-`), keep the reading of 1 if old links should still work, and pin new codes in the check.
