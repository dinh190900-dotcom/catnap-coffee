// What the shop shows, and a few questions about it that several parts ask.
import { hasServer, pageContent, PREVIEW_PREFIX, readDemoContent } from '../../shared/content.js';

function readPreview() {
  if (window.parent === window || !window.name.startsWith(PREVIEW_PREFIX)) return null;
  try {
    return JSON.parse(window.name.slice(PREVIEW_PREFIX.length));
  } catch {
    return null;
  }
}

const content = readPreview() || (!hasServer && readDemoContent()) || pageContent;

export const shop = content.shop;
export const dishes = content.menu.filter((dish) => dish.show);
export const products = content.goods.filter((product) => product.show);
export const cats = content.cats;

/** In a preview, the id of the thing that the owner is editing. */
export const previewItemId = content.at;

export const EVERYDAY_SECTIONS = ['coffee', 'tea', 'food'];

const SAFE_PICTURE = /^(uploads\/[a-f0-9]{32}\.(webp|png|jpg)|data:image\/(png|jpeg|webp);base64,[\w+/=]+)$/;

/** Only our own uploads may be shown. Anything else counts as no picture. */
export const safePicture = (url) => (SAFE_PICTURE.test(url || '') ? url : '');

export const findProduct = (id) => products.find((product) => product.id === id);
export const findCat = (id) => cats.find((cat) => cat.id === id) || cats[0];

/**
 * What a customer chooses for a product. The first group sets the price, such as Size.
 * The second one is free, such as Grind.
 */
export function optionGroups({ choice, extra }) {
  const groups = [];
  if (choice.items.length) groups.push({ title: choice.title, names: choice.items.map(([name]) => name) });
  if (extra.items.length) groups.push({ title: extra.title, names: extra.items });
  return groups;
}

export function unitPrice(product, options) {
  const priced = product.choice.items.find(([name]) => name === options[0]);
  return priced ? priced[1] : product.price;
}

export const deliveryFee = (itemsTotal) =>
  !shop.fee || (shop.freeFrom && itemsTotal >= shop.freeFrom) ? 0 : shop.fee;
