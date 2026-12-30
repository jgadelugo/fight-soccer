# Comic players prototype | Shared contract

The agreement between the workers of Round 3. The lead owns this file and `js/comic/rig.js`. Need a change? Ask the lead; do not edit them on a worker's branch.

**Isolation, in Round 3.** (Since the setting of Round 4 the drawings live in `js/comic/` and `js/render.js` asks for them itself.) Everything new lives in `proto/comic/`, `tools/comic/` and `docs/art/round-3/`. No file under `js/`, no `index.html`, no `sw.js` is changed. `tools/comic/preview.js` patches `js/render.js` on its way to the browser: every drawing of a player goes through one `figure()` decision, and the old figure stays available as `FS.Render.plain`.

**Style.** Plain scripts, one IIFE a file, `const Comic = (FS.Comic = FS.Comic || {})`, 2 spaces, no build step, no packages. Short comments in plain English that say why. Files must load in Node without a DOM (`Path2D` and canvases only inside functions, made when first used).

## Coordinates

Figure units: feet at the origin, facing +x, y down, about 80 tall in a ready stance. The renderer mirrors, scales, lifts and sorts. **Never mirror inside the figure.** `N` is the limb nearer to the viewer, `F` the far one; the near leg kicks and the near arm punches. Canvas angles: positive is clockwise on screen.

`Rig.KEYS.idle / plant / strike` are Pipoca's three test poses, measured off the approved sheets (`pipoca-shot.png` 5.7 px a unit, soles at y 593, origin x 1946.7 idle and 646.7 plant; `pipoca-contact.png` 8.17 px a unit, sole y 795, origin x 440).

## Files and owners

