// Safe templates: html`<b>${name}</b>` escapes every value that is not itself made with html`…`.

class Markup {
  constructor(text) {
    this.text = text;
  }
  toString() {
    return this.text;
  }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeText = (text) => text.replace(/[&<>"']/g, (sign) => ENTITIES[sign]);

function show(value) {
  if (value === null || value === undefined || value === true || value === false) return '';
  if (Array.isArray(value)) return value.map(show).join('');
  return value instanceof Markup ? value.text : escapeText(String(value));
}

export const html = (parts, ...values) =>
  new Markup(parts.reduce((text, part, index) => text + show(values[index - 1]) + part));

/** Markup that is already safe, such as our own drawings. */
export const trusted = (text) => new Markup(text);
