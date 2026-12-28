# The match statistics server (optional)

The game records finished matches. This small server takes those records from the
family beta and lets you read them. Without it nothing is sent anywhere: the game
keeps its records on the device. What may be sent, and the exact requests and
answers, are in [tools/wave5/share.md](../tools/wave5/share.md).

It is one Cloudflare Worker (no packages) with a D1 database. It is separate from
`forge-server/`, which holds a paid API key.

It keeps, for each match, the record, the day it arrived and a random number for
the sitting it was played in; and for each day, how many and how many bytes. It
keeps no address, no time of day, no browser name, and writes nothing to a log.

## Try it first, without any account

    node playdata-server/dev.js --seed

This is the same Worker on your computer, on http://127.0.0.1:8792, with Node's own
SQLite (Node 24) in place of D1, filled with made-up matches. It prints the reading
token; set `FS_PLAYDATA_TOKEN` to choose it. It keeps everything in memory, unless
you add `--file matches.sqlite`. It also takes made-up matches and requests from
pages on this computer, which the real server never does.

    curl.exe -H "Authorization: Bearer <the token>" "http://127.0.0.1:8792/v1/admin/summary?from=2026-01-01&to=2027-12-31"

The checks:

    node playdata-server/check.js

**Online since 27 December 2026** (wrangler 4.177.0), after the rehearsal of step 4. The game
has its address since v40. Until a real match has arrived, receiving one there is untried.

## Put it online

You need Node and a Cloudflare account. The free plan is enough. Run these in
`playdata-server/`. `npx wrangler@latest` downloads Cloudflare's tool; the rate
limiter needs version 4.36 or later.

1. **Sign in.** Sign up at https://dash.cloudflare.com, then:

       npx wrangler@latest login

   To approve it on a phone instead, add `--device`: it prints a page and a code.

2. **Make the database.**

       npx wrangler@latest d1 create fight-soccer-playdata

3. **Put its id in `wrangler.toml`**, as `database_id`. The
   id is not a secret. If wrangler offers to add the lines itself, say no: they are
   there.
4. **Rehearse on your computer**, in Cloudflare's own runtime. Write a file
   `playdata-server/.dev.vars` with one line, `ADMIN_TOKEN=<32 or more characters>`
   (git ignores it), then:

       npx wrangler@latest d1 migrations apply fight-soccer-playdata --local
       npx wrangler@latest dev --port 8793 --test-scheduled

   In another window, try the requests of step 8 against
   `http://localhost:8793`, and `curl.exe http://localhost:8793/__scheduled` for
   the daily clean-up. If the migration fails here, stop: do not go on.
5. **Make the tables online.**

       npx wrangler@latest d1 migrations apply fight-soccer-playdata --remote

6. **Set the reading token.** Make a long random one, keep it in your password
   manager, and paste it when asked. It is never written in the repository.

       node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
       npx wrangler@latest secret put ADMIN_TOKEN

   Then the family server's address, `https://NAME.fly.dev` with nothing after it. It is
   not a secret like the token, but the repository is public and should not name it:

       npx wrangler@latest secret put FAMILY_ORIGIN

   Both can also be set in the dashboard, once the server is deployed: Workers & Pages,
   the server, Settings, Variables and Secrets, Add, type Secret, Deploy.

7. **Deploy.** For a few minutes a new address may answer with errors 1042 and 1104.

       npx wrangler@latest deploy

   It prints the address, like `https://fight-soccer-playdata.<your-name>.workers.dev`.
8. **Check it.** In PowerShell, with the token in `$env:FS_PLAYDATA_TOKEN`:

       curl.exe -H "Authorization: Bearer $env:FS_PLAYDATA_TOKEN" "<address>/v1/admin/summary?from=2026-12-01&to=2026-12-31"

   answers `{"ok":true,"total":0,…}`. Without the header it answers 401. This one
   must answer 403 `origin`, and stores nothing:

       curl.exe -X POST -H "Origin: https://example.com" "<address>/v1/matches"

9. **Turn it on in the game** (done in v40). Only now can anything be sent.
   - The address goes in `url` in `js/shareconfig.js`, `https://` and all, nothing after
     the name. `family` and `public` there say who shares without being asked.
   - Raise the number of every `?v=` in `index.html` by one, or browsers keep the old file.
   - `node tools/verify.js`, then publish: push `main` for GitHub Pages, and
     `fly deploy` for the family server, which has its own copy of the game.
   - On GitHub Pages, send the family the link with `?family` at the end. Once is enough
     for each browser. On an iPhone the game on the home screen keeps its things apart from
     Safari: there, press **Share matches** under SETTINGS once.
   - If the family server ever gets another address, set `FAMILY_ORIGIN` again (step 6).
   - Play a match, wait some seconds on the title screen, and look at step 8 again: `total` is 1.
