# Legends: how it fits together

A Legend is a player you make yourself: looks, ratings, one thing he is always good at, and a power. Anyone can make one with a power from the lists. Beating a boss, or 5 wins in a row against the CPU on normal or hard, opens the power forge, where you type a power in your own words.

**Legends only play in their own modes:** the Legends draft, the boss ladder, the career (Road to Legend), and practice from the Legends screens. Crew matches, the star draft and the cash draft never have one. So it does not matter much if a Legend is a bit too strong: everyone in the match has one.

The rule that keeps it safe: **a power is one word from each of a few fixed lists.** Typed words, the AI, a fused power, a link from a friend and a saved file all end up as the same small object, and `L.clean` / `L.cleanPower` in `js/legends.js` check every one. Nothing from outside ever brings its own numbers or code.

## Files

| File | What it does |
| --- | --- |
| `js/legends.js` | The lists, the budget, checking, share codes, saving, unlocks. No drawing, no match rules |
| `js/powers.js` | What a power does in a match, and when the CPU uses it |
| `js/workshop.js` | The Legends screens: your Legends, the creator, the forge |
| `js/workshophome.js` | The Road to Legend panel on top of them, drawn from `FS.Road.preview()` |
| `js/words.js` | `FS.Words.bad(text)`: words and real players' names we do not put on other people's screens |
| `js/forge.js` | Typed words into powers and looks, on the device or through the AI server; fusing two powers |
| `js/rivals.js` | The CPU's rivals in the Legends draft |
| `js/ladder.js` | The bosses and their screen, and the fusion screen |
| `forge-server/` | The optional small AI server. Without it the forge works on the device by itself |

They load in this order after `js/stars.js`: `words`, `legends`, `powers`, `rivals`, `forge`. The screens, `workshop` and `ladder`, load after `js/ui.js` and `js/draft.js`.

## A Legend

```js
{ n: 'Abuela', num: 10, pos: 'fwd' /* or 'def' */,
  look: { skin: 2, hair: 'bun', hc: '#f2f2f2', beard: '' /* or a colour */, stache: false, acc: 'shades', ac: '#ffd60a' },
  stats: { spd, sho, pas, skl, str },  // 60 to 99 each
  perk: 'speed',                       // a key of L.PERKS
  power: { act: 'throw', fx: 'knock', size: 2, cost: 'tired', name: 'LA CHANCLA', shout: '¡TOMA!', color: '#ff7ad9', icon: '🩴', by: 'Jose' } }
```

A design made now also has `rk: 1`: a rookie, with 375 points from 65 to 80 and a power that costs none. `L.full(l)` is the same design with the old budget, for every mode outside a Rookie career. A design without `rk` is checked as it always was.

For one without `rk`, ratings plus the power's points may not pass `L.BUDGET`, so a stronger power means weaker ratings. No keepers: they play by themselves.

In a Rookie career your own captain also has techniques: `js/moves/captain.js`, ids `c.<word>`. `c.basic` is `L.basic` of the power, `c.full` the power as it was designed. The design itself and its link never change. See `docs/legends/powers-interface.md`.

## In a match

`L.star(legend)` gives the same shape as an entry in `FS.STARS`, with `sig.k === 'legend'` and the power in `sig.w`. `FS.Powers.sig(w)` returns the extra `sig` fields the match reads (`time`, `boost`, `shot`, `air`).

A squad is four numbers. 0 and up is a star in `FS.STARS`. `FS.LEGEND + team` (100 or 101) is that team's own Legend. **Always look a number up with `FS.starAt(i)`.** `L.enter(a, b)` sets the two Legends for the match being drafted or played, and `L.enter(null, null)` clears them. The family server never loads `js/legends.js`: `js/stars.js` has a plain `FS.starAt` for it.

**Not in family matches.** The family room picks from `UI.PLAYERS`; only the setup screen has the longer `UI.DRAFTS` with the Legends draft in it. Every hit from a power goes through `hit()` in `js/powers.js`, which lets a bubble shield take it first.

