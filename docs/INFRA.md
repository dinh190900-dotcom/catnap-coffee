# Infrastructure review and database design

Checked on 22 December 2026. The database is designed and tested, but **the server does not use it yet**. Nothing is deployed.

## What runs today

One Node.js program, one JSON file, one folder of pictures. That is enough for one owner on one machine.

| Found | Result | What it means |
|---|---|---|
| Speed of the home page, 10 at a time, on this test machine | 525 requests a second, slowest 1% took 36 ms | Speed is not the problem |
| Orders and members | Kept only in the visitor's browser | **The shop never hears about an order.** One use for each voucher can be avoided by clearing the browser |
| Storage | Files beside the program | A free host that wipes its disk loses every edit and picture |
| Restart | Everyone is signed out | Sessions and the login limit live in memory |
| Copies | Only the last version, on the same disk | One broken disk loses both |
| History | None | Nobody can see who changed a price, or go back two steps |
| Page size | 275 KB, sent uncompressed | 46 KB with gzip. A proxy or host can do this |
| Running it | No health address, no automatic checks on GitHub | A host cannot tell if it is well, and a bad version can go out |

Already good: checks on every save, pictures checked by their content, a cookie scripts cannot read, a login limit, no packages to keep up to date.

## The database

![The database](database.svg)

[`db/schema.sql`](../db/schema.sql) has 23 tables in the SQLite dialect. The rules that matter are in the database, so a mistake in the code cannot break them:

- Money is in whole cents. An order whose total does not add up is refused.
- One voucher use for each member. If the voucher was used, the whole order is undone.
- `request_id` stops a double click from making two orders.
- An order keeps its own copy of the product's name and price.
- `version` refuses a save made from an old copy. `deleted_at` lets deleted things come back.
- Pictures are in the database, up to 1.5 MB each. This avoids a second storage service that may ask for a card.

Tested: `node tests/db.js` moves all of today's content in and out with no difference, and tries the wrong data above. The schema, the voucher rule and a 1.5 MB picture were also tried once on a local copy of Cloudflare D1.

## Where to run it

Free plans, as the hosts describe them.

| Option | Free plan | Catch | Verdict |
|---|---|---|---|
| **Cloudflare Workers + D1** | [Static files free](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [100,000 requests a day](https://developers.cloudflare.com/workers/platform/limits/), [500 MB database](https://developers.cloudflare.com/d1/platform/limits/), [5 million rows read a day](https://developers.cloudflare.com/d1/platform/pricing/), 7 days of going back | 10 ms of processor time for each request. `server.js` must be rewritten as a Worker | **Recommended** |
| GitHub Pages | [100 GB a month](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | Files only, no server. Not allowed for a real online shop | Good for the demo, today |
| Render + Neon | [Node server, 750 hours a month](https://render.com/docs/faq) + [1 GB Postgres](https://neon.com/faqs/free-plan-limits-and-quotas) | Sleeps after 15 minutes, then takes about a minute to wake. Its disk is wiped. The schema must be changed to Postgres | Second choice |
| Supabase | [500 MB Postgres, 1 GB of files](https://supabase.com/docs/guides/platform/billing-on-supabase) | [Pauses after a quiet week](https://supabase.com/kb/faqs/platform/free-project-pausing). No automatic copies | Bad for a page a client may open any day |
| Vercel Hobby | Static files and functions | [Personal, non-commercial use only](https://vercel.com/legal/terms) | Not for client work |
| Oracle Always Free | [A small server](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) | Idle servers can be taken back, and you look after the whole machine | Too much work |

![The proposed setup](deploy.svg)

Room to spare: one full read of the content is about 304 rows, so 5 million rows is about 16,000 visits a day even with no caching.

### To settle before building on Cloudflare

- **Password.** A slow password hash took 43 ms here, over the 10 ms limit. Use a long generated key for the owner, stored as a hash, with the login limit kept.
- **Members.** An email alone proves nothing. Real members need a sign-in link by email. Until then, keep members as a demo.
- **Personal data.** Real orders hold names, addresses and phone numbers. Decide how long to keep them. The practice shop should not collect any.
- **Copies.** Going back 7 days does not help if the account is lost, so export a file every week.
- Not confirmed: whether Cloudflare's terms limit business use of the free plan. Check before a real shop uses it.

## Order of work

1. GitHub Actions runs every check on each push. GitHub Pages shows the shop and the demo admin.
2. The Worker and D1 replace the JSON file. The admin page stays the same.
3. Orders are stored, with an Orders list in the admin page.
4. Member sign-in by email, only if a real shop needs it.