10. **Open the dashboard:** `node tools/wave5/central.js` in the game's folder. First set `FS_PLAYDATA_URL` and
   `FS_PLAYDATA_TOKEN`, or write `.fight-soccer/playdata.json` in your home folder:
   `{ "url": "…", "token": "…" }`.

## Settings

In `wrangler.toml`. Deploy again after a change.

| Setting | What it does | Set to |
| --- | --- | --- |
| `ACCEPT` | `1` takes matches. Anything else answers 410: senders empty their queue and stop | `1` |
| `ALLOWED_ORIGINS` | Web pages that may send, separated by commas | GitHub Pages |
| `FAMILY_ORIGIN` | The family server, which may send too. Not in the file: step 6 | nothing |
| `RETAIN_DAYS` | Matches older than this are deleted, once a day. A wrong value means 90 | 90 |
| `DAILY_MATCHES` | Matches taken in one day (UTC), from everyone | 500 |
| `DAILY_BYTES` | Bytes of records taken in one day | 4,000,000 |
| `SEND_LIMIT` | Requests a minute from one home | 20 |
| `ADMIN_LIMIT` | Reading requests a minute from one address, against guessing | 120 |

The list of origins stops other web pages, not a person with a script, which can
send any origin it likes and made-up matches that pass the checks. The daily limits
are what bound the damage: at most 90 days × 4 MB, about 360 MB, is ever stored.
Somebody who fills a day's limit keeps the family's matches out until midnight UTC;
their devices try again for 14 days.

## Turn it off

- **Stop collecting:** set `ACCEPT = "0"` and deploy. Reading still works.
- **Remove the server:** `npx wrangler@latest delete`, then
  `npx wrangler@latest d1 delete fight-soccer-playdata`. Set `url` in
  `js/shareconfig.js` back to `''`.
- **Change the token:** `npx wrangler@latest secret put ADMIN_TOKEN` again, then
  change it where the dashboard reads it. The old one stops working.
- **Roll back a bad deploy:** `npx wrangler@latest rollback`. It does not undo
  changes to the database. Put the token again afterwards, to be sure which one is set.

## Delete matches

The reading token cannot delete. These use your Cloudflare login. Match ids,
sessions and days are in the dashboard.

    npx wrangler@latest d1 execute fight-soccer-playdata --remote --command "DELETE FROM matches WHERE id = 'm-…'"
    npx wrangler@latest d1 execute fight-soccer-playdata --remote --command "DELETE FROM matches WHERE session = 's-…'"
    npx wrangler@latest d1 execute fight-soccer-playdata --remote --command "DELETE FROM matches WHERE day = '2026-12-27'; DELETE FROM days WHERE day = '2026-12-27'"
    npx wrangler@latest d1 execute fight-soccer-playdata --remote --command "DELETE FROM matches; DELETE FROM days"

Deleting one match or one session leaves the day's counters as they were, so the
room it took is not given back to that day. A deleted match that a device sends
again is taken again.

## What Cloudflare still keeps

- **Deleted rows can be brought back** for 7 days on the free plan (30 on paid), by
  D1's Time Travel, to anybody who can sign in to your account. It cannot be turned
  off. So "deleted" means gone for good after that time.
  https://developers.cloudflare.com/d1/reference/time-travel/
- **Cloudflare handles addresses** to deliver the traffic and to protect it, and its
  rate limiter sees an address for its one-minute count. We store none. Cloudflare's
  dashboard shows counts of requests.

## What it costs

On the free plan: nothing. Past a free limit, requests fail until the day ends; no
bill. The limits below are as of 27 December 2026: open the pages before you rely
on them.

| Free plan | Limit | What this server uses |
| --- | --- | --- |
| Worker requests | 100,000 a day | two for up to 5 matches: browsers ask first |
| Worker CPU | 10 ms a request | see below |
| Cron triggers | 5 an account | 1 |
| D1 size | 500 MB a database | at most about 360 MB of records |
| D1 rows written | 100,000 a day | about 4 a match, so 2,000 at the daily limit, and as much again to delete them |
| D1 rows read | 5,000,000 a day | a few per match sent; a summary reads every match in its range six times |
| D1 queries | 50 a request | 15 at most to receive, 21 for the clean-up |

- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/

A family playing 30 matches a day uses a fraction of a percent of these. With the
database at its fullest (45,000 matches), a summary of all 90 days reads some
hundreds of thousands of rows, so about ten of those a day would use the reading
allowance.

**CPU, measured on a desktop with Node, not on Cloudflare:** the largest request
with real matches (200 KB) takes about 2.5 ms, and about 8 ms the first time in a
new process. A request made up to be as hard as possible (200 KB of faulty events)
takes about 7 ms, and about 15 ms the first time: Cloudflare may cut such a request
off, which only its sender notices. After the first days, look at the CPU time in
the dashboard. If real requests come near 10 ms, lower `batch` and `body` in
`worker.mjs` and in the game together.

The rate limiter counts per Cloudflare location and only roughly.
