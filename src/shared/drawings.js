// Drawings live in <template> elements that the build puts at the end of each page.
import { byId } from './dom.js';

let copies = 0;

/**
 * Copies a drawing and gives its clip paths new ids. Without that, a copy would lose
 * its shape as soon as the drawing it came from is hidden.
 */
export function copyDrawing(source, colours = []) {
  copies += 1;
  let markup = source.outerHTML.replace(/(\bid="|url\(#)([\w-]+?)(?:--\d+)?(?=["&)])/g, `$1$2--${copies}`);
  for (const [from, to] of colours) markup = markup.replaceAll(from, to);
  const holder = document.createElement('div');
  holder.innerHTML = markup;
  return holder.firstElementChild;
}

/** The template for a drawing, such as findDrawing('menu', 'latte'). */
export const findDrawing = (kind, name) => byId(`drawing-${kind}-${name}`);

/** A copy of a drawing. If there is none with that name, `fallback` is used. */
export function drawing(kind, name, fallback) {
  const template = findDrawing(kind, name) || findDrawing(kind, fallback);
  return template && copyDrawing(template.content.firstElementChild);
}
