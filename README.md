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

## Star draft

Set **PLAYERS** to **STAR DRAFT** on the setup screen and both teams pick from one pool of 17 stars before kick-off: 15 famous-looking ones and two home-grown superstars, Oscar Alba and Migueldinho.

- Player 2 picks first: the joiner online, the CPU when you play alone. Then it snakes: 2, 1, 1, 2, 2, 1, 1, 2.
- A squad is one keeper, one defender and two forwards. Nobody can be picked twice.
- You have 15 seconds a pick, then one is made for you. The **?** card gives you a surprise.
- A rematch drafts again.

Every star is always good at one thing and has one special move. Passes, skill moves, steals, saves, goals and won fights fill your team's **star meter**, under the scoreboard. When it is full, the skill button fires the special of the player you are controlling (on a phone the button turns gold and says STAR!). If he cannot use it right now, you get a normal skill move and keep the meter. Keepers use theirs by themselves. Expect about three specials a team in a 2:30 match.

Score with a special and the sky fills with fireworks.

### Cash draft

The same draft with money, so nobody can put all the best players on one team. Tap **CASH DRAFT** on the title screen to play the computer, or set **PLAYERS** to **CASH DRAFT** for any mode, online too.

- Each team has $100, and every star has a price.
- A star goes grey when buying him would not leave enough for the rest of your team, even if the other side takes the cheapest players first. So you can never get stuck.
- Money you do not spend is worth nothing.

Each star also has ratings out of 99, and they really change how he plays:

- **SPD** running speed. **SHO** shot power and accuracy. **PAS** pass speed. **SKL** how soon the next skill move is ready. **STR** riding tackles, and a head start in fights.
- Keepers have **REF** (how fast they react), **DIV** (how far they dive) and **THR** (throws).

| Star | Position | Price | Ratings | Always | Special move |
| --- | --- | --- | --- | --- | --- |
| Black Spider | Keeper | $24 | 96 93 82 | Reads shots early | **EIGHT ARMS.** Now and then he grows a giant reach and saves everything near him |
| El Loco | Keeper | $18 | 91 89 95 | Comes further off his line | **SCORPION!.** Now and then he heels a shot away and launches a counter-attack |
| Dibu | Keeper | $16 | 87 86 84 | Special shots never surprise him | **MIND GAMES.** Now and then he dances on his line and the other team runs the wrong way |
| Il Capitano | Defender | $24 | 86 74 88 78 95 | Longer slide tackles | **THE WALL.** Without the ball: a homing tackle that cannot miss, and he keeps the ball |
| Hombre Bala | Defender | $20 | 87 95 78 74 86 | The hardest shot in the draft | **BANANA ROCKET.** A wild shot that starts wide and bends into the corner |
| Tarzán | Defender | $14 | 82 66 76 66 97 | Starts every fight well ahead | **JUNGLE ROAR.** Without the ball: a roar that knocks over everyone near him |
| Oscar Alba | Defender | $28 | 93 78 90 86 90 | Runs all day: sprints three times as long | **OSCARZILLA.** Any time, with or without the ball: he and his hair grow huge for 6 seconds. Anyone he touches goes flying and loses the ball |
| O Rei | Forward | $36 | 92 95 88 94 82 | Deadly volleys and bicycle kicks | **THE KING'S KICK.** Flicks it up and hits a flaming bicycle kick |
| El Diez | Forward | $34 | 88 92 91 97 82 | Rides slide tackles | **HAND OF GOD.** Punches it in over the keeper. Sometimes the ref sees it: yellow card |
| La Pulga | Forward | $34 | 90 94 95 98 76 | The ball is glued to his feet | **SLALOM.** Glides past everyone for 2.8 seconds. Slide tackles miss him |
| El Bicho | Forward | $30 | 92 95 80 87 88 | Jumps higher, reaches higher balls | **SKY HEADER.** A huge leap and a bullet header |
| Dinho | Forward | $26 | 85 84 89 98 73 | Skill moves recharge fast | **NO-LOOK.** The whole other team runs the wrong way for 2.5 seconds |
| Zizou | Forward | $26 | 87 91 92 94 90 | Bigger green zone on the power bar | **HEADBUTT.** Close to someone: starts a fight he has nearly won, and the ref never sees it |
| Kyky | Forward | $28 | 99 91 79 89 74 | The fastest man on the street | **JET MODE.** 2.5 seconds nobody can catch him |
| A Rainha | Forward | $20 | 85 86 83 90 72 | Her chips fool keepers | **SAMBA STORM.** Everyone near her gets dizzy, for a long time |
| Becks | Forward | $16 | 75 86 97 76 76 | The sharpest passes in the draft | **BEND IT.** Shoots, then you steer the ball up or down in the air |

| Migueldinho | Forward | $34 | 90 97 86 92 84 | Lucky 21: one green shot in five catches fire | **TRUENO 21.** A growing lightning ball. It zaps everyone near it and can carry the keeper into the net |

Ratings are in the order SPD SHO PAS SKL STR, or REF DIV THR for keepers.

The famous ones go by nicknames on purpose: no real names, faces or badges. Stars live in `js/stars.js`.

## Legends

Make your own player. Tap **LEGENDS** on the title screen (or press `L`).

1. **Look:** skin, hair, beard, colours and something to wear.
2. **Ratings:** one budget to share out. A stronger power leaves fewer points for ratings. **HELP ME** asks three questions and does the sums for you.
3. **Power:** pick a move, what it does to people, how big it is and what it costs him, then a name, a shout, an icon and a colour.
4. **Done:** save him, try him in practice, or send him to a friend as a link. You can keep six.

