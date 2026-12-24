# The forge server (optional)

The game's power forge works with no server: it reads the words itself. This small
server lets Claude do the reading instead, which understands much more. If it is
slow, full or down, the game falls back to its own forge without saying anything.

It is one Cloudflare Worker (no packages) that keeps your API key as a secret.
The game sends it only the typed words. It does not log or store them: it keeps
counts, and the powers it answered (under a hash of the words), until the day ends.

## Try it first, without any account

    node forge-server/dev.js

This is a pretend AI on your computer. Open the game, open the browser console and
type `FS.Forge.URL = 'http://localhost:8791'`, then forge a power: names that
start with TEST, MEGA and ODD came from the pretend server.

## Put it online

1. **Anthropic account and key.** Sign in at https://platform.claude.com. Make a
   workspace just for this game, buy a small amount of credit, leave auto-reload
   off, set a monthly spend limit on the workspace, and create an API key in that
   workspace. API use is billed apart from a claude.ai plan.
2. **Cloudflare account.** Sign up at https://dash.cloudflare.com. The free Workers
   plan is enough.
3. **Deploy.** With Node installed:

       cd forge-server
       npx wrangler login
       npx wrangler deploy

   It prints the address, like `https://fight-soccer-forge.<your-name>.workers.dev`.
   If wrangler rejects the `[exports.Counter]` lines in `wrangler.toml`, update
   wrangler (`npx wrangler@latest deploy`).
4. **The secret key.** Paste it when asked. It is never written in a file.

       npx wrangler secret put ANTHROPIC_API_KEY

5. **Limits.** In `wrangler.toml`, check these and run `npx wrangler deploy` again
   if you change one:

   | Setting | What it does | Set to |
   | --- | --- | --- |
   | `ALLOWED_ORIGINS` | Web pages that may use it, separated by commas. Add `null` only to test from a file on your computer | your GitHub Pages site |
   | `PER_ADDRESS` | Requests a day from one home | 30 |
   | `DAILY_TOTAL` | Calls to Claude a day from everyone. This caps the spending | 200 |
   | `MODEL` | The Claude model | `claude-haiku-5-5` |

6. **Turn it on in the game.** In `js/forge.js` set `F.URL = 'https://…workers.dev';`
   then commit and push.
7. **Check it.** Forge a power on the live page. To turn the server off again, set
   `F.URL` back to `''`, or delete the Worker in the Cloudflare dashboard.

The allow-list stops other web pages, not a person with a script, which can send
any origin it likes. The daily total and the spend limit are what protect your
money.

## What it costs

Prices checked on 24 December 2026, Claude Haiku 5.5: $0.10 per million input
tokens, $0.50 per million output tokens. Check
https://platform.claude.com/docs/en/about-claude/pricing before you rely on them.

One request gives three powers. The prompt and the list of allowed answers are
about 2,500 characters plus your words. At about 2.5 characters a token, plus what
the API adds for structured answers, call it 1,500 tokens in and 250 out:

    1,500 × $0.10/M + 250 × $0.50/M  =  about $0.0003 a request

That is about $0.30 for 1,000 requests. At the cap of 200 a day, about $0.06 a day
or under $2 a month; if every answer ran to its 700-token limit, about $3 a month.
These are estimates: nothing here has called the real API. After the first day,
compare with the Console's usage page. A bigger model costs more per request
(`claude-haiku-4-5` about ten times as much).

Cloudflare's free plan allows 100,000 requests a day, far above these limits.
