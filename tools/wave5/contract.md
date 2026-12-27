# Wave 5A · Shared contract

Version 1. The lead owns this file, `contract.js`, `example.json` and `expected.json`. Everything here is pinned: a worker who needs a change asks the lead. `node tools/wave5/contract-check.js` checks the contract against itself.

All data in 5A is **synthetic**. It proves the arithmetic. It proves nothing about players or balance.

## How the code loads

Plain scripts with no build and no dependencies. Each file runs in Node with `require` and in a page with `<script src>`. Everything hangs off one global, `W5`:

```js
'use strict';
(function (root) {
  const W5 = (root.W5 = root.W5 || {});
  if (typeof module !== 'undefined' && !W5.contract) require('../contract.js'); // needed first
  const C = W5.contract;
  W5.metrics = { analyze, compare };
  if (typeof module !== 'undefined') module.exports = W5.metrics;
})(typeof globalThis !== 'undefined' ? globalThis : window);
```

| Module | File | Gives |
| --- | --- | --- |
| `W5.contract` | `contract.js` | codes, zones, thresholds, `controlKey(match)`, `canonical(value)`, `applyFilter(matches, filter)`, `measure(kind, num, den)`, `zoneOf(origin)`, `keeperBand(keeper)` |
| `W5.input` | `input/input.js` | `importFiles([{ name, text }])` → Import, `validateMatch(record)` → `[Diagnostic]` (empty means valid) |
| `W5.fixtures` | `fixtures/fixtures.js` | `list()` → `[{ id, title, about, valid, expect }]`, `get(id)` → `[{ name, text }]` |
| `W5.metrics` | `metrics/metrics.js` | `analyze(matches, filter)` → Analysis, `compare(matches, filter, { a, b })` → Comparison |
| report | `report/index.html` | loads `../contract.js`, `../input/input.js`, `../fixtures/fixtures.js`, `../metrics/metrics.js`, then its own files |

The functions are pure: no clock, no random numbers, no storage, no network, inputs not changed. The same input gives the same bytes from `JSON.stringify`. More files in a lane are fine if the page can load them; list them in the lane's report.

The preview serves `tools/wave5/` as the web root under `Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'`. So: no inline scripts, no inline `<style>`, no `style="…"` in markup. Setting `element.style.x` from script is fine.

## File

```json
{ "format": "fight-soccer-analytics", "schemaVersion": 1, "matches": [ … ] }
```

At most 20,000,000 characters a file, 5,000 matches a file and 5,000 events a match. Every field below is required unless marked *optional*; "or null" means the key is there and unknown. **Any key not listed is refused** (`unexpected-field`), at every depth: that is what keeps names, codes and addresses out.

A *code* matches `^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$`.

## Match

