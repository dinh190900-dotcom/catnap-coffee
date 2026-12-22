-- Catnap Coffee database. SQLite dialect, so the same file works on a laptop, a small server and Cloudflare D1.
-- Money is kept in cents. Times are UTC text, such as 2026-12-22T14:30:00Z.
PRAGMA foreign_keys = ON;

-- ---------- pictures ----------
CREATE TABLE images (
  id         TEXT PRIMARY KEY CHECK (length(id) = 32),          -- start of the file's SHA-256, so the same picture is stored once
  mime       TEXT NOT NULL CHECK (mime IN ('image/webp','image/png','image/jpeg')),
  bytes      BLOB NOT NULL CHECK (length(bytes) <= 1500000),    -- one row in D1 can hold about 2 MB
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;

-- ---------- what the owner edits ----------
CREATE TABLE shop (
  id              INTEGER PRIMARY KEY CHECK (id = 1),           -- only one shop
  season          TEXT NOT NULL DEFAULT 'auto' CHECK (season IN ('auto','christmas','winter','spring','summer','autumn')),
  fee_cents       INTEGER NOT NULL CHECK (fee_cents >= 0),
  free_from_cents INTEGER NOT NULL CHECK (free_from_cents >= 0),
  hero_image_id   TEXT REFERENCES images(id),
  room_image_id   TEXT REFERENCES images(id),
  version         INTEGER NOT NULL DEFAULT 1                    -- covers this row, the texts, the hours and the story
) STRICT;
CREATE TABLE page_texts    (key TEXT PRIMARY KEY, value TEXT NOT NULL CHECK (trim(value) <> '')) STRICT, WITHOUT ROWID;
CREATE TABLE opening_hours (position INTEGER PRIMARY KEY, days TEXT NOT NULL, times TEXT NOT NULL) STRICT;
CREATE TABLE story         (position INTEGER PRIMARY KEY, year TEXT NOT NULL, text TEXT NOT NULL) STRICT;

CREATE TABLE dishes (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL CHECK (trim(name) <> ''),
  text        TEXT NOT NULL,
  section     TEXT NOT NULL CHECK (section IN ('coffee','tea','food','winter','spring','summer','autumn')),
  price_cents INTEGER NOT NULL CHECK (price_cents > 0),
  art         TEXT NOT NULL,
  image_id    TEXT REFERENCES images(id),
  loved       INTEGER NOT NULL DEFAULT 0 CHECK (loved BETWEEN 0 AND 3), -- its place on the "Most loved" shelf; 0 is none
  visible     INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0,1)),
  position    INTEGER NOT NULL,
  version     INTEGER NOT NULL DEFAULT 1,                       -- two people editing one dish: the second save is refused
  deleted_at  TEXT                                              -- deleted things can come back
) STRICT;
CREATE INDEX dishes_menu ON dishes(section, position) WHERE deleted_at IS NULL AND visible = 1;
CREATE TABLE dish_ingredients (dish_id TEXT NOT NULL REFERENCES dishes(id) ON DELETE CASCADE, position INTEGER NOT NULL, amount TEXT NOT NULL DEFAULT '', name TEXT NOT NULL CHECK (trim(name) <> ''), PRIMARY KEY (dish_id, position)) STRICT, WITHOUT ROWID;
CREATE TABLE dish_steps       (dish_id TEXT NOT NULL REFERENCES dishes(id) ON DELETE CASCADE, position INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY (dish_id, position)) STRICT, WITHOUT ROWID;

CREATE TABLE products (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL CHECK (trim(name) <> ''),
  text         TEXT NOT NULL,
  price_cents  INTEGER NOT NULL CHECK (price_cents > 0),
  art          TEXT NOT NULL,
  image_id     TEXT REFERENCES images(id),
  choice_title TEXT NOT NULL DEFAULT '',                        -- such as Size: each one has its own price
  extra_title  TEXT NOT NULL DEFAULT '',                        -- such as Grind: same price
  visible      INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0,1)),
  position     INTEGER NOT NULL,
  version      INTEGER NOT NULL DEFAULT 1,
  deleted_at   TEXT
) STRICT;
CREATE TABLE product_options (
  product_id  TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('choice','extra')),
  position    INTEGER NOT NULL,
  name        TEXT NOT NULL,
  price_cents INTEGER,
  PRIMARY KEY (product_id, kind, position), UNIQUE (product_id, kind, name),
  CHECK ((kind = 'choice' AND price_cents IS NOT NULL AND price_cents > 0) OR (kind = 'extra' AND price_cents IS NULL))
) STRICT, WITHOUT ROWID;
CREATE TABLE product_facts (product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE, position INTEGER NOT NULL, label TEXT NOT NULL, text TEXT NOT NULL, PRIMARY KEY (product_id, position)) STRICT, WITHOUT ROWID;

