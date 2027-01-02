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

While you play, on a keyboard: `R` new ball, `F` fight, `1` to `9`, `0`, `-` and `=` power-ups, `T` slow motion. On a phone there are NEW and FIGHT buttons beside the pause button.

## On a phone

The game has touch controls: a thumb stick appears wherever your left thumb lands (push it all the way to sprint), and SHOOT, PASS, PUNCH and SKILL sit under your right thumb. When your team does not have the ball, SHOOT becomes TACKLE and PASS becomes SWITCH.

To aim a shot, hold SHOOT and slide that same thumb up or down, then lift it. The thumb can slide off the button, and the stick keeps moving your player, so you can run one way and shoot the other. Menus are tappable, and in a fight you tap anywhere to hit, or use the big DODGE, BLOCK and PUNCH buttons. Hold the phone sideways.

Open the online link above in Safari or Chrome, then use **Share → Add to Home Screen**: it then opens full screen with its own icon, like an app. After it has been open once for about ten seconds it also starts with no internet, against the CPU. With internet it always loads the newest version. On one phone it is you against the CPU; to play a friend, see the next section.

The online copy is this repository's `main` branch served by GitHub Pages, so pushing to `main` updates it a minute or two later.

## Settings

**SETTINGS** on the title screen (or `S`) has **Use the new graphics**, which draws everybody like a comic. It is off until you turn it on, works also during a match, changes nothing but the looks, and stays on this device.

It also turns match recording off and on. It is on at first: matches against the computer, in a career or with two on one device leave goals, shots, fights and cards on this device, the last 100 of them, to help balance the game. There are no names in it. Matches between devices (online, Play Live, the family room) are recorded only when everybody who plays has sharing on.

**Sharing** sends those statistics to the game's maker after each match, so that nobody has to export anything. It is switched on since v40; the address is in `js/shareconfig.js`, and without one nothing is sent and SETTINGS does not mention it.

- Family devices share from the start: whoever plays on the family server, or has opened the game once with `?family` at the end of its address. For everybody else it is off until they turn it on.
- The title screen says so while it is on. **Stop sharing** under SETTINGS ends it at once and drops what was still waiting. Turning recording off ends it too.
- **Sent:** the game's version, the street, rules and difficulty, goals, shots, fights, cards and penalties with their time and place on the pitch, how many played on each side and whether with keys, touch or a pad, and two random numbers, one for the match and one for the visit.
- **Not sent:** names, saves, which buttons were pressed, anything about the person, place or device. Matches recorded before sharing was on are never sent.
- **Matches between devices** are recorded by the one that runs them: the host, or the family server, which hands the statistics to the devices that played and keeps nothing. So after you stop, the others can still send a match you have already played with them.
- **Kept:** each match for 90 days, with the day it came. The server writes down no internet address; Cloudflare, which runs it, sees it while passing the match on. Deleted matches can be brought back from a safety copy for 7 to 30 days more.

How it works: [tools/wave5/share.md](tools/wave5/share.md). Putting it online: [playdata-server/README.md](playdata-server/README.md).

## Saves

Legends, powers, the career and your practice streak are kept by the browser, on that device only. A browser can clear them: Safari may after seven days of use without opening the game, unless the game is on the home screen. So keep a copy.

**SAVES** on the title screen (or `B`) makes one, as a small text file or as a code to paste in a note or a message. The same screen takes a copy back, on the same device or another one. It shows what is in the copy first, replaces only what the copy has, and can undo it. An undo can be undone too. A career that a new one replaced, or that could not be read, is kept there as well.

On an iPhone, the home screen app does not see what you saved in Safari. Make a code in Safari, then paste it in the app.

`js/save.js` is the copy and the screen, `sw.js` the game's own copy for playing with no internet (not on a family server, which must match its players). `node tools/savecheck.js` checks the first.

## Play a friend online

Each player uses their own phone or computer.

1. One of you taps **PLAY A FRIEND ONLINE**, then **HOST**. A 4-digit code appears. Keep that screen open.
2. The other taps **PLAY A FRIEND ONLINE**, then **JOIN**, and types the code. (The host can also send a link that joins straight away.)
3. The host picks the street and match length, each of you picks a crew, and the host kicks off.

**Bring your crews.** To play with the two teams you trained in **Road to Legend**, tap **BRING YOUR CREWS** there, or **PLAY LIVE** in **MY CREW**. Host and join as usual. Each of you says yes before your crew is shown, then you see both side by side. The host picks **As Trained** or **Level Field** and the street. The match starts when both have pressed **READY**, and any change means pressing it again. Afterwards **REMATCH** is one press each. It is a friendly: 90 seconds, penalties if it is level, and nothing is won, lost or stored. Your friend gets your four (levels, training, moves, duos, shirt and captain) and nothing else of your career. Both need the newest game. It is not on the family server's page.

How it works, and what to expect:

