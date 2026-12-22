// Small helpers for finding and making elements.

export const byId = (id) => document.getElementById(id);

export const selectAll = (selector, root = document) => [...root.querySelectorAll(selector)];

/**
 * Makes an element. `on` holds event handlers and `data` holds data attributes;
 * everything else is set as a property when there is one, and as an attribute when there is not.
 *
 *   create('button', { type: 'button', textContent: 'Save', on: { click: save } })
 */
export function create(tag, { on = {}, data = {}, ...props } = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name in element) element[name] = value;
    else element.setAttribute(name, value);
  }
  for (const [event, handler] of Object.entries(on)) element.addEventListener(event, handler);
  Object.assign(element.dataset, data);
  element.append(...children);
  return element;
}

export function createSvg(tag, attributes = {}, text = '') {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.textContent = text;
  return element;
}
