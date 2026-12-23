import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { BoundedAssetCache, disposeObject3DResources } from './engine';

describe('VTO asset resource ownership', () => {
  it('evicts the least-recent inactive model but never the active scene model', () => {
    const disposed = vi.fn();
    const cache = new BoundedAssetCache<object>(2, disposed);
    const active = {};
    const firstInactive = {};
    const next = {};
    cache.set('active', active);
    cache.setActive(active);
    cache.set('first', firstInactive);
    cache.set('next', next);

    expect(disposed).toHaveBeenCalledTimes(1);
    expect(disposed.mock.calls[0]?.[0]).toBe(firstInactive);
    expect(cache.size).toBe(2);
  });

  it('disposes shared geometry, material and texture exactly once', () => {
    const texture = new THREE.Texture();
    const geometry = new THREE.BoxGeometry();
    const material = new THREE.MeshStandardMaterial({ map: texture });
    const geometryDispose = vi.spyOn(geometry, 'dispose');
    const materialDispose = vi.spyOn(material, 'dispose');
    const textureDispose = vi.spyOn(texture, 'dispose');
    const root = new THREE.Group();
    root.add(new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material));

    disposeObject3DResources(root);

    expect(geometryDispose).toHaveBeenCalledTimes(1);
    expect(materialDispose).toHaveBeenCalledTimes(1);
    expect(textureDispose).toHaveBeenCalledTimes(1);
  });
});
