// Which season's drinks to show: by date, or as the owner chose.
import { shop } from './content.js';

const DECEMBER = 11;
const SEASONS = ['winter', 'spring', 'summer', 'autumn'];

const month = new Date().getMonth();
const seasonByDate = SEASONS[Math.floor(((month + 1) % 12) / 3)];

export const isDecember = month === DECEMBER;
export const isChristmas = shop.season === 'auto' ? isDecember : shop.season === 'christmas';

/** The section of the menu that holds this season's drinks. Christmas uses the winter ones. */
export const season = isChristmas ? 'winter' : shop.season === 'auto' ? seasonByDate : shop.season;

export const seasonName = isChristmas ? 'Christmas' : season;
