# Family server: how it fits together

A small Node program on one PC runs the match. Every person plays on their own phone or computer, in the browser, and gets the game from that same program. No player is the host.

Up to 8 people in a game, up to 3 playing on each team, everyone else watches. Up to three games at once, each with its own code (`server/rooms.js`, the front door); each game is a `Room` (`server/room.js`) that knows nothing of the others.

Nothing to install: only Node, no packages. The WebSocket code is our own (`server/ws.js`), small and strict on purpose.

## Seats (the match, `js/game.js`)

A **seat** is one person in a match. Everything that used to ask "is this team human?" now asks "which seat controls this player?".

```js
new FS.Match({ ..., seats: [{ team: 0, name: 'ANA', col: 0, remote: true }, ...] }) // at most 3 a team
```

`m.seats[i]` (fixed for the whole match, order never changes):

| Field | Meaning |
| --- | --- |
| `i`, `team`, `name`, `col` | index, team 0 or 1, name to draw, index into `FS.SEAT_COLS` |
| `ctrl` | the player this person controls, or `null` while they wait (everyone else is binned or taken) |
| `inp` | their controls: an object shaped like `FS.Input.blank()` |
| `remote` | their fight taps arrive through `m.netTap`, never from `inp` |
| `away` | not here right now: the computer plays for them |
| `callT` | match time until which their "pass to me" shows (0: not calling) |

