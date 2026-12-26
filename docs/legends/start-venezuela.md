# Start World Tour · Venezuela

[Tour plan](world-tour.md) · [Eight-event design](venezuela.md)

Open **one new local project window**. The lead can run three agents while Waves 3A/3B and Bring Your Crew work elsewhere. The first milestone is a playable short trip. The owner should get to feel the travel choice before investing in all five grounds.

```text
Build a playable isolated preview of World Tour's first country, Venezuela, for Fight Soccer. I authorize three parallel implementation subagents, each in its own worktree. You are the lead. Read applicable project instructions, docs/legends/world-tour.md, venezuela.md, chapter-interface.md, wave-3a-gameplay.md and wave-3b-presentation.md in docs/legends. Inspect the Paris chapter and its preview as examples. Use committed work, respect active Wave 3, Bring Your Crew and other sessions, and build only what remains.

Check recent main commits, branch names, worktrees and open PRs. Tell me what is already done. Create your own codex/venezuela-preview worktree from current local main. Pin the preview interfaces, synthetic team fixtures and event IDs in a common integration commit. Branch all workers from that exact commit. No worker edits the lead's files or another worktree.

FIRST PLAYTEST
Use the real match engine for three playable events. Start at the Caracas court, choose one of two preview postcards (Mérida or Lake Maracaibo), play the actual career rival back in Caracas using the unchosen tactic, then play Valeria's La Cascada final with Salto Ángel in the distance. Label this a short preview. The two postcards stand in for the later regional matches. The complete design lets you visit two of three. Prove both preview routes. No fake outcomes or menu-only demo.

A — Route and characters. Own new venezuela state and cast modules, actions, branching, objectives, sample data and focused tests. Keep the preview shortcut outside production state. Plan for all six ordered pairs in the full version. Include Venezuela, Colombia, Barcelona and custom home dialogue. Use the actual crew and rival provided. Keep story and optional completion distinct.

B — Match rules. Own new venezuela rules and tracking modules and focused tests. Teach the pass out of pressure, implement two distinguishable rival plans with counters, and prototype Valeria's three-player sequence, interrupt, shot and coached retry. Instrument actual events. Run real matches for both sides and check for effects leaking into ordinary games.

C — Courts and presentation. Own new venezuela court art, route sheet, stickers, briefing, warning graphics and result screens. Render original Caracas and Canaima courts using the project's canvas style. Design the two postcards, the reveal of the unchosen sticker and the final crew photo. Check phone landscape, keyboard, touch, controller and reduced motion. No external image dependencies.

LEAD — Own the shared contract, integration, preview host, smoke checks and handoff. Keep all changes in new js/chapters/venezuela*.js, tools/venezuela* files and a dedicated preview note. Reuse actual production scripts through the preview host. Use a separate unused localhost port and generated in-memory saves. Do not read or write a real family career. The current venue registry is closed over private drawing functions. Use a preview-only court adapter with existing geometry, scoped to this preview page. Do not edit the shared venue registry, game, rendering, chapters registry, career, saves, Passport, road, index.html, service worker, network or other sessions' modules. Keep preview routing separate from production chapter registration.

Verify two routes, honest outcomes, keyboard and touch, save/reload via synthetic fixtures, losing, retrying, a counted derby only once, identical kits, old Paris-cleared saves, a custom crew, Classic and Rookie, and no required chemistry or power. Run the relevant baseline checks and your new tests. Review and integrate worker commits on the preview branch. Record actual results and any unsupported scenarios. Provide one working local preview URL, route presets, screenshots, exact commands, commits and the remaining shared integration points.

Stop for my playtest with the preview branch intact. Do not merge into main, push, deploy, start a second country or wait on another session.
```

## When the short trip works

1. Expand to the full [Venezuela route](venezuela.md). Test all six route orders, optional cleanup after victory, old saves and returning from a different chapter. Keep preview shortcuts out of the shipped game.
2. Recheck the integrated Wave 3 contracts. The 3A branch currently uses `tour`, order 4, as an optional side chapter after Paris. Reserve a free internal order for `ven`, proposed 5 if available. Give the main story its own display number. Audit menus, title conditions, next-chapter recommendations, chapter length assumptions and old hard-coded three-city counts. Both post-Paris choices must remain reachable.
3. Give a single lead ownership of shared edits. Integrate per-match court selection, venue drawing and cache invalidation, world map navigation, rewards, Passport, loader order and offline checks. Avoid making the new courts selectable by incompatible online clients. Reconcile Bring Your Crew's friendly venue options explicitly.
4. Run chapter, Road, Tour, tactics, save/restore, power, chemistry, Passport and existing mode tests. Verify both types of Paris champion can travel, come back, replay the final and keep previous trophies. Leave publication to a separate release decision.
