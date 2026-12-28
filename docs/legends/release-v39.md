# Release v39

[Play Live](play-live.md) · [Wave 4](wave-4-release.md) · [Match recording](wave-5b-report.md) · [Master plan](rookie-to-legend.md)

27 December 2026. **Ready on local `main`, waiting for the owner's word. Not pushed, published or deployed:** both live sites still have v37. v38 was never published, so players go from v37 straight to v39.

## Release notes

For players:

- **Play Live.** Bring the crew you trained and play a friend's crew, each on your own phone or computer. MY CREW, then PLAY LIVE, or PLAY A FRIEND ONLINE, then BRING YOUR CREWS. As Trained or Level Field, with penalties and a rematch. Nothing is won or lost in your career.
- **More help when you are stuck.** Lose to Big Moo or in the Legend Final twice and they play easier, as before. Lose four times and they play easier still. The prize is the same.
- **Fairer keepers.** A keeper who falls for your chip no longer runs it down.
- **Stars that have to be earned.** Three stars in Venezuela ask for 3, 3 and 4, and the pitch shows the count. Stars you have stay yours.
- **Powers that count.** THE WALL, JUNGLE ROAR, NIGHTMARE, HEADBUTT and HOCUS POCUS now count as an answer to a rival's plan.
- **Safer saves.** Putting a copy back, undoing it and starting again no longer lose anything when they are interrupted. SAVES lists every career that is kept, and an undo can be undone.
- **Playing without internet.** If an update is cut off half way, the version you had still opens.
- **SETTINGS.** Matches against the computer are recorded on this device, the last 100, to help balance the game. No names, nothing is sent anywhere, and SETTINGS turns it off.

Not in it: sending statistics by themselves. That is a release of its own.

## What changed while putting it together

| Change | Where |
| --- | --- |
| Play Live merged, from `4dab78f`, with no conflict | `claude/play-live` |
| Second step of help: Easy after two defeats, Beginner after four, with other words on the screen, as Lady Pigeon does | `js/chapters/buenosaires.js`, `js/chapters/tour.js` |
| An update cut off while it is being copied, and the game reopened within ten minutes with no internet: the page of the new version came with a script missing, though the whole old copy was there. The page itself is now always asked of the server, so the old copy opens. v37 has the same weakness and mixes the versions | `sw.js` |
| The playtest page starts careers at no, two and four defeats, and opens Play Live beside it | `tools/wave4-playtest.js`, `tools/wave4a-preview.js` |

Unchanged: XP, keepers, Capt. Salsa, Venezuela's counts, nicknames, every save version, `VERSION` 18 and `ROOM_V` 8.

## Evidence

Windows 11, Node 24, headless Chrome with empty profiles, made-up careers. Three verifiers worked from `3d837de`, each in a worktree of its own. None found a fault that stands in the way, and none had to change the game. The fault in `sw.js` above came out afterwards, when the lead looked into why the updating check failed on a busy computer; it is repaired in `091c95a`, and the check now tries exactly that and fails without the repair.

| Verifier | What was done | Said |
| --- | --- | --- |
| Gameplay and career | The help after 0 to 10 defeats, Rookie and Classic, against v37: 453 of 453. Replays, scouting, reloads, two tabs, quitting and a restored copy neither add to it nor pay twice. 88 of 88 checks of the campaign, keepers, powers and training. How play goes is `34133c4e`, as Wave 4A left it | Ready, with notes |
| Saves, offline, statistics | Updating from v37 in Chrome, also cut, slow and offline: 84 of 84 (86 of 86 with the repair, and ten times in a row with five at once). Saves in the browser: 114 of 114. All 136 scripts are `?v=39` and in the offline copy. Every request logged while matches were played, recorded, exported and deleted: only the game's own files were asked for, and nothing was sent | Ready, with notes |
| Multiplayer and Play Live | Two real browsers with a save each: eleven pairings, a whole match, changes, refusals, cut lines. A shootout, reloads and outages as well. v37 and v39 play each other in every ordinary mode and in the family room. Every key of both saves the same before and after, except the one that remembers how late a device's taps are | Ready, with notes |

Careers that got stuck, 24 of each on dice never used before:

