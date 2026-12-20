import type { CatalogProduct } from '@/lib/catalog-client';
import type { ProductManifest } from './engine';

export type VtoProduct = Readonly<{ id: string; name: string; image: string; manifest: ProductManifest }>;
type Calibration = Readonly<{ originM: readonly number[]; rotationDeg: readonly number[]; offsetMm: readonly number[]; tiltDeg: number; scale: number; anchorBlend: number }>;

function finiteVector(value: unknown): value is readonly number[] { return Array.isArray(value) && value.length === 3 && value.every((item) => typeof item === 'number' && Number.isFinite(item)); }
function calibration(value: unknown): Calibration | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  return finiteVector(item.originM) && finiteVector(item.rotationDeg) && finiteVector(item.offsetMm) && typeof item.tiltDeg === 'number' && Number.isFinite(item.tiltDeg) && typeof item.scale === 'number' && Number.isFinite(item.scale) && item.scale > 0 && typeof item.anchorBlend === 'number' && item.anchorBlend >= 0 && item.anchorBlend <= 1 ? item as Calibration : null;
}

export function vtoProductFromCatalog(product: CatalogProduct): VtoProduct | null {
  const { tryOn } = product; const dimensions = tryOn.dimensionsMm; const fit = calibration(tryOn.calibration);
  if (!tryOn.available || tryOn.modelFormat !== 'GLB' || !tryOn.modelUrl?.startsWith('/virtual-try-on/products/') || !tryOn.modelUrl.endsWith('.glb') || !fit || !Object.values(dimensions).every((value) => typeof value === 'number' && Number.isFinite(value) && value > 0)) return null;
  return { id: product.id, name: product.name ?? product.slug, image: product.images[0]?.url ?? '', manifest: { id: product.id, name: product.name ?? product.slug, asset: { file: tryOn.modelUrl, originM: fit.originM, rotationDeg: fit.rotationDeg }, frame: { widthMm: dimensions.frameWidth ?? undefined, estimatedLensWidthMm: dimensions.lensWidth ?? undefined, estimatedBridgeMm: dimensions.bridgeWidth ?? undefined }, fit: { offsetMm: fit.offsetMm, tiltDeg: fit.tiltDeg, scale: fit.scale, anchorBlend: fit.anchorBlend } } };
}

export function vtoProductsFromCatalog(products: readonly CatalogProduct[]) { return products.map(vtoProductFromCatalog).filter((product): product is VtoProduct => product !== null); }
