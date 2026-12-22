// Works out the new content after a change to one item. Nothing here touches the page.
import { EVERYDAY_SECTIONS } from '../content/kinds.js';
import { MAX_PRICE } from '../form/price.js';
import { copy } from '../values.js';

const MOST_LOVED = 3;

const randomEnd = () => Math.random().toString(36).slice(2, 6).padEnd(4, '0');

/**
 * An id from the name, such as "honey-toast-k3x9". The end is by chance, so that a new item never
 * takes the place of a deleted one that a customer still has in the basket.
 */
function newId(name, items) {
  const letters = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+|-+$/g, '')
    .slice(0, 30);
  const base = letters || 'item';
  let id;
  do id = `${base}-${randomEnd()}`;
  while (items.some((item) => item.id === id));
  return id;
}

/** With prices for each size, the single price is hidden, but it still must be a real price. */
function withRealPrice(item) {
  if (item.price === undefined || (item.price >= 0.01 && item.price <= MAX_PRICE)) return item;
  return { ...item, price: item.choice?.items[0]?.[1] ?? 0.01 };
}

/** Returns { next, id }: the content with the draft in it, and the id of the item. */
export function withDraft(content, { tab, id, draft }) {
  const next = copy(content);
  const item = withRealPrice(copy(draft));
  if (id) {
    next[tab][next[tab].findIndex((other) => other.id === id)] = item;
    return { next, id };
  }
  item.id = newId(item.name, next[tab]);
  next[tab].push(item);
  return { next, id: item.id };
}

export function withoutItem(content, tab, id) {
  const next = copy(content);
  next[tab] = next[tab].filter((item) => item.id !== id);
  return next;
}

export function withItemAt(content, tab, item, index) {
  const next = copy(content);
  next[tab].splice(index, 0, item);
  return next;
}

/** Moves an item to the place of another one. */
export function withMovedItem(content, tab, id, targetId) {
  const next = copy(content);
  const from = next[tab].findIndex((item) => item.id === id);
  const to = next[tab].findIndex((item) => item.id === targetId);
  const [item] = next[tab].splice(from, 1);
  next[tab].splice(to, 0, item);
  return next;
}

const isMostLoved = (dish) => Boolean(dish?.loved && dish.section in EVERYDAY_SECTIONS);

/** The menu page has room for three. Returns a message when this dish would be the fourth. */
export function tooManyLoved(content, { tab, id, draft }) {
  if (tab !== 'menu' || !isMostLoved(draft)) return '';
  if (isMostLoved(content.menu.find((dish) => dish.id === id))) return ''; // it already was one
  const loved = content.menu.filter((dish) => dish.id !== id && isMostLoved(dish));
  if (loved.length < MOST_LOVED) return '';
  const names = loved.map((dish) => dish.name).join(', ');
  return `Only three can be Most loved. Now: ${names}. Untick one of them first.`;
}
