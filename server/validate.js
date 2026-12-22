// Checks the content that the admin page sends, and returns a clean copy.
// Anything that is not listed here is dropped, so the saved file always has a known shape.
const { HttpError } = require('./http');

const SECTIONS = ['coffee', 'tea', 'food', 'winter', 'spring', 'summer', 'autumn'];
const SEASONS = ['auto', 'christmas', 'winter', 'spring', 'summer', 'autumn'];
const MAX_PRICE = 9999;

// Texts of the pages: [field, name in messages, longest]
const PAGE_TEXTS = [
  ['heroTitle', 'Home title', 50],
  ['heroText', 'Home text', 160],
  ['heroAlt', 'Photo description', 300],
  ['goodsTitle', 'Store title', 80],
  ['goodsText', 'Store text on the home page', 200],
  ['visitTitle', 'Visit title', 80],
  ['visitText', 'Visit text', 200],
  ['roomAlt', 'Photo description', 300],
  ['address', 'Address', 120],
  ['town', 'Town', 60],
  ['catRules', 'Rules for the cats', 400],
  ['menuTitle', 'Menu title', 80],
  ['menuText', 'Menu text', 160],
  ['aboutTitle', 'About title', 80],
  ['aboutText', 'About text', 300],
  ['crewText', 'Text above the cats', 200],
];

const CONTROL_CHARACTERS = /[\u0000-\u0009\u000b-\u001f\u007f]/g;
const INVISIBLE_CHARACTERS = /[\s\u200b-\u200f\u2060\ufeff]/g;
const UPLOADED_PICTURE = /^uploads\/[a-f0-9]{32}\.(webp|png|jpg)$/;
const ID = /^[A-Za-z][A-Za-z0-9-]{0,40}$/;

const refuse = (message) => {
  throw new HttpError(400, message);
};

// ---------- one value ----------

const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});

function text(value, name, max, { optional = false } = {}) {
  const clean = typeof value === 'string' ? value.replace(CONTROL_CHARACTERS, '').trim() : '';
  if (!optional && !clean.replace(INVISIBLE_CHARACTERS, '')) refuse(`${name} is empty.`);
  if (clean.length > max) refuse(`${name} is too long. Use up to ${max} characters.`);
  return clean;
}

function amount(value, name, min) {
  if (!Number.isFinite(value) || value < min || value > MAX_PRICE) {
    refuse(`${name} must be between ${min} and ${MAX_PRICE}.`);
  }
  return Math.round(value * 100) / 100;
}

const price = (value, name) => amount(value, name, 0.01);

function oneOf(choices, value, name) {
  if (!choices.includes(value)) refuse(`${name} is not one of the choices.`);
  return value;
}

function picture(value, name) {
  if (!value) return '';
  if (typeof value !== 'string' || !UPLOADED_PICTURE.test(value))
    refuse(`${name} is not an uploaded picture.`);
  return value;
}

/** Ids such as "constructor" are refused too, because every JavaScript object has them. */
function id(value, name) {
  if (typeof value !== 'string' || !ID.test(value) || value in {}) refuse(`${name} has a wrong id.`);
  return value;
}

// ---------- lists ----------

function list(value, name, { min = 0, max }, checkOne) {
  const items = Array.isArray(value) ? value : [];
  if (items.length < min) refuse(`${name} needs at least ${min}.`);
  if (items.length > max) refuse(`${name} can have up to ${max}.`);
  return items.map(checkOne);
}

/** Two texts, such as ["18 g", "coffee"]. */
function pair(value, name, { firstOptional = false } = {}) {
  const [first, second] = Array.isArray(value) ? value : [];
  return [text(first, name, 80, { optional: firstOptional }), text(second, name, 300)];
}

const hasDuplicates = (values) => new Set(values).size !== values.length;

function uniqueIds(items, name) {
  if (hasDuplicates(items.map((item) => item.id))) refuse(`Two ${name} have the same id.`);
  return items;
}

// ---------- the parts of the shop ----------

