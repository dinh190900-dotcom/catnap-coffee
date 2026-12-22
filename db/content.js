// Moves the shop's content between today's JSON file and the database.
//   load(db, content)   fills an empty database
//   read(db)            gives the same content back
// `db` is a DatabaseSync from node:sqlite, with schema.sql already in it.

const PAGE_TEXTS = [
  'heroTitle',
  'heroText',
  'heroAlt',
  'goodsTitle',
  'goodsText',
  'visitTitle',
  'visitText',
  'roomAlt',
  'address',
  'town',
  'catRules',
  'menuTitle',
  'menuText',
  'aboutTitle',
  'aboutText',
  'crewText',
];

const EXTENSIONS = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' };

// The database keeps money in cents, so sums are always exact.
const toCents = (dollars) => Math.round(dollars * 100);
const toDollars = (cents) => cents / 100;

const toFlag = (value) => (value ? 1 : 0);

/** "uploads/0f3c….webp" -> "0f3c…" */
const imageId = (address) => (address ? address.replace(/^uploads\/|\.\w+$/g, '') : null);

// ---------- into the database ----------

function load(db, content) {
  const insert = (table, row) => {
    const columns = Object.keys(row);
    const places = columns.map(() => '?').join(', ');
    db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${places})`).run(...Object.values(row));
  };

  db.exec('BEGIN');
  try {
    loadShop(insert, content.shop);
    content.menu.forEach((dish, position) => loadDish(insert, dish, position));
    content.goods.forEach((product, position) => loadProduct(insert, product, position));
    content.cats.forEach((cat, position) => loadCat(insert, cat, position));
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function loadShop(insert, shop) {
  insert('shop', {
    id: 1,
    season: shop.season,
    fee_cents: toCents(shop.fee),
    free_from_cents: toCents(shop.freeFrom),
    hero_image_id: imageId(shop.heroImage),
    room_image_id: imageId(shop.roomImage),
  });
  for (const key of PAGE_TEXTS) insert('page_texts', { key, value: shop[key] });
  shop.hours.forEach(([days, times], position) => insert('opening_hours', { position, days, times }));
  shop.story.forEach(([year, text], position) => insert('story', { position, year, text }));
}

function loadDish(insert, dish, position) {
  insert('dishes', {
    id: dish.id,
    name: dish.name,
    text: dish.text,
    section: dish.section,
    price_cents: toCents(dish.price),
    art: dish.art,
    image_id: imageId(dish.image),
    loved: toFlag(dish.loved),
    visible: toFlag(dish.show),
    position,
  });
  dish.contains.forEach(([amount, name], i) =>
    insert('dish_ingredients', { dish_id: dish.id, position: i, amount, name }),
  );
  dish.steps.forEach((text, i) => insert('dish_steps', { dish_id: dish.id, position: i, text }));
}

function loadProduct(insert, product, position) {
  insert('products', {
    id: product.id,
    name: product.name,
    text: product.text,
    price_cents: toCents(product.price),
    art: product.art,
    image_id: imageId(product.image),
    choice_title: product.choice.title,
    extra_title: product.extra.title,
    visible: toFlag(product.show),
    position,
  });
  const option = { product_id: product.id };
  product.choice.items.forEach(([name, price], i) =>
    insert('product_options', { ...option, kind: 'choice', position: i, name, price_cents: toCents(price) }),
  );
  product.extra.items.forEach((name, i) =>
    insert('product_options', { ...option, kind: 'extra', position: i, name, price_cents: null }),
  );
  product.facts.forEach(([label, text], i) =>
    insert('product_facts', { product_id: product.id, position: i, label, text }),
  );
}

function loadCat(insert, cat, position) {
  insert('cats', {
    id: cat.id,
    name: cat.name,
    job: cat.job,
    line: cat.line,
    breed: cat.breed,
    age: cat.age,
    loves: cat.loves,
    art: cat.art,
    image_id: imageId(cat.image),
    position,
  });
  cat.notes.forEach((text, i) => insert('cat_notes', { cat_id: cat.id, position: i, text }));
  cat.photos.forEach((photo, i) =>
    insert('cat_photos', { cat_id: cat.id, position: i, image_id: imageId(photo.image), text: photo.text }),
  );
}

// ---------- out of the database ----------

/** One query for each table, so the number of queries does not grow with the menu. */
function read(db) {
  const all = (query) => db.prepare(query).all();

  /** Reads a table of details, and returns a function that gives the rows of one owner. */
  const detailsOf = (table, ownerColumn) => {
    const groups = new Map();
    for (const row of all(`SELECT * FROM ${table} ORDER BY ${ownerColumn}, position`)) {
      const owner = row[ownerColumn];
      if (!groups.has(owner)) groups.set(owner, []);
      groups.get(owner).push(row);
    }
    return (id) => groups.get(id) || [];
  };

  const extensions = new Map(all('SELECT id, mime FROM images').map((row) => [row.id, EXTENSIONS[row.mime]]));
  const imageAddress = (id) => (id ? `uploads/${id}.${extensions.get(id)}` : '');

  return {
    v: 1,
    shop: readShop(all, imageAddress),
    menu: readDishes(all, detailsOf, imageAddress),
    goods: readProducts(all, detailsOf, imageAddress),
    cats: readCats(all, detailsOf, imageAddress),
  };
}

function readShop(all, imageAddress) {
  const [shop] = all('SELECT * FROM shop');
  const texts = all('SELECT key, value FROM page_texts').map((row) => [row.key, row.value]);
  return {
    season: shop.season,
    fee: toDollars(shop.fee_cents),
    freeFrom: toDollars(shop.free_from_cents),
    heroImage: imageAddress(shop.hero_image_id),
    roomImage: imageAddress(shop.room_image_id),
    ...Object.fromEntries(texts),
    hours: all('SELECT * FROM opening_hours ORDER BY position').map((row) => [row.days, row.times]),
    story: all('SELECT * FROM story ORDER BY position').map((row) => [row.year, row.text]),
  };
}

function readDishes(all, detailsOf, imageAddress) {
  const ingredients = detailsOf('dish_ingredients', 'dish_id');
  const steps = detailsOf('dish_steps', 'dish_id');
  return all('SELECT * FROM dishes WHERE deleted_at IS NULL ORDER BY position').map((dish) => ({
    id: dish.id,
    name: dish.name,
    text: dish.text,
    section: dish.section,
    price: toDollars(dish.price_cents),
    art: dish.art,
    image: imageAddress(dish.image_id),
    loved: Boolean(dish.loved),
    show: Boolean(dish.visible),
    contains: ingredients(dish.id).map((row) => [row.amount, row.name]),
    steps: steps(dish.id).map((row) => row.text),
  }));
}

function readProducts(all, detailsOf, imageAddress) {
  const facts = detailsOf('product_facts', 'product_id');
  const options = detailsOf('product_options', 'product_id');
  const optionsOf = (id, kind) => options(id).filter((option) => option.kind === kind);
  return all('SELECT * FROM products WHERE deleted_at IS NULL ORDER BY position').map((product) => ({
    id: product.id,
    name: product.name,
    text: product.text,
    price: toDollars(product.price_cents),
    art: product.art,
    image: imageAddress(product.image_id),
    show: Boolean(product.visible),
    facts: facts(product.id).map((row) => [row.label, row.text]),
    choice: {
      title: product.choice_title,
      items: optionsOf(product.id, 'choice').map((row) => [row.name, toDollars(row.price_cents)]),
    },
    extra: {
      title: product.extra_title,
      items: optionsOf(product.id, 'extra').map((row) => row.name),
    },
  }));
}

function readCats(all, detailsOf, imageAddress) {
  const notes = detailsOf('cat_notes', 'cat_id');
  const photos = detailsOf('cat_photos', 'cat_id');
  return all('SELECT * FROM cats WHERE deleted_at IS NULL ORDER BY position').map((cat) => ({
    id: cat.id,
    name: cat.name,
    job: cat.job,
    line: cat.line,
    breed: cat.breed,
    age: cat.age,
    loves: cat.loves,
    notes: notes(cat.id).map((row) => row.text),
    art: cat.art,
    image: imageAddress(cat.image_id),
    photos: photos(cat.id).map((row) => ({ image: imageAddress(row.image_id), text: row.text })),
  }));
}

module.exports = { load, read };