What each part does (size 1, 2 or 3 scales reach and time):

| act | In a match |
| --- | --- |
| `shot` | Winds up like the other special shots, then a hard shot. Opponents close to its path get the effect. Keepers can still save it |
| `throw` | Things fly at the nearest opponents and home in. `m.throws` holds them. Size 3 throws three |
| `blast` | Everyone near him gets the effect at once |
| `dash` | Faster for a while, with the ball. Opponents he touches get the effect |
| `grow` | Giant for a while. Opponents he touches get the effect |
| `wave` | The whole other team except the keeper, for a shorter time |
| `pull` | The ball comes to him from an opponent near enough, who gets the effect |

Effects: `knock` (`m.knock`), `freeze` (`p.frozen`), `dizzy` (`p.dizzy`), `fool` (`p.fooled`), `push` (thrown back, still standing). Drawbacks land on the Legend when the power ends, or when the shot is over for `miss`.

In practice, `practice: { power: 1 }` keeps team 0's star meter full.

A boss match carries his id in `m.boss`. `App.legendDraft(rival, { boss, back })` starts one. At full time `FS.Workshop.count(m, m.boss)` counts it for the run of wins (it calls `L.result`, so nothing else should), and `FS.Ladder.after(m)` gives the prizes and the result screen's two buttons. A boss's rules live in `App.cfg` only while his match does: `FS.Ladder.restore()` puts the player's own back.

A career match carries its attempt in `m.career`. `FS.Workshop.count` and `FS.Ladder` leave such a match alone, so it never counts for the run of wins or the ladder. See `docs/legends/career-interface.md`. There are two sets of career rules, Classic and Rookie, each with its own save: `docs/legends/rookie-interface.md`.

## The forge

```js
FS.Forge.ideas(text, by)  // Promise of { list: [three clean powers], from: 'ai' | 'device' }. Never rejects
FS.Forge.look(text)       // Promise of a partial look: only the fields the words mention. Never rejects
FS.Forge.fuse(a, b, by)   // three clean powers made from two, on the device
FS.Forge.URL              // the AI server's address, or '' for on the device only
```

The AI picks words from the lists plus a name, shout, colour and icon. The sentence that explains a power is always `L.describe(w)`, so what a player reads is what the match does.

## Online

Each device sends its Legend once as `{ t: 'legend', c: <share code> }`. The host checks both, and sends both codes as `l` along with the setup, the draft and the start of the match. Each device checks them again. Every design plays as `L.full` gives it, a rookie and an old one alike: the same 446 points at most, whatever the career behind it. The rules are in [wave-4c-multiplayer.md](docs/legends/wave-4c-multiplayer.md).

## Checks

`node tools/legendcheck.js` for the core, `node tools/powercheck.js` for the powers and their fairness, `node tools/forgecheck.js` for typed words, `node tools/legenddraftcheck.js` for the draft and online, `node tools/faircheck.js` for equal budgets, `node tools/peercheck.js` for two whole devices playing each other, `node tools/workshopcheck.js` for the creator, `node tools/laddercheck.js` for the bosses and fusion. Road to Legend has `careercheck.js` (rules), `careersavecheck.js` (saves and two tabs), `growthcheck.js` (levels), `tallycheck.js` (who did what), `collectioncheck.js` and `scoutcheck.js` (album, packs, scouting), `rivalcheck.js` and `rivaltalkcheck.js` (the rival), `careerviewcheck.js` (screens), `careermatchcheck.js` (matches), `chaptercheck.js` (chapters), `rookiegrowthcheck.js`, `rookiecreatorcheck.js`, `rookierostercheck.js`, `rookieslotcheck.js` and `rookiecareercheck.js` (Rookie careers: levels, creator, crews, the two saves, and a whole career) and, for all of it together through the real screens, `roadcheck.js`.
