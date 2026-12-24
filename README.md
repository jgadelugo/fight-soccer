# Fight Soccer

Arcade street soccer where you can also jump, punch and dive. Land a punch and the game cuts to a fight: the loser sits in the sin bin like a hockey penalty, the winner gets a yellow card.

4-a-side cage football on three streets: a Rio favela court, a Buenos Aires dirt potrero and a Paris night cage.

## Play

**Online:** https://jgadelugo.github.io/fight-soccer/ (works on a phone; see "On a phone" below).

**From this folder:** double-click `index.html`. That is the whole install: no build, no downloads, no internet needed. Use Chrome or Edge.

| Action | Player 1 | Player 2 (2-player mode) | Gamepad |
| --- | --- | --- | --- |
| Move | W A S D (arrows too in 1-player) | Arrow keys | Stick / d-pad |
| Shoot: hold to charge, let go to shoot | J | , | X |
| Aim while charging | W / S | Up / Down | Stick / d-pad up or down |
| Without the ball: slide tackle. Ball in the air: volley or bicycle kick | J | , | X |
| Pass, and your keeper's throw. Without the ball: switch player | K | . | Y |
| **Punch** (starts a fight) | L | / | B |
| **Skill move**. Without the ball: flip jump | Space | Right Shift | A |
| Sprint | Left Shift | Enter | RB / RT |

`P` pauses, `M` mutes, `Q` quits to the menu from the pause screen.

## Practice

**PRACTICE** on the title screen (or `T`) is a match with no clock, no sin bin and no full time, for trying things out. It opens on the practice menu, and the pause button brings that menu back. Your choices and your best target streak are remembered on that device.

| Switch | Choices |
| --- | --- |
| Opponents | CPU easy, normal or hard, dummies that stand still, or nobody |
| Their keeper | In goal, or gone for an empty net |
| Target | A gold strip in their goal. Score through it to build a streak; it moves after every hit |
| Ball | Normal, or it comes back to your feet after every shot |
| Fights | The same four styles as a match |
| Stamina | Normal or endless |
| Speed | Normal or slow motion, fights included |
| Gravity | Earth or moon |
| Heads | Normal or big |

The menu also hands out any power-up, puts the ball back at your feet (**NEW BALL**) and starts a fight on the spot (**FIGHT NOW**). Punching a dummy starts one too. After every shot the top right corner shows its power, whether it was in the green, and its speed.

While you play, on a keyboard: `R` new ball, `F` fight, `1` to `7` power-ups, `T` slow motion. On a phone there are NEW and FIGHT buttons beside the pause button.

## On a phone

The game has touch controls: a thumb stick appears wherever your left thumb lands (push it all the way to sprint), and SHOOT, PASS, PUNCH and SKILL sit under your right thumb. When your team does not have the ball, SHOOT becomes TACKLE and PASS becomes SWITCH.

To aim a shot, hold SHOOT and slide that same thumb up or down, then lift it. The thumb can slide off the button, and the stick keeps moving your player, so you can run one way and shoot the other. Menus are tappable, and in a fight you tap anywhere to hit, or use the big DODGE, BLOCK and PUNCH buttons. Hold the phone sideways.

Open the online link above in Safari or Chrome, then use **Share → Add to Home Screen**: it then opens full screen with its own icon, like an app. It needs an internet connection each time it starts. On one phone it is you against the CPU; to play a friend, see the next section.

The online copy is this repository's `main` branch served by GitHub Pages, so pushing to `main` updates it a minute or two later.

## Play a friend online

Each player uses their own phone or computer.

1. One of you taps **PLAY A FRIEND ONLINE**, then **HOST**. A 4-digit code appears. Keep that screen open.
2. The other taps **PLAY A FRIEND ONLINE**, then **JOIN**, and types the code. (The host can also send a link that joins straight away.)
3. The host picks the street and match length, each of you picks a crew, and the host kicks off.

How it works, and what to expect:

