# Play Live

[Bring Your Crew](bring-your-crew.md) · [Its interface](crew-interface.md) · [What Play Live stands on](play-live-interface.md) · [Wave 4C](wave-4c-multiplayer.md) · [The snapshots](../../server/PROTOCOL.md)

Two people, two devices, each with the crew they trained, in one match.

**Status, 27 December 2026.** Part of [release v39](release-v39.md), on local `main`, and waiting for the owner's playtest. Not live. No real phone and no real matchmaker has seen it yet.

- [What it does](#what-it-does) · [Try it](#try-it) · [How it was checked](#how-it-was-checked) · [What it does not do](#what-it-does-not-do)
- For whoever changes it: [the rules](#the-rules-pinned) · [the messages](#the-messages-pinned) · [the files](#files-and-owners-pinned)

## What it does

1. **PLAY LIVE** in **MY CREW**, or **BRING YOUR CREWS** in **PLAY A FRIEND ONLINE**. It stands next to Challenge a Friend, which is what it was.
2. One hosts and reads out four numbers, the other joins. A friend who joins the usual way, or by the host's link, comes along to the same screen.
3. **BRING THIS CREW.** Until its owner presses that, no crew leaves a device. The screen says what the friend will see.
4. The two crews side by side: keepers, captains and players against each other, with levels, ratings, moves and duos. The same star on both sides is marked TWINS.
5. The host picks **As Trained** or **Level Field**, and the street. WHAT CHANGES? lists what Level Field takes away. A big gap is a tip, never a rule.
6. Two **READY** lamps. Anything that changes puts both out and says what changed.
7. A 90-second friendly with a person on each side, then penalties if it is level.
8. The result from each one's own side, with highlights, and **REMATCH**: one press each. CHANGE SOMETHING goes back to the lobby.

Somebody leaves, the line drops, the versions differ, there is no career here: each has its own words, and a button that leads on. If the friend goes home after the final whistle, the score stays.

## Try it

**Two real phones, at home.** They need the same Wi-Fi as this computer.

1. In the project folder: `node tools/live-preview.js --house`. Windows may ask whether Node may use the network: allow it for private networks.
2. Open the address it prints on both phones. It has made-up careers and never touches a real save: each phone keeps its real game under another address.
3. One takes **A**, the other **B** of the same pair. Then LEGENDS, the career, MY CREW, PLAY LIVE.
4. `Ctrl C` stops it. Anybody on the Wi-Fi can open it while it runs, so only at home.

**On this computer:** `node tools/live-preview.js`, then http://localhost:8941/both has the two next to each other.

What to look for:

| Try | Watch |
| --- | --- |
| Rookie against Rookie | Does a child find PLAY LIVE, HOST and JOIN alone? Do they understand what they are saying yes to? |
| The host changes the street when both lamps are nearly green | Is it clear why READY has to be pressed again? |
| The same four on both sides | Can you tell the teams apart on a phone? |
| A veteran and a beginner, both ways | Is Level Field a real match? Is As Trained still fun for the one behind? |
| A fight, and a special from each side | Does the one who joined feel late? Swap who hosts and compare |
| Lock one phone for ten seconds, then switch its Wi-Fi off | The match waits, 3-2-1. Then the words when it is really gone |
| REMATCH twice, then DONE | Back in My Crew, nothing won, nothing changed |

This preview passes messages through the computer. The **real** road, two phones talking to each other through the public matchmaker, can only be tried once the branch is published somewhere: that is the first thing to test after a merge.

## How it was checked

Everything ran on one computer, with made-up careers and a pretend matchmaker. Nothing was sent to the internet.

**Everything:** `node tools/verify.js` on `6ee4bbf`, with main up to `22435ac` in it: 182 of 182 passed in 23 minutes. Before Play Live it was 149 of 149, on `6b14fd2`. The other online modes, Challenge a Friend, old saves and the update from older versions are among them.

**Two real browsers.** `node tools/live-browsercheck.js` starts two separate Chromes, each with its own profile and its own save: a computer with a mouse that hosts, and a phone (844 x 390, touch) that joins. They press the real buttons. `SHOTS=folder` keeps pictures of both screens.

| Asked for | Seen in two browsers |
| --- | --- |
| Rookie against Rookie, Classic against Classic | `pairs rookies`, `pairs classics`, each with the match, the result and the way back. Rookies with a rematch |
| Classic against Rookie | `pairs mixed`, `pairs mixedback`: only Level Field can be picked, whoever hosts |
| A veteran and a beginner | `pairs level` on Level Field, `pairs uneven` As Trained with the tip |
| The same stars on both sides | `pairs mirror` (trained another way), `pairs twins` (exactly the same crew) |
| Own captains and matching shirts | `pairs captains`, `mirror`, `twins`: names, looks, numbers and shirts the same on both screens |
| Switched powers and keeper moves | `pairs powers`: what the host set off was seen on the phone |
| Chemistry | `pairs duos`: BRICK WALL on both sides, on both screens |
| A setting changed after Ready | `changes`: street, way to play and crew, each time both lamps out |
| Keys and a controller | `changes`: arrows and Enter, and a pretend controller, on READY |
| Crews that must not get in, an older game | `refused` |
| Leaving, a cut line, a match somebody quits | `lines` |
| A whole match and a rematch | `whole`: from the first second to the last with nobody touching the clock, then a rematch |
| Saves the same before and after | after every one of these, every key of both saves, but how late the taps are |

In the pairings the clock is cut short after about nine seconds and the score set, or it would take half an hour. `whole` is the one that is not: people press for 25 seconds, then the computer plays for both. The powers in these were set off by the check, not by a person's thumb.

**Without a screen**, faster and wider:

- `livecheck`: the same buttons on two whole games. All eleven pairings with a rematch, three of them through a shootout. Somebody changes their mind at each of 22 moments around the start. Made-up messages at every step. A line that is slow, silent, cut, or that opens late.
- `liveagreecheck`: the agreement alone, 60,000 random actions, and every order in which two Readys can cross.
- `livematchcheck`: snapshot by snapshot and picture by picture, that both screens show the same match. All 22 career shirts against each other, keepers too.
- `liveviewcheck`: every screen in every state: sizes, overlaps, the arrow keys, and a press at the moment something changes.
- `friendlycheck live`: every write to a save and every way to give a prize is watched. There were none.

**Found and put right on the way:**

- A friend's first words could arrive before the news that the line was open. The host then landed on the ordinary setup screen while the friend waited in Play Live. They now wait their turn, in every online mode.
- USUAL GAME pressed in the same moment as the start left the host in a match alone.
- The score disappeared when the friend went home after the final whistle.
- A keeper could wear nearly the colour of the other side's players, in 38 of 484 pairs of career shirts. Also put right for Challenge a Friend, which shares the code.
- PLAY LIVE lay on top of the coach's word at the bottom of My Crew. They now stand side by side, and SUGGESTED and DONE are a little narrower.
- The line between the two players of a duo was drawn from the wrong end on the screen of the one who joined.

## What it does not do

- **Real phones, the real matchmaker and mobile networks are untested.** The pretend one passes the same messages in the same order. It has no lost packets and no strict router.
- **Not on the family server's page.** Its security rules do not let that page talk to the matchmaker. The server was not changed.
- **Changing your four while connected.** You can take your crew back and bring your other career's. To swap players you leave, change them in My Crew and meet again.
- **The host picks** the street and the way to play. The other one sees it and can say no by not pressing READY.
- **The host has a small advantage**, as in every online match here: the one who joined sends controls and gets pictures.
- **Two crews in the same shirt** look the same in the lobby and on the result. On the pitch the one who joined changes shirt and gets a 2 behind the name.
- **Always 90 seconds, the first way of fighting, replays on**, as in a friendly by link.
- **Never recorded.** SETTINGS records matches on this device from the start, but not one played with a friend online.
- **No coming back into a match.** A silence of up to 30 seconds (90 when the friend's game said it went to the background) is waited out, then 3-2-1 and play goes on. After that, or when a page is loaded again, there is no result: the host takes a new code and the friend joins again.
- **A friend without a career** who joins Play Live is offered the usual game. The host is not told, and waits.
- **A changed game** can end a match from either side, as leaving does.
- **No history.** Rivalries, two legs and a cousins' cup are the next phase. The result is gone when you leave the screen.
- **The guest's replay after a goal** plays and shows the right players. It was not compared picture by picture with the host's.
- **A host with a changed game can cheat**, as in the other online modes: that device runs the match. It can win a friendly that counts for nothing.

---

Everything under **pinned** changes only by the lead, in this file first.

## The rules (pinned)

1. **The host runs the match.** The guest sends its controls and draws. It never works out a result.
2. **`VERSION` stays 18, `FS.ROOM_V` stays 8.** Every message below is new, and `hello` only gets two fields more. An older game reads past them, and every other online mode is what it was.
3. **Codes, not objects.** A crew travels as its own `FS-C1-` code and goes through `FS.CrewCode.decode` on the device that gets it. Only its `crew` is used: format, street and claim inside a code mean nothing here. Nothing else of a career is ever sent.
4. **Only after a yes.** A crew leaves the device when its owner presses BRING THIS CREW, with a line that says what the friend will see. Connecting sends no crew.
5. **Two Readys for one agreement.** What is agreed is one `key`. Any change of crew, format or street, and every new match, is a new key with nobody ready.
6. **As Trained or Level Field**, as in a challenge by link. Classic against Rookie is Level Field only. Nothing is evened out quietly: a gap is a suggestion.
7. **Nothing is won and nothing is written**, but `fightSoccerTapFix`. No XP, album, reward, chapter, unlock, ladder or run of wins, on either device. No history is kept.
8. **A line that is lost has no result.** Neither has a match that somebody left.
9. **The family room stays out of it.** Its page may not talk to the matchmaker (its security rules), so PLAY LIVE is not shown there.
10. **Nothing that arrives is trusted**, also from the host: shape, size and place in the conversation are checked, and what does not belong is ignored or ends the match with words. Never an exception.

## The messages (pinned)

`sum(text)` is FNV-1a, 32 bits, in base 36: `FS.LiveAgree.sum`.

| Message | From | What |
| --- | --- | --- |
| `hello` + `live: 1`, `want: 0 or 1` | each | `live`: the number of this table (`FS.LiveAgree.PROTO`). `want`: this player came through PLAY LIVE |
| `{ t: 'crew', code, game, formats }` | each | the own code, `FS.CrewCode.GAME`, the formats this game knows. `code: ''`: taken back |
| `{ t: 'crewbad', why, sum }` | each | the code with this `sum` cannot be used here. `why` as in `decode` |
| `{ t: 'crewcfg', rev, format, venue, host, guest, print }` | host | `rev` a whole number that only goes up. `host`, `guest`: the `sum` of the two codes meant. `print`: below |
| `{ t: 'crewready', on, key }` | each | |
| `{ t: 'crewgo', key }` | host, then back from the guest | both are ready: nothing may change now |
| `{ t: 'crewstart', key, seeds }` | host | the match exists. Snapshots follow |
| `{ t: 'crewend', key, ... }` | host | the result, `FS.LiveMatch.pack(m)` |
| `{ t: 'crewoff' }` | each | play the usual way: both go to the ordinary setup screen |

- **`key`** = `sum([rev, host's code, guest's code, format, venue, print].join('|'))`.
- **`print`** = `FS.LiveMatch.print(setup)`: one word for everything this device works out from the two crews (ratings, numbers, moves, duos, names, shirts). Two games that would put different players on the pitch find out before anybody is ready, also when somebody forgot to raise `GAME`. A guest whose own print differs calls `refuse`.
- **Who meets.** Both have the same `live` and at least one `want`: both open the Play Live lobby. No `live`, or another number: the ordinary setup screen on both, and the one who wanted Play Live reads why.
- **Order.** `crew` from each → `crewcfg` whenever the host has both crews or anything changed → `crewready` → `crewgo` there and back → `crewstart`. The guest can be ready only for a `crewcfg` that names the crews it has. A Ready for another key does not count.
- **While going** (after `crewgo`) nobody can change anything, but either may take Ready back: `crewready off`. The host starts only when the guest's `crewgo` comes back with the same key.
- A `crewstart` that fits no `crewgo`, or that cannot be built here: `refuse`.
- **After a match** the host sends `crewend`, then a `crewcfg` with the next `rev`. A rematch is two Readys for that.

## Files and owners (pinned)

| File | `FS.` | Whose | What |
| --- | --- | --- | --- |
| `js/liveagree.js`, `tools/liveagreecheck.js` | `LiveAgree` | A | The conversation above. No screen, no storage, no match, no timer |
| `js/livematch.js`, `tools/livematchcheck.js`, snapshots in `js/net.js` (`encode`, `apply`, `mirror`), `tools/peermovecheck.js` | `LiveMatch` | B | The same match on both devices, its print and its result |
| `js/liveview.js`, `tools/liveviewcheck.js`, `tools/liveview-preview.js`, and in `js/crewview.js` only an export at the end | `LiveView` | C | The screens |
| `js/live.js`, `js/crew.js`, `js/main.js`, `js/ui.js`, `js/net.js` (`hello`), `index.html`, `sw.js`, `tools/livefixture.js`, `tools/livecheck.js`, `tools/live-*.js`, `tools/crewhooks.js`, `tools/verify.js`, `tools/friendlycheck.js`, all documents | `Live` | the lead | Which screen when, the career's four, the way in and out |

Nobody changes a career, save, balance, move, power, chemistry or family server file. What is wrong there is written down. `js/crewmatch.js` and `js/crewcode.js` may be changed only by the lead: ask.

Load order: `liveagree, livematch, liveview, live`, after `js/crew.js`, before `js/touch.js`. They see each other only inside functions.

## `js/liveagree.js` · `FS.LiveAgree` (pinned names)

- `PROTO` 1, `FORMATS` `['trained', 'level']`, `sum(text)`.
- `hello(want)` → `{ live: 1, want: 0 | 1 }`. `meets(mine, theirs)` → `'live'`, `'usual'` (nobody wants it), or `'old'` / `'new'` (they cannot, and somebody here wanted it; no `live` at all is `'old'`). Takes anything for `theirs`.
- `create(o)` → a Session. `o`: `{ role: 'host' | 'guest', send(msg), refuse(), changed(), begin(setup, seeds), over(body) }`.
  - `begin` on the host gets no seeds and gives back the seeds of the match it has built, or null. On the guest it gets the seeds and gives back true or false. `setup`: `{ host: Crew, guest: Crew, format, venue }`, copies. Null on the host: the agreement goes back to `agree`, nobody ready, `trouble: 'match'`, and the guest is told by a `crewready` off. False on the guest: `refuse`.
  - `changed()` after anything that changes `state()`, never in the middle of it.
- Session:
  - `state()` → `{ role, phase, you: Crew | null, them: Crew | null, bad: null | { who: 'you' | 'them', why }, format, venue, formats: [{ id, name, text, off }], venues: [id], ready: { you, them }, may: { bring, set, ready }, cleared: '' | 'format' | 'venue' | 'you' | 'them' | 'match', trouble: '' | 'match', matches, key }`, a copy.
    - `phase`: `'pick'` own crew not brought · `'wait'` brought, the other's is not here or cannot be used · `'agree'` · `'going'` · `'match'` · `'closed'`.
    - `cleared`: what last took somebody's Ready away, or what changed. `''` once this player has pressed Ready again.
    - `formats` as `FS.CrewMatch.formats` gives them, less what the other game does not know (`off` says so).
  - `bring(crew)` → bool: checks it with `FS.CrewCode`, encodes, sends. Again with another crew: replaces it. `take()` takes it back.
  - `set({ format?, venue? })` → bool. Host only, only what may be played. The same again changes nothing.
  - `ready(on)` → bool. In `going`, only `false`.
  - `end(body)` host: sends `crewend` with `key` and the body, then the next agreement. Phase `agree`.
  - `hear(msg)` → true when it was one of this table's (also when it was thrown away), false for anything else. `crewend` in its place goes to `o.over(body)`, then phase `agree`.
  - `close()`: `'closed'`. Sends nothing and hears nothing afterwards.
- The street starts as the first of `FS.VENUE_ORDER`, the format as `trained`, or `level` when that is all there is. When a crew changes and `trained` is off, it becomes `level`, and stays there until the host changes it.

## `js/livematch.js` · `FS.LiveMatch` (pinned names)

- `print(setup)` → the word above, or `''` when it cannot be played. Changes nothing, uses no random number.
- `start(setup, side, seeds)` → a Match, or null. `side`: 0 host, 1 guest. `FS.CrewMatch.start` with the host as `you` on both devices, `humans: [0, 1]`, the first fight style, replays on. Sets `m.live = true`, `m.net = { side, seat: side }`, `FS.Input.solo = true`, and on the guest the seeds (eight finite numbers, or null). It never touches `FS.App` or `FS.Net`.
- `seeds(m)` → eight numbers.
- `pack(m)` → host only, when it is over: `{ score, pens, winner, highlights, duos: [{ team, id, n }] }`, plain, under 4 KB. Else null.
- `read(body, m)` → guest: a checked copy, or null when it is not a result of this match (it must agree with the last snapshot on score, winner and penalties). Words are cut to what fits, ids must exist.
- `mine(result, side)` → the same seen from that side: `{ score: [yours, theirs], pens, winner: 0 you | 1 them, highlights, duos }`, teams turned as well.
- `end()` puts the shared captains back.
- **Never** changes a crew it is given: `setup` is the same, byte for byte, after a match and after ten.

## `js/liveview.js` · `FS.LiveView` (pinned names)

The same promises as `FS.CrewView`: `open(screen, vm)`, `refresh(vm)`, `close()`, `screen`, `on(act)`, `step(M, dt)`, `tap(x, y)`, `click(x, y)`, `draw(ctx)`, `items()`. It decides nothing and never touches storage, a career or the net. Keyboard, controller and touch reach every button. An act is answered with `open` or `refresh`. **A refresh that nobody here asked for must not move the focus, nor let a press meant for one button land on another**: messages from a friend arrive at any time.

TeamVM is what `FS.CrewMatch.team(crew, format)` gives. `signal`: `'ok'`, `'quiet'` (nothing heard) or `'away'` (their game is in the background).

| Screen | vm | acts |
| --- | --- | --- |
| `start` | `{ you: TeamVM, slots }` | `host` `join` `slot {id}` `lineup` `back` |
| `pick` | `{ you: TeamVM or null, slots, sent, them: TeamVM or null, bad: null or { who, why }, signal }` | `bring` `slot {id}` `usual` `leave` |
| `lobby` | `{ host: bool, you, them: TeamVM, format, formats, suggest, changes: { you, them }, venue: { id, name }, venues: [{ id, name }], ready: { you, them }, may: { set, ready }, going, cleared, trouble, matches, signal }` | `format {id}` `venue {id}` `ready {on}` `repick` `usual` `leave` |
| `result` | `{ you, them, format, venue, score, pens, winner, highlights, duos: [{ team, name, icon, color, n }], ready: { you, them }, may: { ready }, gone, signal }` | `rematch {on}` `change` `done` |
| `trouble` | `{ kind, acts }` | those in `acts`: `again` `host` `join` `usual` `lineup` `road` `back` |

- `slots` as in `FS.CrewView`: empty unless this device has two careers.
- `pick`: says, before `bring`, exactly what the friend will see: these four, their levels, training, moves and duos, the shirt and the captain. Nothing else of the career.
- `lobby`: the two crews side by side, player against player. `host: false`: format and street are shown, and that the friend picks them. What each format does is told in words and pictures a child of nine understands. `cleared`: who has to press again and why.
- `result`: `gone`: the friend has left. The score stays, REMATCH is off.
- kinds of trouble: `lost` `left` `old` `new` `version` `none` (no career here) `save` `rules` `broken` `match` `nocode` `full` `other` (with `text`).
- The pinned text and size rules of [crew-interface.md](crew-interface.md) hold: 20 px or more, buttons 64 px or more, short sentences, no dashes as punctuation.

## `js/live.js` · `FS.Live`

`init(App)`, `open(slot, from)`, `on` (a Play Live is going on), `want` (for `hello`), `hello(msg)`, `hear(type, msg)`, `lost()`, `opened()`, `finished(m)`, `quit(m)`, `left()` (the title is coming), `step`, `tap`, `click`, `draw`. `App.state` is `'live'` on its screens.
