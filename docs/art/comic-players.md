# Fight Soccer | Comic-book players

**Design proposal · 30 December 2026**

[Start the visual review](start-comic-design.md) · [Game design](../../DESIGN.md) · [Current match on a phone](../../screenshots/online-phone-match.jpg)

**The test is a moment at midfield.** Pipoca drops a shoulder. Chipi closes in. Oscar plants his boots behind them. With the names hidden, can you tell who is about to shoot, who can catch him and who you would rather run around? That should work on a phone before anyone sees a close-up.

Choose a drawing style first. Then draw a reusable set of body parts, pose them with a shared skeleton and generate 2D frames locally. The artist decides where the weight goes and what makes a player memorable. The computer repeats the movement across kits, faces and body types.

**Decision today** — Explore comic artwork. The exact proportions, line work, tools for final art and implementation remain open. Only round 1 is in the [starter prompt](start-comic-design.md).

## How to coordinate the work

The lead session acts as **orchestrator**. Use parallel subagents for independent work within the current round. Keep a small revision with one person. Before splitting the work, the lead shares the same references, constraints, deliverables and stopping point with everyone. Give each output one owner. A specialist can coordinate a larger group later if several independent tasks need the same art or engineering decisions. The lead still resolves disagreements and presents one review to the owner.

| Round | Work that can run in parallel | What the lead checks before moving on |
| --- | --- | --- |
| **1 · Visual choice** | Assign A, B and C to separate design subagents. Each returns its lineup, silhouettes and Rio scene, plus a strength and a risk. | Compare the same players at the same scale against the phone screenshot. Correct inconsistent poses, kits or camera framing. Present all three together and wait for the owner's choice. |
| **2 · Pose study** | Once the owner picks a look, share the chosen board and any requested changes. One artist studies Pipoca's kick while another checks Oscar and Chipi in swapped kits. | Check proportions, the planted foot, the mirrored strike and identity across kits. Show the drawings and wait for explicit permission to build. |
| **3 · Playable trial** | After approval, split the prototype into character parts, skeleton and clips, and sprite generation and caching. Each subagent tests its own work. | The lead owns the preview, the connection to the match renderer and the comparison with the original. Integrate Pipoca's three test poses first. Verify them before expanding to all five actions and three players. Stop for a playtest before wider rollout. |

**During design**, keep the handoff in the conversation. No repository edits or production assets. If only the lead can generate images, have subagents prepare distinct briefs and review the results while the lead makes the pictures. If fewer agents are available, finish the same comparisons in batches.

**During the approved build**, the lead checks current main, branches, worktrees and open PRs, then agrees on the part names, joints, pivots, clip timing and frame format with the workers. Commit the shared definitions and one Pipoca test case on the integration branch. Give each coding subagent its own worktree and branch from that exact commit, with exclusive file ownership. Send shared changes back to the lead. Each worker returns its commit, test results, sample frames and remaining issues. The lead reviews and integrates the commits, reruns the combined checks and reports any missing evidence. Keep the temporary preview separate from the shipped game.

## Round 1 · Pick the drawing

![Three prior explorations of Oscar Alba, Chipi and Magic Juan in ink, pixel art and modeled toy styles](references/character-styles.jpg)

The left column is the starting point. Keep the personality of Oscar's defensive crouch and Chipi's grin. Magic Juan's hat is a useful future test for tall accessories. Use Pipoca in the review so we can judge the same player through a shot.

| Look | What to draw | What to watch on a phone |
| --- | --- | --- |
| **A · Street stickers** | 2.6 heads tall, broad boots, thick outer ink, one flat shadow, big expressions | Friendly and easy to recognize. Can two big heads crowd out the ball? |
| **B · Sports comic** | 3.4 heads tall, long lines of action, tapered ink, angular shadows, springy limbs | Best starting point for a kick. Do the wrists and ankles disappear? |
| **C · Court mural** | 3 heads tall, geometric shapes, brush-cut edges, bold areas of color, almost no interior detail | Strong team shapes. Can you tell the players apart in identical kits? |

**My first bet is B with A's boots and eyebrows.** Show the three pure versions first so the owner can make a different combination. Hold hair, skin, pose, facing, lighting, colors and camera constant. Changing the venue or adding more effects to one option would make the comparison unfair.

For each option show a full-body lineup, a black silhouette strip and the same small Rio scene. Oscar braces in yellow and blue, Chipi sprints in sky blue and white, Pipoca plants beside the ball in yellow and blue. Show the real screenshot alongside. Give each design a strength and a risk. **Stop for a choice**, including the possibility of another drawing pass. Record the selected pictures and specific features when the owner chooses.

## What changes at match scale