function checkShop(value) {
  const shop = object(value);
  const texts = PAGE_TEXTS.map(([field, name, max]) => [field, text(shop[field], name, max)]);
  return {
    season: oneOf(SEASONS, shop.season, 'Season'),
    ...Object.fromEntries(texts),
    heroImage: picture(shop.heroImage, 'Photo'),
    roomImage: picture(shop.roomImage, 'Photo'),
    fee: amount(shop.fee, 'Delivery price', 0),
    freeFrom: amount(shop.freeFrom, 'Free delivery amount', 0),
    hours: list(shop.hours, 'Opening hours', { min: 1, max: 7 }, (row) => pair(row, 'Opening hours')),
    story: list(shop.story, 'The story', { min: 1, max: 8 }, (row) => pair(row, 'The story')),
  };
}

function checkDish(value) {
  const dish = object(value);
  const name = text(dish.name, 'Name', 60);
  return {
    id: id(dish.id, name),
    name,
    text: text(dish.text, `${name}: short text`, 80),
    section: oneOf(SECTIONS, dish.section, `${name}: section`),
    price: price(dish.price, `${name}: price`),
    art: id(dish.art, name),
    image: picture(dish.image, `${name}: picture`),
    loved: [1, 2, 3].includes(Number(dish.loved)) ? Number(dish.loved) : 0, // older files have true
    show: dish.show !== false,
    contains: list(dish.contains, `${name}: what’s in it`, { min: 1, max: 12 }, (row) =>
      pair(row, `${name}: what’s in it`, { firstOptional: true }),
    ),
    steps: list(dish.steps, `${name}: steps`, { max: 8 }, (step) => text(step, `${name}: step`, 300)),
  };
}

function checkProduct(value) {
  const product = object(value);
  const name = text(product.name, 'Name', 60);
  const choice = object(product.choice);
  const extra = object(product.extra);

  const choices = list(choice.items, `${name}: choices`, { max: 8 }, (row) => {
    const [label, cost] = Array.isArray(row) ? row : [];
    return [text(label, `${name}: choice`, 40), price(cost, `${name}: choice price`)];
  });
  const extras = list(extra.items, `${name}: second choice`, { max: 8 }, (label) =>
    text(label, `${name}: second choice`, 40),
  );
  if (hasDuplicates(choices.map(([label]) => label)) || hasDuplicates(extras)) {
    refuse(`${name}: two choices have the same name.`);
  }
  if (extras.length && !choices.length) refuse(`${name}: fill in the first choice before the second.`);

  return {
    id: id(product.id, name),
    name,
    text: text(product.text, `${name}: short text`, 80),
    price: price(product.price, `${name}: price`),
    art: id(product.art, name),
    image: picture(product.image, `${name}: picture`),
    show: product.show !== false,
    facts: list(product.facts, `${name}: details`, { max: 8 }, (row) => pair(row, `${name}: details`)),
    choice: {
      title: text(choice.title, `${name}: name of the choice`, 30, { optional: !choices.length }),
      items: choices,
    },
    extra: {
      title: text(extra.title, `${name}: name of the second choice`, 30, { optional: !extras.length }),
      items: extras,
    },
  };
}

function checkCat(value) {
  const cat = object(value);
  const name = text(cat.name, 'Name', 30);
  return {
    id: id(cat.id, name),
    name,
    job: text(cat.job, `${name}: job`, 40),
    line: text(cat.line, `${name}: short text`, 80),
    breed: text(cat.breed, `${name}: breed`, 60),
    age: text(cat.age, `${name}: age`, 30),
    loves: text(cat.loves, `${name}: loves`, 120),
    notes: list(cat.notes, `${name}: notes for visitors`, { min: 1, max: 6 }, (note) =>
      text(note, `${name}: note`, 200),
    ),
    art: id(cat.art, name),
    image: picture(cat.image, `${name}: picture`),
    photos: list(cat.photos, `${name}: photos`, { min: 3, max: 3 }, (value) => {
      const photo = object(value);
      return {
        image: picture(photo.image, `${name}: photo`),
        text: text(photo.text, `${name}: words under the photo`, 40, { optional: true }),
      };
    }),
  };
}

function checkContent(value) {
  const content = object(value);
  return {
    v: 1,
    shop: checkShop(content.shop),
    menu: uniqueIds(list(content.menu, 'The menu', { min: 1, max: 120 }, checkDish), 'dishes'),
    goods: uniqueIds(list(content.goods, 'The store', { min: 1, max: 60 }, checkProduct), 'products'),
    cats: uniqueIds(list(content.cats, 'The cats', { min: 1, max: 24 }, checkCat), 'cats'),
  };
}

module.exports = { checkContent };
