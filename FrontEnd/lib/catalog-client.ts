export type CatalogProduct = Readonly<{
  id: string;
  slug: string;
  name: string | null;
  description: string | null;
  price: { amountMinor: number; currency: string };
  category: { slug: string; name: string | null };
  images: Array<{ url: string; alt: string | null; altText: { en: string | null; fa: string | null; de: string | null } | null; position: number }>;
  variants: Array<{ sku: string; name: string; colour: string | null; price: { amountMinor: number; currency: string }; availableQuantity: number; available: boolean }>;
  source?: 'catalog' | 'demo' | 'demo-accessory';
}>;

export type CatalogCategory = Readonly<{ slug: string; name: string | null }>;
export type CatalogResult = Readonly<{ data: CatalogProduct[]; meta: { page: number; limit: number; total: number; totalPages: number; source?: 'catalog' | 'demo' } }>;

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1').replace(/\/$/, '');
const discoverableCache = new Map<string, { expiresAt: number; value: CatalogResult }>();

async function publicRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, { signal });
  if (!response.ok) throw new Error(`Public catalog request failed: ${response.status}`);
  return response.json() as Promise<T>;
}

export function productImageUrl(path: string): string {
  return path.startsWith('http') || path.startsWith('/images/') ? path : `${apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

export function getCatalog(locale: string, category: string, sort: 'newest' | 'price_asc' | 'price_desc', page = 1, query?: string, signal?: AbortSignal): Promise<CatalogResult> {
  const params = new URLSearchParams({ locale, limit: '24', sort, page: String(page) });
  if (category) params.set('category', category);
  if (query?.trim()) params.set('q', query.trim());
  return publicRequest<CatalogResult>(`/products?${params}`, signal);
}

const useDemoCatalogue = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_ENABLE_DEMO_CATALOG !== 'false';

export async function getDiscoverableCatalog(locale: string, category: string, sort: 'newest' | 'price_asc' | 'price_desc', page = 1, query?: string, signal?: AbortSignal): Promise<CatalogResult> {
  const cacheKey = `${locale}\u0000${category}\u0000${sort}\u0000${page}\u0000${query ?? ''}`;
  const cached = discoverableCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  let result: CatalogResult;
  try {
    result = await getCatalog(locale, category, sort, page, query, signal);
    if (result.data.length || !useDemoCatalogue) {
      discoverableCache.set(cacheKey, { value: result, expiresAt: Date.now() + 15_000 });
      return result;
    }
  } catch (error) {
    if (!useDemoCatalogue || (error instanceof DOMException && error.name === 'AbortError')) throw error;
  }
  const { searchDemoCatalog } = await import('./demo-catalog');
  const demoResult = searchDemoCatalog(locale as 'en' | 'fa' | 'de', query ?? '', page, 24, category);
  result = { ...demoResult, meta: { ...demoResult.meta, source: 'demo' } };
  discoverableCache.set(cacheKey, { value: result, expiresAt: Date.now() + 15_000 });
  return result;
}

export async function getFeaturedCatalog(locale: string): Promise<CatalogResult> {
  const featured = await publicRequest<CatalogResult>(`/products?${new URLSearchParams({ locale, featured: 'true', limit: '6', sort: 'newest' })}`);
  if (featured.data.length) return featured;
  return publicRequest<CatalogResult>(`/products?${new URLSearchParams({ locale, limit: '6', sort: 'newest' })}`);
}

export function getCatalogCategories(locale: string): Promise<{ data: CatalogCategory[] }> {
  return publicRequest<{ data: CatalogCategory[] }>(`/categories?locale=${encodeURIComponent(locale)}`);
}

export function getProduct(slug: string, locale: string): Promise<{ data: CatalogProduct }> {
  return publicRequest<{ data: CatalogProduct }>(`/products/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`).catch(async (error) => {
    if (!useDemoCatalogue) throw error;
    const { demoProductBySlug } = await import('./demo-catalog');
    const product = demoProductBySlug(locale as 'en' | 'fa' | 'de', slug);
    if (!product) throw error;
    return { data: product };
  });
}