![Current landscape match with eight players and touch buttons](../../screenshots/online-phone-match.jpg)

*Current game. Keep the space around the ball, the touch controls and both goals visible.*

![Painted Rio concept with expressive inked athletes, hillside sunset and graffiti](references/rio-concept.jpg)

*Art reference. The concept makes the players much larger and changes the interface. Borrow the poses, ink and color separation. Use the live camera and player footprint for the comparison.*

On the standard pitch, the [projection](../../js/core.js) and [player drawing](../../js/render.js) give a standing figure roughly 60–79 units on the 1280 × 720 canvas before hair and effects. Fitted into a 340-pixel-high landscape screen, that is about 28–37 pixels. A larger pitch makes players smaller still. A full-size portrait can hide a poor match silhouette.

- **Preserve the ball first.** Leave daylight between the legs during a stride. Keep the outline darkest at the outside, thin at joints. Lighten the top of the cleat so it separates from the contact shadow. Keep the ball, control ring, arrow and labels separate from the player.
- **Color carries team identity.** Reserve the largest uninterrupted shape for the shirt. Keep stripe patterns broad and the far limb one shade darker. Let skin tone and hair remain consistent across venues. Check a dark kit against Paris and a light kit on dirt.
- **Detail follows viewing distance.** At midfield use one brow, a clear jaw, a hair mass and one shadow. In a fight, card or replay close-up add eyes, mouths, seam lines, emblems and a few ink accents. Draw from the same parts at higher resolution.
- **Save spectacle for the right instant.** Use a brief ink slash at a confirmed hit, a boot arc on the follow-through and a single strong pose at a goal. Let ordinary play breathe. Respect reduced motion. Extra flashes, trails and camera shake can wait.

### Character direction

| Player | Recognition from across the pitch | Movement and close-up |
| --- | --- | --- |
| Oscar Alba | Wide shoulders, heavy stance, dark curly mane | Leads with his chest, settles low after a step. Leave room for the mane to expand during Oscarzilla. |
| Chipi | Twin buns, forward lean, quick narrow stride | Buns trail the head slightly. Use the same art, shadow and timing rules on her copies so the real one stays secret. |
| Pipoca | Bright yellow mohawk, wiry frame, long boot silhouette | Compresses before accelerating. The kicking leg and swept hair make opposing diagonals. |
| Magic Juan, later | Tall black hat with purple band | Tips the brim before a flourish. Check the hat clears the tag and card crop. |
| Migueldinho, later | Headband and a planted shooting stance | Build lightning around the boots during Trueno 21 and hand the effect to the ball on release. |

Use the looks from [team data](../../js/data.js) and [stars](../../js/stars.js). The prototype kits are examples. A drafted player must still read in another team's colors.

## Round 2 · Check one shot before building the rig

![Five drawings of Pipoca loading, planting, striking, following through and resetting](references/pipoca-kick.jpg)

*Pose reference only. Its proportions differ from the lineup. Redraw in the selected style. The illustrated ball and ground line are guides for the artist.*

After the style choice, show Pipoca in the five poses above, right-facing on a shared baseline, plus a mirrored contact pose. Mark the ankle that bears his weight, his hip and the point where the boot meets the ball. Compare the planted foot across frames. Show Oscar and Chipi wearing a second kit to catch identity problems. Ask for a visual sign-off before building a playable prototype.

| Pose | What the player should feel | What drives the picture |
| --- | --- | --- |
| Load | He is winding up | Existing charge starts. Lower the hips and open the arms. |
| Plant | He is ready to release | Hold tension while charging. Back foot up, support foot steady. |
| Strike | The button release connected | Show contact as the game launches the ball. A tap goes straight here if necessary. |
| Follow | The shot had weight | Extend the leg during the existing kick timer. The independent ball is already moving. |
| Reset | He can move again | Blend back to the current action. Interrupt when the engine changes state. |

The [match code](../../js/game.js) gives a normal shot 0.22 seconds of kick state and a pass 0.16. Both use the same pose name. Keep a shorter passing motion where the available state distinguishes it. Otherwise use a common follow-through driven by remaining time. Never delay a quick release to finish an illustration.

## Round 3 · An isolated playable trial, only after approval

One existing Rio court, three featured players, five movements. Use a local preview with a repeatable lineup and an original/new drawing toggle. Play with the existing match logic, controls and camera. Keep the remaining players on the current renderer during the first comparison. Use temporary fixtures and leave real saves, online play and the shipped entry point alone.

