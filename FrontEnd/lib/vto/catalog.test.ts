import { describe, expect, it } from 'vitest';
import { resolveVtoProduct, vtoProductOptions, vtoProducts } from './catalog';

describe('VTO catalogue registry', () => {
  it('maps every demo product to its own manifest', () => {
    const demos = vtoProducts.filter((product) => product.id.startsWith('demo:'));
    expect(demos).toHaveLength(6);
    expect(new Set(demos.map((product) => product.manifest)).size).toBe(6);
    expect(demos.every((product) => product.manifest.includes(product.id.replace('demo:', 'demo-')))).toBe(true);
  });

  it('does not resolve an unknown product to an unrelated frame', () => {
    expect(resolveVtoProduct('demo:unknown')).toBeNull();
  });

  it('keeps Khronos out of customer product options', () => {
    expect(vtoProductOptions().some((product) => product.id === 'reference:khronos')).toBe(false);
    expect(vtoProductOptions(true).some((product) => product.id === 'reference:khronos')).toBe(true);
  });
});
