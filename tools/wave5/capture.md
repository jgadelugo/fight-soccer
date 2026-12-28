# Wave 5B · Capture: plan and shared interfaces

Pinned 27 December 2026 on `claude/wave5b-lead`, from main `0a47e2e`. The lead owns this file. A worker who needs a change here asks the lead. The record format is [contract.md](contract.md), version 1, unchanged: nothing in 5B adds a field or a code.

## Where things stand

- Wave 5A is on main. Waves 4A, 4B and 4C are merged into `claude/wave4d-integration`, which is still being tested. It is not on main.
- So 5B is built in **two stages**. Stage 1 is new files only, tested against the real engine and shown in a preview that puts the recorder into the page. Stage 2 adds the script tags to `index.html`, after Wave 4D is on main and every check has run again there.
- Until then nobody edits a file that exists outside `tools/wave5/`. Nobody writes in a Wave 4 worktree, takes a port it uses, or runs large simulations: at most 40 matches in one go and one thread.

## Who owns which file

| Owner | Files, all new unless said | Branch |
| --- | --- | --- |
| A · Recorder | `js/playlog.js`, `tools/wave5/capture/` | `claude/w5b-recorder` |
| B · Storage | `js/playstore.js`, `tools/wave5/store/` | `claude/w5b-store` |
| C · Simulation | `tools/wave5/sim/` | `claude/w5b-sim` |
| Lead | `js/playtest.js`, `tools/wave5/play.js`, `tools/wave5/playcheck.js`, `tools/wave5/capture.md`, and every file of 5A | `claude/wave5b-lead` |

Each lane has a `check.js` in its folder: plain Node, no packages, prints `  ok  …` lines, exits 1 when something is wrong, under a minute. Style: as the files around it (`'use strict'`, a comment at the top saying what it is for and how to run it, short comments that say why).

## A · `FS.PlayLog`, the recorder

`js/playlog.js`, a page script like the others: `(function () { const FS = window.FS; const T = (FS.PlayLog = {}); … })();`. It needs only the engine. It loads after every other match script. It does not know the store, the page or `tools/`.

```js
FS.PlayLog.newId()            // 'm-' + 32 hex digits from crypto.getRandomValues, or null without crypto. Never Math.random.
FS.PlayLog.watch(m, meta)     // -> rec, or null when this match may not be recorded
  meta = { matchId, build, source, authority, pairing, mode, controls: [c0, c1] }   // source.. as in contract.md
rec.over                      // true once the full-time whistle has gone (phase 'fulltime')
rec.record(status)            // -> a complete Match of contract.md, a fresh copy, at any moment.
                              //    status: 'quit' | 'interrupted' | 'disconnect' | 'unknown'; once over it is always 'completed'
rec.stop()                    // hears nothing more; record() still gives what was heard until then
rec.trouble                   // list of short codes: why a family is only partial. Empty when all is well
rec.counts                    // { credited: { shots, saves, goals, own, fights, yellow, red }: [n, n] by side } as the engine credited them, to compare with
```

**Refused (null):** practice, the title screen's attract match, a match that runs on another device (`m.room`, or `m.net` that does not fit the authority), an authority with a mode it never runs ([online.md](online.md)), a match already watched, a match whose live clock has already run, bad meta. The kick-off countdown may have begun: nothing has happened yet.

**It must not change the game.** No random numbers, no writes to the match, its players or its ball, no new property on them that anything else could see or copy (keep state in a closure and a `WeakMap`). It wraps methods **on the one match**, like `js/tally.js` and `js/chemmatch.js`, last of all, passes `this`, every argument and the return value through, and calls the real one exactly once. A mistake inside the recorder is caught: the match plays on, the affected families become `partial`, `trouble` says so. Work during play is small: push a small object. Building the record waits for `record()`.

**Definitions** (they settle what contract.md leaves to the adapter):

