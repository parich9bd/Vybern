import { describe, expect, it } from 'vitest';
import { promotionalPrice } from './promotion.service.js';

describe('promotionalPrice', () => {
  it('caps fixed discounts and rounds percentage discounts down in minor units', () => {
    expect(promotionalPrice(1_001, { type: 'PERCENTAGE', amount: 15 })).toEqual({ originalMinor: 1_001, finalMinor: 851, discountMinor: 150 });
    expect(promotionalPrice(500, { type: 'FIXED', amount: 800 })).toEqual({ originalMinor: 500, finalMinor: 0, discountMinor: 500 });
  });
  it('rounds percentage promotions down to whole toman', () => {
    expect(promotionalPrice(1_010, { type: 'PERCENTAGE', amount: 33 })).toEqual({ originalMinor: 1_010, finalMinor: 680, discountMinor: 330 });
  });
});
