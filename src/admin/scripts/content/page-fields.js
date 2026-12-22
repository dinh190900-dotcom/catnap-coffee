// The form for the words, photos and hours of the pages.
import { SEASON_SECTIONS } from './kinds.js';

const heading = (label) => ({ type: 'heading', label });
const text = (path, label, max) => ({ type: 'text', path, label, max });
const pair = (...fields) => ({ type: 'pair', fields });

const PHOTO_DESCRIPTION = 'Describe the photo for people who cannot see it';

const SEASONS = {
  auto: 'By date (December is Christmas)',
  christmas: 'Christmas',
  ...SEASON_SECTIONS,
  winter: 'Winter',
};

export const PAGE_FIELDS = [
  heading('Season'),
  { type: 'select', path: 'season', label: 'Drinks on show', options: SEASONS },

  heading('Home page'),
  text('heroTitle', 'Big title', 50),
  text('heroText', 'Text below', 160),
  {
    type: 'picture',
    path: 'heroImage',
    label: 'Big photo',
    maxSide: 1800,
    firstPhoto: 'assets/images/cafe.webp',
    wide: true,
    help: 'A new photo stands still. The sleeping cats only breathe in the first one.',
  },
  text('heroAlt', PHOTO_DESCRIPTION, 300),

  heading('Visit us'),
  text('visitTitle', 'Title', 80),
  text('visitText', 'Text', 200),
  pair(text('address', 'Address', 120), text('town', 'Town you deliver in', 60)),
  {
    type: 'rows',
    path: 'hours',
    label: 'Opening hours',
    columns: [
      { name: 'Days', max: 80 },
      { name: 'Times', max: 300 },
    ],
    min: 1,
    max: 7,
    addLabel: 'Add days',
  },
  { type: 'textarea', path: 'catRules', label: 'Visiting the cats', max: 400 },
  {
    type: 'picture',
    path: 'roomImage',
    label: 'Photo of the room',
    maxSide: 1200,
    firstPhoto: 'assets/images/room.webp',
    help: 'Also in the window on the About us page.',
  },
  text('roomAlt', PHOTO_DESCRIPTION, 300),

  heading('Menu page'),
  text('menuTitle', 'Title', 80),
  text('menuText', 'Text', 160),

  heading('Store'),
  text('goodsTitle', 'Title', 80),
  text('goodsText', 'Text on the home page', 200),
  pair(
    { type: 'number', path: 'fee', label: 'Delivery price in dollars', canBeZero: true },
    {
      type: 'number',
      path: 'freeFrom',
      label: 'Free delivery from, in dollars',
      canBeZero: true,
      help: '0 means never free.',
    },
  ),

  heading('About us'),
  text('aboutTitle', 'Title', 80),
  { type: 'textarea', path: 'aboutText', label: 'Text', max: 300 },
  {
    type: 'rows',
    path: 'story',
    label: 'The story',
    columns: [
      { name: 'Year', narrow: true, max: 80 },
      { name: 'What happened', max: 300 },
    ],
    min: 1,
    max: 8,
    addLabel: 'Add a year',
  },
  text('crewText', 'Text above the cats', 200),
];