- **Live time** is the time the match clock takes, slow motion included, in phase `play` without a fight or a magic shot. Regulation: duration − clock. Extra time: add the parts (`FS.Match.ET.part`). Golden goal: the clock stands at 0, so add up the steps. Whole milliseconds, never falling.
- **A shot** is one `credit(p, 'shot')`, in play, not in a shootout. `origin` is the ball at that moment, `keeper` the other side's keeper at that moment (null in the bin). An ordinary shot is credited **before** `kickId` goes up, a special after. Side 1 is turned half round. Clamp to 0–1. Use the match's own pitch size, not a constant.
- **Flags:** `chip` ← chip, `timed` ← sweet (let go in the green), `volley` ← strike, `special` ← credited as special, or struck in the middle of one so that the engine marked it (`markSpecial`). `move`: the game's own code of the move for a special (`p.mv.id`, else the `sig.k` kind), if it is a code; never a name.
- **Outcome:** `goal`: a goal for that side on the same kick; it overrides anything before it. Otherwise the first of: `save` the other side's keeper stops or takes it on its way, credited or not; `block` an opponent in the field stops, turns or takes it on its way; `post` it hits post or bar as the engine judges it; `off` it reaches the end wall elsewhere, dies on the pitch, or a team-mate or anything else takes it. `unknown`: still on its way when play stopped for good.
- **`deflected`:** a body turned it and the shot still went on: it went in off somebody (a keeper's parry that goes in counts), or it cannoned off a team-mate. A block or a save that ended the shot is not a deflection, however far the ball bounced: its outcome says so already.
- **`reboundOf`:** the shot before, by the same side, ended in `save`, `block` or `post`, the other side has not had the ball since, and no more than 3,000 live ms have passed.
- **Goals** carry `shotId` only when the scoring side's latest shot is on the same kick. Walked in, or off a tackle: null. Own goals: contract.md.
- **Fights** are listed where they start, by whoever threw the first punch; the winner is filled in when it is decided (null if the match ends first). Cards from a fight carry its id; a card for a special does not.
- **Presence** is `bin()` and coming back, never a card. Reason: loser of the fight → `fight-loss`; two yellows → `second-yellow`; else `other`. Whoever is in the bin at kick-off is not in `activeSlots`; his coming back needs a `departId`, so in that case presence is `partial` and `trouble` has `started-short`. Compare with the real states as you go: a difference makes presence `partial`.
- **Shootout:** only kicks, `t = liveMs`, `pens` from the match. Coming back for the shootout is not a return.
- **A starting score** other than 0–0 is read when watching begins.
- **Coverage** is `complete` unless there is trouble. More than 4,900 events: stop adding, all families `partial`.

Nothing personal: no player, team or Legend names, no star ids, no `m.career`, `m.crew` or `m.boss` value, no seat names. Leave `roster` and `context` out (5C).

**Checks:** real matches on the real engine (`tools/headless.js`, `tools/w3kit.js` for both sides played by the computer), every record through `validateMatch`; all four rulesets, extra time and penalties, golden goal, drafted squads with specials, small hand-steered scenes for each outcome, rebound, own goal, double yellow, full bench, quit in every phase; counts equal to the engine's own `m.stats` and `FS.Tally`; **the same seeds with and without the recorder give the same score, the same final state of players and ball, and the same number of random draws**; a throwing recorder hook leaves the match alone; the time it costs.

## B · `FS.PlayStore`, the store

`js/playstore.js`, a page script that also runs on a page without the game: `const FS = (window.FS = window.FS || {});`. It does not know the recorder, the engine or `localStorage`.

```js
const s = FS.PlayStore.open({ indexedDB, name, limits, now })   // all optional; gives the store at once, opens on first use
// every method gives a promise that never rejects: { ok: true, … } or { ok: false, reason }
s.status()            // { on, matches, bytes, limits: { matches, bytes }, playing, interrupted, evicted, durable }
s.setOn(yes)          // the switch. On until somebody says no; that no is kept
s.begin(matchId)      // a start marker. Refused with 'off' when recording is off
s.checkpoint(record)  // the match so far, kept with its marker
s.finish(record)      // keeps the match, takes the marker away. { stored: 'new' | 'duplicate' | 'replaced', evicted }
s.discard(matchId)    // forgets a match that is being played
s.recover()           // markers left behind by a page that closed. { recovered, lost }
s.exportFile()        // { name, text, matches }: a file the 5A importer takes
s.remove(matchId)     // one match
s.erase()             // every match and marker; the switch stays as it is
s.close()
```

Reasons: `off`, `unavailable`, `blocked`, `quota`, `too-large`, `not-started`, `bad-record`, `failed`.

- Database `fightsoccer-playtests`, its own; the switch lives in it too. Nothing in `localStorage`, `sessionStorage`, the caches, cookies.
- **Limits:** the newest 100 matches and 8,000,000 bytes (UTF-8 of the stored text), whichever comes first. The oldest go, in the same transaction as the new one comes in. One match over the byte limit is refused (`too-large`) and pushes nothing out. A quota error: drop the oldest quarter once, try once more, then `quota`; what was there stays readable.
- **Finish** wants a marker (`not-started` otherwise: that is what makes an erase final). The same match again is a `duplicate`, even with other content: the first stays. Except a match `recover()` kept: the real finish replaces it.
- **Recover:** a marker is left behind when its last sign of life (begin or checkpoint) is older than 10 minutes. With a checkpoint it becomes a match with status `interrupted`, ending and winner null, and every family that was `complete` turned to `partial`: nobody knows what came after. Without one it only counts in `lost`, and is never a match, a loss or a quit. A finished match never comes back as interrupted.
- **Light validation:** `source` is `human-playtest`, the id has the right form, only the top-level keys of contract.md, the size. The full validator is the importer's.
- Two tabs may use it at once. A blocked or refused open, private windows, a database that throws at any step, one that vanishes while open: a reason, never an exception, never a wait for ever (a time limit on opening).
- Export: `{ format, schemaVersion, matches }`, oldest first, no longer than the importer's 20,000,000 characters. The name says the date and the number, nothing else.

**Checks:** in Node against a small stand-in for IndexedDB that can fail on request; in a real headless Chrome with a new empty profile and a port of its own (`tools/venezuela-shot.js` has `browser`), also reloading, a second tab, no storage, and `localStorage` byte for byte the same before and after. Skip the browser part with a clear line when Chrome is missing.

## C · Simulation

`tools/wave5/sim/`, Node only. Wave 4A's bench is `tools/w4kit.js` on `claude/wave4d-integration`: read it with `git show`. It is not on main yet, so nothing here may need it to load, and nothing may name a worktree.

```js
const S = require('./adapter.js');
S.play(bench, g, q, meta, watch)   // one bench match with a recorder on it -> { match, bench, differences, refused }
  // bench: what w4kit exports. g: bench.open(). q: what bench.match takes. watch: FS.PlayLog.watch
  // q.setup is used to put the recorder on, after the bench's own listener and any setup of q
S.fromBench(record, meta)          // a bench record made without a recorder -> { match, refused }
S.compare(record, match)           // the same counters told twice -> [{ what, side, bench, recorded }], empty when they agree
S.matchId(meta)                    // 'sim-…', the same for the same build, scenario, seed and sides
```

- **`play` is the way to use it.** Source `cpu-sim`, authority `bench`, mode `bench`, controls `cpu`, pairing always set. One `pairKey` for each seed: both side assignments, in every build.
- **`fromBench` invents nothing.** A bench record has no times, no order of goals and no side of the pitch for a shot. So its families are `absent`, whatever the totals say, and only what the rules of the game fix is filled in: regulation lasts its duration, extra time two parts of it. A golden goal's length is not known, so such a record is refused with the reason. So is one that never finished or had a number that was none.
- **`run.js`**: `node tools/wave5/sim/run.js --out FILE [--pairs 6] [--scenario crews] [--build ID] [--root FOLDER] [--bench FILE] [--first-seed N]`. Each pair is one seed played twice with the sides swapped. The default bench is `tools/w4kit.js` of this checkout; without it a clear message and exit 2. `--root` measures another checkout of the game (`FS_ROOT`, as Wave 4A does). `join.js A.json B.json --out FILE` puts builds into one file for the dashboard and says how many pairs match. Writes only under `tools/wave5/exports/` or an explicit path.
- **Scenarios** are a short list in one file, made of game-defined codes: at least one of plain crews, one of drafted squads with specials, one that ends in extra time or penalties often. Swapping sides swaps teams, squads and difficulty together.
- **Seeds:** its own block from 7,300,000. Never 10,000… (Wave 4A's tuning) or 5,000,000… (its confirmation).
- One thread, low priority, 40 matches at most unless `--many` is given.
- Say honestly what a comparison of the same build with itself gives: no difference at all.

**Checks:** with a small stand-in bench and a stand-in recorder of its own, so they run on main today; the contract's validator, the importer and `compare` of 5A on the results. When `tools/w4kit.js` and `js/playlog.js` are there, two real pairs too, and say so when they are skipped.

## Lead · session, preview, joining

- `js/playtest.js`, `FS.Playtest`: looks at `FS.App` once a frame and changes nothing in it. A new match that may be recorded and the switch on → `newId`, `watch`, `begin`. A checkpoint at each goal, each break and when the page is hidden. Full time → `finish`. The match gone before that → `quit`. A small panel: on and off, how many matches, export, erase. It is in SETTINGS on the title screen; `?playtest` in the address adds a tab with the same panel and a mark during play. Recording is on until somebody turns it off (the owner's decision, 27 December 2026), and the title says so while it is on. Sending matches to the owner came later: [share.md](share.md).
- `tools/wave5/play.js`: the real game with the three scripts put in, and the dashboard on the same address, so it can read what was recorded. A port of its own, a sandbox that no family save is near.
- The dashboard gets one button: matches recorded on this device.
- `tools/wave5/playcheck.js`: the whole way in a real browser. A match is recorded, exported, opened in the dashboard; saves are byte for byte the same; no request leaves; storage that fails does not stop a match.

## Order

1. This file is committed. Workers start from that commit, each in a worktree of its own.
2. A, B and C work at the same time; none waits for another. The lead builds the session, preview and dashboard button meanwhile.
3. The lead merges A, B, C, reviews each, and runs everything together.
4. If Wave 4D is on main by then: merge main, run its checks and these, connect the game, run them again. If not: stop there, with a handoff that names each line to add.
