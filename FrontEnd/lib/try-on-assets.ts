export type TryOnAsset = Readonly<{
  productId: string;
  variantId: string;
  modelPath: string;
  measurementsMm: Readonly<{ frameWidth: number; lensWidth: number; bridgeWidth: number; templeLength: number }>;
  calibration: Readonly<{
    modelOrigin: 'bridge-centre';
    rotationRadians: readonly [number, number, number];
    positionMillimetres: readonly [number, number, number];
    scale: number;
  }>;
}>;

// This registry is deliberately empty. The catalogue currently has no verified GLB
// model or fitting measurements. A product must not appear here until both exist.
export const tryOnAssets: readonly TryOnAsset[] = [];

export function isCalibratedTryOnAsset(asset: TryOnAsset) {
  return asset.modelPath.endsWith('.glb')
    && Number.isFinite(asset.calibration.scale) && asset.calibration.scale > 0
    && Object.values(asset.measurementsMm).every((measurement) => Number.isFinite(measurement) && measurement > 0);
}
