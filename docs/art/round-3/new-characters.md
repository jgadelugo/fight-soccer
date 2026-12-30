# Making more characters, kits and movements

What to do for the next player, shirt, haircut or action in the comic style, and what the tools do by themselves. Everything here is in the prototype (`proto/comic/`, `tools/comic/`); the shipped game does not use it yet.

The idea behind it: **a character is a skeleton, a few drawings and some numbers. The movements and the team colours belong to nobody in particular.** One clip works on every body, and one body works in every shirt. Sprites are made from the same parts while the game runs, so there are no sheets to redraw.

| You want | You write | You get without more work |
| --- | --- | --- |
| Another team's shirt | nothing: the team in `js/data.js` is enough | every character in it, sprites too |
| A roster or custom player, no star | nothing: his skin, hair, beard and stats are enough | a comic figure (broad, usual or light build) with every clip |
| A new haircut for everybody | one or two curves in `HAIR`, `art/plain.js` | it on every plain player, moving with the head |
| A star with a face and body of his own | a drawing, a skeleton line, a cast entry | every clip, every kit, sprites, sheets |
| A new movement | its landmark poses and one line in `LIST`, `clips.js` | it on every body, with sprites |

Start the preview first and keep it open: `node tools/comic/preview.js`, then `http://localhost:8951/inspect` for one figure and `http://localhost:8951/` for a match. A file is read again whenever the page is reloaded; there is nothing to build.

## A plain player

Add `generic` to the address (`http://localhost:8951/?generic`) and the whole team is drawn from the roster. `Cast.of(look)` in `proto/comic/art/cast.js` picks the build: defenders, keepers and anybody with 92 strength or more are broad; anybody with 93 speed or more, or under 70 strength, is light. Skin comes from `look.skin`, hair from `look.hair` and `look.hc`, the beard from `look.beard` and `look.stache`.

There are seven faces in `FACES` in `art/plain.js`: lanky, boxer, kid, veteran and sharp, and fierce and sunny for women. `faceFor(look)` picks one from the hair and the beard; `look.face`, or a line in `FACE` in `art/cast.js`, overrules it.

## A star

**1. The drawing.** One clean picture of the head, side on or three quarters, facing right, thick dark outline, flat colours with one shade and one light. A second one with the reaction face. Boots only if they are special.

**2. Cut it out and trace it.** In `tools/comic/trace.py`, add an entry to `HEADS`: the picture, a polygon round the head (without neck and shirt), the colours it is made of, and the point under the ear that becomes the origin. Then

```
python tools/comic/trace.py --list     how big each part is, writes nothing
python tools/comic/trace.py            writes the curves into art/heads.js and art/parts.js
```

It needs Pillow, numpy and OpenCV. What comes out is a list of `[slot, curve]`, where the curve is SVG path data and the slot is a name such as `skin`, `hairShade` or `ink`. No picture ends up in the game. **Without a sheet**, write the head by hand in `STARS` in `art/stars.js` instead, as Migueldinho and Caroloca are: layers of `[slot, curve, ink]` for `back`, `face`, `set`, `react` and `over`, in any scale, with `k` and `at` saying where the pivot is. Steps 2 and 3 fall away. Hair that stands up takes a plus in `sway`, hair that hangs takes a minus, or it swings into the body on a run.

Curves that need a hand can be changed in the file or in any SVG editor. The tool writes between its own markers, so running it again undoes hand changes there: bring them back, or put them into the tool.

**3. How the head hangs together.** In `HEADS` in `art/heads.js`: which groups go behind the trunk, which in front, and how much each one swings (`sway`: share, and the point it turns about).

**4. The skeleton.** A line in `BUILDS` in `proto/comic/rig.js` with only what differs from Pipoca: length of thigh, shin, trunk and arms, place of the shoulders, `girth` for the thickness of the limbs, `chest`, `boot`.

**5. The cast.** An entry in `CAST` in `art/cast.js`:

```js
nova: {
  id: 'nova', build: 'nova', head: 'nova', boot: 'chipi', size: 1.02,
  acts: { idle: 'ready' },                  // a clip of his own for an action
  style: { lean: 4, stance: 0.95 },         // how he bends everybody's clips
  colours: { boot: '#3355ff' },             // what the team does not decide; never a name the kit uses
  shape: { sock: 'band', collar: 'round' }, // trunk and limbs, see SHAPE in body.js
},
```

and a line in `Cast.of` that knows him by his roster id or name.

**6. Look at him.** Add him to the list of players at the top of `proto/comic/inspect.js`, to `actors()` in `tools/comic/framecheck.js` (the sheets and the sprite check use that one; put the new number in its `everybody is there`) and to the players and names in `tools/comic/posecheck.js`, then go through every clip in `/inspect`, both ways round, in a light and a dark kit, at match size (the small green picture) as well as close up. `ghosts` lays all the frames of a clip over each other: a planted foot must stay a single foot.

## A haircut

A line in `HAIR` in `art/plain.js`: `under` is drawn behind the skull, `over` in front of it, each a list of `[slot, curve, outline]`. The origin is under the ear and the top of the skull is about 14 units above it. Use only the slots `hair`, `hairShade` and `hairLight`, never a colour, so that it takes whatever colour the player has.

## A movement

In `proto/comic/clips.js` write the landmarks as poses, put them on a line of time and add it to `LIST`:

```js
const headerClip = keyed([[0, CROUCH], [0.3, RISE], [0.5, HEADER], [1, LANDED]]);
add('header', 'Header', 'header', false, 0.5, 12, { contact: 0.5 }, headerClip);
//   id        label     action    loop  secs frames marks       poses
```

A pose says where the hips and the soles are, how the chest leans, and the angles of the arms; the knees and elbows are worked out. The fields are listed in `rig.js`. The near leg kicks and the near arm punches. Never mirror anything: the renderer does.

A run of his own goes in the `SPRINTS` table by the character's id, as Chipi's lunge does. Anything that goes by the ground takes `STRIDE` for its feet, or they slide.

Then say when it is played, in `proto/comic/director.js`: it turns what the match says about a player into a clip and a place in it. It may only read. Use the match's own numbers (`p.st`, `p.anim`, `p.charge`), never a clock, so that pause, replay and slow motion stay right.

`node tools/comic/posecheck.js` then tries it on every build: bones of the right length, no foot under the ground, no jump between frames, a loop that closes.

## Sprites and sheets

There is nothing to do. `Frames` draws each frame once into a small canvas the first time somebody needs it, keeps it, and gives back the memory of the ones not used for longest (64 MB on a computer, 48 on a touch device, 24 with little memory). The name of a frame holds the player, his colours, the clip, the frame, the size and the level of detail, so a new shirt makes new frames and can never show an old one. Before a match, `Frames.warm(list)` prepares what the players on the pitch will need. If a frame is missing, the figure is drawn live, so nobody is ever invisible.

For an artist, another engine or a poster:

```
node tools/comic/sheet.js pipoca all --kit bue --px 6 --out some/folder
```

writes one transparent PNG and a JSON with the place of every frame, its time, the point between the feet, the marks (`plant`, `strike`...) and where feet, hands and head are.

## Before calling it done

```
node tools/comic/posecheck.js     skeleton, clips, reading a match (no browser)
node tools/comic/matchcheck.js    the match is the same to the last number, old art or new
node tools/comic/framecheck.js    sprites equal the live drawing, stay inside their frame, give memory back
node tools/comic/bench.js         what eight of them cost; run it with nothing else going on
node tools/comic/capture.js some/folder   all the pictures for a review
```

None of them says whether it looks good. Put the approved drawing next to the figure at the same size and look.