| Computer player | Before | v39 |
| --- | --- | --- |
| Beginner | 22 | 1, at Capt. Salsa |
| Child | 19 | 0 |

What kind of evidence it is:

| Kind | What |
| --- | --- |
| Real browsers, played by a script | The career, saves, updating, offline, recording, Play Live, the family server's page |
| A pretend network | Every match between two devices. The matchmaker was imitated and nothing went over the internet |
| Without a screen | Balance, who gets stuck, most of the rules, v37 against v39 |
| **Real devices** | **None** |

The complete run, `node tools/verify.js` with `JOBS=16` on the final code (`091c95a`; only this document changed after it): **182 of 182 in 1211 seconds.** The run before it had 181: the updating check hung, which led to the repair above.

## Playtest

```powershell
node tools/wave4-playtest.js
```

Then `http://localhost:8961/try` for the scenes and `http://localhost:8963/both` for Play Live side by side. Made-up careers only, and Ctrl+C stops it. Most worth trying: parts 4 and 5, "after two defeats" and "after four defeats". Does a win still feel earned?

Two real phones on the same Wi-Fi: `node tools/live-preview.js --house`, and open the address it prints on both. What to look for is in [Play Live](play-live.md#try-it).

## Putting it live

Two sites, from the same commit. The exact commands with the family server's name are not in this public repository.

1. Look first: `git status --short` is empty, `git log -1 main` is the commit in the hand-over, `git fetch origin` and `git log --oneline main..origin/main` show nothing.
2. **GitHub Pages:** `git push origin main`. Only `main`. The site is built in a minute or two.
3. Check: the public page has `?v=39` 136 times and no other number.
4. **Family server:** `flyctl machine list --app NAME` says stopped, so nobody is playing. Then, in the project folder on that commit, `flyctl deploy --remote-only --ha=false --app NAME`.
5. Check: its page has `?v=39` as well.
6. One match against each other on two real phones through the real matchmaker. That could not be tried before this.

## Going back

Never by force-pushing. The game goes back to v37 with a new commit, and the documents and tools stay:

```powershell
git restore --source=7da63a3 --staged --worktree -- index.html manifest.webmanifest sw.js js icons server Dockerfile fly.toml .dockerignore
git commit -m "Go back to the game of v37"
git push origin main
```

Then deploy the family server from that commit, or give Fly.io the image of its last release.

**What players keep.** Tried in a real browser, v37 to v39 to v37 to v39, with careers that had lost to Big Moo and in the Final four times and more: every save, all progress, the count of defeats, the recordings and the choice in SETTINGS. The offline copy changes over by itself: the newest one put down counts, not the highest number.

**What is different while v37 is back:**

- The bosses help once, not twice. The second step returns with v39.
- No Play Live and no SETTINGS. Recordings stay on the device, but cannot be seen or deleted in the game. Clearing the site's data would delete the careers too.
- The old weaknesses of SAVES are back: a page closed in the middle of a restore can lose a career, UNDO throws away what was earned since, and a second new Rookie career drops the kept one. **Tell the family not to restore, undo or start a new career until the next version.**

Whatever goes out after that has to be v40 or higher, never v39 with other contents.

## What is not known

- **No real phone, tablet, iPhone, Safari or controller** was used, and no installed app. Touch and sizes were imitated in Chrome.
- **Play Live over the internet** has not been tried: two browsers on one computer talked through a pretend matchmaker. A strict router or a mobile line may refuse.
- **Nobody has played it.** Who gets stuck, and whether help feels right, was measured with computer players, not children.
- **The first update is still handled by v37's offline copy.** If the line drops for one single script on that one visit, the page can get v37's script of that name. Shown on purpose, 2 of 2. A reload puts it right, and from v39 on it cannot happen. The same goes for an update cut off while v37 copies it.
- For about ten minutes after going live a browser may still open the whole of v37 from its own cache.
- Once, on a computer busy with 25 browsers, a page from a slow server came where the old copy should have after four seconds. It was a whole v39 page, not a mixture. It did not happen again in 48 tries with the repair in, so its cause is not known.
- A match that is left does not count as a defeat, so it does not bring the help nearer. That was always so.
- Opening the match report needs internet. The game does not.
