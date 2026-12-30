# Choose the look of Fight Soccer

[Full artwork and animation plan](comic-players.md) · [Current phone view](../../screenshots/online-phone-match.jpg)

**Archived Round 1 prompt.** The owner has approved the [Round 2 hybrid designs](approved-hybrid.md). Start with the [Claude Code handoff](claude-code-handoff.md) for future work. The playable prototype still needs separate permission.

```text
Art-direct the first visual design review for Fight Soccer. Show me three original comic-book treatments of the same players. I want to choose the look before we build anything. Do only round 1 of docs/art/comic-players.md.

Read that plan and inspect its three reference images, screenshots/bigger-pitch.jpg and screenshots/online-phone-match.jpg. Use the Ink column for inspiration, the real screenshots for scale and the Pipoca strip for body language. The painted Rio concept exaggerates player size. Keep the actual camera, field markings, proportions of the court and ball size. Use the built-in image generator for concept art. No purchases, installs, external uploads to other services or repository edits.

Act as the lead orchestrator. I authorize parallel design subagents for round 1 only. When available, assign one subagent per look, A, B and C. Give each the same references, poses, scale and stop instructions below. Each returns its lineup, silhouette strip, Rio scene, one strength and one risk. If only you can generate images, have the subagents prepare the briefs and critique the images you generate. Use fewer agents or work in batches as needed. Check all three sets against the phone screenshot, correct any mismatches and present one comparison. Keep revisions focused on the affected look. No agent may start later rounds.

Show A, B and C side by side or as matching boards in this order. Vary shape, proportion, line and shadow, keeping the same poses, players, kits, facing, lighting and framing. These are three kinds of ink drawing. Stay within comic art.

A · Street stickers. Compact bodies about 2.6 heads tall, broad boots, thick dark outer contours, one flat shadow and playful faces.
B · Sports comic. About 3.4 heads tall, springy athletic poses, tapered ink, angular shadow shapes, forceful expressions.
C · Court mural. About 3 heads tall, bold geometric silhouettes, brush-cut edges, big blocks of color and very few interior lines. Keep any print texture for close-ups.

On each board show full bodies on a quiet background, with space between players and the same ground line. Oscar Alba braces facing right, broad with a huge dark curly mane, yellow shirt with green trim and blue shorts. Chipi sprints left in sky-blue and white stripes, navy shorts and twin hair buns. Pipoca faces right in yellow and blue, yellow mohawk, planting his foot to shoot. Preserve their skin tones and hairstyles from js/stars.js and js/data.js. White socks. Give each a distinct weight and attitude. Add a small solid-black silhouette row for recognition.

For each look also show the SAME Rio midfield scene at landscape phone scale. Pipoca carries the only ball toward Chipi, Oscar is behind him. Keep the selection ring, triangle, touch controls, other players and background consistent. Show the real phone screenshot alongside as a baseline. Keep ordinary players roughly 30–40 px tall when viewed at 740 × 340. Show a larger crop separately if helpful. Label AI scene approximations honestly. If a mockup drifts in scale, say so rather than calling it a measured test.

Deliver the pictures inline, clearly labeled A/B/C, with one strength and one risk per look. Judge who has the ball, whether the teams and the three silhouettes read at a glance, and which shapes will animate well. Recommend one and invite me to pick a letter, mix specific features or request revisions.

STOP after the pictures and recommendation. No code, rig, sprite export, production assets, court redesign, commits or playable build. Do not treat a style choice as permission to implement. If image generation is unavailable, explain the blocker and stop before substituting another tool.
```

One possible reply after the review is “B for movement, A for faces and boots. Show me Pipoca planting, striking and recovering in that combination.” That is still a design request.
