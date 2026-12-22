import { describe, expect, it } from 'vitest';
import { formatCustomerMoney } from './money';

describe('formatCustomerMoney', () => {
  it('shows canonical IRR amounts as their exact toman equivalent', () => {
    expect(formatCustomerMoney(913_000, 'IRR', 'en')).toBe('91,300 toman');
  });

  it('does not mislabel non-IRR legacy amounts as toman', () => {
    expect(formatCustomerMoney(10_000, 'EUR', 'en')).toContain('€');
    expect(formatCustomerMoney(10_000, 'EUR', 'en')).not.toContain('toman');
  });
});
