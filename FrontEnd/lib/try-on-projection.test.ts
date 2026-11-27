import { describe, expect, it } from 'vitest';
import { mapVideoPoint, viewportPointToWorld } from './try-on-projection';

describe('mapVideoPoint', () => {
  it('accounts for centre crop when cover fills a portrait viewport', () => {
    const point = mapVideoPoint({ x: 0.5, y: 0.5 }, { sourceWidth: 1280, sourceHeight: 720, width: 390, height: 844, mirrored: false });
    expect(point).toEqual({ x: 195, y: 422 });
  });

  it('mirrors after cover crop, matching the CSS camera preview', () => {
    const point = mapVideoPoint({ x: 0.25, y: 0.5 }, { sourceWidth: 1280, sourceHeight: 720, width: 400, height: 400, mirrored: true });
    expect(point.x).toBeCloseTo(400 - (0.25 * (400 / 720) * 1280 - (400 / 720 * 1280 - 400) / 2));
    expect(point.y).toBeCloseTo(200);
  });
});

describe('viewportPointToWorld', () => {
  it('maps viewport centre to the camera optical axis', () => {
    expect(viewportPointToWorld({ x: 200, y: 100 }, { width: 400, height: 200 }, 2, Math.PI / 3)).toEqual({ x: 0, y: 0, z: -2 });
  });

  it('preserves horizontal scale at a fixed camera depth', () => {
    const left = viewportPointToWorld({ x: 150, y: 100 }, { width: 400, height: 200 }, 2, Math.PI / 3);
    const right = viewportPointToWorld({ x: 250, y: 100 }, { width: 400, height: 200 }, 2, Math.PI / 3);
    expect(right.x - left.x).toBeCloseTo(2 * Math.tan(Math.PI / 6));
  });
});
