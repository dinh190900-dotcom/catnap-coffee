/** $4 or $4.50: for prices on their own. */
export const money = (amount) => '$' + (Number.isInteger(amount) ? amount : amount.toFixed(2));

/** Always two decimals, $4.00: for columns and price tags that stand side by side. */
export const exactMoney = (amount) => '$' + amount.toFixed(2);

export const roundToCents = (amount) => Math.round(amount * 100) / 100;