CREATE TABLE cats (
  id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK (trim(name) <> ''), job TEXT NOT NULL, line TEXT NOT NULL, breed TEXT NOT NULL, age TEXT NOT NULL, loves TEXT NOT NULL,
  art TEXT NOT NULL, image_id TEXT REFERENCES images(id), position INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1, deleted_at TEXT
) STRICT;
CREATE TABLE cat_notes  (cat_id TEXT NOT NULL REFERENCES cats(id) ON DELETE CASCADE, position INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY (cat_id, position)) STRICT, WITHOUT ROWID;
CREATE TABLE cat_photos (cat_id TEXT NOT NULL REFERENCES cats(id) ON DELETE CASCADE, position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 2), image_id TEXT REFERENCES images(id), text TEXT NOT NULL DEFAULT '', PRIMARY KEY (cat_id, position)) STRICT, WITHOUT ROWID;

-- ---------- members, vouchers and orders ----------
CREATE TABLE members (
  id               INTEGER PRIMARY KEY,
  email            TEXT NOT NULL COLLATE NOCASE UNIQUE,
  name             TEXT NOT NULL,
  favourite_cat_id TEXT REFERENCES cats(id) ON DELETE SET NULL,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
CREATE TABLE vouchers (
  code      TEXT PRIMARY KEY CHECK (code = upper(code)),
  kind      TEXT NOT NULL CHECK (kind IN ('percent','amount','delivery')),
  value     INTEGER NOT NULL,                                   -- percent, or cents; 0 for delivery
  min_cents INTEGER NOT NULL DEFAULT 0,
  starts_on TEXT, ends_on TEXT,
  active    INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  CHECK ((kind = 'percent' AND value BETWEEN 1 AND 100) OR (kind = 'amount' AND value > 0) OR (kind = 'delivery' AND value = 0))
) STRICT;
CREATE TABLE orders (
  id             INTEGER PRIMARY KEY,
  request_id     TEXT NOT NULL UNIQUE,                          -- made by the page, so a double click makes one order
  member_id      INTEGER REFERENCES members(id) ON DELETE SET NULL,
  name TEXT NOT NULL, address TEXT NOT NULL, phone TEXT NOT NULL,
  items_cents    INTEGER NOT NULL CHECK (items_cents > 0),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents BETWEEN 0 AND items_cents),
  delivery_cents INTEGER NOT NULL CHECK (delivery_cents >= 0),
  total_cents    INTEGER NOT NULL CHECK (total_cents = items_cents - discount_cents + delivery_cents),
  status         TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','packed','delivered','cancelled')),
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
CREATE INDEX orders_by_status ON orders(status, created_at);
CREATE TABLE order_items (
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  position   INTEGER NOT NULL,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL, options TEXT NOT NULL DEFAULT '',         -- copied on the day, so later edits never change an old order
  unit_cents INTEGER NOT NULL CHECK (unit_cents > 0),
  quantity   INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  PRIMARY KEY (order_id, position)
) STRICT, WITHOUT ROWID;
CREATE TABLE voucher_uses (
  code      TEXT NOT NULL REFERENCES vouchers(code),
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  order_id  INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,  -- one voucher for one order
  PRIMARY KEY (code, member_id)                                 -- and once for each member, whatever tab they use
) STRICT, WITHOUT ROWID;

-- ---------- running the shop ----------
CREATE TABLE admins   (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))) STRICT;
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, expires_at TEXT NOT NULL) STRICT, WITHOUT ROWID;
CREATE TABLE login_tries (visitor TEXT PRIMARY KEY, tries INTEGER NOT NULL, until TEXT NOT NULL) STRICT, WITHOUT ROWID;
CREATE TABLE change_log (
  id INTEGER PRIMARY KEY, admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL, at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  thing TEXT NOT NULL, thing_id TEXT NOT NULL, action TEXT NOT NULL CHECK (action IN ('add','edit','delete','restore')), before TEXT CHECK (before IS NULL OR json_valid(before)), after TEXT CHECK (after IS NULL OR json_valid(after))
) STRICT;
CREATE INDEX change_log_thing ON change_log(thing, thing_id, id);
