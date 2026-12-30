# Fight Soccer | Approved hybrid players

**Rounds 1 and 2 are complete.** The owner approved the visual direction and its documentation on 30 December 2026. Round 3 still needs explicit permission to build. See the [Claude Code handoff](claude-code-handoff.md) and [original plan](comic-players.md).

Use the Round 2 drawings below as the model sheets. They combine B’s movement with A’s personality and C’s broad areas of kit color. When the earlier studies disagree, follow Round 2 for the drawing, the roster for colors and the running game for scale and timing.

## Start at match size

**Current game**

![Live Rio phone capture with both goals, eight players and touch controls](../../screenshots/online-phone-match.jpg)

**Approved hybrid concept at 740 × 340**

![Oscar braces on the left, Pipoca has the ball under P1 and Chipi closes from the right](round-2/rio-740x340.png)

[Open the full-size concept](round-2/rio-full.png). View the small file at 100% for the phone comparison. Only the three featured players illustrate the new style. The other five give a size reference. At this depth the three figures are roughly 30–34 pixels tall, with a ball about 7–8 pixels across. Depth and pitch size change both values. Keep the live projection.

The mockup leaves space between the boot and the ball. The yellow ring comes close to the ball. Check that gap during a tackle. The generated background, lettering and player positions differ slightly from the screenshot. Preserve the existing court, HUD, controls and camera. Motion, frame rate and crowded play still need a live test.

## Drawing rules

- **Proportion and weight.** Start around 3.4 heads tall in a neutral stance. Keep B’s springy limbs, opposing arm and leg diagonals, and angular shadows. Let the crouch compress Oscar and the forward lean lengthen Chipi. Leave open space between moving limbs.
- **Ink and light.** Use A’s strong dark outside contour, tapered lines at joints, clear hands and slightly oversized cleats. Light from upper left. Give the far limb one darker value and separate the top of each boot from its ground shadow.
- **Distance.** At midfield keep a single hair mass, brow, jaw, readable shirt and one clear shadow. Resist shrinking the wrists and ankles to hairlines. In close-ups add eyes, mouth, seams, hair highlights and stubble. Keep the same head shape at both sizes.
- **Team identity.** Reserve the largest uninterrupted area for the shirt. Use C’s broad stripes and color blocks. Read skin, hair and kit from the resolved player and team. A change of team should leave the player's build, face, hair and movement intact.

## Faces and body language

![Top row shows the three match expressions. Below are Oscar's smirk, Chipi's wink and Pipoca's goal yell](round-2/expressions.png)

| Player | Recognize at distance | Expression and close detail | Roster colors |
| --- | --- | --- | --- |
| Oscar Alba | Heavy low brace, broad chest, bent knees, huge dark curls, black boots | Square jaw, short stubble, thick lowered brows. A stern stare softens into a proud half-smile. | Skin 2 `#cf9762`, mane `#2a1a0e` |
| Chipi | Twin buns, forelock, forward lean, long open stride, coral boots | Gold hoop and a competitive grin. One raised brow and a teasing wink sell the reaction. | Skin 1 `#eabf94`, buns `#2b1a0e` |
| Pipoca | Wiry frame, swept yellow crest, long black boots with green soles | A locked gaze and tight mouth before the kick. Eyes close and chin lifts for the goal yell. | Skin 2 `#cf9762`, mohawk `#f5e642` |

### Kit swap

![Oscar and Chipi with their original shirts above and exchanged team uniforms below](round-2/kit-swap.png)

Compare vertically. Oscar stays planted facing right. Chipi sprints left with the same grin and coral cleats. The white accent on her shorts persists in the drawing. Use the selected team's actual uniform details in play.

| Outfield kit | Shirt | Trim or pattern | Shorts | Socks |
| --- | --- | --- | --- | --- |
| Relâmpagos do Morro | `#ffd60a` | Green `#128a3e` | `#1c49c9` | White |
| Los Bravos | `#74c8f5` | Broad white vertical stripes | `#14233f` | White |

Colors come from [team data](../../js/data.js) and [star appearances](../../js/stars.js). Pipoca wears Rio yellow in the shot study.

## Pipoca’s shot

![Five right-facing poses on one baseline in the order load, plant, strike, follow and reset](round-2/pipoca-shot.png)

Read left to right. **Load** lowers the hips and draws the arms back. **Plant** spreads the arms, pins the support boot and lifts the rear heel. **Strike** drives the free leg diagonally into the ball. **Follow** lifts the chest and extends the kicking leg as the ball leaves. **Reset** brings both feet under him, ready for the next action.

![Right-facing contact and its left-facing mirror, with hip, support ankle and boot contact marked](round-2/pipoca-contact.png)

**Cyan** marks the hip pivot, **magenta** the weight-bearing ankle and **orange** the contact between boot and ball. Compare plant, strike and follow by aligning the support ankle and sole. The boot stays flat, but horizontal spacing varies in the sheet. The toe overlaps the illustrated ball slightly in profile. These marks guide a redraw. Never infer hit detection, exact frame boundaries or ball position from them.

## Round 1 references

Each lineup includes a black silhouette strip. The Rio comparisons use the same midfield situation. These are the alternatives that informed the hybrid.

| Direction | Lineup and silhouettes | Rio | What carried forward |
| --- | --- | --- | --- |
| A · Street stickers | [Board A](round-1/a-street-stickers.png) | [Scene A](round-1/a-rio.png) | Expressive eyes and brows, dark contours and larger boots |
| B · Sports comic | [Board B](round-1/b-sports-comic.png) | [Scene B](round-1/b-rio.png) | Athletic proportions, open strides, strong lines of action and angular shading |
| C · Court mural | [Board C](round-1/c-court-mural.png) | [Scene C](round-1/c-rio.png) | Simple shirt colors and broad stripes |

The built-in image generator produced the review boards and Rio concepts. The 740 × 340 file is a display copy of the full hybrid concept. These PNGs belong to the documentation. Keep them out of the game bundle, sprite cache and offline asset list.