| File | Owner | Gives |
| --- | --- | --- |
| `rig.js` | lead | `Rig.REF, BUILDS, BASE, KEYS, pose(), lerp(a,b,t), solve(pose, build) → J, sticks()` |
| `art/heads.js`, `art/curls.js` (hair curl by curl), `art/stars.js` (stars' heads drawn by hand), `art/plain.js` (everybody without a drawing of his own), `art/parts.js`, `tools/comic/trace.py` | artwork | heads, hair, faces, hands, boots |
| `art/kit.js`, `art/body.js`, `art/cast.js` | body | palettes, limbs, trunk, shirts, the whole figure, who is who |
| `clips.js`, `director.js`, `tools/comic/posecheck.js` | animation | clips, sampling, reading a match |
| `frames.js`, `tools/comic/bench.js`, `tools/comic/framecheck.js`, `tools/comic/sheet.js` | sprites | cached frames, sheets, measurements |
| `comic.js`, `host.js`, `inspect.html/js`, `preview.js`, `shot.js`, `stage.*` | lead | the switch, the match, the inspector |

Load order: rig, art/kit, art/heads, art/curls, art/stars, art/plain, art/parts, art/body, art/cast, clips, director, frames, comic. A missing file is left out of the page, so each branch runs by itself.

## Interfaces

**Joints** `J = Rig.solve(pose, build)`: points `hip hipN hipF kneeN kneeF ankleN ankleF toeN toeF neck head shN shF elbowN elbowF wristN wristF`; angles in radians `lean nod hair handN handF footN.a footF.a` (`handN` is the way the hand points, from straight down, + forwards: `ctx.rotate(-J.handN)` makes +y point along the forearm); `J.pose` for `face handN handF twist turn`; `J.build`.

**Palette** `Kit.palette(look, kit, gk) → pal`: colour per slot, always hex: `ink skin skinShade skinLight hair hairShade hairLight shave shirt shirtShade trim trimShade shorts shortsShade socks sockShade sockLine white mouth tongue tooth stubble boot bootShade bootLight sole soleShade lace gold glove gloveShade`, and `stripes` (boolean). `kit` is what `FS.Render.kitOf` returns `{c1,c2,shorts,socks,stripes}`. Team and person are read independently. `pal.key` is a short string that differs whenever a colour does. `Kit.far(pal)` is the same one value darker for the far limbs.

**Heads** `Heads.draw(ctx, id, pal, { layer: 'back' | 'front', face: 'set' | 'react', hair: radians, lod })`. Origin is the head's pivot (under the ear), upright, in units. `back` is what goes behind the trunk (a mane). `Heads.LIST[id] = { faces, top, box }`: how far it reaches, for sizes of frames.

**Parts** `Parts.hand(ctx, kind, pal, { lod })`: origin at the wrist, forearm coming from −y, fingers towards +y, kinds `fist open splay`. `Parts.boot(ctx, kind, pal, { lod })`: origin at the ankle, sole flat at y = `REF.ankle` for the reference boot, toe towards +x; `Parts.BOOTS[kind] = { ankle, ball, heel, toe }`.
Shapes are lists `[{ slot, d }]` with `d` SVG path data in units, drawn in order, so an artist can open and change them.

**Cast** `Cast.of(look) → who | null`: `{ id, build, head, boot, colours, size, acts }`. `acts` renames actions, for example `{ idle: 'brace' }`. `null` means nobody drawn yet: the old figure is used. A drafted or custom player without a drawing of his own gets the generic one when `Comic.set.generic` is on.

**Figure** `Body.draw(ctx, J, who, pal, { lod, gk })`: the whole player, no ball, no ground shadow. `lod` 0 = match size (heavier ink, few inner lines), 1 = close up. `Body.box(who) → { x, y, w, h }` in units covers every clip.

**Clips** `Clips.LIST[id] = { id, label, action, loop, secs, frames, marks }` and `Clips.pose(id, u, who) → pose`, `u` 0 to 1. Pure: the same input gives the same pose. Ids for the five actions: `idle brace sprint dribble shoot punch`. Shot marks: `load plant strike follow reset`.

**Director** `Director.read(f) → { clip, u, face } | null` for what the renderer passes to `figure`: `{ look, kit, pose, a, t, seed, gk, ext, angry, big, mane, p?, m? }`. `p` and `m` only in a match (or a replay); without them it still answers from `pose, a, t`. No wall clock, no `Math.random`, reads only. `null`: use the old figure.

**Frames** `Frames.draw(ctx, who, pal, clip, u, o) → boolean`. `false`: nothing drawn, the caller draws live. `Frames.stats()`, `Frames.clear()`, `Frames.LIMIT` bytes (64 MB, 48 on a touch screen). `Frames.warm(list)` prepares the five actions; side clips are made when they first come up. A face named in `o.face` that is the clip's own is the same picture.

**Blending** lives in `comic.js` alone: it remembers what was on the screen a moment ago by the match's time and draws the pose in between live. The Director and the match know nothing of it. `Comic.set.blend` or `?noblend` switches it off.

## Match timing

| Action | Drives the phase |
| --- | --- |
| Idle | `t + seed` |
| Sprint, dribble, jog, wind-up | `a` (`p.anim`), one shared phase: 2π × `Clips.GAIT` (1.35) is a full cycle of two steps, 113 world units, `Clips.STRIDE` (104.8) figure units, with both feet off the ground between the steps |
| Shot | `p.charge / SHOT.time` for load to plant; strike the moment `state` is `kick`; `p.st` for the rest (0.22 s a shot, 0.16 a pass, 0.2 a throw) |
| Punch | `0.36 − p.st`; it can land from 0.09 to 0.24. Impact only when `p.hit` |

## Looking at it

`node tools/comic/shot.js out.png script.js 1200x800@2` runs a script on the stage and takes a picture (`Stage.size, at, ref`; the approved sheets can be put next to or under a drawing). `node tools/comic/preview.js 8951` serves the match and `/inspect`. Give each worker's server its own port. Pictures for yourself go to the scratchpad; only evidence worth keeping goes to `docs/art/round-3/`.