In a match his power works like a star's special: fill the star meter, then press the skill button. Keepers are never knocked about by a power, and a good jump clears a thrown thing.

**Legends only play in their own modes**, so nobody's crew match meets an overpowered one:

- **Legends draft.** Set **PLAYERS** to **LEGENDS DRAFT**. Each team is your Legend and three stars you pick. Against the CPU a made-up rival brings his own. Online, each of you brings the one saved on your device.
- **Boss ladder.** Five made-up bosses, one after another, each with his own power and one twist. Beat one to win something to wear and his power.
- **Practice** from the Legends screens, where the star meter stays full.

**The power forge** lets you type a power in your own words, in English or Spanish ("my grandma's slipper"), and gives you three versions to choose from. It opens when you win 5 in a row against the CPU on normal or hard, or beat a boss. A loss ends the run, and so does quitting while behind. It works on the device with no internet by looking for words it knows, so an unusual idea can come out as something else. An optional small AI server understands more; see `forge-server/README.md`. It is off until you set it up.

**MY POWERS**, in the power step, keeps the ones you won, forged or fused, for any of your Legends. **FUSE TWO POWERS** there mixes two into three new ones, and you keep one.

Legends are saved on that device, in that browser. A link is also a way to keep a copy.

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
- **Half time.** At the middle of the match there is a short break with the score and the first half in numbers. Any button skips it. Everyone gets their breath back, crates on the pitch are cleared, and the team that did not kick off the match kicks off the second half. The score, the cards, sin-bin time still to serve and the star meters carry over. Practice has no half time.
- **Which goal you shoot at.** Everyone shoots at the right goal unless they choose otherwise on the setup screen (YOU SHOOT AT): *right goal*, *left goal*, or *right, swap at half time*. It is each screen's own choice, so online both players can shoot right: the joiner's screen shows the pitch mirrored, and their stick is mirrored with it. Two players on one keyboard share a screen, so there the row says which goal Player 1 shoots at.
- **Tied at full time?** You choose on the setup screen (IF TIED):
  - *Extra time, penalties*: extra time lasts 40% of the match, in two halves with a short half-time. Every goal counts and it is always played to the end. Still tied, it goes to penalties.
  - *Straight to penalties*, *Golden goal* (next goal wins) or *It is a draw*.
- **Penalties** are the old American kind. Run at the keeper from far out: 5 seconds to score, rebounds included. Shoot, chip, or beat the keeper with a skill move, because running straight at the keeper loses the ball. The keeper always plays automatically. Best of 5, then sudden death. No power-ups, fights or star specials.
- **Instant replay.** After every goal the build-up plays back, then the goal itself in slow motion with a close-up. Any button, or a tap, skips it. The 🎬 switch on the setup screen (key `8`) turns replays off. Practice has none.

## Power-ups

Crates parachute onto the pitch. Run over one to use it.

You choose which ones drop. On the setup screen, under the street picture, tap a power-up to switch it off or back on (keys `1` to `7`). Switch them all off for a match with no crates. Online, the host chooses and the joiner sees the choice. The choice is remembered on that device.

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
js/stars.js       star draft: the stars, their specials and the star meter
js/draft.js       star draft: the picking screen and its rules
js/starfx.js      star draft: meters, glow and goal fireworks
js/legends.js     Legends: the lists a power is made from, the budget, checking, links, saving
js/powers.js      Legends: what each power does in a match, and when the CPU uses it
js/workshop.js    Legends: the creator and its screens
js/forge.js, js/words.js  Legends: typed words into powers, fusing, and words we do not show
js/rivals.js      Legends: the CPU's six rivals in the Legends draft
js/ladder.js      Legends: the boss ladder and the fusion screen
forge-server/     Legends: the optional AI server for typed powers
js/net.js         online play: connecting, snapshots from the host, controls from the guest
js/vendor/        PeerJS 1.5.5 (MIT), loaded only when you open the online screen
js/venues.js      the three painted backdrops
js/render.js      players, ball, HUD, fight cutscene
js/ending.js      the half-time break, and tied matches: extra time and the shootout
js/replay.js      instant replay: records the last few seconds, plays a goal back
js/ui.js          title, setup, pause, full-time screens
js/main.js        screen flow and the game loop
tools/smoke.js    plays CPU-vs-CPU matches with no browser, as a sanity check
tools/keepercheck.js  keeper throws: how often they are stolen, and that you can aim them
tools/shotcheck.js  one shooter against one keeper: how often each kind of shot scores
tools/netcheck.js sends a whole match through the online snapshot code with no browser
tools/practicecheck.js  tries every practice switch with no browser
tools/replaycheck.js  the power-up choice and the replay after a goal, with no browser
tools/starcheck.js  CPU matches between random star squads: how often each star wins
tools/specialcheck.js  Oscar Alba's and Migueldinho's special moves, with no browser
tools/endcheck.js  half time, and how a tied match ends, with no browser
tools/legendcheck.js  whatever comes in from outside, only an allowed Legend comes out
tools/powercheck.js  every power in a match, and how often each kind wins
tools/legenddraftcheck.js  the Legends draft, offline and online
tools/forgecheck.js  typed words into powers (phrases in tools/forgephrases.js), and the AI server's rules
tools/workshopcheck.js  the creator's sums, links and the run of wins
tools/laddercheck.js  the boss ladder and fusion, and how often each boss is beaten
LEGENDS.md        how the parts of Legends fit together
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

The size of the pitch is `FS.PITCH` at the top of `js/core.js` (1250 by 568; it started at 1100 by 500). The pitch always fills the same part of the screen, so a bigger one draws the players a little smaller. Keep the goal in the middle of the goal line, and bump `VERSION` in `js/net.js` when you change it, so two online players never have different pitches.
