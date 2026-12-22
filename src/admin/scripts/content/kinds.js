// The three lists that the owner edits: dishes, products and cats.
// `fields` describes the form. The kinds of fields are in form/form.js.
import { exactMoney, money } from '../../../shared/money.js';

export const EVERYDAY_SECTIONS = { coffee: 'Coffee', tea: 'Tea and more', food: 'Something to eat' };

export const SEASON_SECTIONS = {
  winter: 'Winter and Christmas',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

const SECTIONS = { ...EVERYDAY_SECTIONS, ...SEASON_SECTIONS };

const SHOW = {
  type: 'check',
  path: 'show',
  label: 'Show in the shop',
  help: 'Untick it when it is sold out.',
};

const NAME = { type: 'text', path: 'name', label: 'Name', max: 60 };

function productPrice(product) {
  const prices = product.choice.items.map(([, price]) => price);
  if (!prices.length) return money(product.price);
  const varies = new Set(prices).size > 1;
  return (varies ? 'from ' : '') + money(Math.min(...prices));
}

const catPhoto = (index) => [
  {
    type: 'picture',
    path: `photos.${index}.image`,
    label: `Photo ${index + 1}`,
    maxSide: 700,
    drawingOf: (cat) => ['photos', `${cat.art}-${index}`],
    isLeftOut: (cat) => !cat.photos[index].text.trim(),
  },
  {
    type: 'text',
    path: `photos.${index}.text`,
    label: `Words under photo ${index + 1}`,
    max: 40,
    optional: true,
    help: 'With no picture and no words, this photo is left out.',
  },
];

export const KINDS = {
  menu: {
    tab: 'Menu',
    one: 'dish',
    page: 'menu',
    help: 'Dishes and drinks at the café. A season’s drinks show only in that season.',
    groups: SECTIONS,
    subtitle: (dish) => dish.text,
    price: (dish) => exactMoney(dish.price),
    blank: () => ({
      name: '',
      text: '',
      section: 'coffee',
      price: 0,
      art: 'latte',
      image: '',
      loved: 0,
      show: true,
      contains: [['', '']],
      steps: [],
    }),
    fields: [
      SHOW,
      NAME,
      {
        type: 'text',
        path: 'text',
        label: 'Short text',
        max: 80,
        help: 'A few words under the name, such as “Cold, no milk”.',
      },
      {
        type: 'pair',
        fields: [
          { type: 'select', path: 'section', label: 'Section', options: SECTIONS },
          { type: 'number', path: 'price', label: 'Price in dollars' },
        ],
      },
      { type: 'picture', path: 'image', label: 'Picture', maxSide: 900, choosesDrawing: true },
      {
        type: 'rows',
        path: 'contains',
        label: 'What’s in it',
        columns: [
          { name: 'Amount', narrow: true, max: 80, optional: true },
          { name: 'Ingredient', max: 300 },
        ],
        min: 1,
        max: 12,
        addLabel: 'Add an ingredient',
        help: 'Name every ingredient. Guests check this for allergies.',
      },
      {
        type: 'rows',
        path: 'steps',
        label: 'How you make it',
        columns: [{ name: 'Step', max: 300 }],
        min: 0,
        max: 8,
        addLabel: 'Add a step',
        help: 'You can leave this out.',
      },
      {
        type: 'select',
        path: 'loved',
        isNumber: true,
        label: 'Most loved',
        options: { 0: 'No', 1: 'First', 2: 'Second', 3: 'Third' },
        help: 'Three places at the top of the menu page. Seasonal drinks are left out.',
      },
    ],
  },

  goods: {
    tab: 'Store',
    one: 'product',
    page: 'store',
    help: 'Products that you deliver. The first four also show on the home page.',
    subtitle: (product) => product.text,
    price: productPrice,
    blank: () => ({
      name: '',
      text: '',
      price: 0,
      art: 'mug',
      image: '',
      show: true,
      facts: [],
      choice: { title: '', items: [] },
      extra: { title: '', items: [] },
    }),
    fields: [
      SHOW,
      NAME,
      { type: 'text', path: 'text', label: 'Short text', max: 80 },
      { type: 'picture', path: 'image', label: 'Picture', maxSide: 900, choosesDrawing: true },
      {
        type: 'number',
        path: 'price',
        label: 'Price in dollars',
        isHidden: (product) => product.choice.items.length > 0, // each size has its own price
      },
      {
        type: 'rows',
        path: 'choice.items',
        label: 'Sizes or colours',
        titlePath: 'choice.title',
        titleLabel: 'What do they choose? Such as Size, or Colour',
        columns: [
          { name: 'Choice', max: 40 },
          { name: 'Price', narrow: true, isPrice: true },
        ],
        min: 0,
        max: 8,
        addLabel: 'Add a choice',
        help: 'Each one has its own price.',
      },
      {
        type: 'rows',
        path: 'extra.items',
        label: 'A second choice, at no extra cost',
        titlePath: 'extra.title',
        titleLabel: 'What do they choose? Such as Grind',
        columns: [{ name: 'Choice', max: 40 }],
        min: 0,
        max: 8,
        addLabel: 'Add a choice',
      },
      {
        type: 'rows',
        path: 'facts',
        label: 'Details',
        columns: [
          { name: 'Label', narrow: true, max: 80 },
          { name: 'Text', max: 300 },
        ],
        min: 0,
        max: 8,
        addLabel: 'Add a detail',
      },
    ],
  },

  cats: {
    tab: 'Cats',
    one: 'cat',
    page: 'about',
    help: 'The staff on the About us page.',
    subtitle: (cat) => cat.job,
    price: () => '',
    blank: () => ({
      name: '',
      job: '',
      line: '',
      breed: '',
      age: '',
      loves: '',
      notes: [''],
      art: 'Miso',
      image: '',
      photos: [0, 1, 2].map(() => ({ image: '', text: '' })),
    }),
    fields: [
      {
        type: 'pair',
        fields: [
          { type: 'text', path: 'name', label: 'Name', max: 30 },
          { type: 'text', path: 'job', label: 'Job', max: 40 },
        ],
      },
      { type: 'text', path: 'line', label: 'Short text', max: 80 },
      {
        type: 'pair',
        fields: [
          { type: 'text', path: 'breed', label: 'Breed', max: 60 },
          { type: 'text', path: 'age', label: 'Age', max: 30 },
        ],
      },
      { type: 'text', path: 'loves', label: 'Loves', max: 120 },
      {
        type: 'rows',
        path: 'notes',
        label: 'Before you say hello',
        columns: [{ name: 'Note for visitors', max: 200 }],
        min: 1,
        max: 6,
        addLabel: 'Add a note',
      },
      { type: 'picture', path: 'image', label: 'Picture on the badge', maxSide: 600, choosesDrawing: true },
      ...[0, 1, 2].flatMap(catPhoto),
    ],
  },
};
