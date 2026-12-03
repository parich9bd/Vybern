import { describe, expect, it } from 'vitest';
import { productImageUrl } from './catalog-client';

describe('productImageUrl', () => {
  it('preserves absolute URLs and frontend static assets', () => {
    expect(productImageUrl('https://cdn.example.test/frame.webp')).toBe('https://cdn.example.test/frame.webp');
    expect(productImageUrl('/images/demo-products/aurelio.webp')).toBe('/images/demo-products/aurelio.webp');
  });

  it('joins API-rooted media paths to the backend origin once', () => {
    expect(productImageUrl('/api/v1/media/media-id/content')).toBe('http://localhost:3001/api/v1/media/media-id/content');
    expect(productImageUrl('api/v1/media/media-id/content')).toBe('http://localhost:3001/api/v1/media/media-id/content');
  });
});
