// Which season it is: by date, or as the owner chose.

const DECEMBER = 11;
const SEASONS = ['winter', 'spring', 'summer', 'autumn'];

const month = () => new Date().getMonth();

/** Asked again each time, because a page can stay open over New Year. */
export const isDecember = () => month() === DECEMBER;

/** `season` is the section of the menu to show. Christmas uses the winter drinks. */
export function seasonNow(setting) {
  const isChristmas = setting === 'christmas' || (setting === 'auto' && isDecember());
  if (isChristmas) return { isChristmas, season: 'winter' };
  const byDate = SEASONS[Math.floor(((month() + 1) % 12) / 3)];
  return { isChristmas, season: setting === 'auto' ? byDate : setting };
}
