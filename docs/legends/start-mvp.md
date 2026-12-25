# Start the Road to Legend MVP

Open a new coding session in the Fight Soccer repository. Copy the block below. The [handoff](mvp-handoff.md) contains the scope, suggested interfaces, file ownership and acceptance checks. The [notebook](road-to-legend.md) preserves the wider ideas.

```text
Act as the orchestrator for the Fight Soccer Road to Legend MVP. Build and verify the playable first chapter now. I explicitly authorize you to spawn three implementation subagents and run them in parallel. Keep integration and final review yourself.

Read the applicable AGENTS.md and CLAUDE.md instructions, docs/legends/mvp-handoff.md and docs/legends/road-to-legend.md. Use the handoff as the MVP scope. Treat the notebook as design context and future ideas.

Check main, worktrees, branches, recent commits and open PRs first. Tell me what is already implemented. Legends landed on main at d70ae2a. Start from current committed main in an isolated integration worktree. Reuse the existing creator, rivals, bosses, powers and match engine. Preserve other sessions' work and do not edit the main checkout.

Pin one shared base with agreed interfaces and sample data. Give each agent an isolated worktree from that base. Launch A for career rules and saves, B for screens and controls, and C for the match adapter and result handling. Each owns its module and tests. You own shared files, navigation, creator integration, end-to-end tests and documentation. Work on those while the agents run. Review and integrate their commits, fix defects and finish the full flow.

The key playtest is choosing Barcelona or Madrid, or Brazil or Argentina, signing one of three mystery cards, then facing the same rival with a player I passed up. Make that survive reloads. Include five Rio fixtures, player leveling, the career captain unlock and Capt. Salsa. Keep existing modes accessible.

Run the handoff checks, playtest the browser flow, recheck main and follow the local Git rules. Do not push, deploy or publish. Report what works, how to play, exact checks and gaps, commits and merge status.
```
