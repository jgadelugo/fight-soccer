# Matches between devices

Recording and sharing for **PLAY A FRIEND ONLINE**, **Play Live** and the **family room**, since v41. What a record is: [contract.md](contract.md), unchanged. How it is sent: [share.md](share.md).

## Who records

Exactly one device runs a match between devices. The others draw pictures of it, so only that one can record.

| Match | Runs on | `authority` | `mode` | Kept and sent by |
| --- | --- | --- | --- | --- |
| Friend online | the host's device | `host` | `online` | the host's device |
| Play Live | the host's device | `host` | `friendly` | the host's device |
| Family room | the family server | `server` | `room` | every device that played and is still there |

The recorder refuses every other pair, and so does the match server (`RUNS` in `js/playlog.js`, `PLAYED` in `playdata-server/worker.mjs`).

## Only when everybody who plays shares

The record tells what everybody in the match did, and it lands on somebody else's device. So one who does not share is enough for nothing to be recorded, for anybody. People who only watch do not count: nothing of them is in it.

- Each device says `{ t: 'rec', on, by }` once connected and again when it changes. `on`: sharing is on. `by`: the kind of controls in this match. `js/playtest.js` sends it.
- A game from before v41 never says it: not recorded. It ignores the message. The family server says `rec: 1` in its `hi`, and a page sends `rec` only to a server that did, because an older one would close the line.
- **No in the middle of a match:** the record is thrown away and the match plays on. Yes counts from the next match on.
- **What cannot be called back:** a match that has already ended. The host, or the others in the room, may have sent it or still send it. SETTINGS says so under "What is sent?".

## The family room

The server records in memory, and at full time, or when the captain ends the match, sends `{ t: 'rec', m }` to those who played. Each page keeps it and sends it like one of its own. The match server keeps the first and answers `duplicate` to the rest. The family server itself sends nothing out, stores nothing and holds no secret.

- Lost when nobody who played is connected at the end, or when the server stops in the middle.
- A mistake in the recorder is written to the server's log. The match plays on.
- A side's `control` is `mixed` when its people play with different things.

## How a match ends

Full time: `completed`. Somebody leaves: `quit`. The line falls: `disconnect`. The host's page closes: `interrupted`, from its last checkpoint, as ever.

## Checks

- `node tools/wave5/online/check.js`: the room with pretend phones. The same match with the recorder and without, to the last number.
- `node tools/wave5/onlinecheck.js`: two real pages in each of the three kinds, through to a match server on this computer. About a minute.
- Both are part of `node tools/wave5/verify.js`.