- The host's device runs the match and sends it to the other one about 30 times a second. Whoever joins sends only their controls, so they feel a slight delay. Swap who hosts if that seems unfair.
- The two devices talk directly to each other. The free public [PeerJS](https://peerjs.com) server is used to introduce them and, when a direct link is not possible, to relay. Nothing is stored and there are no accounts. If that server is down, online play is too.
- It works best with both players on Wi-Fi. Some mobile networks block direct links.
- **If the connection has trouble, the match pauses for both of you.** The joiner's device keeps telling the host which picture it last drew. When that is more than about a second old, or either device stops hearing the other, both screens show CONNECTION TROUBLE and the match waits. When the line is back there is a 3-2-1 and play carries on.
- The same happens if either player's game goes to the background (a phone call, switching apps). After 30 seconds of silence the match ends (90 seconds if the other device said it was going to the background). QUIT MATCH on the waiting screen leaves at once.
- A SLOW CONNECTION note under the scoreboard means the joiner's picture is running half a second or more late.
- Either player can pause; it pauses for both.
- Both players need the same version of the game. After an update, both reload the page; otherwise the code is not found, or both are told that the versions differ.

## Play as a family (up to 8 people)

One PC runs the match and everyone plays on their own phone or computer, up to three a side. Nobody's phone is the host, so if one drops out the match goes on.

**On the PC:** double-click `play-server.cmd` and leave its window open. It needs [Node.js](https://nodejs.org), and nothing else. Keep the PC awake and, if it is a laptop, plugged in.

**On each phone, on the same Wi-Fi:** open the address the window shows and tap **PLAY TOGETHER**. One person taps **START NEW GAME**, types a name and gets a code of six letters and numbers. The others tap **JOIN GAME** and type it, or open the link that **SHARE LINK** sends. Hold the phone sideways and pick a team. The first person in is the captain, who chooses the street and rules and kicks off.

- **Your player** has your colour and says YOU. You never lose him to a team-mate, and you cannot take theirs.
- **SWITCH** moves you to a free computer player. With three people on a team there is none, so the button says **CALL**: it shows PASS! over your head, and your keeper throws to you when he can.
- **In the sin bin** you take over a free computer player. If there is none, you wait until someone is back.
- **Fights** stop the match for everybody: the two fighters tap, the others watch.
- **If your phone locks or loses the line,** the computer plays for you. Open the page again and you are back in your place.
- **People seven and eight** watch, and can take a place between matches.
- A team with nobody on it is played by the computer.

Close the window to stop. A code is worth nothing once everybody has left the game.

**Family in other homes:** the PC needs a public address, for example with [Tailscale Funnel](https://tailscale.com/kb/1223/funnel): with the server running, `tailscale funnel --https=10000 4747` gives an `https://` address ending in `:10000`. (Without `--https` it uses port 443, which gets in the way if Tailscale already serves something else there; `tailscale serve status` shows what is in use.) Anyone who finds the address can start a game of their own there, but needs your code to get into yours. Stop the funnel when you are done. This has not been tried with this game yet.

**On a rented server** the PC does not need to be on at all. `Dockerfile` and `fly.toml` are for [Fly.io](https://fly.io), where the smallest machine costs about $2 a month if it runs all the time; it sleeps when nobody has a game on. With the `fly` program installed and signed in, and a name of your own in place of `NAME`:

1. `fly apps create NAME`
2. `fly deploy --remote-only --ha=false --app NAME`, run in this folder. Run it again to update the game.
3. The game is at `https://NAME.fly.dev`. On a phone, **Share → Add to Home Screen** gives it an icon.

`fly apps destroy NAME` ends it and its costs. `fly logs --app NAME` shows who joined and any wrong codes. There is no hard limit on spending there, so set a spend alert on the billing page.

How the server and the phones talk is in `server/PROTOCOL.md`.

## Shooting

Hold shoot and a power bar fills over your player in about a second. A marker on the goal shows where the shot is pointed; it can go anywhere between the posts.

| Bar | Shot |
| --- | --- |
| Blue (a short tap) | **Chip.** Slow and high. It drops in behind a keeper who has come off the line, and is an easy catch for one who has not |
| Yellow | A normal shot, harder the fuller the bar |
| Green | **Sweet spot.** The hardest and most accurate shot |
| Red | **Too much.** It always goes high or wide. A completely full bar shoots by itself |

The keeper comes out to meet a player who is close enough to shoot. From out wide he stays on his line instead, and a chip from there hardly ever goes in. Corners are the best place to aim, but he gets to some of them. The CPU uses the same bar and overcharges now and then. With the ball in the air and nobody holding it, the same button is still an instant volley or bicycle kick, with no bar.

## Skill moves

Press the skill button while you have the ball. Which move you get depends on the stick:

| Stick | Move | What it does |
| --- | --- | --- |
| Left or right | **Rainbow flick** | The ball goes over your head on a rainbow while you burst forward |
| Up or down | **Roulette** | A spin away to that side |
| Released | **Elastico** | A feint and a burst straight ahead |

Every move is a short burst that a slide tackle cannot stop, and it leaves any defender right next to you dizzy for a moment (an OLÉ). A punch still lands on a player who is showing off. Moves cost a little stamina and need about a second between them. The CPU uses them too. **Keepers almost never fall for them:** run at a keeper and he takes the ball off your feet, so shoot, chip or pass before you reach him.

Without the ball the same button is a flip jump: it hops slide tackles and sets up a bicycle kick.

**Passing:** you control the team-mate you passed to as soon as the ball is kicked. He goes to meet it and stretches for it by himself, so you can keep the stick where it was; pushing it only bends his run until the ball reaches him. A defender standing in the way still cuts the pass out.

**Switching player:** when you are defending, the pass button switches you to the team-mate nearest the ball. Press it again straight away to go round the rest of your team.

## Star draft

Set **PLAYERS** to **STAR DRAFT** on the setup screen and both teams pick from one pool of 22 stars before kick-off: 15 famous-looking ones, two home-grown superstars, Oscar Alba and Migueldinho, and five from the family: Juancho, Caroloca, Josedelu, Magic Juan and Chipi.

- Player 2 picks first: the joiner online, the CPU when you play alone. Then it snakes: 2, 1, 1, 2, 2, 1, 1, 2.
- A squad is one keeper and any three outfield players: three forwards if you like. Nobody can be picked twice.
- In a family game everyone on the team picks in turn, and **the first outfield player you pick is the one you play as**. You are him again at every kick-off. If you pass to a computer team-mate, you become the one you passed to.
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
| Black Spider | Keeper | $18 | 95 91 82 | Reads shots early | **EIGHT ARMS.** Now and then he grows a giant reach and saves everything near him |
| El Loco | Keeper | $18 | 92 90 95 | Comes further off his line | **SCORPION!.** Now and then he heels a shot away and launches a counter-attack |
| Dibu | Keeper | $18 | 92 90 84 | Special shots never surprise him | **MIND GAMES.** Now and then he dances on his line and the other team runs the wrong way |
| Il Capitano | Defender | $24 | 86 74 88 78 95 | Longer slide tackles | **THE WALL.** Without the ball: a homing tackle that cannot miss, and he keeps the ball |
| Hombre Bala | Defender | $20 | 87 95 78 74 86 | The hardest shot in the draft | **BANANA ROCKET.** A wild shot that starts wide and bends into the corner |
| Tarzán | Defender | $14 | 82 66 76 66 97 | Starts every fight well ahead | **JUNGLE ROAR.** Without the ball: a roar that knocks over everyone near him |
| Oscar Alba | Defender | $28 | 93 78 90 86 90 | Runs all day: sprints three times as long | **OSCARZILLA.** Any time, with or without the ball: he and his hair grow huge for 5 seconds. Anyone he touches goes flying and loses the ball. But his shot is an ordinary one, and when he shrinks back he is dizzy for 2 seconds and drops the ball |
| Juancho | Defender | $28 | 90 85 84 80 97 | Rides slide tackles | **NIGHTMARE.** Any time: terrifies the other keeper, who freezes with fear for 2.5 seconds |
| Caroloca | Defender | $28 | 94 80 85 88 74 | Sprints twice as long | **ENERGY RUSH.** Any time: she speeds up and everybody else, the ball too, goes into slow motion for 3 seconds. Her own shot ends it |
| O Rei | Forward | $36 | 92 95 88 94 82 | Deadly volleys and bicycle kicks | **THE KING'S KICK.** Flicks it up and hits a flaming bicycle kick |
| El Diez | Forward | $34 | 88 92 91 97 82 | Rides slide tackles | **HAND OF GOD.** Punches it in over the keeper. Sometimes the ref sees it: yellow card |
| La Pulga | Forward | $34 | 90 94 95 98 76 | The ball is glued to his feet | **SLALOM.** Glides past everyone for 2.8 seconds. Slide tackles miss him |
| El Bicho | Forward | $30 | 92 95 80 87 88 | Jumps higher, reaches higher balls | **SKY HEADER.** A huge leap and a bullet header |
| Dinho | Forward | $26 | 85 84 89 98 73 | Skill moves recharge fast | **NO-LOOK.** The whole other team runs the wrong way for 2.5 seconds |
| Zizou | Forward | $26 | 87 91 92 94 90 | Bigger green zone on the power bar | **HEADBUTT.** Close to someone: starts a fight he has nearly won, and the ref never sees it |
| Kyky | Forward | $28 | 99 91 79 89 74 | The fastest man on the street | **JET MODE.** 2.5 seconds nobody can catch him |
| A Rainha | Forward | $20 | 85 86 83 90 72 | Her chips fool keepers | **SAMBA STORM.** Everyone near her gets dizzy, for a long time |
| Becks | Forward | $16 | 75 86 97 76 76 | The sharpest passes in the draft | **BEND IT.** Shoots, then you steer the ball up or down in the air |
| Josedelu | Forward | $28 | 82 94 78 80 88 | Deadly volleys and bicycle kicks | **ONE-TIMER.** With the ball, or waiting for it: smashes it first time. Best from a pass, close in and with nobody on him. About one time in seven the ACL tears: 15 seconds out |
| Magic Juan | Forward | $28 | 83 90 90 95 72 | Bigger green zone on the power bar | **HOCUS POCUS.** The match stops and you shoot through his eyes: one tap to aim, one for the power. Both right: nobody can stop it. One right: an ordinary shot. None: over the bar |
| Chipi | Forward | $28 | 93 83 84 93 66 | Skill moves recharge fast | **TRIPLE CHIPI.** Two copies of her run out, each with a ball. The other side cannot tell which is real, and tackling a copy pops it. When she shoots, all three do |
| Migueldinho | Forward | $28 | 90 97 86 92 84 | Lucky 21: one green shot in five catches fire | **TRUENO 21.** A growing lightning ball. It zaps everyone near it and can carry the keeper into the net |

Ratings are in the order SPD SHO PAS SKL STR, or REF DIV THR for keepers.

The famous ones go by nicknames on purpose: no real names, faces or badges. Stars live in `js/stars.js`.

## Legends

Make your own player. Tap **LEGENDS** on the title screen (or press `L`).

1. **Look:** skin, hair, beard, colours and something to wear.
2. **Ratings:** a new Legend is a rookie: 375 points over five ratings, each from 65 to 80, and only one of them 80. The screen says what level 2 brings and how good he can be at level 10. **HELP ME** asks three questions and does the sums for you.
3. **Power:** it costs no points. Pick a move, what it does to people, how big it is and what it costs him, then a name, a shout, an icon and a colour.
4. **Done:** save him, try him in practice, or send him to a friend as a link. You can keep six.

In a match his power works like a star's special: fill the star meter, then press the skill button. Keepers are never knocked about by a power, and a good jump clears a thrown thing.

**Legends only play in their own modes**, so nobody's crew match meets an overpowered one:

- **Legends draft.** Set **PLAYERS** to **LEGENDS DRAFT**. Each team is your Legend and three stars you pick. Against the CPU a made-up rival brings his own. Not in the family room (PLAY TOGETHER). Online, each of you brings the one saved on your device.
- **Road to Legend.** The career, see below. You need no Legend to start it.
- **Boss ladder.** Five made-up bosses, one after another, each with his own power and one twist. Beat one to win something to wear and his power.
- **Practice** from the Legends screens, where the star meter stays full.

**The power forge** lets you type a power in your own words, in English or Spanish ("my grandma's slipper"), and gives you three versions to choose from. It opens when you win 5 in a row against the CPU on normal or hard, or beat a boss. A loss ends the run, and so does quitting while behind. It works on the device with no internet by looking for words it knows, so an unusual idea can come out as something else. An optional small AI server understands more; see `forge-server/README.md`. It is off until you set it up.

**MY POWERS**, in the power step, keeps the ones you won, forged or fused, for any of your Legends. **FUSE TWO POWERS** there mixes two into three new ones, and you keep one.

In Legends Draft, on the boss ladder, online and against a friend, a rookie plays with the full points of any other Legend, so nobody starts behind. The Legends you made before are as you left them.

Legends are saved on that device, in that browser. A link is also a way to keep a copy.

### Road to Legend

A career for one player against the CPU, inside **LEGENDS**. It starts in Rio and goes on to Buenos Aires, Paris, Venezuela, Colombia and Mexico.

**Rookie and Classic.** A new career is a **Rookie** career: everybody in both crews starts at about 75 and grows from there. A career from before is your **Classic** career. It keeps its own save, its players, its ratings and its rules, and nothing in a Rookie career touches it. The **LEGENDS** screen has a door for each.

1. **Pick a home.** There are seven old rivalries, and you can take either side:
   - Barcelona and Madrid
   - Brazil and Argentina
   - Portugal and Spain
   - Mexico and USA
   - Colombia and Venezuela
   - Milan and Turin
   - London and Manchester

   Or make **a home of your own**: name both places and both crews, and pick the kits. You get a captain, a keeper and two stars. No home is stronger than another.
2. **Meet the rival.** Win or lose, you then choose one of three Scout Packs, and sign one of the three players in it. Your rival signs one of the others.
3. **Play on:** a pickup game, a match where only TURBO drops, then the rematch, with the player you passed up on the other side.
4. **Your own captain.** After the rematch you can bring a Legend of your own, make a new one, or stay with the captain you have.
5. **Beat Capt. Salsa** to win Rio. Lose and you can try again at once.
6. **Buenos Aires: No Rules.** Eight events on the hostile end of the street: a crew that hits first, a scout with a player to offer, a match you start with somebody in the sin bin, a cup, two dates with your rival, and Big Moo, who charges. Each has three optional stars. You can replay any of them for the stars you missed.
7. **Paris: Under the Lights.** A pirate TV channel, a metro line and eight stops where winning is not enough. Mix your moves to fill the flair meter and the city stands up for you; do the same thing twice and it yawns. A courier crew that rushes, a rooftop with one spotlight, a night of three shows, a first fused power, and Lady Pigeon, whose flock lands on whoever stays in the shadow. Walk out of it and they turn on her.
8. **Venezuela: Falta Una.** A sticker album with one sticker missing, and a trip to find it, open in both kinds of career once Paris is won. A patio in Caracas, two towns out of three, a rooftop with Saint Selfie, a derby, a river at dusk and La Cascada. Your rival goes to the town you left and uses its trick on you in the derby. Seven matches in one trip, and the town you left opens after the derby. Only the last match has to be won. In a Rookie career it is on the **MAP**, below the Legend Tour.
9. **Colombia: La Vuelta.** Open once Venezuela is won. Bogotá, where the thin air never slows the ball, Medellín and Cartagena. Roll the ball over a pink tejo target and it goes BOOM, with a third of a star meter for you. Chela Mango's crew is back for a tie over two legs, and the second one starts with the score of the first. The last match is against the Accordion King.
10. **Mexico: La Máscara.** Open once Colombia is won. Guadalajara, Puebla, Xochimilco and the wrestling arena. Three hits open the piñata, one match is a tag team, and a stranger with a sock on their head says they have never met you. The last match is against El Axolote, whose crew grows back twice as fast.

The **LEGENDS** screen opens on your career: who you are up against, how far you have come and what is waiting. A finished chapter stays open: **MAP** in the career shows which stars you still miss, and takes you back and forth.

The matches are 90 seconds, with penalties if they are tied.

**Levels.** Everyone who plays gets XP, win or lose: more for a win, and some for what each player did, whether that was goals, passes, saves, steals or fights won. Doing the same thing over and over soon stops counting. There are ten levels, and each one is a choice:

- **Most levels:** train one skill. The card shows the number before and after, and a skill that is full says so.
- **Levels 3 and 7:** a new habit, such as a bigger green zone or a harder shot.
- **Level 5:** an upgrade for the player's special move.
- **Level 10:** mastery.

In a **Rookie** career every level also adds one to every rating, and has a ceiling: 80 at level 1, 90 at level 5, 99 at level 10. The profile shows it. **RETRAIN** there gives a player's choices back, free and as often as you like. Playing a finished match again pays half its XP. Whoever you sign comes in one level behind your four, and the first boss you beat pays a little extra. A captain you bring in is a rookie too, at the level your captain had reached, with a small version of his power. The Legend on your shelf stays as it is.

Two players with the same star can end up with quite different ones. All of it counts only in the career. A player on the bench keeps their XP.

**Powers.** In a **Rookie** career everybody learns more than one special. Open a player and tap **POWERS**. The first one is there from the start, new ones open at levels 3 and 7, and you choose which one to take into the next match. Switching is free, as often as you like, and there is a practice for each. The level-5 upgrade belongs to the first special: it sleeps while another one is on, and is back when you go back. From level 9 there is a personal challenge, with an easier way to do it as well, and whoever has done it by level 10 gets a legendary special. Your own captain learns techniques in the colour of the power you gave them: two at level 3 and two at level 7, and four more once the star they come from is in the album. Their own special starts small and is back at full size once they master it. Goalkeepers use theirs by themselves.

**POWER ALBUM**, inside the album, has five cards for each of the 22 stars: 110 in all. A move you have met shows its name, one you have not is a shadow with a clue, and the first time it works for you the card turns to foil. The cards stay over all your careers. The moves themselves are earned again in each one.

**They have a plan.** In a **Rookie** career your rival watches how you beat them. After Rio, before a match against them, you are told what they saw, what they will do about it and how to get past it, in time to change your crew. The plan is made once: losing, leaving or loading again does not change it. Lose to them twice in a row and they stop planning. Lose twice to Capt. Salsa and you are offered a **coached try**: the same match and the same prize, with an easier Salsa.

**The Legend Tour** opens in a Rookie career once Paris is won: five more matches, against old friends, two new crews and your rival, for a cup and an **emblem** to wear on the shirt. The first four move on even if you lose. The final has to be won. Each stop tells you before kick-off what the first time gives, and that it gives it once. The emblem stays on this device: put it on or take it off in **MY CREW**, in any later Rookie career too.

**MY CREW** is where you swap players before a match, or ask for a suggested crew. Tap a card for the full profile: ratings, special move, career numbers, and how that player joined. After a signing you choose who makes room.

**CHALLENGE A FRIEND**, in **MY CREW**, sends the four you start with as a link or a code. Whoever opens it plays them with a crew of their own career, against the computer, in one 90-second friendly. Afterwards they can send their four back with the score. **As Trained** keeps levels, training, moves and duos. **Level Field** starts everybody as a level 1 rookie, and is the way for a Classic crew to meet a Rookie one. Both crews may have the same stars. A friendly gives nothing and costs nothing, and nobody checks the score that comes with a return challenge. A link shows your crew's name, your captain and the captain's power to anybody who has it, and nothing else of your career.

**Packs** are only ever won by playing. Scout and boss packs come with the story, a Victory Pack with every third win, and a Champion's Pack with every chapter. Training packs give XP instead of a player.

**Scouting.** Tap **SCOUTING** in the album and choose the star you want. They play against you in a match with a small mission: survive Oscarzilla and win, hit three perfect green shots, win a shootout. After three tries a win is enough. Your rival never signs the one you are scouting.

**The bench** holds six. When it is full, you choose who leaves.

**THE ALBUM** shows every star you ever signed, over all your careers. The others are shadows with a clue. Filling it brings rewards. A new career starts a new crew, but the album, your cups and your Legends stay, and nothing takes a star out of it.

**Your rival** stays the same through the whole career, and remembers. A late winner, a thrashing, a brawl, a lost shootout or a long streak all come up again when they talk. They earn levels as you do, train in their own way and sometimes sign a star by themselves. Tap your rival on the career's front page for the record, the goals, the fights, every match and the moments worth remembering.

Between matches they may have a challenge for you, on the same page. Losing one costs nothing.

- **Revenge:** you lost the last one. Win for a Rivalry Pack.
- **A dare:** they lost, so they pick a silly rule. Win for 30 XP each.
- **A player on the line:** choose one of their stars. Win and that star joins you. If you keep losing, it gets easier.

Leaving a match gives you nothing and costs you nothing: you play it again. The career saves itself on this device after every step. If the game is open in two tabs, the older one notices and picks up the newer career instead of saving over it. If the browser can't save, the game says so, and a backup still holds your latest progress. There is one Rookie career and one Classic career. Starting a new Rookie career replaces only the Rookie one, and the last one replaced can be brought back from **SAVES**. A copy of your saves holds both.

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
- **Penalties** are the old American kind. Run at the keeper from far out: 5 seconds to score, rebounds included. Shoot or chip before the keeper reaches you: running at him loses the ball, and he almost never falls for a skill move. The best runs stop well short of him and pick a corner. The keeper always plays automatically. Best of 5, then sudden death. No power-ups, fights or star specials.
- **Instant replay.** After every goal the build-up plays back, then the goal itself in slow motion with a close-up. Any button, or a tap, skips it. The 🎬 switch on the setup screen (key `V`) turns replays off. Practice has none.

## Power-ups

Crates parachute onto the pitch. Run over one to use it.

Seven of the twelve drop unless you choose: the first seven in the table. On the setup screen, under the street picture, tap a power-up to switch it off or on (keys `1` to `9`, then `0`, `-` and `=`). Switch them all off for a match with no crates. Online, the host chooses and the joiner sees the choice. The choice is remembered on that device.

| | | |
| --- | --- | --- |
| 🔥 | Fuego Shot | For 8 seconds, a shot from close to the goal is a fireball. Somebody in the way goes flying but puts it out, and the keeper beats away about half of those he reaches. Get knocked over and you lose it |
| ⚡ | Turbo | 8 seconds of extra speed |
| 🥅 | Big Goal | The goal you attack grows for 10 seconds |
| 🛡️ | Bubble Shield | For 15 seconds, the next tackle, punch, fireball or banana pops the bubble instead of hitting you |
| 🏖️ | Beach Ball | For 8 seconds the ball is huge, slow and floaty, for both teams. Shots wobble and keepers can hardly hold it. A fireball or a star's special move bursts it |
| 🍌 | Banana Trail | You drop three peels as you run. The other team slips on them; jump over or go around. Keepers never slip |
| 🦮 | Kenta | An English Labrador runs after the ball, takes it off an opponent or picks it up loose, and brings it back to you. He leaves keepers with the ball alone, and a skill move holds him off for a moment. There is only one Kenta: if the other team calls him while he has the ball, he takes it to them |
| 💪 | Gigante | Off unless you turn it on. 8 seconds huge: you bowl people over and cannot be punched or tackled |
| 🧊 | Freeze | Off unless you turn it on. The other team is frozen for 3 seconds |
| 🐔 | Chicken Ball | Off unless you turn it on. The ball turns into a chicken that will not sit still |
| 🥊 | Iron Fist | Off unless you turn it on. A big head start in your next fight |
| 🐈 | Chocochita | Off unless you turn it on. No crate: a grey tabby kitten with white paws, asleep on the pitch. Step on her and she coughs up a hairball: you are dizzy for a moment and the ball goes to the other team, wherever it was. Go around her or jump over. Keepers never wake her, computer players mostly go around her (your team-mates always try to), and she sleeps through a shot on its way or a star's special |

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
js/workshophome.js  Legends: the Road to Legend panel on top of them
js/forge.js, js/words.js  Legends: typed words into powers, fusing, and words we do not show
js/rivals.js      Legends: the CPU's six rivals in the Legends draft
js/ladder.js      Legends: the boss ladder and the fusion screen
js/career.js      Road to Legend: the career's rules
js/careerorigins.js, js/careersave.js, js/careerfeud.js
                  Road to Legend: who is who, the save, and you against your rival
js/careermatch.js Road to Legend: sets up a career match, with the levels in, and reads the result
js/careergrowth.js Road to Legend: XP, the ten levels and what each one offers
js/careerrules.js, js/careerrookie.js
                  Road to Legend: the numbers of a Rookie career, and everybody as a rookie
js/movelist.js, js/movetext.js
                  Road to Legend: the specials a player can switch to, and every word about them
js/moves.js, js/moves/, js/movetrack.js
                  Road to Legend: what a switched special does in a match, how it looks, and what it was worth
js/careermoves.js, js/careerpowers.js, js/poweralbum.js
                  Road to Legend: which specials a career has earned, the challenges, and the Power Album
js/rivaltrack.js, js/rivalplan.js, js/careertactic.js, js/careertacticview.js
                  Road to Legend: how you beat your rival, what they do about it, the save of it, and the screen that tells you
js/careeremblem.js  Road to Legend: the emblems a crew can wear
js/chapters/tour*.js  Road to Legend: the Legend Tour
js/powerview.js, js/poweralbumview.js, js/powerart.js
                  Road to Legend: the POWERS page, the Power Album, and the pictures on the cards
js/careerscout.js  Road to Legend: what is in each pack, and a scouting mission for every star
js/collection.js   Road to Legend: the album, which only ever grows
js/careerrival.js  Road to Legend: what the rival remembers, says and wants
js/tally.js       Road to Legend: who did what in a career match
js/careerview.js  Road to Legend: the career's screens
js/careerreport.js  Road to Legend: what a chapter's match did for the career
js/careerhistory.js, js/careerstory.js, js/careerkeepsake.js, js/careerpassport.js
                  Road to Legend: what a career remembers, in words and pictures, and the Passport
js/careershow.js   Road to Legend: what a match or a training changed, and which of it is the highlight
js/careerrank.js, js/careerhighlight.js
                  Road to Legend: the six card frames, and the highlight at full time
js/persona.js, js/personaart.js, js/personafx.js, js/personapick.js
                  Road to Legend: what everybody says and how they celebrate, and the screen to choose it for your captain
js/careertitles.js, js/titlebook.js, js/careertitleview.js
                  Road to Legend: the nicknames, the ones earned on this device, and their screen
js/crewcareer.js, js/crewcode.js, js/crewmatch.js, js/crewart.js, js/crewview.js, js/crew.js
                  Road to Legend: Challenge a Friend: your four out of the save, into a link and back, the friendly, and its screens
js/liveagree.js, js/livematch.js, js/liveview.js, js/live.js
                  Road to Legend: Play Live: two crews on two devices: what they agree on, the match, the screens, and the way in and out
js/road.js        Road to Legend: joins those three to the rest of the game
js/chapters/       Road to Legend: Rio, the eight events each of Buenos Aires, Paris and Venezuela, and the eight matches each of Colombia and Mexico (trip-rules.js and trip-courts.js: their rules and courts)
forge-server/     Legends: the optional AI server for typed powers
js/magicview.js   star draft: Magic Juan's shot through his own eyes
js/net.js         online play: connecting, snapshots from the host, controls from the guest
js/room.js        family room: the phone's line to the server
js/lobby.js       family room: name and code form, lobby, pause and result screens
js/vendor/        PeerJS 1.5.5 (MIT), loaded only when you open the online screen
js/venues.js      the three painted backdrops, and the door for a chapter's own courts
js/render.js      players, ball, HUD, fight cutscene
js/graphics.js    the setting for the new player graphics, off by default; js/comic/ is their drawing (docs/art/round-4/README.md)
js/ending.js      the half-time break, and tied matches: extra time and the shootout
js/replay.js      instant replay: records the last few seconds, plays a goal back
js/ui.js          title, setup, pause, full-time screens
js/main.js        screen flow and the game loop
server/           the family server: `server.js` starts it, `rooms.js` starts and finds games, `room.js` is one game's lobby and match
play-server.cmd   double-click to start the family server
tools/smoke.js    plays CPU-vs-CPU matches with no browser, as a sanity check
tools/keepercheck.js  keeper throws: how often they are stolen, and that you can aim them
tools/runcheck.js  a runner against a keeper: skill moves, chips from beside the goal, penalties, and that the CPU cannot hop with the ball
tools/passcheck.js  whether passes reach the team-mate, whatever your thumb is doing
tools/shotcheck.js  one shooter against one keeper: how often each kind of shot scores
tools/netcheck.js sends a whole match through the online snapshot code with no browser
tools/practicecheck.js  tries every practice switch with no browser
tools/replaycheck.js  the power-up choice and the replay after a goal, with no browser
tools/starcheck.js  CPU matches between random star squads: how often each star wins
tools/specialcheck.js  Oscar Alba's and Migueldinho's special moves, with no browser
tools/draftcheck.js    the draft rules, playing as your pick, the fireball, with no browser
tools/itemcheck.js     the shield, the beach ball, the banana trail, Kenta, which power-ups drop, with no browser
tools/pitchcheck.js    the bigger pitch for more people, with no browser
tools/familycheck.js   the five family stars' special moves, with no browser
tools/endcheck.js  half time, and how a tied match ends, with no browser
tools/legendcheck.js  whatever comes in from outside, only an allowed Legend comes out
tools/powercheck.js  every power in a match, and how often each kind wins
tools/legenddraftcheck.js  the Legends draft, offline and online
tools/forgecheck.js  typed words into powers (phrases in tools/forgephrases.js), and the AI server's rules
tools/workshopcheck.js  the creator's sums, links and the run of wins
tools/laddercheck.js  the boss ladder and fusion, and how often each boss is beaten
tools/careercheck.js  Road to Legend: the rules, the pack's odds, saves and damaged saves
tools/careerviewcheck.js  Road to Legend: every screen by tap and by keys, with no browser
tools/careermatchcheck.js  Road to Legend: all five matches, what a level does, and that nothing leaks out
tools/growthcheck.js  Road to Legend: levels, training, full skills, habits and upgrades
tools/movecheck.js, tools/powersavecheck.js, tools/powerviewcheck.js
                  Road to Legend: the rules of the specials, their save and album, and their screens
tools/movematchcheck.js  Road to Legend: every switched special in a match, what beats it, and that the CPU uses it (1/8, 2/8 and so on for a part)
tools/movebalance.js  Road to Legend: what each special is worth against the player's own
tools/powers-preview.js  Road to Legend: made-up careers to try the specials in, away from your own saves
tools/tacticcheck.js, tools/tacticroadcheck.js
                  Road to Legend: what your rival learns and does about it, and the same through the real screens and saves
tools/tourcheck.js, tools/tourviewcheck.js, tools/tourroadcheck.js
                  Road to Legend: the Legend Tour, its screens, and its prizes in a real career
tools/citycheck.js  Road to Legend: what a Rookie career changes in the three cities, and that Classic is as it was
tools/tacticbalance.js, tools/citybalance.js, tools/pacing.js
                  Road to Legend: what a plan costs, how hard each match is, and how fast a career gets to level 10
tools/w3kit.js, tools/w3careers.js
                  Road to Legend: whole careers played by the computer, and the made-up ones the checks and the preview use
tools/verify.js   every check there is, in one go; the ones that measure real time run alone
tools/wave4-playtest.js  v39: one page of scenes to try, with made-up careers and a friend's device next to it, and Play Live
tools/w4d-upgradecheck.js, tools/w4d-gameplaystarcheck.js
                  updating from old versions, also when the line drops; the counted stars of Venezuela, on the pitch and in the career
tools/balance.js  checks the balance in about a minute; `report` measures everything again (docs/legends/wave-4a-balance.md)
tools/w4kit.js, tools/w4powers.js, tools/w4engine.js, tools/w4campaign.js
                  the parts of it: the bench, the powers, the engine, the career. Each has a check of its own
tools/wave4a-preview.js  a place to try what the balance report leaves open, away from your own saves
tools/wave3a-preview.js  Road to Legend: a place to try the plans, the cities and the Tour, away from your own saves
tools/careershowcheck.js, tools/personacheck.js, tools/cardcheck.js
                  Road to Legend: the highlight and backups, the characters, the card frames
tools/titlecheck.js, tools/titleviewcheck.js
                  Road to Legend: the nicknames and their screen
tools/w3bfixture.js, tools/w3bshot.js
                  Road to Legend: careers one step before something worth showing, and pictures of any screen
tools/wave3b-preview.js  Road to Legend: a place to try the characters, cards and nicknames, away from your own saves
tools/crewcheck.js, tools/crewcodecheck.js, tools/crewmatchcheck.js, tools/crewviewcheck.js
                  Road to Legend: Challenge a Friend from one device to the other and back, the codes, the friendly, the screens
tools/crewbalance.js  Road to Legend: how often a trained crew beats a new one in a friendly
tools/crew-preview.js  Road to Legend: two made-up cousins on one computer, away from your own saves
tools/liveagreecheck.js, tools/livematchcheck.js, tools/liveviewcheck.js, tools/livecheck.js
                  Road to Legend: Play Live: the agreement, the same match on both devices, the screens, and all of it from end to end
tools/live-browsercheck.js  Road to Legend: Play Live in two real browsers with a save each. SHOTS=folder keeps pictures
tools/live-preview.js  Road to Legend: Play Live on this computer, or on two phones in the house (--house), with made-up careers
tools/scoutcheck.js   Road to Legend: packs, and all 22 missions played by the CPU
tools/collectioncheck.js  Road to Legend: the album, packs, a full bench, over many careers
tools/rivaltalkcheck.js  Road to Legend: what the rival says, how they grow and what they dare
tools/rivalcheck.js   Road to Legend: the rival over reloads, chapters, two tabs and damaged saves
tools/tallycheck.js   Road to Legend: who did what, and that repeating it does not pay
tools/chem*check.js  Road to Legend: bonds and duos: the rules, the match, the screens. tools/chembalance.js is what they are worth
tools/careersavecheck.js  Road to Legend: old careers, two tabs and a browser that cannot save
tools/compat-*.js  Saves that last: old saves, damage, no room, undo, two tabs, nothing earned twice. compat-verify.js runs them all
tools/compatkit.js, tools/compatmake.js, tools/compatsaves.json  made-up saves of ten old versions, made by those versions
tools/compat-preview.js  Saves that last: a place to try it, away from your own saves
docs/legends/wave-4b-compatibility.md  what keeps a save safe, and the rules for changing one
docs/legends/wave-4-release.md  Wave 4 put together: what was checked, what is open, and how to try it
tools/roadcheck.js  Road to Legend from end to end: eight whole careers with a reload after every step
LEGENDS.md        how the parts of Legends fit together
tools/legend21check.js  Road to Legend from the Legends menu through Buenos Aires and back: prizes, record, old saves
tools/buenosaires-*.js  Road to Legend: Buenos Aires, its checks and a preview of its own
tools/paris-*.js  Road to Legend: Paris, the same
tools/tripcheck.js    Road to Legend: Colombia and Mexico, their rules, the two legs, and whole careers through both
tools/venezuela-*.js  Road to Legend: Venezuela, the same. venezuela-joincheck.js: old saves, no internet and the family server, on the real page. venezuela-verify.js: every check of the game
docs/legends/career-interface.md  how the parts of Road to Legend fit together
docs/legends/bring-your-crew.md, docs/legends/crew-interface.md  Challenge a Friend, and what is in a code
docs/legends/chemistry.md         team chemistry and signature duos
docs/legends/wave-4c-multiplayer.md, docs/legends/play-live-interface.md  what is fair among friends, and what Play Live was built on
docs/legends/play-live.md         Play Live: its rules, its messages, how it was checked and how to try it
docs/legends/career-passport.md   the Career Passport and what a career remembers
tools/passportcheck.js  Road to Legend: the career's memory: old saves, repeats, two tabs, damage, years of matches
tools/passportroadcheck.js  Road to Legend: in and out of the Passport through the whole game
tools/passportviewcheck.js, tools/legacyviewcheck.js  Road to Legend: the Passport, the profiles and the rivalry's past, with no browser
tools/seatcheck.js  several people a team: who controls whom, bins, fights, shootouts, snapshots
tools/roomcheck.js  the family server with real connections, bad data and strangers (about 90 seconds)
tools/peercheck.js  two whole devices playing each other: every draft, rematches, other versions, made-up messages, lost lines, with no internet
tools/peermovecheck.js  switched specials and duos on the other player's screen (about a minute)
tools/faircheck.js  the same budget for a new Legend and an old one, and nothing gets past it
tools/roomfaircheck.js  the family room: who may do what, and that every phone sees the server's match
tools/friendlycheck.js  a game among friends wins nothing: every write to a save is watched
tools/peerkit.js, tools/fairfixture.js  two devices in one program, and made-up Legends, for these checks
tools/peer-preview.js  two friends online on one computer, away from your own saves and the internet
tools/lagcheck.js  the family room on a slow line: your own player answers at once and ends up where the server has him
tools/graphicscheck.js  the new player graphics in a real browser: on, off, during a match, no internet, a phone's size and memory
tools/stillscheck.js  the stadium and every other kept picture after the phone has thrown it away behind another app, in a real browser
tools/graphicsfaultcheck.js  what can go wrong with them: names, missing files, the worker, an older Safari, quick presses, memory, special shots, your own Legend's looks, the maker's small pictures, a match that is left
tools/comic/      the new player graphics: preview.js to try them, posecheck.js, framecheck.js and matchcheck.js to check them
DESIGN.md         the brainstorm: ideas, what is in, what could come next
```

All art and sound are generated in code. There are no image or audio files.

## Check it still works

```
node tools/smoke.js 6
```

Plays six full CPU matches headless and prints the scores, fights and cards, then thousands of fights on their own to show who wins at each level. It fails if the simulation crashes or produces bad numbers. It does not test drawing or input; for those, open the game.

## Tuning

Most feel lives in a few numbers at the top of `js/game.js`: `BIN_TIME`, `RED_TIME`, `SHOT` (the power bar: fill time, chip, sweet spot), `PASS` (how far a team-mate stretches for a pass, and how much the stick bends his run) and the `DIFF` table (CPU reactions, tackling, how often it punches, how well it times its hits). The fight is the `DUEL` table just above it: speeds, zone sizes and how far each hit moves the bar. Surface feel per street (`friction`, `bounce`, `grip`) is in `js/data.js`.

The size of the pitch is `FS.PITCH` at the top of `js/core.js` (1250 by 568; it started at 1100 by 500). The pitch always fills the same part of the screen, so a bigger one draws the players a little smaller. Keep the goal in the middle of the goal line, and bump `VERSION` in `js/net.js` when you change it, so two online players never have different pitches.
