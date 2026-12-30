# Claude Code handoff | Fight Soccer comic players

**Status — visual design approved. Implementation awaits a separate owner request.** Rounds 1 and 2 are finished. Do not repeat the design prompts or begin a playable trial on the strength of this document.

Start with the [approved hybrid guide](approved-hybrid.md). Review the [shot](round-2/pipoca-shot.png), [mirrored contact](round-2/pipoca-contact.png), [kit swap](round-2/kit-swap.png), [expressions](round-2/expressions.png) and [phone mockup](round-2/rio-740x340.png). The [technical plan](comic-players.md) covers the shared skeleton, frame generation, memory estimates and rollout checks.

## First milestone after build authorization

Use an isolated, repeatable local Rio preview with a switch between the original and hybrid drawings. Keep the shipped entry point, real saves, online matches and offline cache untouched. Use the normal game logic, court, camera, controls and ball.

1. Check current main, branches, worktrees and open PRs. Follow project instructions for a dedicated worktree. Recheck the source below against the current revision. These notes were checked against `51197bd`.
2. Start with **Pipoca only**, in idle, plant and strike. Redraw editable parts with named anchors and kit colors. The PNGs include ground shadows, guides and balls. Slicing the drawings into sprites would bake those into the player and introduce foot drift.
3. Compare the approved drawing, live pose and generated frame at the same size and in both directions. The planted sole must remain on the baseline and the support ankle must stay fixed relative to the planted foot. Adjust the artwork or knee bend if a joint separates, slides or looks mechanical.
4. If splitting the work, agree on part names, coordinates, pivots, timing, frame metadata and one Pipoca example first. Commit that shared starting point on the integration branch. Give parts, pose sampling and caching separate file owners and worktrees from that commit. The lead owns preview integration and checks the combined result before expanding.

## Source map and constraints

| Area | What the next session needs to preserve |
| --- | --- |
| [Projection](../../js/core.js) and [renderer](../../js/render.js) | Work in the figure’s local coordinates, about 83 units tall with feet at the origin. Keep projection, camera flip, player direction, height, effects and depth ordering in the renderer. Mirror once. Keep the live shadow, ring, arrow, player labels and ball separate. |
| Drawing entry points | `drawPlayer` calls the local `figure` directly. `R.figure = figure` also exposes it as `FS.Render.figure`. Changing the export alone misses live play. Use one drawing decision with the original figure available for unsupported poses, players, cards and special effects. Preserve existing callers. |
| [Looks](../../js/data.js), [stars](../../js/stars.js) and [gestures](../../js/personaart.js) | Read `p.look` and `kitOf(p, def)` independently. Attach the hair to the head and vary body dimensions independently of the clip. Preserve keeper gloves, large heads, Oscarzilla and personal gestures. Chipi’s copies must follow the same rendering rules as the real player. |
| [Match state](../../js/game.js) | Sample the existing action, remaining time, charge and distance-driven `p.anim`. In `poseOf`, a moving outfield dribbler normally gets `run`. Use possession to select dribble only when appropriate, preserving higher-priority poses. Pass required state from the match caller while supporting older figure callers. |
| [Replay](../../js/replay.js) and remote players | Use snapshot data and match time. Avoid wall-clock time and unseeded randomness. Pause must freeze poses. Fall back gracefully on missing fields. Leave saves, packets, replay format, physics and collisions alone. |

**Shot timing.** Charge drives load and plant. Show strike when the ball launches, even on a quick tap. Follow and reset use the remaining kick state (`p.st`). Shots begin with 0.22 s and passes with 0.16 s. Both use `kick`. Use a shorter pass only when the action can be identified reliably. Let a new match action interrupt recovery immediately.

**Punch timing.** A punch lasts 0.36 s. Hits can register from 0.09 to 0.24 s elapsed. Use a confirmed hit for impact effects. A whiff gets no impact. Respect reduced motion.

## Scope of the trial

After the three poses hold up, expand to idle, sprint, dribble, shot and punch. The plan suggests 4, 8, 8, 5 and 5 poses respectively as starting samples. Reuse the same motion on Oscar and Chipi. Try the swapped kits and one generic custom player. Keep five other players on the existing renderer for the first comparison.

Use the same pose sampler for live drawing and cached frames. Keep a foot pivot and padded bounds, including hair and extended boots. Key reusable frames by art version, resolved appearance, kit, dimensions, keeper status, pose, phase and resolution. Handle continuous transformations separately. Bound memory, draw live on a miss and measure whether caching helps before committing to it.

## Evidence to return before wider work

- Compare original and hybrid Rio stills at 740 × 340 and on desktop. Hide names. Ask a viewer to identify the ball carrier, teams and three players at midfield, near the far wall and after a kit swap. Check ball and ring separation during a crowded dribble.
- Show the five actions at normal and slow speed. Include both directions, quick tap, charge, pass, interrupted recovery, punch hit and miss. Check for sliding, seams, clipping, double mirroring and extra balls. Verify priority poses, fallback art, pause, replay and unchanged outcomes for the same inputs.
- Exercise eight hybrid figures with repeats. Compare original drawing, live poses and cached frames on a phone. Record device, viewport, first-frame cost, median and 95th percentile frame time, worst stall and peak cache memory.
- Run relevant checks with Node, including [shot](../../tools/shotcheck.js), [pass](../../tools/passcheck.js), [replay](../../tools/replaycheck.js), [persona](../../tools/personacheck.js) and [card](../../tools/cardcheck.js). Add focused pivot and pose checks. Report commands, results and untested cases alongside visual evidence.

Return the local preview, reproduction steps and comparison images to the owner. **Stop for a playtest before changing the shipped game or expanding the roster.**