| Field | Value |
| --- | --- |
| `matchId` | by source: synthetic `syn-` + `[a-z0-9-]{1,60}`; cpu-sim `sim-` + the same; human-playtest `m-` + 32 hex digits, random, made from no player or save |
| `build` | a code. Synthetic builds start with `syn-`, and only they do |
| `source` | `synthetic`, `cpu-sim`, `human-playtest` |
| `authority` | who recorded it: `fixture`, `bench`, `local`, `host`, `server`. Synthetic ⇔ `fixture`; cpu-sim ⇔ `bench` |
| `pairing` | null or `{ scenario, seed, sides, pairKey }`: scenario a code, seed an integer ≥ 0, sides `normal` or `swapped`, pairKey a code. Required for cpu-sim, null for human-playtest. A pairKey names one seed pair: both side assignments, in every build |
| `setup` | `{ mode, ruleset, venue, difficulty, durationMs, sides }` |
| `setup.mode` | `cpu`, `two`, `online`, `room`, `career`, `friendly`, `bench` |
| `setup.ruleset` | what happens if it is tied: `golden`, `extra`, `pens`, `draw` (the game's `ending` option) |
| `setup.venue` | a code (`rio`, `bue`, `par` …) |
| `setup.difficulty` | `beginner`, `easy`, `normal`, `hard`, or null when no CPU plays |
| `setup.durationMs` | scheduled regulation, integer 10,000 to 3,600,000 |
| `setup.sides` | exactly two: `{ control, humans, cpus, activeSlots, roster? }`. Side 0 is Blue, side 1 is Red |
| `sides[].control` | `cpu`, `keyboard`, `pad`, `touch`, `mixed`, `unknown` |
| `sides[].humans`, `cpus` | integers 0 to 4 |
| `sides[].activeSlots` | slots on the pitch at kick-off, no repeats, from `gk`, `def`, `fwdA`, `fwdB`; or null, only when presence is not `complete` |
| `sides[].roster` | *optional* `[{ slot, rating, moves, evolution }]`: rating a number 0–200 or null, moves a list of codes, evolution an integer ≥ 0 or null |
| `context` | *optional* `{ fixture?, attempt?, assistance?, replay?, tactic?, rematchOf? }`: codes; attempt an integer ≥ 1, replay a boolean, rematchOf a matchId (need not be loaded) |
| `periods` | live time by period, see Time |
| `result` | `{ status, ending, startScore, finalScore, winner, pens, liveMs }` |
| `coverage` | `{ goals, shots, fights, cards, presence, kicks }`, each `complete`, `partial` or `absent` |
| `events` | ordered list, see Events |

**Result.** `status`: `completed`, `quit`, `disconnect`, `interrupted`, `unknown`. Scores are `[side 0, side 1]`, integers 0 to 99. `winner` is 0, 1 or null.

| `ending` | Needs |
| --- | --- |
| `regulation` | period reg only, scores differ, winner has more |
| `draw` | ruleset draw, reg only, scores level, winner null |
| `golden` | ruleset golden, reg then golden, won by exactly one goal |
| `extra` | ruleset extra, reg, et1, et2, scores differ, winner has more |
| `pens` | ruleset pens (reg only) or extra (reg, et1, et2), scores level, `pens` two different numbers, winner has more of them |
| null | status is not `completed`; winner is null |

`pens` is `[n, n]` or null: null unless a shootout was reached. A shootout never changes `finalScore`.

**Coverage.** `complete`: every such event is in the list, even if there were none. `partial`: some are. `absent`: nobody watched, and any event of that family is an error. Missing is unknown, never zero.

## Time

`t` is an integer: **live** milliseconds since kick-off. It stops in cutscenes, fights, replays and stoppages, runs on through golden goal and extra time, and never goes back.

`periods` is `[{ period, fromMs, toMs }]` in the order `reg`, then `golden` or `et1`, `et2`. The first starts at 0, each starts where the last ended, the last ends at `result.liveMs`. A completed match has `reg.toMs` from `durationMs` to `durationMs + 5000` (a shot on its way can hold the whistle up). Unfinished matches may stop earlier, never later. An event's `t` lies inside its period, both ends included. The shootout has no live time: its events have period `pens` and `t = liveMs`.

## Coordinates

`{ x, y }`, both 0 to 1. **The shooting side always attacks right**: its own goal line is x 0, the goal it shoots at is x 1, and y 0 is the touchline on the attacker's left. From the game's pitch (W × H, side 0 attacking right): side 0 is `x/W, y/H`; side 1 is `1 − x/W, 1 − y/H` (a half turn, not a mirror). The keeper is the one being shot at, in the same frame. An adapter clamps a keeper behind his line to 1. The goal mouth is y 0.3768 to 0.6232. Draw the pitch 1250 : 568.

Zones, lower edge included, 1 belongs to the last:

- x edges `0, 0.5, 0.65, 0.75, 0.85, 1`; y edges `0, 0.2, 0.3768, 0.6232, 0.8, 1`. A zone is `{ x: 0–4, y: 0–4 }`.
- Keeper band from `keeper.x`: `line` ≥ 0.96, `near` ≥ 0.88, `out` below that, `unknown` when null.

## Events

Every event has `{ id, seq, type, period, t, side, slot }`. `id` is a code, once per match. `seq` is an integer that always rises. `slot` is a slot or null. `t` never falls. References point to an **earlier** event of the right type in the same match.

| `type` | `side`, `slot` | More fields |
| --- | --- | --- |
| `shot` | shooter | `origin`, `keeper` (point or null), `flags` `{ chip, timed, volley, special }` each true, false or null (unknown), `deflected` (boolean), `move` (code or null), `outcome`: `goal`, `save`, `block`, `post`, `off`, `unknown`, `reboundOf` (shot id or null) |
| `goal` | side it **counts for**; slot is the scorer, or for an own goal the slot on the *other* side | `ownGoal`, `shotId` (shot id or null; null for an own goal) |
| `fight` | initiator | `foeSlot`, `winnerSide` (0, 1 or null) |
| `card` | who got it | `color` `yellow` or `red`, `fightId` or null. A second yellow is one card: `red` |
| `depart` | who left | `reason` `fight-loss`, `second-yellow`, `other`, `fightId` or null |
| `return` | who came back | `departId` |
| `kick` | shootout taker | `scored`. Period `pens` only, and nothing else happens in `pens` |

**Consistency.** Broken means the record is refused:

- Goals complete: `startScore` + goals = `finalScore`. Partial: goals may not exceed it.
- A goal's shot is by the same side, has outcome `goal`, and belongs to one goal. Goals and shots both complete: every shot with outcome `goal` has its goal. A strike is one shot, deflected or not; a rebound is a new one.
- A departing slot is on the pitch and a returning one is the one that left, not yet back (checked when presence is complete). Leaving without returning is fine: the bin was still open at the whistle, or the shootout came.
- Kicks complete: kicks scored = `result.pens`.
- A match with `pens` null has no kicks.
- A golden period needs ruleset golden, and et1 and et2 ruleset extra, finished or not. `pens` needs ruleset pens or extra and a level score. A score never falls. An event's period never goes back.
- `foeSlot` may be null. Not checked, because a recorder can be right and still break it: `difficulty` null without a CPU, a second yellow without a first.

Never work out a dismissal from a card. A full bench keeps a loser on, and a second yellow can take the winner off.

## Import

```js
{ matches,      // accepted, in order of matchId
  counts: { files, read, accepted, duplicates, conflicts, rejected },   // read = the last four added up
  diagnostics: [{ severity, code, file, index, matchId, path, message }] }
```

- A file that is not JSON, or has the wrong format or version, or has another key at its top, gives one error and reads nothing (`index` null). A bad file never stops the others.
- Records are compared by `canonical()`: key order does not matter. An exact copy of an accepted record is counted in `duplicates` and left out (`info`).
- Two valid records with one ID and different content: **every** record with that ID is left out and counted in `conflicts` (`error` for each). So the order of the files never matters.
- An invalid record counts once in `rejected`, whatever its number of errors. It takes no part in duplicates or conflicts.
- A record lists at most 20 errors, then one line with how many more. Of exact copies in different key order, the one kept does not depend on file order.
- `severity`: `error`, `warning`, `info`. `code`: `bad-json`, `bad-format`, `bad-version`, `too-large`, `unexpected-field`, `missing-field`, `bad-value`, `bad-time`, `bad-order`, `bad-reference`, `bad-score`, `bad-result`, `bad-coverage`, `duplicate`, `conflict`.
- `path` is like `events[3].origin.x`. **A message never repeats a refused value**, and an unexpected key is shown cut to 40 characters. `matchId` is null unless it has the right form.

## Filter

`{ sources, builds, modes, rulesets, difficulties, controls, venues, statuses, scenarios, matchIds }`. Each is a list or missing/null. Missing/null means any. `[]` matches nothing. Between fields "and", within one "or". `controls` holds `controlKey` values: both sides' controls sorted and joined, `cpu+touch`. `difficulties` and `scenarios` use `none` for null. Use `C.applyFilter`; nobody writes their own. Results carry `C.normalizeFilter(filter)`: all ten fields, each null or a sorted list.

## Measures

`{ kind, num, den, value, sparse }`, from `C.measure`. Not rounded. **`value` is null when `den` is 0**: show "unavailable", never 0.

| `kind` | `value` | `sparse` when `den` is below |
| --- | --- | --- |
| `share` | num / den, 0 to 1 | 30 |
| `timeShare` | ms / ms | 600,000 ms |
| `perMinute` | num / (den ms / 60000) | 600,000 ms |
| `perMatch` | num / matches | 20 |

A measure uses only matches where every family it needs is `complete`. The rest are counted in `excluded`, never as zeros.

## Analysis

```js
{ resultVersion: 1, schemaVersion: 1, filter, thresholds,       // C.THRESHOLDS
  matchCount, sources: [Source] }                               // one per source, never pooled; order of C.SOURCES
```

**Source** `{ source, builds, authorities, matchIds, completion, coverage, flow, shots, manpower, fights, matches }` (lists sorted)

- `completion` `{ total, completed, quit, disconnect, interrupted, unknown, share }`: share of all matches completed.
- `coverage` for each family `{ complete, partial, absent }` in matches.

**flow** (needs goals)

```js
{ eligible, excluded,
  firstGoal: { matches, medianMs, scorerWon },   // scorerWon: share of completed, first-goal matches won by that side in play (a shootout win is not one)
  leadChanges,                                   // perMatch
  tied,                                          // timeShare of live time
  comebacks,                                     // share of completed matches
  lateGoals,                                     // share of regulation goals
  overtime,                                      // share of completed matches with ending golden, extra or pens
  extraGoals, shootouts, rematches,              // plain counts; rematches: context.rematchOf is set
  results: { side0, side1, draws, pens0, pens1 },// completed only; a shootout win counts only in pens0/pens1
  checkpoints: [{ fraction, tied, side0, side1, unavailable }] }   // who led; 0.25, 0.5, 0.75
```

- **Lead change**: a side leads after the *other* side led last, even with a tie between. The starting score counts as a lead.
- **Comeback**: completed, won in play (not on penalties), and the winner was behind at some live moment, the start included.
- **Late goal**: period `reg` and `t ≥ durationMs − 10,000`. Goals in golden goal or extra time are `extraGoals`.
- **Checkpoint**: the score after every goal with `t ≤ fraction × durationMs`. Unavailable when the match ended before then.
- `firstGoal` ignores the starting score. A median of an even number is the mean of the middle two.

**shots** (needs shots)

```js
{ eligible, excluded, all: Group,
  byType: { ordinary, chip, timed, volley, special, unclassified },  // Groups
  byKeeper: { line, near, out, unknown }, bySide: [Group, Group],
  byZone: [{ x, y, ...Group }],      // only zones with attempts, by x then y
  list: [Shot] }                     // eligible matches only, by matchId then seq
Group = { attempts, unresolved, unlocated, conversion }   // conversion: goals / attempts with a known outcome
Shot  = { matchId, build, id, t, period, side, slot, origin, keeper, flags, deflected, move, outcome, zone, keeperBand, players }
```

Flags are independent, so a timed chip counts in both and **types overlap**: never add them up. `ordinary` has all four flags false. `unclassified` has no true flag and at least one null. A shot without `origin` is missing only from `byZone` (zone null). `players` is `[own, opponents]` on the pitch at the shot, or null.

**manpower** (needs presence). Live time split where anybody leaves or returns.

```js
{ eligible, excluded, both: Table, sides: [Table, Table] }     // both = the two sides' tables added
Table = { states: [State], rollup: { up, level, down } }       // states by own, then opp, highest first
State = { own, opp, exposureMs, goalsFor, goalsAgainst, shotsFor, shotsAgainst }   // perMinute; rollup rows have own and opp null
```

Time is **team time**: in `both`, a level minute counts once for each side. A state is listed when it has exposure or an event. An event belongs to the state in force at its `seq`: a goal by the goal event, a shot by the strike. Goal measures also need goals complete and shot measures shots complete, so their `den` can be less than `exposureMs`. Own goals count for the side they are credited to.

**fights** (needs fights)

```js
{ eligible, excluded, total, unknownWinner,
  initiatorWins,                                           // share of fights with a known winner
  cards: { eligible, yellow, red, initiator, foe },        // cards with a fightId, matches with cards complete
  dismissals: { eligible, fights, loserOut, winnerOut, nobodyOut },  // presence complete, winner known; loserOut and winnerOut can both count
  bySituation: { trailing, level, leading, unknown },      // the initiator's score just before; { fights, initiatorWins, windowMs, goalsFor, goalsAgainst, shotsFor, shotsAgainst }
  list: [{ matchId, build, id, t, period, side, slot, foeSlot, winnerSide, marginBefore, situation, windowEndMs,
           cards: [{ side, slot, color }], departures: [{ side, slot, reason, fromMs, toMs, open }],
           after: { goalsFor, goalsAgainst, shotsFor, shotsAgainst } }] }
```

- `for` is the initiator's side, whoever won.
- **After a fight**: from the fight to the earliest of 15,000 ms later, the next fight, or the end of live play. So windows never overlap. An event counts when it comes later in `seq` and its `t` ≤ `windowEndMs`, up to the next fight's `seq`. Rates are over the window's length. `cards.eligible` and `dismissals.eligible` are matches.
- `marginBefore` needs goals complete, else null and situation `unknown`. `after` goals and shots are null when that family is not complete, and such fights add neither count nor time to that rate. `windowMs` is all windows added.
- `departures` are those linked by `fightId`; `toMs` is the return, or liveMs with `open: true`. Null when presence is not complete; `cards` null when cards is not complete.
- An association, not an effect: whoever picks fights may differ in other ways.

**matches**, one for each, by matchId:

```js
{ matchId, build, status, ending, durationMs, liveMs, startScore, finalScore, winner, pens, coverage,
  flow: null | { firstGoal: { t, side } | null, leadChanges, comeback, lateGoals, extraGoals, tiedMs, leadMs: [n, n],
                 checkpoints: [{ fraction, t, score, margin } | null] },   // margin = side 0 − side 1
  scoreline: null | [{ t, score }],                       // the start at t 0, then every goal
  manpower: null | [{ fromMs, toMs, players: [n, n] }] }  // zero-length intervals left out, equal neighbours joined
```

`flow` and `scoreline` are null without complete goals, `manpower` without complete presence.

## Comparison

`compare(matches, filter, { a, b })`: two different builds. The filter's `builds` is ignored, and null in the result.

```js
{ resultVersion: 1, a, b, filter, thresholds, strata: [Stratum] }
Stratum = { key, source, mode, ruleset, difficulty, controls, durationMs, scenario,
  paired, comparable,
  matched: { a, b, units }, unmatched: { a: [matchId], b: [matchId] },
  measures: [{ id, a: Measure, b: Measure, diff, diffUnit, interval }] }
```

- A stratum is one combination of source, mode, ruleset, difficulty, controls, duration and scenario. `key` joins them with `|`, `none` for null. **Nothing is pooled across strata.** Sorted by key.
- With a scenario (`pairing` set) the stratum is `paired`: a match counts only if the other build has the same `pairKey`, `seed` and `sides`. The rest are `unmatched`: listed, not measured. If either build has that key more than once, all of them are unmatched. A **unit** is one pairKey, with one or both side assignments.
- Without a scenario every match counts, a unit is one match and `units` is the smaller of the two counts.
- `comparable` is false when either side has nothing matched. Then `measures` is `[]`.
- `diff` is b − a: for shares in percentage points (`pp`), else in the measure's own unit (`perMinute`, `perMatch`). Null when either value is null.
- `measures` in this order: `chipConversion`, `ordinaryConversion`, `specialConversion`, `shotsPerMinute`, `goalsPerMinute`, `goalsUpAPlayer` (both sides, rollup up), `fightsPerMinute`, `initiatorWins`, `leadChanges`, `comebacks`, `completion`.
- In a pair, a measure uses both halves or neither: if one lacks a family the measure needs, its partner is left out of that measure too. `perMinute` measures are per live match minute, both sides together, except `goalsUpAPlayer`, which is per minute a player up.
- `interval`: null or `{ lo, hi, level: 0.95, units, method: 'jackknife' }` in the unit of `diff`. Leave out one unit at a time. Paired: θ = b − a with the unit removed from both; se = √((n−1)/n · Σ(θᵢ − mean θᵢ)²). Unpaired: that for each build by itself, then √(seA² + seB²). Interval = diff ± t₀.₉₇₅(n − 1) · se, with n = `interval.units`, the units that measure could use, which can be fewer than `matched.units`. Null when units < 10 or a leave-one-out value is unavailable. t to within 0.005.
- No verdicts: nothing in the result says better, worse, balanced or significant.

## Known answers

`example.json` is the hand-checkable game, `expected.json` its full Analysis worked out by hand. A 90 s game, 0–0. Blue scores at 10 s. Red starts and wins a fight at 30 s, gets a yellow, and Blue is a player down until 45 s. Red scores at 40 s and 85 s.

Red wins 2–1. One lead change, one comeback, one late goal, level at half way. Red, a player up: 1 goal in 15 s, 4 a minute. Red, level: 1 goal in 75 s, 0.8 a minute. Red converts 2/4, Blue 1/2, chips 1/1.

## Fixtures

Built by code, the same bytes every time, never from a real match. `get(id)` gives files ready for `importFiles`. `expect` is the import's `{ accepted, duplicates, conflicts, rejected }`. Match IDs are unique across all fixtures, except where a repeat is the point.

| `id` | Shows |
| --- | --- |
| `demo` | the page's default: every valid fixture below it in one file. The page adds `example.json` |
| `golden-goal`, `extra-time`, `shootout` | each tied ending. `shootout` is scoreless, 0–0 in play |
| `nonzero-start` | starts 0–1, and side 0 comes back |
| `quit`, `disconnect` | unfinished: not in win rates, in completion |
| `double-dismissal` | two departures that overlap, on opposite sides and on one side; a second yellow takes a fight's winner off |
| `full-bench` | a fight lost with two already out: nobody leaves |
| `open-bin` | still out at the whistle |
| `own-goal` | an own goal, a deflection and a rebound |
| `missing-families` | shots partial with unknown outcomes and missing points; fights, cards and presence absent |
| `paired-builds` | `syn-a` and `syn-b`, scenario `wide-chips`, 12 pairKeys, each with both sides: 24 matches a build. Chips: 48 attempts a build, 30 goals in `syn-a`, 18 in `syn-b`, so −25 points. The unchanged control: 96 ordinary shots a build, 24 goals in both, the same match by match. Varied from pair to pair |
| `unmatched` | a `syn-a` match of `wide-chips` whose pairKey `syn-b` never played |
| `duplicate` | one match twice in one file and again in a second: 1 accepted, 2 duplicates |
| `conflict` | two versions of one ID, and one good match |
| `malformed` | not JSON; wrong version; and a file with a good match among records broken in different ways (name field, impossible time, bad reference, wrong score) |
