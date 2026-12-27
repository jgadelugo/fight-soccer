# Wave 5A · Match analytics, offline

A local report on matches: who led when, where shots came from, what followed a fight, and two builds side by side. Everything in it today is **invented**. It shows that the sums are right. It says nothing about players or balance.

The game is not touched: nothing here is loaded by `index.html`, and nothing here loads the game. Plain Node and browser JavaScript, no packages to install.

## Run it

From the repository root:

```powershell
node tools/wave5/preview.js
```

It prints an address such as `http://127.0.0.1:53817/`. Open it. Ctrl+C stops it.

```powershell
node tools/wave5/check.js
```

```powershell
node tools/wave5/analyze.js tools/wave5/example.json
```

**The port.** Without a number the system gives a free one, so it never takes a port another session uses. `node tools/wave5/preview.js 9150` asks for one, and says so if it is taken. It listens on 127.0.0.1 only, serves a fixed list of files, and forbids the page to load or send anything elsewhere.

**The command line** prints JSON: import counts and problems, the analysis, and a comparison if asked.

```powershell
node tools/wave5/analyze.js --fixture demo --compare syn-a,syn-b
```

Repeatable filters: `--source --build --mode --ruleset --difficulty --control --venue --status --scenario --match`. Exit code 0 is well, 1 means something was refused (the rest is still analyzed), 2 is a wrong command.

## A walk through the demo

1. **Overview.** The banner says synthetic. Every number shows what it is out of.
2. **Matches → `syn-example-comeback`.** Blue scores at 10 s. Red starts a fight at 30 s and wins it, Blue is a player down until 45 s, Red scores at 40 s and 85 s. Red wins 2–1.
3. **Pick the chip** at 39.3 s, on the pitch or on the timeline: both light up. Pick the dismissal: 4 against 3 for 15 s.
4. **Fights**, with Build set to `syn-example` and Show set to Red: a player up, 1 goal in 15 s is 4 a minute. Level, 1 in 75 s is 0.8.
5. **Compare builds**, `syn-a` and `syn-b` (reset the filters first): chips go from 30/48 to 18/48, −25 points. Ordinary shots, the control, stay at 24/96. That change was written into the invented matches.
6. **Data and definitions**: add the `duplicate` and `malformed` fixtures: counts do not grow, and each refused record says why.
7. **Filter** down to nothing: an empty state, not zeros.

## What is where

| Path | What |
| --- | --- |
| `contract.md`, `contract.js` | the format, every definition, the shared codes and limits |
| `example.json`, `expected.json` | the game checked by hand, and its answers worked out by hand |
| `input/` | the strict importer and validator |
| `fixtures/` | invented matches, built by code, the same every time |
| `metrics/` | the sums. The command line and the page call the same functions |
| `report/` | the page |
| `recount.js` | counts again, a millisecond at a time, to check `metrics/` |
| `check.js`, `contract-check.js`, `*/check.js` | the checks |

## Limits

- Files you pick stay in the page's memory. Reloading forgets them. Nothing is stored or sent.
- An unknown field refuses the whole record. That is on purpose: it keeps names and codes out.
- A rate uses only matches that recorded what it needs. The report says how many were left out.
- Intervals in a comparison leave out one seed pair at a time. Under 10 pairs there is none. They cover chance in the sample, not whether the computer plays like a person.
- Pairs that all agree have no spread, so the page shows no interval for them. That is not certainty.
- What follows a fight is an association. Whoever picks fights may differ in other ways.
- Real matches are not here yet. Keep exports in `tools/wave5/exports/`, which Git ignores.

## For 5B

An adapter turns one finished match into one record of `contract.md` and passes `validateMatch`. What it has to get right:

- **Live time.** `t` counts only while the ball is in play, and goes on through golden goal, where the game's own clock stands at 0.
- **Coordinates.** Side 0 attacks right in the game. Turn side 1 half round: `1 − x/W, 1 − y/H`, with the size from `FS.onPitch`. Clamp to 0–1.
- **Shots.** The game credits an ordinary shot before the ball leaves and a special after (`js/tally.js` shows how it squares the two). One strike is one record, with the keeper's place at that moment.
- **Dismissals.** Record `bin()` and coming back, never the card. `benchCount` keeps two at most off the pitch a side; powers can send off too. The shootout brings everybody back.
- **Shootout.** Kicks are not shots. `finalScore` is the score in play.
- **Wave 4A's bench.** What it did not record is `partial` or `absent`. A distance and a width without the side cannot give `origin`: leave it null.
- **Identity.** A random `m-` ID per match. No names, codes, addresses or save data.
- **New codes** (a mode, a control) are added in `contract.js`; a changed meaning raises `schemaVersion`.