1. **Start with Pipoca.** Pose one idle, one plant and one strike. Compare the approved art, live skeleton and generated frame at the same size. If the joints look like hinges, redraw the bent elbow or knee before adding movement.
2. **Animate five actions.** Start with 4 idle poses, 8 sprint poses, 8 dribble poses, the 5 shot landmarks and 5 punch poses. These are starting samples, independent of game speed. Show the frames side by side and in a loop at normal and slow speed.
3. **Prove reuse.** Apply the same clips to broad Oscar and agile Chipi. Change limb lengths, stance, hair and jersey independently. Try a kit swap and a generic custom player. A new haircut should need a drawing and a head anchor, with no new run cycle.
4. **Try a crowded play.** Dribble between two defenders, tap a shot, charge a shot and punch in both directions. Compare a still frame and a replay with the old view. Then try eight rigged figures using repeats of the three designs to measure cost before commissioning more art.

### How the shared skeleton works

```text
player appearance + team kit       match state + time + stride phase
             |                                   |
        select parts                    sample an authored pose
             |                                   |
             +--------- fit parts to joints -----+
                                    |
                          draw in depth order
                            /             \
               draw a live pose       reuse a cached frame
                            \             /
                     existing court projection
```

- **Coordinate system.** Match the current figure convention, feet at the origin, facing right, about 83 local units tall. Keep turning, scale, height above ground and depth sorting in the existing player renderer. Mirror once. Draw asymmetric lettering separately so it reads correctly.
- **Bones and anchors.** Start at the hips. Attach chest, neck and head, then shoulders, elbows, wrists, knees, ankles and toes. Attach hair, hats, gloves and footwear at named points. Keep a fixed ground pivot for every frame, including padded frames for hair and extended boots.
- **Pose the joints.** Author a few key poses and interpolate angles and positions. Pin a planted foot by solving the knee between hip and ankle. Keep lengths stable and provide a bend direction. Draw special bent limbs or hands at impact when rotating a straight part looks stiff.
- **Overlap the art.** Draw rear accessories, far limbs, shorts and torso, head and hair, near limbs, then front details. Allow a pose to move a hand across the face. Overlap sockets and suppress hidden outlines so joints never show white seams. Store base color, shade and trim separately for kit swaps.
- **Preserve the current contract.** In [render.js](../../js/render.js), match play calls the local `figure` function directly. Cards and other screens also use `FS.Render.figure`. Replacing only the exported function misses the match. For a later integration, route both through one drawing decision and retain the old figure for unsupported looks or poses. Preserve [personal gestures](../../js/personaart.js), keeper gloves, big heads, capes, wings, giant forms and powers.

### How frames are generated

An animation clip is a list of timed poses. A sprite is one rendered pose. A sprite sheet packs several frames into one image. We can use individual cached frames during the trial and decide later whether a packed file helps.

1. Draw the chosen parts as editable shapes with local pivots and team-color slots. Sample a clip for a particular look and kit. Render into a transparent canvas with enough margin for the biggest pose.
2. Save each frame's rectangle, foot pivot, duration and optional boot or hand marker. Do a test draw over green, blue and dark backgrounds. The ball, player tags, shadow, selection ring, particles and powers stay live.
3. Generate common frames for the players in this match on demand. Key them by art revision, resolved appearance, body dimensions, kit, keeper status, clip, sample and resolution. Mirror at draw time. Exclude continuous changes such as Oscar's swelling hair from the finite cache or draw those poses live.
4. Keep generation out of the critical moment of a shot. Draw a live pose on a miss and prepare likely frames between plays. Bound memory, release stale entries and rebuild after a kit or art change. If caching performs worse, keep the live skeleton.
5. For optional offline exports, use a transparent PNG sheet and frame metadata from the same sampler. Verify both the local file launch and offline reload. The [service worker](../../sw.js) discovers scripts and links from the entry page. New images loaded only by code need explicit offline coverage.

**Example memory check.** Eight players × 30 samples × 128 × 128 pixels × 4 bytes is 15 MiB of raw pixels, before browser overhead. Doubling both dimensions takes that to 60 MiB. Measure actual bounds and memory on a phone. Keep card-resolution art out of the match cache.

### Match timing stays authoritative

Use the existing stride phase `p.anim`, which advances with distance, so a stopped player does not run in place. Sample charge, possession, kick, punch and recovery from the match snapshot. A visual punch must agree with the existing 0.09–0.24 second hit window within the 0.36 second action. Show impact only on a confirmed hit. Do not invent a second collision system.

Use the supplied time and pose data for [replays](../../js/replay.js) and remote players. Avoid wall-clock timers or unseeded variation. A pause freezes the pose and a slow replay stretches it. If a required field is missing in an older snapshot, fall back to a supported pose. Keep visuals out of saves, network packets and match physics.

## Tool choices

