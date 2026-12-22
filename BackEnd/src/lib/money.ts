/** IRR remains canonical; every new commercial value must be a whole toman. */
export const IRR_PER_TOMAN = 10;

export function isWholeToman(amountIrr: number): boolean {
  return Number.isSafeInteger(amountIrr) && amountIrr % IRR_PER_TOMAN === 0;
}

/**
 * Discount policy: always round the calculated discount down to a whole toman.
 * This never over-discounts and keeps the resulting payable amount whole-toman.
 */
export function roundDiscountDownToWholeToman(amountIrr: number): number {
  return Math.floor(Math.max(0, amountIrr) / IRR_PER_TOMAN) * IRR_PER_TOMAN;
}
