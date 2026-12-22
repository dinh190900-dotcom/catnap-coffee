// A dish: what is in it and how it is made. Dishes are sold at the café only.
import { create, createSvg } from '../../../shared/dom.js';
import { exactMoney } from '../../../shared/money.js';
import { dishPicture, pictureLabels } from '../pictures.js';
import { factList, openDetail, ROOMY_VIEW, textList } from './detail.js';

const LABEL_X = 168;
const LABEL_WIDTH = 16; // letters
const LINE_HEIGHT = 13;
const VIEW_WITH_LABELS = '0 14 272 226';

function wrapWords(text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (longer.length > width) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}

/** A line from the drink to its label. The labels appear one after the other. */
function callout({ x, y, text }, index) {
  const group = createSvg('g', { class: 'callout', style: `--n:${index}` });
  group.append(
    createSvg('path', { class: 'callout-line', d: `M${x} ${y}H164` }),
    createSvg('circle', { cx: x, cy: y, r: 1.8, fill: '#fff', stroke: '#8b8175', 'stroke-width': 0.8 }),
  );
  const lines = wrapWords(text, LABEL_WIDTH);
  lines.forEach((line, i) => {
    const lineY = y + 3.6 + (i - (lines.length - 1) / 2) * LINE_HEIGHT;
    group.append(createSvg('text', { x: LABEL_X, y: lineY }, line));
  });
  return group;
}

export function openDish(dish) {
  const labels = pictureLabels(dish);
  const picture = dishPicture(dish);
  picture.setAttribute('viewBox', labels.length ? VIEW_WITH_LABELS : ROOMY_VIEW);
  picture.append(...labels.map(callout));

  const body = [create('h3', { textContent: 'What’s in it' }), factList(dish.contains)];
  if (dish.steps.length) {
    body.push(create('h3', { textContent: 'How we make it' }), textList('ol', 'steps', dish.steps));
  }
  openDetail({ name: dish.name, text: dish.text, note: exactMoney(dish.price), picture, body });
}
