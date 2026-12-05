import { describe, expect, it } from 'vitest';
import { escapeCsv } from './reports.routes.js';

describe('report CSV escaping', () => {
  it('quotes values and prevents spreadsheet formula evaluation', () => {
    expect(escapeCsv('normal, value')).toBe('"normal, value"');
    expect(escapeCsv('=HYPERLINK("https://example.test")')).toBe('"\'=HYPERLINK(""https://example.test"")"');
  });

  it('renders nullable analytics values as an empty field', () => {
    expect(escapeCsv(null)).toBe('""');
    expect(escapeCsv(undefined)).toBe('""');
  });
});
