# Database design

[All documents](README.md)

Status on 22 December 2026: designed and tested, **not used by the server yet**.

![The database](diagrams/database.svg)

[`db/schema.sql`](../db/schema.sql) has 23 tables in the SQLite dialect. The rules that matter are in the database, so a mistake in the code cannot break them:

- Money is in whole cents. An order whose total does not add up is refused.
- One voucher use for each member. If the voucher was used, the whole order is undone.
- `request_id` stops a double click from making two orders.
- An order keeps its own copy of the product's name and price.
- `version` refuses a save made from an old copy. `deleted_at` lets deleted things come back.
- Pictures are in the database, up to 1.5 MB each. This avoids a second storage service that may ask for a card.

Tested: `tests/database.test.js` moves all of today's content in and out with no difference, and tries the wrong data above. The schema, the voucher rule and a 1.5 MB picture were also tried once on a local copy of Cloudflare D1.
