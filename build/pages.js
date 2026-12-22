// Puts one HTML page together. A page may use these tags:
//   {{ include "partials/footer.html" }}   another file from the same folder
//   {{ drawing "decor/parcel" }}           a drawing from src/drawings
//   {{ pattern "paw" }}                    the shapes of a pattern, without the <svg> around them
//   {{ drawings }}                         every drawing that the scripts can use, as templates
//   {{ content }}                          the shop's first content, as JSON
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '../src');
const DRAWINGS = path.join(SRC, 'drawings');

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8'));
const escapeAttribute = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

let used = 0;

/** Reads a drawing on one line. Its clip paths get ids that no other drawing on the page has. */
function readDrawing(name) {
  used += 1;
  return fs
    .readFileSync(path.join(DRAWINGS, `${name}.svg`), 'utf8')
    .replace(/\s*\n\s*/g, '')
    .replace(' xmlns="http://www.w3.org/2000/svg"', '')
    .replace(/(\bid="|url\(#)(clip-\d+)/g, `$1drawing-${used}-$2`);
}

const readPattern = (name) => readDrawing(`patterns/${name}`).replace(/^<svg[^>]*>|<\/svg>$/g, '');

/** The kinds that the owner can choose from, and where their names are in the content. */
const CHOICES = { menu: 'menu', goods: 'goods', cats: 'cats' };

function template(kind, name, content, labels) {
  const attributes = { id: `drawing-${kind}-${name}` };
  if (CHOICES[kind]) {
    const item = content[CHOICES[kind]].find((entry) => entry.art === name);
    attributes['data-kind'] = kind;
    attributes['data-name'] = item ? item.name : name;
    if (kind === 'menu' && item) attributes['data-ingredients'] = JSON.stringify(item.contains);
    if (labels[name]) attributes['data-labels'] = JSON.stringify(labels[name]);
  }
  const text = Object.entries(attributes)
    .map(([key, value]) => `${key}="${escapeAttribute(value)}"`)
    .join(' ');
  return `<template ${text}>${readDrawing(`${kind}/${name}`)}</template>`;
}

function allTemplates() {
  const content = readJson('content.json');
  const labels = readJson('drawings/labels.json');
  const names = (kind) => {
    const files = fs.readdirSync(path.join(DRAWINGS, kind)).map((file) => path.basename(file, '.svg'));
    const order = (content[CHOICES[kind]] || []).map((item) => item.art);
    return files.sort((a, b) => order.indexOf(a) - order.indexOf(b) || a.localeCompare(b));
  };
  const templates = ['menu', 'goods', 'cats', 'faces', 'photos'].flatMap((kind) =>
    names(kind).map((name) => template(kind, name, content, labels)),
  );
  templates.push(`<template id="drawing-decor-rosette">${readDrawing('decor/rosette')}</template>`);
  return templates.join('\n');
}

const contentAsJson = () => JSON.stringify(readJson('content.json')).replaceAll('<', '\\u003c');

function renderPage(folder, file = 'index.html') {
  const html = fs.readFileSync(path.join(folder, file), 'utf8').trimEnd();
  return html.replace(/{{\s+(\w+)(?:\s+"([^"]+)")?\s+}}/g, (tag, command, name) => {
    if (command === 'include') return renderPage(folder, name);
    if (command === 'drawing') return readDrawing(name);
    if (command === 'pattern') return readPattern(name);
    if (command === 'drawings') return allTemplates();
    if (command === 'content') return contentAsJson();
    throw new Error(`${file}: unknown tag ${tag}`);
  });
}

module.exports = { renderPage };
