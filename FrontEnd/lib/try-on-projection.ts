export type NormalizedPoint = Readonly<{ x: number; y: number }>;
export type Viewport = Readonly<{ sourceWidth: number; sourceHeight: number; width: number; height: number; mirrored: boolean }>;

export function mapVideoPoint(point: NormalizedPoint, viewport: Viewport) {
  const scale = Math.max(viewport.width / viewport.sourceWidth, viewport.height / viewport.sourceHeight);
  const drawnWidth = viewport.sourceWidth * scale;
  const drawnHeight = viewport.sourceHeight * scale;
  const x = point.x * drawnWidth + (viewport.width - drawnWidth) / 2;
  const y = point.y * drawnHeight + (viewport.height - drawnHeight) / 2;
  return { x: viewport.mirrored ? viewport.width - x : x, y };
}

export function viewportPointToWorld(point: Readonly<{ x: number; y: number }>, viewport: Pick<Viewport, 'width' | 'height'>, depth: number, verticalFovRadians: number) {
  const halfHeight = Math.tan(verticalFovRadians / 2) * depth;
  const aspect = viewport.width / viewport.height;
  return {
    x: ((point.x / viewport.width) * 2 - 1) * halfHeight * aspect,
    y: (1 - (point.y / viewport.height) * 2) * halfHeight,
    z: -depth,
  };
}
