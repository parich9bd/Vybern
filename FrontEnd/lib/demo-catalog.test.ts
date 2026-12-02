import { describe, expect, it } from 'vitest';
import { searchDemoCatalog } from './demo-catalog';

describe('development demo catalogue search', () => {
  it('finds all visible demo models by exact name, prefix and minor typo', () => {
    expect(searchDemoCatalog('en', 'Valentino').data[0]?.name).toBe('VALENTINO');
    expect(searchDemoCatalog('en', 'val').data[0]?.name).toBe('VALENTINO');
    expect(searchDemoCatalog('en', 'Valentno').data[0]?.name).toBe('VALENTINO');
    expect(searchDemoCatalog('en', 'Lorenzoo').data[0]?.name).toBe('LORENZO');
    expect(searchDemoCatalog('en', 'Marceloo').data[0]?.name).toBe('MARCELLO');
    expect(searchDemoCatalog('en', 'Vittora').data[0]?.name).toBe('VITTORIA');
  });

  it('uses actual variant colours and supported localised category terms', () => {
    expect(searchDemoCatalog('en', 'black').data.map((item) => item.name)).toContain('VALENTINO');
    expect(searchDemoCatalog('en', 'titanium').data.map((item) => item.name)).toContain('MARCELLO');
    expect(searchDemoCatalog('fa', 'عینک طبی').meta.total).toBe(6);
    expect(searchDemoCatalog('fa', 'فریم مشکی').data.map((item) => item.name)).toContain('VALENTINO');
    expect(searchDemoCatalog('de', 'Titanbrille').data.map((item) => item.name)).toContain('MARCELLO');
  });

  it('does not return arbitrary inventory for unsupported attributes or unrelated terms', () => {
    expect(searchDemoCatalog('en', 'cat eye').data).toHaveLength(0);
    expect(searchDemoCatalog('de', 'Sonnenbrille').data).toHaveLength(0);
    expect(searchDemoCatalog('en', 'unrelated-query').data).toHaveLength(0);
  });

  it('indexes the existing accessory preview collection without inventing a detail route', () => {
    expect(searchDemoCatalog('en', 'accessories').data.map((item) => item.name)).toContain('VYBERN MILANO');
    expect(searchDemoCatalog('fa', 'لوازم جانبی').data.map((item) => item.name)).toContain('وایبرن میلانو');
    expect(searchDemoCatalog('de', 'Zubehör').data.map((item) => item.name)).toContain('VYBERN MILANO');
  });
});