- The host's device runs the match and sends it to the other one about 30 times a second. Whoever joins sends only their controls, so they feel a slight delay. Swap who hosts if that seems unfair.
- The two devices talk directly to each other. The free public [PeerJS](https://peerjs.com) server is used to introduce them and, when a direct link is not possible, to relay. Nothing is stored and there are no accounts. If that server is down, online play is too.
- It works best with both players on Wi-Fi. Some mobile networks block direct links.
- **If the connection has trouble, the match pauses for both of you.** The joiner's device keeps telling the host which picture it last drew. When that is more than about a second old, or either device stops hearing the other, both screens show CONNECTION TROUBLE and the match waits. When the line is back there is a 3-2-1 and play carries on.
- The same happens if either player's game goes to the background (a phone call, switching apps). After 30 seconds of silence the match ends (90 seconds if the other device said it was going to the background). QUIT MATCH on the waiting screen leaves at once.
- A SLOW CONNECTION note under the scoreboard means the joiner's picture is running half a second or more late.
- Either player can pause; it pauses for both.
- Both players need the same version of the game. After an update, both reload the page; otherwise the code is not found.

## Shooting

Hold shoot and a power bar fills over your player in about a second. A marker on the goal shows where the shot is pointed; it can go anywhere between the posts.

| Bar | Shot |
| --- | --- |
| Blue (a short tap) | **Chip.** Slow and high. It drops in behind a keeper who has come off the line, and is an easy catch for one who has not |
| Yellow | A normal shot, harder the fuller the bar |
| Green | **Sweet spot.** The hardest and most accurate shot |
| Red | **Too much.** It always goes high or wide. A completely full bar shoots by itself |

The keeper comes out to meet a player who is close enough to shoot. Corners are the best place to aim, but he gets to some of them. The CPU uses the same bar and overcharges now and then. With the ball in the air and nobody holding it, the same button is still an instant volley or bicycle kick, with no bar.

## Skill moves

Press the skill button while you have the ball. Which move you get depends on the stick:

| Stick | Move | What it does |
| --- | --- | --- |
| Left or right | **Rainbow flick** | The ball goes over your head on a rainbow while you burst forward |
| Up or down | **Roulette** | A spin away to that side |
| Released | **Elastico** | A feint and a burst straight ahead |

Every move is a short burst that a slide tackle cannot stop, and it leaves any defender right next to you dizzy for a moment (an OLÉ). A punch still lands on a player who is showing off. Moves cost a little stamina and need about a second between them. The CPU uses them too.

Without the ball the same button is a flip jump: it hops slide tackles and sets up a bicycle kick.

**Switching player:** when you are defending, the pass button switches you to the team-mate nearest the ball. Press it again straight away to go round the rest of your team.

## Street rules

- **Fights.** A punch that lands starts a fight: up to three quick exchanges. A marker sweeps along a bar and you get one press each time. Green is a hit, the gold star is a big one, and if both land the closer one wins. Each exchange is faster. Gold against a miss is a knockout. The puncher starts slightly ahead.
- **Pick the fights you want** on the setup screen (FIGHTS):
  - *Timing*: any action key, just hit the gold.
  - *Block & Dodge*: your press also picks a move. Block beats punch, dodge beats block, punch beats dodge. PUNCH punches, PASS blocks, SHOOT dodges. CPU fighters have a favourite move.
  - Both come with *easy zones*, which are wider.
  - Online, the host picks. Each player's taps are timed on their own device, so a slow connection does not make you miss.
- **Sin bin.** The loser sits out 15 seconds and his team plays a man down.
- **Cards.** The winner gets a yellow. A second yellow is a red: 25 seconds in the bin for him too.
- **Cage.** Walls are in play. No throw-ins, no corners, no offside.
- **Keepers** cannot be punched or tackled. While yours holds the ball, the other team is kept out of the ring around him and cannot touch the throw until it leaves the ring. Point the stick at a team-mate and press PASS to throw; after 2 seconds he throws it himself. Rebounds and loose balls are still anyone's.
- **Tied at full time?** Golden goal.

## Power-ups

Crates parachute onto the pitch. Run over one to use it.

| | | |
| --- | --- | --- |
| 🔥 | Fuego Shot | Your next shot is a fireball that flattens anyone in the way, keeper included |
| ⚡ | Turbo | 8 seconds of extra speed |
| 💪 | Gigante | 8 seconds huge: you bowl people over and cannot be punched or tackled |
| 🧊 | Freeze | The other team is frozen for 3 seconds |
| 🐔 | Chicken Ball | The ball turns into a chicken that will not sit still |
| 🥅 | Big Goal | The goal you attack grows for 10 seconds |
| 🥊 | Iron Fist | A big head start in your next fight |

## Project layout

```
index.html        page shell, loads the scripts in order
manifest.webmanifest, icons/   name, icon and full-screen setting for "Add to Home Screen"
js/core.js        math helpers, camera projection, keyboard and gamepad input
js/touch.js       phone controls: thumb stick and buttons
js/data.js        crews, streets, power-ups (edit names and colours here)
js/audio.js       synthesised sound effects and music
js/game.js        the match: players, ball, CPU brains, fights, sin bin, cards
js/net.js         online play: connecting, snapshots from the host, controls from the guest
js/vendor/        PeerJS 1.5.5 (MIT), loaded only when you open the online screen
js/venues.js      the three painted backdrops
js/render.js      players, ball, HUD, fight cutscene
js/ui.js          title, setup, pause, full-time screens
js/main.js        screen flow and the game loop
tools/smoke.js    plays CPU-vs-CPU matches with no browser, as a sanity check
tools/keepercheck.js  keeper throws: how often they are stolen, and that you can aim them
tools/shotcheck.js  one shooter against one keeper: how often each kind of shot scores
tools/netcheck.js sends a whole match through the online snapshot code with no browser
tools/practicecheck.js  tries every practice switch with no browser
DESIGN.md         the brainstorm: ideas, what is in, what could come next
```

All art and sound are generated in code. There are no image or audio files.

## Check it still works

```
node tools/smoke.js 6
```

Plays six full CPU matches headless and prints the scores, fights and cards, then thousands of fights on their own to show who wins at each level. It fails if the simulation crashes or produces bad numbers. It does not test drawing or input; for those, open the game.

## Tuning

Most feel lives in a few numbers at the top of `js/game.js`: `BIN_TIME`, `RED_TIME`, `SHOT` (the power bar: fill time, chip, sweet spot) and the `DIFF` table (CPU reactions, tackling, how often it punches, how well it times its hits). The fight is the `DUEL` table just above it: speeds, zone sizes and how far each hit moves the bar. Surface feel per street (`friction`, `bounce`, `grip`) is in `js/data.js`.
