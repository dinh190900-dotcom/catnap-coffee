// The owner's words and photos: titles, hours, the story, delivery terms and the cats on staff.
import { byId, create, selectAll } from '../../../shared/dom.js';
import { money } from '../../../shared/money.js';
import { cats, safePicture, shop } from '../content.js';
import { catPortrait } from '../pictures.js';
import { openCatProfile } from '../windows/cat-profile.js';
import { fillList } from './shelves.js';

function deliveryTerms() {
  if (!shop.fee) return `We deliver in ${shop.town} for free.`;
  const free = shop.freeFrom ? `, or free from ${money(shop.freeFrom)}` : '';
  return `We deliver in ${shop.town} for ${money(shop.fee)}${free}.`;
}

const hoursRow = ([days, times]) => create('span', {}, `${days} `, create('b', { textContent: times }));

const storyItem = ([year, text]) =>
  create('li', {}, create('b', { textContent: year }), create('p', { textContent: text }));

const badge = (cat) =>
  create(
    'li',
    {},
    create(
      'button',
      {
        type: 'button',
        className: 'badge',
        ariaLabel: `Meet ${cat.name}, ${cat.job}`,
        'aria-haspopup': 'dialog',
        data: { cat: cat.id },
        on: { click: () => openCatProfile(cat) },
      },
      create('span', { className: 'badge-clip' }),
      create('span', { className: 'badge-face' }, catPortrait(cat)),
      create('b', { textContent: cat.name }),
      create('span', { className: 'badge-job', textContent: cat.job }),
      create('small', { textContent: cat.line }),
    ),
  );

function fillPhotos() {
  byId('hero-photo').alt = shop.heroAlt;
  if (safePicture(shop.heroImage)) {
    byId('hero-photo').src = shop.heroImage;
    // The breathing cats and the steam are cut to fit the first photo only.
    selectAll('.breathing-cat, .steam').forEach((layer) => layer.remove());
    byId('hero-pause').hidden = true;
  }
  for (const photo of selectAll('.room')) {
    photo.alt = shop.roomAlt;
    if (safePicture(shop.roomImage)) photo.src = shop.roomImage;
  }
}

export function fillShopDetails() {
  for (const element of selectAll('[data-text]')) element.textContent = shop[element.dataset.text];
  byId('delivery-terms').textContent = deliveryTerms();
  fillList('opening-hours', shop.hours.map(hoursRow));
  byId('footer-hours').textContent = shop.hours.map((row) => row.join(', ')).join(' · ');
  fillList('story-list', shop.story.map(storyItem));
  fillList('cat-list', cats.map(badge));
  fillPhotos();
}
