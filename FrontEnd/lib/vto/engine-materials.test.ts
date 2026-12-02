import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createLensReflectionMaterial, createOpticalLensMaterial, isLensMaterial } from './engine';

describe('VTO optical lens compositing', () => {
  it('keeps a clear optical lens transparent while preserving source properties', () => {
    const source = new THREE.MeshPhysicalMaterial({
      name: 'vittoria_lens',
      color: '#ffffff',
      opacity: .08,
      transparent: true,
      roughness: .035,
      ior: 1.52,
      iridescence: .2,
    });
    const lens = createOpticalLensMaterial(source, { opacity: .08, roughness: .035, reflection: 1 });

    expect(isLensMaterial(source, ['lens'])).toBe(true);
    expect(lens.transparent).toBe(true);
    expect(lens.opacity).toBeCloseTo(.08);
    expect(lens.depthWrite).toBe(false);
    expect(lens.ior).toBeCloseTo(1.52);
    expect(lens.iridescence).toBeCloseTo(.2);
  });

  it('adds reflections without making the transparent canvas opaque', () => {
    const reflection = createLensReflectionMaterial({ opacity: .08, roughness: .035, reflection: 1 });

    expect(reflection.transparent).toBe(true);
    expect(reflection.opacity).toBeLessThanOrEqual(.18);
    expect(reflection.depthWrite).toBe(false);
    expect(reflection.blending).toBe(THREE.CustomBlending);
    expect(reflection.blendSrcAlpha).toBe(THREE.ZeroFactor);
    expect(reflection.blendDstAlpha).toBe(THREE.OneFactor);
  });
});
