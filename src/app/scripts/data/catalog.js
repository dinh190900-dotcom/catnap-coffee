// Everything that can be ordered, in one shape: { id, name, text, price, isDrink, section, groups }.
import rules from '../../rules.json';
import { addDays } from '../rules/days.js';
import { seasonNow } from '../../../shared/season.js';
import { roundToCents } from '../../../shared/money.js';
import { dishes, products, shop } from '../../../shop/scripts/content.js';

const SEASON_SECTIONS = ['winter', 'spring', 'summer', 'autumn'];

const group = (id) => ({ id, ...rules.choices[id] });

/** Which questions a drink needs, read from its ingredients. */
function drinkGroups(dish) {
  const has = (words) => dish.contains.some(([, name]) => words.test(name));
  return [
    group('size'),
    has(/^(?!.*(coconut|condensed)).*\bmilk\b/i) && group('milk'),
    has(/syrup|honey|sugar|condensed/i) && group('sugar'),
    has(/^ice$/i) && group('ice'),
  ].filter(Boolean);
}

/** The first choice of a product sets its price, so it becomes a difference to the product's own price. */
function productGroups({ choice, extra, price }) {
  const groups = [];
  if (choice.items.length) {
    const items = choice.items.map(([name, itsPrice]) => [name, roundToCents(itsPrice - price)]);
    groups.push({ id: 'choice', title: choice.title, items });
  }
  if (extra.items.length) {
    groups.push({ id: 'extra', title: extra.title, items: extra.items.map((name) => [name, 0]) });
  }
  return groups;
}

const fromDish = (dish) => {
  const isDrink = dish.section !== 'food';
  return {
    ...dish,
    kind: 'dish',
    isDrink,
    groups: isDrink ? drinkGroups(dish) : [],
    dineInOnly: rules.dineInOnly.includes(dish.id),
  };
};

const fromProduct = (product) => ({
  ...product,
  kind: 'product',
  isDrink: false,
  section: 'goods',
  dineInOnly: false,
  groups: productGroups(product),
});

const all = [...dishes.map(fromDish), ...products.map(fromProduct)];

export const findItem = (id) => all.find((item) => item.id === id);
export const nameOf = (id) => findItem(id)?.name ?? id;

export const defaultChoices = (item) =>
  Object.fromEntries(item.groups.map(({ id, items }) => [id, items[0][0]]));

/** The choices that differ from the usual, for one short line: 'Large · Oat milk'. */
export const choiceText = (item, chosen) =>
  item.groups
    .filter(({ id, items }) => ['choice', 'extra'].includes(id) || chosen[id] !== items[0][0])
    .map(({ id }) => chosen[id])
    .join(' · ');

const seasonOn = (time) =>
  SEASON_SECTIONS.includes(shop.season) || shop.season === 'christmas'
    ? seasonNow(shop.season).season
    : SEASON_SECTIONS[Math.floor(((new Date(time).getMonth() + 1) % 12) / 3)];

/** The parts of the menu today. The highest level sees the next season a week early. */
export function menuSections(level, now) {
  const seasons = [seasonOn(now)];
  const soon = seasonOn(addDays(now, 7));
  if (level.earlySeason && !seasons.includes(soon)) seasons.push(soon);
  const items = (section) => all.filter((item) => item.section === section);
  return [
    ...seasons.map((id, index) => ({ id, name: seasonTitle(id, now), early: index > 0, items: items(id) })),
    { id: 'coffee', name: 'Coffee', items: items('coffee') },
    { id: 'tea', name: 'Tea and others', items: items('tea') },
    { id: 'food', name: 'To eat', items: items('food') },
    { id: 'goods', name: 'For home', items: items('goods') },
  ].filter((section) => section.items.length);
}

function seasonTitle(id, now) {
  const isChristmas =
    shop.season === 'christmas' || (shop.season === 'auto' && new Date(now).getMonth() === 11);
  return id === 'winter' && isChristmas ? 'Christmas' : id[0].toUpperCase() + id.slice(1);
}

/** False for a drink of another season, or one that the owner has hidden. */
export const isOnSale = (id, level, now) =>
  menuSections(level, now).some((section) => section.items.some((item) => item.id === id));
