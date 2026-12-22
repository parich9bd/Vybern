import { describe, expect, it } from 'vitest';
import { isWholeToman, roundDiscountDownToWholeToman } from './money.js';

describe('Iranian money policy', () => {
  it('accepts only whole-toman IRR values', () => { expect(isWholeToman(800_000)).toBe(true); expect(isWholeToman(800_001)).toBe(false); });
  it('rounds percentage discounts down to a whole toman', () => { expect(roundDiscountDownToWholeToman(333)).toBe(330); expect(roundDiscountDownToWholeToman(9)).toBe(0); });
});
