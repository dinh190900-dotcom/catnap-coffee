// Which season's drinks this visit shows.
import { seasonNow } from '../../shared/season.js';
import { shop } from './content.js';

export const { isChristmas, season } = seasonNow(shop.season);

export const seasonName = isChristmas ? 'Christmas' : season;
