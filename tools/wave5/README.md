# Wave 5 · Match analytics

A local report on matches: who led when, where shots came from, what followed a fight, and two builds side by side. It reads three kinds of matches and never mixes them: **invented** ones that show the sums are right (5A), **recorded** ones that somebody played, and **CPU** ones from the balance bench (both 5B).

Plain Node and browser JavaScript, no packages to install. The game can also send its matches here by itself ([below](#matches-that-come-by-themselves)); until a server is put online and named in `js/shareconfig.js`, nothing is sent anywhere. The game records on the device it is played on, until somebody turns that off under **SETTINGS** on the title screen. What was done and proved: [the 5B report](../../docs/legends/wave-5b-report.md).

## Play, record, look

```powershell
node tools/wave5/play.js
```

1. Open `http://127.0.0.1:8985/`. It is the real game, with storage of its own: no family save is near.
2. Play. It records from the start, and the title says so.
3. Open `http://127.0.0.1:8985/report`, or **Open the report** in SETTINGS. Reload it after the next match.

On, off, the file and the delete button are under **SETTINGS** (`S`) on the title screen. An address ending in `?playtest` adds a tab with the same panel, and a small mark under the pitch while it records. Each device keeps its own matches. To look at somebody else's, they save a file and send it, or they come by themselves:

**Save to a file** gives a file the report and `analyze.js` take. **Delete all** asks once more. **Turn off** forgets the match being played and keeps the others.

- **Recorded:** matches against the computer, career, friendly with a crew on this device, two on one device. Between devices (online, Play Live, the family room) only when everybody who plays shares: [online.md](online.md). **Never:** practice, the title screen.
- **In a record:** goals, shots with their place and the keeper's, fights, cards, who was off and when, penalties, the ending, and whether keys, touch or a pad were used. **Not in it:** names, teams, buttons pressed, addresses, dates, anything from a save.
- **Kept:** the last 100 matches or 8 MB, whichever comes first; then the oldest goes. In the browser's IndexedDB as `fightsoccer-playtests`, apart from every save. The browser may clear it: save a file to be sure.
- **A page closed in the middle** leaves the match as it stood at the last goal, break or pause. It counts as interrupted, not as a loss, once its mark is 10 minutes old.

## Matches that come by themselves

The whole of it on this computer, without an account or the internet:

```powershell
node tools/wave5/beta.js --seed
```

Play at the first address, and look at the second: some seconds after a match, **Refresh** shows it. `--seed` puts invented matches of several days beside it, labelled as such. All of it is gone after Ctrl+C.

With the server online ([how](../../playdata-server/README.md)), the dashboard on the real matches is

```powershell
node tools/wave5/central.js
```

It needs the server's address and the reading token, in `.fight-soccer/playdata.json` in your home folder: `{ "url": "https://…", "token": "…" }`. The token stays there and in that program; the page never sees it.

How it works, and the rules it keeps: [share.md](share.md). What was proved: [the report](../../docs/legends/wave-5b5-report.md).

## CPU matches

The computer plays both sides on Wave 4A's bench, `tools/w4kit.js`, with the recorder listening.

```powershell
node tools/wave5/sim/run.js --out new.json --scenario crews,squads --pairs 10
```

```powershell
node tools/wave5/sim/join.js old.json new.json --out both.json
```

- Scenarios: `crews`, `squads` (drafted stars with specials), `tight` (short, often extra time and penalties). A pair is one seed played twice with the sides swapped. 40 matches at most without `--many`.
- `--root FOLDER` measures another checkout of the game. One run measures one build. Files go to `tools/wave5/exports/`, which Git ignores.
- Open the file under **Data and definitions**, choose **CPU simulation** as the source, then **Compare builds**.
- Two builds often give the same match. That is a real answer: what changed did not come up.

## Check it

```powershell
node tools/wave5/verify.js
```

Everything of Wave 5 at once. The rest of this page is 5A.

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
| `capture.md` | 5B: what every recorded word means, and who does what |
| `../../js/playlog.js`, `playstore.js`, `playtest.js` | 5B: the recorder, the store, the switch and its panel |
| `play.js`, `playcheck.js` | 5B: the game to play with the recorder, and its check in a browser |
| `sim/` | 5B: CPU matches from the balance bench |
| `share.md`, `share/`, `sharecheck.js` | sharing: the design, the sender's checks, the whole way in a browser |
| `beta.js` | game, match server and dashboard on this computer |
| `central.js`, `central/` | the dashboard on the shared matches |
| `../../playdata-server/` | the match server |
| `verify.js` | every check at once |

## Limits

- Files you pick stay in the page's memory. Reloading forgets them. Nothing is stored or sent.
- An unknown field refuses the whole record. That is on purpose: it keeps names and codes out.
- A rate uses only matches that recorded what it needs. The report says how many were left out.
- Intervals in a comparison leave out one seed pair at a time. Under 10 pairs there is none. They cover chance in the sample, not whether the computer plays like a person.
- Pairs that all agree have no spread, so the page shows no interval for them. That is not certainty.
- What follows a fight is an association. Whoever picks fights may differ in other ways.
- Keep exports in `tools/wave5/exports/`, which Git ignores.

## For an adapter

What 5B's recorder follows. An adapter turns one finished match into one record of `contract.md` and passes `validateMatch`. What it has to get right:

- **Live time.** `t` counts only while the ball is in play, and goes on through golden goal, where the game's own clock stands at 0.
- **Coordinates.** Side 0 attacks right in the game. Turn side 1 half round: `1 − x/W, 1 − y/H`, with the size from `FS.onPitch`. Clamp to 0–1.
- **Shots.** The game credits an ordinary shot before the ball leaves and a special after (`js/tally.js` shows how it squares the two). One strike is one record, with the keeper's place at that moment.
- **Dismissals.** Record `bin()` and coming back, never the card. `benchCount` keeps two at most off the pitch a side; powers can send off too. The shootout brings everybody back.
- **Shootout.** Kicks are not shots. `finalScore` is the score in play.
- **Wave 4A's bench.** What it did not record is `partial` or `absent`. A distance and a width without the side cannot give `origin`: leave it null.
- **Identity.** A random `m-` ID per match. No names, codes, addresses or save data.
- **New codes** (a mode, a control) are added in `contract.js`; a changed meaning raises `schemaVersion`.
