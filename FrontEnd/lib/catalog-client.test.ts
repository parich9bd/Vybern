import { afterEach, describe, expect, it, vi } from 'vitest';
import { getFeaturedCatalog, productImageUrl } from './catalog-client';

afterEach(() => vi.unstubAllGlobals());

describe('productImageUrl', () => {
  it('preserves absolute URLs and frontend static assets', () => {
    expect(productImageUrl('https://cdn.example.test/frame.webp')).toBe('https://cdn.example.test/frame.webp');
    expect(productImageUrl('/images/demo-products/aurelio.webp')).toBe('/images/demo-products/aurelio.webp');
  });

  it('joins API-rooted media paths to the backend origin once', () => {
    expect(productImageUrl('/api/v1/media/media-id/content')).toBe('http://localhost:3001/api/v1/media/media-id/content');
    expect(productImageUrl('api/v1/media/media-id/content')).toBe('http://localhost:3001/api/v1/media/media-id/content');
  });

  it('requests only configured featured products without a catalogue fallback', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [], meta: { page: 1, limit: 6, total: 0, totalPages: 0 } }), { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    await getFeaturedCatalog('en');
    expect(fetch).toHaveBeenCalledOnce();
    expect(String(fetch.mock.calls[0][0])).toContain('featured=true');
  });
});
