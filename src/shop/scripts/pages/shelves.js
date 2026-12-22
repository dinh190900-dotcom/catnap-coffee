// Fills the shelves on the home, menu and store pages.
import { byId, create } from '../../../shared/dom.js';
import { drawing } from '../../../shared/drawings.js';
import { exactMoney, money } from '../../../shared/money.js';
import { dishes, EVERYDAY_SECTIONS, products } from '../content.js';
import { dishPicture, productPicture } from '../pictures.js';
import { isChristmas, season, seasonName } from '../season.js';
import { openDish } from '../windows/dish.js';
import { openProduct } from '../windows/product.js';

const ON_HOME = 4;
const MOST_LOVED = 3;

/** Fills a list. The count lets the styles centre a shelf with only one or two things. */
export function fillList(id, items) {
  const list = byId(id);
  list.replaceChildren(...items);
  list.dataset.count = items.length;
}

const hideWhenEmpty = (id, selector, items) => (byId(id).closest(selector).hidden = !items.length);

function shelfItem(item, picture, { price, rosette, action }) {
  const plank = create('span', { className: 'plank' });
  if (price) plank.append(create('i', { className: 'price-tag', textContent: price }));
  const parts = [
    picture,
    ...(rosette ? [create('span', { className: 'rosette' }, drawing('decor', 'rosette'))] : []),
    plank,
    create('b', { textContent: item.name }),
    create('small', { textContent: item.text }),
  ];
  return create('li', {}, create(action.tag, action.props, ...parts));
}

const opens = (data, open) => ({
  tag: 'button',
  props: { type: 'button', 'aria-haspopup': 'dialog', data, on: { click: open } },
});

const dishItem = (dish, { price = exactMoney(dish.price), rosette = false } = {}) =>
  shelfItem(dish, dishPicture(dish), {
    price,
    rosette,
    action: opens({ dish: dish.id }, () => openDish(dish)),
  });

const pricesOf = ({ choice, price }) =>
  choice.items.length ? choice.items.map(([, optionPrice]) => optionPrice) : [price];
const lowestPrice = (product) => Math.min(...pricesOf(product));

/** `show` writes the price: all tags on a shelf use the same style. */
function productItem(product, show) {
  const lowest = lowestPrice(product);
  const varies = pricesOf(product).some((price) => price !== lowest);
  return shelfItem(product, productPicture(product), {
    price: (varies ? 'from ' : '') + show(lowest),
    action: opens({ product: product.id }, () => openProduct(product)),
  });
}

const productLink = (product) =>
  shelfItem(product, productPicture(product), { action: { tag: 'a', props: { href: '#store' } } });

function fillEveryday() {
  for (const section of EVERYDAY_SECTIONS) {
    const items = dishes.filter((dish) => dish.section === section);
    fillList(
      `${section}-list`,
      items.map((dish) => dishItem(dish, { rosette: Boolean(dish.loved) })),
    );
    hideWhenEmpty(`${section}-list`, '.menu-group', items);
  }
  const everyday = dishes.filter((dish) => EVERYDAY_SECTIONS.includes(dish.section));
  hideWhenEmpty('coffee-list', '.section', everyday);

  const loved = everyday
    .filter((dish) => dish.loved)
    .sort((a, b) => a.loved - b.loved)
    .slice(0, MOST_LOVED);
  fillList(
    'loved-list',
    loved.map((dish) => dishItem(dish)),
  );
  byId('loved-list').closest('.menu-card').classList.toggle('alone', !loved.length);
}

function fillSeason() {
  const drinks = dishes.filter((dish) => dish.section === season);
  document.documentElement.classList.toggle('xmas', isChristmas);
  for (const id of ['home-season', 'menu-season']) {
    byId(id).dataset.season = season;
    hideWhenEmpty(id, '.section', drinks);
  }
  fillList(
    'home-season-list',
    drinks.slice(0, ON_HOME).map((dish) => dishItem(dish, { price: '' })),
  );
  fillList(
    'menu-season-list',
    drinks.map((dish) => dishItem(dish)),
  );
  byId('home-season-title').textContent = `Our ${seasonName} drinks`;
  byId('menu-season-title').textContent = `${seasonName[0].toUpperCase()}${seasonName.slice(1)} drinks`;
  byId('menu-season-text').textContent = `Only here this ${seasonName}.`;
}

function fillStore() {
  const onHome = products.slice(0, ON_HOME);
  const show = products.map(lowestPrice).every(Number.isInteger) ? money : exactMoney;
  fillList(
    'store-list',
    products.map((product) => productItem(product, show)),
  );
  fillList('home-goods-list', onHome.map(productLink));
  hideWhenEmpty('home-goods-list', '.section', onHome);
  if (!products.length) {
    byId('store-list').after(
      create('p', { textContent: 'Nothing to deliver today. Please come back soon.' }),
    );
  }
}

export function fillShelves() {
  fillEveryday();
  fillSeason();
  fillStore();
}