- The old option `humans: [0, 1]` still works and makes one seat for each human, in team order, with `inp = FS.Input.p[n]`. `m.teams[t].human` keeps its old value there. With `seats` it is `0` or `1` (the team's own number) for a team with at least one seat, else `null`: it now only means "this team is not a CPU team".
- `m.teams[t].ctrl` stays as a shortcut for the team's first seat's `ctrl` (practice and the drawing code use it).
- `m.seatOf(p)`: the present (not `away`) seat controlling player `p`, or `null`. `m.teamSeats(t)`: that team's seats.
- `m.setAway(i, on)`: the computer takes over, or gives back.

Rules:

1. No two seats ever control the same player. Keepers are never controlled.
2. SWITCH goes only to a free computer team-mate. With none free it is a **call**: `callT` is set, shown over the caller, a person's no-direction pass prefers a caller, and the computer keeper throws to one when it reasonably can (at most every 1.5 s or so). Computer outfield players never need asking: rule 3 gives them to a person as soon as they have the ball.
3. When a free computer player gets the ball: the seat that passed it follows it, otherwise the nearest present seat takes him over. A player another person controls is never taken.
4. Sent to the bin: the seat takes a free computer team-mate, else waits with `ctrl = null`. The longest wait gets the next free one.
5. Keeper's ball: the first person on the team to press PASS throws, in their own direction.
6. Fights: the seat controlling the fighter fights. If the computer controls him but his team has present seats, the nearest one fights. The choice is fixed at the start (`fight.seats = [seatIndexOrNull, seatIndexOrNull]`). If that seat goes away, the computer taps until the first exchange after they are back.
7. Skipping a replay or a break card: any press with one or two present seats, more than half of the present seats otherwise.
8. Shootout: team-mates take turns as the runner.
9. With one seat on a team everything plays exactly as before.
10. The pitch grows with the number of seats: 1-2 the usual size, 3-4 8% longer and wider, 5-6 15%, 7-8 20% (`FS.pitchFor`). Goals stay the same. Every device works it out from `seats`, so it is not sent.
11. A seat may have `own` (1 to 3): the place in the squad of the star this person picked. They get him at every kick-off, he goes to them first when he is back from the bin, and in a team with such seats those players take the kick-offs in turn. 3 still holds: a pass to a computer player makes you him.

`m.netTap(seat, id, at, move)`: a fight tap, or a tap in Magic Juan's shot, from a remote seat.

`m.net` on a device that takes part in an online match: `{ side, seat }`. `seat` is the index in `m.seats`, or -1 when watching (`side` is then 0). On the server: `{ side: -1, seat: -1 }`. In the two-player PeerJS mode `seat === side`.

## Snapshots (`js/net.js`: `Net.encode`, `Net.apply`, `Net.mirror`)

The same snapshots as the two-player mode, with:

- `c`: for every seat, the index of the player it controls, or -1.
- `aw`: bit mask of away seats (left out when 0). `cl`: bit mask of seats that are calling (left out when 0).
- `b[9]`: seconds the beach ball has left, or 0. `p[i][24]`: seconds of bubble shield left, or 0. `p[i][25]`: 1 while he is dropping banana skins.
- `it`: the power-ups on the pitch, `[type, x, y, z, age]` each. Chocochita is one of them, on the ground from the start; once somebody has woken her, two more follow: seconds awake and the way she faces (1 or -1).
- `pe`: the banana skins on the ground, `[x, y, team that dropped it, age]` each (left out when there are none).
- `dg`: Kenta, `[x, y, direction, team, mood, vx, vy]` (left out when he is not on the pitch). Mood: 0 looking for the ball, 1 carrying it, 2 sitting, 3 leaving. While he carries it `b[7]` is -1: nobody has the ball.
- `b[10]`: the player a pass is on its way to (left out when there is none). He runs to meet it on the server, so his own device follows the server until he has it.
- `f[13]`: `[seatA, seatD]`, seat index or -1. A device runs its own marker when the seat is its own.
- `p[i][26]`, `p[i][27]`: seconds of fear left (NIGHTMARE), and 1 when he is on the bench with an injury. Left out when neither applies.
- `tr`: Chipi and her copies, `[player, her place 0-2, bit mask of popped copies, 0 or [kickId, x at the kick, [[place, offset, offset at the goal], ...]]]`. Every device works out where the copies are from where she is.
- `mg`: Magic Juan's shot, `[player, seat or -1, phase, t, id, target, tolerance, green from, green to, fill time, tapped aim, aim right, tapped power, power right, showing the result, rt]`. The kicker's own device runs each tap on its own clock and sends it as an `h` message, exactly as in a fight.

### Switched moves and duos (the two-player mode only)

Only a match that has them sends these; the family room never has either, and every other snapshot is byte for byte what it was. The guest checks all of it: an unknown kind of effect, a player who is not there or a list of another length is left out, never drawn and never an error.

- `mo`: `[poses, effects, trails, more]`, left out when there is nothing to say. `poses`: one word or `''` for each player. `effects`: `m.mvs` in order as plain data, numbers to two places, without `seen`. `trails`: `[[player, [[x, y, t], ...]], ...]`. `more`: what the drawing reads besides, `{ b, p, mb }`: `b` is the ball, `[kickId, 1 for a shot, vy, vz, bend, last kicker or -1]`; `p` (left out when empty) is `[player, vx, vy, faceX, faceY, powGoal]` for whoever is busy with a move; `mb` (left out when there is none) is `m.mvBall`.
- `mn`: bit mask of teams whose star meter is sent as 1 and is not quite full (left out when 0, and only with moves).
- `ch`: `[[[fired, wait, on, hint, lit, most], ...], photo, speeds]`, only when the match has duos. One entry a duo, in the order of `m.chem.duos`; `lit` is a bit mask of players, `most` is `max.wait`, `photo` the duo in the picture or -1. `speeds` (left out when empty): `[player, vx, vy]` for those a duo is making faster.

## HTTP

`GET /` and the game's own files, from a fixed list of folders: `index.html`, `manifest.webmanifest`, `icons/`, `js/`. Anything else is 404. `index.html` is served with `<body data-room="1">` so the page knows it came from a family server and offers the family room instead of PeerJS. The link people share is `http://<address>:4747/#<code>`; the part after `#` never reaches a log, and the page takes it out of the address.

## WebSocket: `/ws`, JSON text, one object a message

`Origin` must match `Host`. A socket that has not joined within 10 seconds is closed. Messages over 2 KB, too many messages, or anything that is not valid closes the socket.

### Phone to server

| Message | When |
| --- | --- |
| `{t:'new', v, name}` | First message: start a game. `v`: `FS.ROOM_V` |
| `{t:'join', v, code, name, key, back}` | First message: join one. `code`: 6 letters and numbers. `key`: what `hi` gave last time, or `''`: brings a person back to their own seat. `back`: the page is coming back by itself, on the key alone; never counted as a wrong code |
| `{t:'name', name}` | Rename, lobby only |
| `{t:'team', team}` | 0, 1, or -1 to watch. Not during a match or draft |
| `{t:'set', k, v}` | Captain: one setup choice. `k` is one of `venue t1 t2 diff len fight stars items replay end` |
| `{t:'crew', d}` | Anyone on a team: step their own team's crew by -1 or 1, lobby only |
| `{t:'go'}` | Captain: start (from the lobby or the result screen) |
| `{t:'lobby'}` | Captain: end the match, draft or result and bring everyone back to the lobby |
| `{t:'pause'}` | Captain: pause or carry on |
| `{t:'dpick', i, n}` | Draft pick by the person whose turn it is |
| `{t:'i', d, a}` | Controls, the same shape as in `Net.sendInput` |
| `{t:'h', x, at, mv}` | Fight tap, as in `stepDuel` |
| `{t:'k', a, p}` | At least every 0.4 s: still here, and the last snapshot drawn. `p`: a number to send back at once, to time the line |
| `{t:'away'}` | The page was hidden. Any later message means they are back |
| `{t:'rec', on, by}` | Match statistics: does this device share them, and what is played with (`unknown`, `keyboard`, `pad`, `touch`, `mixed`). Only to a server whose `hi` had `rec`. Changes nothing in the game: `tools/wave5/online.md` |
| `{t:'bye'}` | Leaving for good: gives up the seat |

### Server to phone

| Message | Meaning |
| --- | --- |
| `{t:'hi', id, key, code, rec}` | Joined. `rec`: 1, this server knows `rec`. `code`: the game's. `key` is secret: keep it in `localStorage`, never show it |
| `{t:'no', why}` | `code`, `slow` (too many wrong codes, wait a minute), `gone` (the answer to `back`: that game is over), `full`, `busy` (all the games are taken), `many` (this address has started enough), `version`. Then the socket closes; do not retry by itself except for `slow` |
| `{t:'room', st, cap, paused, c, p}` | The whole lobby, on every change. `st`: `lobby`, `draft`, `match`, `result`. `cap`: the captain's id. `c`: the setup, same fields as `App.cfg`. `p`: `[{id, name, team, col, on}]` |
| `{t:'start', c, seats, you, seeds, squads}` | A match begins, or you came back to one. `seats`: `[{id, team, name, col, own}]`, `own` only after a draft. `you`: your seat index or -1. `squads` only after a draft |
| `{t:'s', ...}` | Snapshot, 30 a second |
| `{t:'rec', m}` | The statistics of the match that has just ended, for those who played it. Only when all of them share. Under 150,000 bytes |
| `{t:'draft', d, who}` | `d`: `D.pack`. `who`: the id of the person picking, or 0 when the computer picks |
| `{t:'k'}` | At least every second when nothing else is sent. With `p`: the answer to that number |

### Behaviour

- **Games:** two for each address, and five starts in a row, then one a minute. When all are taken, one that has been empty for a minute makes way for a new one.
- **Captain:** the first person in. If they are gone for 10 seconds, the next connected person.
- **Going quiet:** 1.5 seconds of silence, `away`, or a closed socket makes the seat `away`; the match never waits. The seat is kept until the match ends; coming back (same key) takes it over again at once.
- **Nobody connected:** the match pauses. After 10 minutes the game is over and its code is worth nothing; after 1 minute if everybody left on purpose.
- **Slow phone:** if a socket has a backlog, it skips snapshots until it clears; the others are not affected.
- **Late arrivals** watch until the next match.
- **A lost line between matches** keeps its place on the team for 10 seconds. After that somebody who is here can have it; if nobody does, it is theirs again when they are back or at kick-off.
- **Teams:** a new person goes to the smaller team if it has room, otherwise watches. A team with nobody is a CPU team at the chosen difficulty.
- **Draft:** team-mates take turns picking for their team. Whoever has no outfield player of their own yet goes first (`D.next`), so everyone gets one: `d.own` has their ids by place; the computer picks for a team without people. If the picker is away the clock or the computer picks.
