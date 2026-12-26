# Switchable powers and the Power Album · the interface

What the files of Wave 2 promise each other. The design is [wave-2-powers.md](wave-2-powers.md),
the careers underneath it are [rookie-interface.md](rookie-interface.md).

Only a Rookie career has any of this. A Classic career, quick match, draft, ladder, family and
online match never sees a `sig` with `mv` in it, and plays to the last random number as before.
`FS.STARS`, `FS.CareerRookie.star(id)` (frozen) and saved Legends are only read.

## Ids · `js/movelist.js` · `FS.MoveList` (pinned; words from worker A in `js/movetext.js`)

`<star>.<word>` for a star's four moves, `<star>.evo` for his upgrade, `c.<word>` for a captain's.
Ids never change once released. `get(id)`, `of(key)` in level order, `first(key)`, `evo(star)`,
`fits(key, id, level)`, `ENTRIES` (the 110), `STARS`, `SLOTS`. A key is a star's id or `'captain'`.

A move is `{ id, star, slot 1|3|7|10, name, icon, parent, from?, free? }`. `movetext.js` adds, to all of them:

| Field | What |
| --- | --- |
| `tip` | What it does, one sentence |
| `act` | When it goes off: with the ball, near an opponent, by himself (keepers) |
| `warn` | What the other side sees first |
| `weak` | What it costs him |
| `beat` | What beats it |
| `clue` | For a mystery card: useful, funny, does not name it |

and `FS.MoveList.FEATS[key]` = `{ feat: { text, need, by: 'count' | 'tag' }, easy: { text, need, k: 'saves' | 'recoveries' | 'target' } }`
for the 22 stars and `'captain'`, and `FS.MoveList.EVO_CLUES[star]`.
Text rules: the player reads at about 9 years old, short sentences, he/she as `js/stars.js` has it, no dashes as punctuation.

## In a plan and a match

`plan.sides[t].mv = { key: moveId }`, only for who is not on his first move. `FS.CareerRookie.dress` takes it from
`who.you[key].mv`, `who.rival[key].mv` or `who.mv` (other side). `FS.CareerMatch` refuses a plan with a move that is
not his or too early for his level. In the match `p.mv = { id, evo }` for all eight.

**The upgrade (level 5) belongs to the original.** It is chosen from the original's list, whatever is equipped. On a
switched move it sleeps, and nothing is lost. A legendary variant may take part of it: its `sig` has `evoOf`
(a sig whose `k`, or `w`, says which list) and `evoOk` (ids that still work). `safe` never survives where the recovery is the
price. Mastery (level 10: `keep`, `wait`, perks) works on whatever is equipped.

## `js/moves.js`, `js/moves/*.js` · `FS.Moves` (worker B)

- `arm(star, id)`: the star as a copy with the move's `sig`, never rated again. The original gives the star himself. null: not his.
- A switched sig: `{ k: 'move', mv: id, name, tip, when: 'ball'|'def'|'near'|'any'|'auto', time, boost, wait (keepers), shot, air, evoOf?, evoOk?, ...numbers }`.
  Captain moves also have `color` and `shout` from his own power. `c.basic` is `L.basic` of his power, `c.full` his power as it
  was designed, at least medium (both stay `k: 'legend'`, with `mv`).
- `DEFS[id]`: numbers and hooks. `forwards`, `keepers`, `defenders`, `backline` and `tricksters*` hold the stars', `captain` the captain's, `fx*` only draw. A captain's small copy uses the same code as the star's move, with smaller numbers.
- Everything a move leaves in the match is plain data on `m` or `p`, is over at the whistle, and is safe in a replay.
- `ready(m, p)` → `''` or a short reason why it cannot go off now, for the screen.
- One meter: nobody fills it faster or slower. Only `canSignature`/`signature` spend it. Keepers use `cdSig`.
- `FS.MoveTrack.watch(m)`, `report(m)` → one line for each of the eight, the same every time it is asked:

`{ team, key, id, evo, uses, good, goals, assists, saves, wins, target, recoveries, feat, tags }`

`uses` times it went off. `good` times it did its job. `goals`, `assists`, `saves`, `wins` (balls won): by the move only. `target` shots on target
and `recoveries` (balls won or blocked) in the whole match, whatever he used. `feat`: how often he did his personal feat (`FEATS[key].feat`)
with any of his moves, or `tags`, the different things it counts, sorted. Nothing in a shootout or after the whistle counts.

`FS.CareerMatch.result(m).moves` is that list. A practice match has no result.

## `js/careermoves.js` · `FS.CareerMoves` (worker A) · pure, never changes what it is given

The career keeps `s.powers`, called `P` here:

```
{ eq: { key: id }, ch: { key: { n, tags: [], easy, by: '' | 'feat' | 'easy' } }, seen: [id],
  got: { entry: { ch, foe } | {} }, use: { entry: { uses, good, goals, assists, saves, wins, first: { ch, foe }, foil: { ch, foe } } } }
```

`at` is `{ ch, foe }`: the chapter's id and the opponent's name, or null when nobody knows. `ctx` is `{ stars: [id] }`: who is in the album (captain moves with `from`).
A crew line is `{ key, level, evo: pickId | null }`.

- `fresh()`, `read(raw)`: never null. What it does not know it leaves out; an id of another player, a number that is none. A newer game's extra keys stay.
- `sync(P, crew, at)`: what a level or a pick has earned goes into `got`, once. For somebody who had it already before Wave 2: `{}`, no invented past.
- `open(P, key, level, ctx)`: ids he may equip now. The legendary one needs level 10 and `ch[key].by`.
- `equipped(P, key, level, ctx)`: the one that plays: `eq` if it is open, else his first. The wish stays in `eq`.
- `equip(P, key, id, level, ctx)`: a new `P`, or null.
- `after(P, crew, lines, tallies, at)`: one finished match. `lines` from `MoveTrack` (both sides: seeing a rival's move discovers it), `tallies` `{ key: Tally line }` for yours.
  `{ P, news: [{ k: 'seen'|'first'|'foil'|'earned'|'challenge', key, id, text, icon }] }`. A challenge counts from level 9 (level after the match), done at 9 it waits for 10.
  A replay and a lost match count. Whether a match counts at all is the lead's business.
- `foe(key, level, seed, ctx)`: the move somebody with nobody to choose for them plays with. The same for the same seed. The legendary one only at 10.
- `view(P, { key, star, level, evo, evoCard: { name, icon, text } | null, special: { name, tip, icon } }, ctx, album)` → the **player view**:

```
{ key, n, pos, level, equipped: id,
  moves: [{ id, slot, kind: 'core'|'legend'|'own', name, icon, tip, act, warn, weak, beat, state: 'on'|'open'|'locked', lock: 'Reach level 7',
            note: 'Collected · Reach level 7 this career' | '', seen, got, foil, uses }],
  evo: { level: 5, state: 'none'|'pick'|'on'|'asleep', name, icon, text, works: [id] },
  challenge: { state: 'locked'|'open'|'banked'|'done', by, feat: { text, n, need }, easy: { text, n, need } } }
```

## `js/poweralbum.js` · `FS.PowerAlbum` (worker A)

One album for the browser, `fightsoccer.powers.v1`, apart from every career. `read(raw)`, `merge(a, b)` (a union: any order, twice is once,
nothing goes down, bounded in size), `count(data)`, `open(storage)` → `{ saved, load(), add(careerId, P), view(), summary(), see(), data() }`, written the way `js/collection.js` does it.
Totals are kept by career and grow only by the larger number, so the same career twice is still once.

`view()` → `{ got, of: 110, foils, mastered, masters: 22, fresh: [entry], stars: [{ id, n, pos, got: 0..5, mastered, entries: [Entry x5] }] }`

```
Entry { id, kind: 'core'|'evo'|'legend', slot, state: 'hidden'|'seen'|'got'|'foil', fresh, name | null, icon, clue, tip, act, warn, weak, beat,
        facts: { uses, good, goals, assists, saves, wins }, story: { got: at|null, first: at|null, foil: at|null } }
```

Hidden: no name, tip or anything else that gives it away. `summary()` → `{ got, of, mastered, masters, fresh }`.

## The career · `js/career.js` (lead)

`c.powers(key)` the player view, or null. `c.equip(key, id)` the new view, or null. `c.powerAlbum()`, `c.powerSeen()`.
`view().powers` is `summary()`, `view().team.*.move` is `{ id, name, icon, ready }` (`ready`: something new to pick or see).
A match result has `powers: { news }`. Classic: null everywhere.

## Screens (worker C)

`js/powerview.js` (the POWERS page of a player: `SCREENS.powers`), `js/poweralbumview.js` (`SCREENS.powerAlbum`), `js/powerart.js` (drawn move pictures, silhouettes, foils).
They read only the views above and `S.vm`. What they ask of the lead goes through `FS.Road`:
`equipMove(key, id)`, `tryMove(key, id)` (practice, comes back to the same card), `openPowers(key)`, `openPowerAlbum()`, `powerSeen()`.

## Samples · `tools/powerfixture.js`

After the game's files: `plan(o)` a ready Rookie plan with any players, levels, picks and moves; `lines()`, `P()`, `playerView()`, `albumView()`. All made up. Never use a real save.
