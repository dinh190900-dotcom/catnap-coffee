// The room on the first screen: cats on the far shelf, and on the sofa once they know the member.
import { drawing } from '../../../shared/drawings.js';
import { catPortrait } from '../../../shop/scripts/pictures.js';
import { cats, isAsleepBeside, isNear } from '../cats.js';
import { now } from '../clock.js';
import { html, trusted } from '../html.js';
import { seasonKey } from '../rules/days.js';

const EVENING = 18;
const MORNING = 6;

const list = (names) => new Intl.ListFormat('en').format(names);

/** The words for people who cannot see the drawing. */
function describe() {
  const asleep = cats.filter(isAsleepBeside).map(({ name }) => name);
  const near = cats.filter((cat) => isNear(cat) && !isAsleepBeside(cat)).map(({ name }) => name);
  const far = cats.filter((cat) => !isNear(cat)).map(({ name }) => name);
  return [
    asleep.length && `Asleep beside you: ${list(asleep)}.`,
    near.length && `On your sofa: ${list(near)}.`,
    far.length && `Watching from the shelf: ${list(far)}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** `arriving` is a cat that has just come down: see playArrival. */
export function room({ arriving = null } = {}) {
  const picture = drawing('app', 'room');
  const hour = new Date(now()).getHours();
  picture.classList.toggle('evening', hour >= EVENING || hour < MORNING);
  picture.classList.toggle('snow', seasonKey(now()).endsWith('winter'));
  for (const cat of cats) {
    const distance = isNear(cat) ? 'near' : 'far';
    const place = picture.querySelector(
      `.place[data-cat="${cat.art}"]${distance === 'near' ? '.near' : ':not(.near)'}`,
    );
    if (!place) continue;
    const portrait = catPortrait(cat);
    portrait.setAttribute('width', 220);
    portrait.setAttribute('height', 104);
    place.append(portrait);
    place.classList.toggle('awake', !isAsleepBeside(cat));
    if (cat === arriving) place.classList.add('arriving');
  }
  picture.setAttribute('role', 'img');
  picture.setAttribute('aria-label', describe());
  picture.removeAttribute('aria-hidden');
  return html`${trusted(picture.outerHTML)}`;
}

const matrixOf = (place) => place.transform.baseVal.consolidate().matrix;
const asCss = ({ x, y, scale }) => `translate(${x}px, ${y}px) scale(${scale})`;

/** Moves the cat that has just come down from its place on the shelf, once, in a low arc. */
export function playArrival(root) {
  const cat = root.querySelector('.arriving');
  if (!cat || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const shelf = root.querySelector(`.place:not(.near)[data-cat="${cat.dataset.cat}"]`);
  const [from, to] = [matrixOf(shelf), matrixOf(cat)].map(({ e, f, a }) => ({ x: e, y: f, scale: a }));
  const middle = {
    x: (from.x + to.x) / 2,
    y: Math.min(from.y, to.y) + Math.abs(to.y - from.y) * 0.25,
    scale: (from.scale + to.scale) / 2,
  };
  const landing = document.createComment('landing');
  cat.replaceWith(landing);
  root.querySelector('.travel').append(cat); // above the furniture until it lands
  const flight = cat.animate(
    [from, middle, to].map((step) => ({ transform: asCss(step) })),
    { duration: 900, easing: 'cubic-bezier(.4,0,.3,1)' },
  );
  flight.finished.then(
    () => landing.replaceWith(cat),
    () => {}, // the screen was left before it landed
  );
}
