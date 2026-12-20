export type CatalogProduct = Readonly<{
  id: string;
  slug: string;
  name: string | null;
  description: string | null;
  price: { amountMinor: number; originalAmountMinor?: number; currency: string };
  category: { slug: string; name: string | null };
  images: Array<{ url: string; alt: string | null; altText: { en: string | null; fa: string | null; de: string | null } | null; position: number }>;
  variants: Array<{ id: string; sku: string; name: string; colour: string | null; price: { amountMinor: number; originalAmountMinor?: number; currency: string }; availableQuantity: number; available: boolean }>;
  tryOn: { available: boolean; modelUrl: string | null; modelFormat: string | null; dimensionsMm: { frameWidth: number | null; lensWidth: number | null; bridgeWidth: number | null; templeLength: number | null }; calibration: unknown };
  source?: 'catalog' | 'demo' | 'demo-accessory';
}>;

export type CatalogCategory = Readonly<{ slug: string; name: string | null }>;
export type ProductReview = Readonly<{ id: string; rating: number; title: string | null; body: string; verifiedPurchase: boolean; authorName: string; createdAt: string }>;
export type ProductReviewResult = Readonly<{ data: ProductReview[]; meta: { page: number; limit: number; total: number; totalPages: number; averageRating: number | null } }>;
export type StorefrontCollection = Readonly<{ slug: string; name: string | null; description: string | null; coverImageUrl: string | null; products: Array<{ slug: string; name: string | null; imageUrl: string | null }> }>;
export type StorefrontCmsSection = Readonly<{ key: string; imageUrl: string | null; heading: string | null; body: string | null; ctaLabel: string | null; ctaHref: string | null; seoTitle: string | null; seoDescription: string | null }>;
export type StorefrontCmsState = 'UNCONFIGURED' | 'PUBLISHED' | 'HIDDEN' | 'ARCHIVED' | 'DRAFT';
export type CatalogFacet = Readonly<{ value: string; count: number }>;
export type CatalogFacets = Readonly<{ categories: CatalogFacet[]; collections: CatalogFacet[]; frameShape: CatalogFacet[]; frameMaterial: CatalogFacet[]; frameColour: CatalogFacet[]; lensColour: CatalogFacet[]; frameSize: CatalogFacet[] }>;
export type CatalogSort = 'recommended' | 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
export type CatalogFilters = Readonly<{ ids?: string[]; category?: string; collection?: string[]; frameShape?: string[]; frameMaterial?: string[]; frameColour?: string[]; lensColour?: string[]; frameSize?: string[]; minPrice?: number; maxPrice?: number; currency?: string; availability?: 'in_stock'; promotion?: boolean }>;
export type CatalogResult = Readonly<{ data: CatalogProduct[]; meta: { page: number; limit: number; total: number; totalPages: number; facets?: CatalogFacets; source?: 'catalog' | 'demo' } }>;

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1').replace(/\/$/, '');

async function publicRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, { signal });
  if (!response.ok) throw new Error(`Public catalog request failed: ${response.status}`);
  return response.json() as Promise<T>;
}

export function productImageUrl(path: string): string {
  if (path.startsWith('http') || path.startsWith('/images/')) return path;
  // ProductImage URLs are API-rooted (`/api/v1/media/...`), whereas apiBaseUrl
  // already includes `/api/v1`. Join them to the backend origin, not the API base.
  return `${new URL(apiBaseUrl).origin}${path.startsWith('/') ? path : `/${path}`}`;
}

export function getCatalog(locale: string, filters: CatalogFilters = {}, sort: CatalogSort = 'recommended', page = 1, query?: string, signal?: AbortSignal): Promise<CatalogResult> {
  const params = new URLSearchParams({ locale, limit: '24', sort, page: String(page) });
  if (filters.category) params.set('category', filters.category);
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value) && value.length) params.set(key, value.join(','));
    else if (typeof value === 'number') params.set(key, String(value));
    else if (typeof value === 'boolean') params.set(key, String(value));
    else if (typeof value === 'string') params.set(key, value);
  }
  if (query?.trim()) params.set('q', query.trim());
  return publicRequest<CatalogResult>(`/products?${params}`, signal);
}

export async function getDiscoverableCatalog(locale: string, filters: CatalogFilters = {}, sort: CatalogSort = 'recommended', page = 1, query?: string, signal?: AbortSignal): Promise<CatalogResult> {
  return getCatalog(locale, filters, sort, page, query, signal);
}

export async function getFeaturedCatalog(locale: string): Promise<CatalogResult> {
  return publicRequest<CatalogResult>(`/products?${new URLSearchParams({ locale, featured: 'true', limit: '6', sort: 'newest' })}`);
}

export function getCatalogCategories(locale: string): Promise<{ data: CatalogCategory[] }> {
  return publicRequest<{ data: CatalogCategory[] }>(`/categories?locale=${encodeURIComponent(locale)}`);
}

export function getStorefrontCollections(locale: string, signal?: AbortSignal): Promise<{ data: StorefrontCollection[] }> {
  return publicRequest<{ data: StorefrontCollection[] }>(`/collections?locale=${encodeURIComponent(locale)}`, signal);
}
export function getStorefrontCms(locale: string, keys?: readonly string[]): Promise<{ data: StorefrontCmsSection[]; states: Record<string, StorefrontCmsState> }> {
  const params = new URLSearchParams({ locale });
  if (keys?.length) params.set('keys', keys.join(','));
  return publicRequest(`/cms?${params}`);
}

export function getProduct(slug: string, locale: string): Promise<{ data: CatalogProduct }> {
  return publicRequest<{ data: CatalogProduct }>(`/products/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`);
}

export function getProductReviews(slug: string, signal?: AbortSignal): Promise<ProductReviewResult> {
  return publicRequest<ProductReviewResult>(`/products/${encodeURIComponent(slug)}/reviews`, signal);
}
