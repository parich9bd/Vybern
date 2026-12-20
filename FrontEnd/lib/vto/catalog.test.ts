import { describe, expect, it } from 'vitest';
import { vtoProductFromCatalog } from './catalog';

const product = (tryOn: unknown) => ({ id: 'frame-1', slug: 'frame', name: 'Frame', description: null, price: { amountMinor: 1, currency: 'EUR' }, category: { slug: 'optical', name: 'Optical' }, images: [], variants: [], tryOn }) as never;
const calibration = { originM: [0, 0, 0], rotationDeg: [0, 0, 0], offsetMm: [0, 0, 0], tiltDeg: 8, scale: 1, anchorBlend: .3 };

describe('API VTO catalogue adapter', () => {
  it('only enables complete, local GLB assets', () => {
    expect(vtoProductFromCatalog(product({ available: true, modelUrl: '/virtual-try-on/products/frame.glb', modelFormat: 'GLB', dimensionsMm: { frameWidth: 140, lensWidth: 50, bridgeWidth: 18, templeLength: 145 }, calibration }) as never)?.manifest.asset.file).toBe('/virtual-try-on/products/frame.glb');
    expect(vtoProductFromCatalog(product({ available: true, modelUrl: 'https://example.test/frame.glb', modelFormat: 'GLB', dimensionsMm: { frameWidth: 140, lensWidth: 50, bridgeWidth: 18, templeLength: 145 }, calibration }) as never)).toBeNull();
  });
});