**Start with the built-in image generator for visual exploration.** Use the selected drawings as model sheets. Keep a clean copy of each approved pose. Before production, redraw parts with reliable pivots, color masks and consistent anatomy. A generated board can vary proportions between frames, and cutting it apart would bake those differences into every movement.

| Decision | Recommendation | When to reconsider |
| --- | --- | --- |
| Drawing and posing | Use the game's JavaScript and Canvas for the first small rig. [Path2D](https://developer.mozilla.org/en-US/docs/Web/API/Path2D/Path2D) accepts SVG path data, so a vector artist can refine individual shapes in an editor later. | If adjusting curves in code takes longer than drawing them, try a vector editor such as Inkscape and import selected paths with their pivots. |
| Generating sprites | Try [offscreen drawing](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas). The [career silhouettes](../../js/careercards.js) already reuse a rendered player. [Venues](../../js/venues.js) show how to release cached canvases. | Add [Aseprite batch export](https://aseprite.org/docs/cli/) only if the team starts editing frame sequences by hand or needs a sheet and JSON from those files. |
| Authoring more clips | Keep the first five clips small and readable in code. | Compare [Spine](https://esotericsoftware.com/spine-export) if an animator needs a visual timeline, mesh deformation or frequent skin changes. The [trial](https://esotericsoftware.com/spine-download) disables saving and export. Discuss cost and workflow before relying on it. |
| Other directions | Defer [PixelLab](https://www.pixellab.ai/docs/tools/animate-with-skeleton) and [Blender](https://docs.blender.org/manual/en/latest/advanced/command_line/render.html). | Revisit PixelLab for a pixel-art branch or Blender for multi-angle 3D renders. Neither is required to choose an ink style. |

No new app, paid service, remote generation during matches or game engine change is proposed for the first prototype. Automation covers pose sampling, kit combinations, frame rendering and repeatable checks. An artist still directs movement and reviews contact, silhouettes and expression.

## What earns a wider rollout

| Review | Evidence to bring back |
| --- | --- |
| Recognition | At phone size with names hidden, ask someone to point to the ball carrier, the two teams and each featured player. Repeat at the far wall and with kits swapped. Record mistakes. |
| Motion | Show both directions, a tap and a charged shot, a whiff and a hit, pause and slow replay. Step through the planted boot and check for sliding, clipping, jumps at loop boundaries and an extra ball. |
| Compatibility | Compare identical match inputs and outcomes with the drawing toggle on and off. Check customized players, powers, keeper actions, reduced motion, card crops and the existing fallback. |
| Cost | Run the same crowded sequence with the original renderer, live rig and cached sprites. Report device, screen size, time to first frame, median and 95th percentile frame time, worst stall and peak cache bytes. Repeat cold and warm. Treat 16.7 ms as a 60 fps target, then compare against the actual device baseline. |
| Delivery | Show desktop and landscape phone captures, one runnable local preview and exact reproduction steps. Check direct file launch and offline behavior before shipping. List untested devices and unresolved issues. |

For the eventual implementation, include focused pose and pivot checks alongside the existing [shot](../../tools/shotcheck.js), [replay](../../tools/replaycheck.js), [persona](../../tools/personacheck.js) and [card](../../tools/cardcheck.js) checks. Headless match checks cannot establish visual quality. Review the actual frames with the owner before expanding the roster.

**Expand in order.** Cover ordinary match actions first, including passes, tackles, falls, keeper dives and tricks. Then add signature gestures, special powers and custom accessories. Bring the same faces into the draft, fights, career cards and replays. Finally try a reacting crowd in Rio, dust on Buenos Aires landings and reflected light in Paris, always checking the ball against the busiest background.

If the match reads worse at normal scale, simplify the art before increasing player size. If the drawing works but frame caching does not help, ship the simpler rendering approach. Keep the prior renderer available until the full pose and appearance range is covered.

## Reference images

The three concept sheets in this folder came from the built-in image generator during the initial brainstorm. These are documentation copies and are outside the game's asset list. The [actual Rio screenshot](../../screenshots/bigger-pitch.jpg) supplied the court layout. The original briefs in short form were

- **[Character styles](references/character-styles.jpg)** — Keep Oscar, Chipi and Magic Juan in matching poses across inked sports stickers, chunky pixel art and molded vinyl toy columns.
- **[Rio concept](references/rio-concept.jpg)** — Reimagine the full sunset court as an inked four-a-side match with eight distinct players, a single ball and Pipoca carrying it toward Chipi.
- **[Pipoca kick](references/pipoca-kick.jpg)** — Show the yellow-mohawk forward side-on in five consecutive poses on one baseline with a low strike and high follow-through.
