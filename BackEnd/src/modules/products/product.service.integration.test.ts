import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DiscountType, PrismaClient, ProductStatus, PromotionTarget } from '@prisma/client';
import { ProductService } from './product.service.js';

const prisma = new PrismaClient();
const service = new ProductService(prisma);
const suffix = `catalogue_${Date.now()}`;
let categoryId: string;
let activeProductId: string;
let inactiveProductId: string;

describe('Public catalogue PostgreSQL integration', () => {
  beforeAll(async () => {
    const category = await prisma.category.create({ data: { slug: `${suffix}-cat`, translations: { create: [{ locale: 'en', name: 'English category' }, { locale: 'fa', name: 'دسته فارسی' }, { locale: 'de', name: 'Deutsche Kategorie' }] } } });
    categoryId = category.id;
    const active = await prisma.product.create({ data: { slug: `${suffix}-active`, sku: `${suffix}-active`, categoryId, status: ProductStatus.ACTIVE, isFeatured: true, basePriceMinor: 100, currency: 'IRR', specifications: { frameMaterial: 'acetate', frameShape: 'round' }, translations: { create: [{ locale: 'en', name: 'Azure Frame' }, { locale: 'fa', name: 'فریم آبی' }, { locale: 'de', name: 'Blauer Rahmen' }] }, images: { create: { url: '/images/test-frame.webp', position: 0 } }, variants: { create: [{ sku: `${suffix}-available`, name: 'Available', stockOnHand: 2, stockReserved: 2 }, { sku: `${suffix}-hidden`, name: 'Hidden', stockOnHand: 5, isActive: false }] } }, include: { variants: true } });
    activeProductId = active.id;
    inactiveProductId = (await prisma.product.create({ data: { slug: `${suffix}-draft`, sku: `${suffix}-draft`, categoryId, status: ProductStatus.DRAFT, basePriceMinor: 50, currency: 'IRR', translations: { create: { locale: 'en', name: 'Hidden Frame' } } } })).id;
  });
  afterAll(async () => { const productIds = [activeProductId, inactiveProductId].filter((id): id is string => Boolean(id)); if (productIds.length) await prisma.product.deleteMany({ where: { id: { in: productIds } } }); if (categoryId) await prisma.category.delete({ where: { id: categoryId } }); await prisma.$disconnect(); });

  it('exposes only active products and variants with safe availability', async () => {
    const result = await service.list({ locale: 'en', category: `${suffix}-cat`, page: 1, limit: 1, sort: 'price_asc' });
    const product = result.data.find((item) => item.id === activeProductId);
    expect(product?.variants).toHaveLength(1);
    expect(product?.variants[0]).toMatchObject({ availableQuantity: 0, available: false });
    expect(result.data.some((item) => item.id === inactiveProductId)).toBe(false);
  });

  it('supports locale-aware search, category filtering, sorting and pagination', async () => {
    const english = await service.list({ locale: 'en', q: 'Azure', page: 1, limit: 24, sort: 'newest' });
    const persian = await service.bySlug(`${suffix}-active`, 'fa');
    const german = await service.bySlug(`${suffix}-active`, 'de');
    const filtered = await service.list({ locale: 'en', category: `${suffix}-cat`, featured: true, page: 1, limit: 1, sort: 'price_asc' });
    expect(english.data.map((item) => item.id)).toContain(activeProductId);
    expect(persian.data.name).toBe('فریم آبی');
    expect(german.data.name).toBe('Blauer Rahmen');
    expect(filtered).toMatchObject({ meta: { page: 1, limit: 1 } });
    expect(filtered.data.every((item) => item.featured)).toBe(true);
    const outOfRange = await service.list({ locale: 'en', category: `${suffix}-cat`, page: 2, limit: 1, sort: 'price_asc' });
    expect(outOfRange).toMatchObject({ data: [], meta: { page: 2, total: 1, totalPages: 1 } });
  });

  it('derives facets from eligible products and combines specification filters without exposing drafts', async () => {
    const filtered = await service.list({ locale: 'en', page: 1, limit: 24, sort: 'recommended', frameMaterial: ['acetate'], availability: 'all' });
    expect(filtered.data.map((item) => item.id)).toContain(activeProductId);
    expect(filtered.meta.facets.frameMaterial).toContainEqual({ value: 'acetate', count: 1 });
    expect(filtered.data.some((item) => item.id === inactiveProductId)).toBe(false);
  });
});

describe('Public catalogue large result sets', () => {
  const bulkSuffix = `catalogue_bulk_${Date.now()}`;
  let bulkCategoryId: string;
  const productIds: string[] = [];

  beforeAll(async () => {
    const category = await prisma.category.create({ data: { slug: `${bulkSuffix}-category`, translations: { create: { locale: 'en', name: 'Bulk category' } } } });
    bulkCategoryId = category.id;
    const products = Array.from({ length: 1_000 }, (_, index) => {
      const id = `${bulkSuffix}-${String(index).padStart(4, '0')}`;
      productIds.push(id);
      return { id, slug: id, sku: id, categoryId: bulkCategoryId, status: ProductStatus.ACTIVE, basePriceMinor: index, currency: 'IRR', specifications: { frameMaterial: index >= 500 ? 'titanium' : 'acetate', frameShape: 'round' } };
    });
    await prisma.product.createMany({ data: products });
    await prisma.productTranslation.createMany({ data: products.map((product, index) => ({ productId: product.id, locale: 'en', name: `Boundary Frame ${index}` })) });
    await prisma.productImage.createMany({ data: products.map((product) => ({ productId: product.id, url: `/test/${product.id}.webp`, position: 0 })) });
    await prisma.productVariant.createMany({ data: products.map((product) => ({ productId: product.id, sku: `${product.sku}-variant`, name: 'Standard', stockOnHand: 1 })) });
  });

  afterAll(async () => {
    if (productIds.length) await prisma.product.deleteMany({ where: { id: { in: productIds } } });
    if (bulkCategoryId) await prisma.category.delete({ where: { id: bulkCategoryId } });
    await prisma.$disconnect();
  });

  it('counts, pages, orders and facets more than 500 eligible products without truncation', async () => {
    const category = `${bulkSuffix}-category`;
    const first = await service.list({ locale: 'en', category, page: 1, limit: 100, sort: 'price_asc' });
    const sixth = await service.list({ locale: 'en', category, page: 6, limit: 100, sort: 'price_asc' });
    const outOfRange = await service.list({ locale: 'en', category, page: 11, limit: 100, sort: 'price_asc' });
    const filtered = await service.list({ locale: 'en', category, frameMaterial: ['titanium'], page: 1, limit: 24, sort: 'price_asc' });
    const searched = await service.list({ locale: 'en', category, q: productIds[999], page: 1, limit: 24, sort: 'newest' });
    expect(first.meta).toMatchObject({ total: 1_000, totalPages: 10 });
    expect(first.data).toHaveLength(100);
    expect(sixth.data.map((product) => product.slug)).toEqual(productIds.slice(500, 600));
    expect(outOfRange).toMatchObject({ data: [], meta: { total: 1_000, totalPages: 10 } });
    expect(first.meta.facets.frameMaterial).toEqual([{ value: 'acetate', count: 500 }, { value: 'titanium', count: 500 }]);
    expect(filtered.meta).toMatchObject({ total: 500, totalPages: 21 });
    expect(searched).toMatchObject({ meta: { total: 1, totalPages: 1 } });
    expect(searched.data.map((product) => product.id)).toEqual([productIds[999]]);
    expect(new Set(searched.data.map((product) => product.id))).toHaveLength(1);
    expect(searched.meta.facets.frameMaterial).toEqual([{ value: 'titanium', count: 1 }]);
    const variantSearch = await service.list({ locale: 'en', category, q: `${productIds[999]}-variant`, page: 1, limit: 24, sort: 'newest' });
    expect(variantSearch).toMatchObject({ meta: { total: 1, totalPages: 1 } });
    expect(variantSearch.data.map((product) => product.id)).toEqual([productIds[999]]);
    const wishlisted = await service.list({ locale: 'en', ids: [productIds[0] as string, productIds[999] as string], page: 1, limit: 24, sort: 'newest' });
    expect(wishlisted.meta.total).toBe(2);
    expect(new Set(wishlisted.data.map((product) => product.id))).toEqual(new Set([productIds[0], productIds[999]]));
  });
});

describe('Public catalogue SKU search contract', () => {
  const skuSuffix = `catalogue_sku_${Date.now()}`;
  let skuCategoryId: string;
  const productIds: string[] = [];

  beforeAll(async () => {
    const category = await prisma.category.create({ data: { slug: `${skuSuffix}-category`, translations: { create: { locale: 'en', name: 'SKU search' } } } });
    skuCategoryId = category.id;
    const products = [
      { id: `${skuSuffix}-exact`, slug: `${skuSuffix}-exact`, sku: `${skuSuffix}-exact`, categoryId: category.id, status: ProductStatus.ACTIVE, basePriceMinor: 100, currency: 'IRR' },
      { id: `${skuSuffix}-similar`, slug: `${skuSuffix}-similar`, sku: `${skuSuffix}-exact-similar`, categoryId: category.id, status: ProductStatus.ACTIVE, basePriceMinor: 200, currency: 'IRR' },
      { id: `${skuSuffix}-inactive`, slug: `${skuSuffix}-inactive`, sku: `${skuSuffix}-inactive`, categoryId: category.id, status: ProductStatus.ACTIVE, basePriceMinor: 300, currency: 'IRR' },
    ];
    productIds.push(...products.map((product) => product.id));
    await prisma.product.createMany({ data: products });
    await prisma.productTranslation.createMany({ data: products.map((product) => ({ productId: product.id, locale: 'en', name: `SKU frame ${product.id}` })) });
    await prisma.productImage.createMany({ data: products.map((product) => ({ productId: product.id, url: `/test/${product.id}.webp`, position: 0 })) });
    await prisma.productVariant.createMany({ data: [
      { productId: products[0].id, sku: `${skuSuffix}-exact-variant`, name: 'Exact variant', stockOnHand: 1 },
      { productId: products[0].id, sku: `${skuSuffix}-exact-inactive`, name: 'Inactive variant', stockOnHand: 1, isActive: false },
      { productId: products[1].id, sku: `${skuSuffix}-similar-variant`, name: 'Similar variant', stockOnHand: 1 },
      { productId: products[2].id, sku: `${skuSuffix}-inactive-only`, name: 'Inactive only', stockOnHand: 1, isActive: false },
    ] });
  });

  afterAll(async () => {
    if (productIds.length) await prisma.product.deleteMany({ where: { id: { in: productIds } } });
    if (skuCategoryId) await prisma.category.delete({ where: { id: skuCategoryId } });
    await prisma.$disconnect();
  });

  async function search(q: string) {
    return service.list({ locale: 'en', category: `${skuSuffix}-category`, q, page: 1, limit: 24, sort: 'newest' });
  }

  it('keeps product and active-variant matches unique while prioritising exact SKU matches', async () => {
    const result = await search(`${skuSuffix}-exact`);
    expect(result.data.map((product) => product.id)).toEqual([`${skuSuffix}-exact`]);
    expect(new Set(result.data.map((product) => product.id))).toHaveLength(1);
    expect(result.meta).toMatchObject({ total: 1, totalPages: 1 });
    expect(result.meta.facets.categories).toEqual([{ value: `${skuSuffix}-category`, count: 1 }]);
    expect((await search(`${skuSuffix}-exact-sim`)).data.map((product) => product.id)).toContain(`${skuSuffix}-similar`);
  });

  it('finds an exact active variant SKU and excludes inactive variants', async () => {
    expect((await search(`${skuSuffix}-exact-variant`)).data.map((product) => product.id)).toEqual([`${skuSuffix}-exact`]);
    expect((await search(`${skuSuffix}-exact-inactive`)).data).toEqual([]);
  });
});

describe('Public catalogue boundary result sets', () => {
  const boundarySuffix = `catalogue_boundary_${Date.now()}`;
  const sizes = [0, 1, 499, 500, 501] as const;
  const categories = new Map<number, { id: string; slug: string; productIds: string[] }>();
  const ownedProductIds: string[] = [];

  beforeAll(async () => {
    for (const size of sizes) {
      const slug = `${boundarySuffix}-${size}`;
      const category = await prisma.category.create({ data: { slug, translations: { create: { locale: 'en', name: `Boundary ${size}` } } } });
      const productIds = Array.from({ length: size }, (_, index) => `${slug}-${String(index).padStart(4, '0')}`);
      categories.set(size, { id: category.id, slug, productIds });
      ownedProductIds.push(...productIds);
      if (!productIds.length) continue;
      const products = productIds.map((id, index) => ({ id, slug: id, sku: id, categoryId: category.id, status: ProductStatus.ACTIVE, basePriceMinor: index, currency: 'IRR', specifications: { frameMaterial: index % 2 === 0 ? 'acetate' : 'titanium', frameShape: 'round' } }));
      await prisma.product.createMany({ data: products });
      await prisma.productTranslation.createMany({ data: products.map((product, index) => ({ productId: product.id, locale: 'en', name: `Boundary ${size} frame ${index}` })) });
      await prisma.productImage.createMany({ data: products.map((product) => ({ productId: product.id, url: `/test/${product.id}.webp`, position: 0 })) });
      await prisma.productVariant.createMany({ data: products.map((product) => ({ productId: product.id, sku: `${product.sku}-variant`, name: 'Standard', stockOnHand: 1 })) });
    }
  });

  afterAll(async () => {
    if (ownedProductIds.length) await prisma.product.deleteMany({ where: { id: { in: ownedProductIds } } });
    const categoryIds = [...categories.values()].map((category) => category.id);
    if (categoryIds.length) await prisma.category.deleteMany({ where: { id: { in: categoryIds } } });
    await prisma.$disconnect();
  });

  it.each(sizes)('keeps totals, pages, facets and IDs correct at %i products', async (size) => {
    const fixture = categories.get(size);
    if (!fixture) throw new Error(`Missing ${size}-product fixture`);
    const limit = 100;
    const totalPages = Math.ceil(size / limit);
    const first = await service.list({ locale: 'en', category: fixture.slug, page: 1, limit, sort: 'price_asc' });
    const last = await service.list({ locale: 'en', category: fixture.slug, page: Math.max(1, totalPages), limit, sort: 'price_asc' });
    const outOfRange = await service.list({ locale: 'en', category: fixture.slug, page: totalPages + 1, limit, sort: 'price_asc' });
    const pages = await Promise.all(Array.from({ length: totalPages }, (_, index) => service.list({ locale: 'en', category: fixture.slug, page: index + 1, limit, sort: 'price_asc' })));
    const ids = pages.flatMap((page) => page.data.map((product) => product.id));
    expect(first.meta).toMatchObject({ total: size, totalPages });
    expect(first.data.map((product) => product.id)).toEqual(fixture.productIds.slice(0, limit));
    expect(last.data.map((product) => product.id)).toEqual(fixture.productIds.slice(Math.max(0, (totalPages - 1) * limit)));
    expect(outOfRange).toMatchObject({ data: [], meta: { total: size, totalPages } });
    expect(ids).toEqual(fixture.productIds);
    expect(new Set(ids)).toHaveLength(size);
    expect(first.meta.facets.frameMaterial).toEqual(size ? [{ value: 'acetate', count: Math.ceil(size / 2) }, ...(Math.floor(size / 2) ? [{ value: 'titanium', count: Math.floor(size / 2) }] : [])] : []);
    expect(last.meta.facets).toEqual(first.meta.facets);
    const repeat = await service.list({ locale: 'en', category: fixture.slug, page: 1, limit, sort: 'price_asc' });
    expect(repeat.data.map((product) => product.id)).toEqual(first.data.map((product) => product.id));
  });
});

describe('Public catalogue multilingual search compatibility', () => {
  const searchSuffix = `catalogue_search_${Date.now()}`;
  let searchCategoryId: string;
  const ids: string[] = [];

  beforeAll(async () => {
    const category = await prisma.category.create({ data: { slug: `${searchSuffix}-category`, translations: { create: [{ locale: 'en', name: 'Search' }, { locale: 'fa', name: 'جستجو' }, { locale: 'de', name: 'Suche' }] } } });
    searchCategoryId = category.id;
    const products = [
      { id: `${searchSuffix}-english`, slug: `${searchSuffix}-english`, sku: `${searchSuffix}-aurelia`, categoryId: category.id, status: ProductStatus.ACTIVE, basePriceMinor: 100, currency: 'IRR' },
      { id: `${searchSuffix}-persian`, slug: `${searchSuffix}-persian`, sku: `${searchSuffix}-persian`, categoryId: category.id, status: ProductStatus.ACTIVE, basePriceMinor: 200, currency: 'IRR' },
      { id: `${searchSuffix}-german`, slug: `${searchSuffix}-german`, sku: `${searchSuffix}-german`, categoryId: category.id, status: ProductStatus.ACTIVE, basePriceMinor: 300, currency: 'IRR' },
    ];
    ids.push(...products.map((product) => product.id));
    await prisma.product.createMany({ data: products });
    await prisma.productTranslation.createMany({ data: [
      { productId: products[0].id, locale: 'en', name: 'Aurelia Noir', description: 'Midnight optical frame' },
      { productId: products[1].id, locale: 'fa', name: 'فریم زیبای کافه', description: 'عینک سبک روزانه' },
      { productId: products[2].id, locale: 'de', name: 'Schöne Brille Straße für Ära', description: 'Elegante Sonnenbrille' },
    ] });
    await prisma.productImage.createMany({ data: products.map((product) => ({ productId: product.id, url: `/test/${product.id}.webp`, position: 0 })) });
    await prisma.productVariant.createMany({ data: [
      { productId: products[0].id, sku: `${searchSuffix}-active-variant`, name: 'Onyx', stockOnHand: 1 },
      { productId: products[0].id, sku: `${searchSuffix}-inactive-variant`, name: 'Hidden', stockOnHand: 1, isActive: false },
      { productId: products[1].id, sku: `${searchSuffix}-fa-variant`, name: 'کافه', stockOnHand: 1 },
      { productId: products[2].id, sku: `${searchSuffix}-de-variant`, name: 'Schwarz', stockOnHand: 1 },
    ] });
  });

  afterAll(async () => {
    if (ids.length) await prisma.product.deleteMany({ where: { id: { in: ids } } });
    if (searchCategoryId) await prisma.category.delete({ where: { id: searchCategoryId } });
    await prisma.$disconnect();
  });

  async function search(locale: 'en' | 'fa' | 'de', q: string) {
    return service.list({ locale, category: `${searchSuffix}-category`, q, page: 1, limit: 24, sort: 'name_asc' });
  }

  it('matches English exact, partial, case-insensitive, fuzzy and active identifier searches', async () => {
    for (const q of ['Aurelia Noir', 'Aurelia', 'aurelia noir', 'Aurelia Nior', 'Aurelia Noire', `${searchSuffix}-aurelia`, `${searchSuffix}-active-variant`]) {
      expect((await search('en', q)).data.map((product) => product.id), q).toContain(ids[0]);
    }
    expect((await search('en', `${searchSuffix}-inactive-variant`)).data).toEqual([]);
  });

  it('normalises Persian Yeh, Kaf, ZWNJ and whitespace', async () => {
    for (const q of ['فریم زیبای کافه', 'زیبای', 'فريم زيباى كافه', 'فریم‌زیبای کافه', 'فریم   زیبای   کافه', 'کافه']) {
      expect((await search('fa', q)).data.map((product) => product.id)).toContain(ids[1]);
    }
  });

  it('matches German case, partial text, umlauts, composed text and ß', async () => {
    for (const q of ['Schöne', 'schöne', 'SCHÖNE', 'Scho\u0308ne', 'Brille', 'brille', 'BRILLE', 'Straße', 'straße', 'STRAẞE', 'für', 'FÜR', 'Ära', 'ära']) {
      expect((await search('de', q)).data.map((product) => product.id), q).toContain(ids[2]);
    }
    const filtered = await search('de', 'schöne');
    expect(filtered.meta).toMatchObject({ total: 1, totalPages: 1 });
    expect(filtered.meta.facets.categories).toContainEqual({ value: `${searchSuffix}-category`, count: 1 });
    // `STRASSE` is not a Unicode case-folding variant of `Straße`; no transliteration rule is part of this contract.
    expect((await search('de', 'STRASSE')).data).toEqual([]);
  });

  it('keeps unmatched and injection-like searches within catalogue eligibility', async () => {
    expect((await search('en', "' OR 1=1 --")).data).toEqual([]);
    expect((await search('en', 'unrelated astronomy telescope')).data).toEqual([]);
  });
});

describe('Public catalogue eligibility, pricing and SQL safety', () => {
  const rulesSuffix = `catalogue_rules_${Date.now()}`;
  let activeCategoryId: string;
  let inactiveCategoryId: string;
  let collectionId: string;
  const ids: string[] = [];

  async function createProduct(input: { slug: string; categoryId: string; status?: ProductStatus; image?: boolean; activeVariant?: boolean; price?: number; currency?: string; specifications?: object }) {
    const product = await prisma.product.create({ data: { id: input.slug, slug: input.slug, sku: input.slug, categoryId: input.categoryId, status: input.status ?? ProductStatus.ACTIVE, basePriceMinor: input.price ?? 100, currency: input.currency ?? 'IRR', specifications: input.specifications ?? { frameMaterial: 'acetate', frameShape: 'round' }, translations: { create: { locale: 'en', name: `Rules ${input.slug}` } }, ...(input.image === false ? {} : { images: { create: { url: `/test/${input.slug}.webp`, position: 0 } } }), variants: { create: { sku: `${input.slug}-variant`, name: 'Standard', stockOnHand: 2, isActive: input.activeVariant ?? true } } } });
    ids.push(product.id);
    return product;
  }

  beforeAll(async () => {
    const active = await prisma.category.create({ data: { slug: `${rulesSuffix}-active`, translations: { create: { locale: 'en', name: 'Rules active' } } } });
    const inactive = await prisma.category.create({ data: { slug: `${rulesSuffix}-inactive`, isActive: false, translations: { create: { locale: 'en', name: 'Rules inactive' } } } });
    activeCategoryId = active.id; inactiveCategoryId = inactive.id;
    const visible = await createProduct({ slug: `${rulesSuffix}-visible`, categoryId: active.id, price: 200 });
    await createProduct({ slug: `${rulesSuffix}-draft`, categoryId: active.id, status: ProductStatus.DRAFT });
    await createProduct({ slug: `${rulesSuffix}-archived`, categoryId: active.id, status: ProductStatus.ARCHIVED });
    await createProduct({ slug: `${rulesSuffix}-no-image`, categoryId: active.id, image: false });
    await createProduct({ slug: `${rulesSuffix}-inactive-variant`, categoryId: active.id, activeVariant: false });
    await createProduct({ slug: `${rulesSuffix}-inactive-category`, categoryId: inactive.id });
    const collection = await prisma.collection.create({ data: { slug: `${rulesSuffix}-inactive-collection`, status: ProductStatus.DRAFT, translations: { create: { locale: 'en', name: 'Inactive' } }, products: { create: { productId: visible.id } } } });
    collectionId = collection.id;
    await prisma.productPromotion.createMany({ data: [
      { productId: visible.id, target: PromotionTarget.PRODUCT, type: DiscountType.PERCENTAGE, amount: 25, isActive: true },
      { productId: visible.id, target: PromotionTarget.PRODUCT, type: DiscountType.FIXED, amount: 10, isActive: true, expiresAt: new Date(Date.now() - 60_000) },
    ] });
  });

  afterAll(async () => {
    if (ids.length) await prisma.product.deleteMany({ where: { id: { in: ids } } });
    if (collectionId) await prisma.collection.delete({ where: { id: collectionId } });
    if (activeCategoryId || inactiveCategoryId) await prisma.category.deleteMany({ where: { id: { in: [activeCategoryId, inactiveCategoryId].filter(Boolean) } } });
    await prisma.$disconnect();
  });

  it('excludes ineligible products from listing, search, totals and facets', async () => {
    const result = await service.list({ locale: 'en', category: `${rulesSuffix}-active`, q: 'Rules', page: 1, limit: 24, sort: 'price_asc' });
    expect(result.meta.total).toBe(1);
    expect(result.data.map((product) => product.id)).toEqual([`${rulesSuffix}-visible`]);
    expect(result.meta.facets.frameMaterial).toEqual([{ value: 'acetate', count: 1 }]);
    expect((await service.list({ locale: 'en', collection: [`${rulesSuffix}-inactive-collection`], page: 1, limit: 24, sort: 'newest' })).meta.total).toBe(0);
  });

  it('uses active product promotions consistently for price filtering and display', async () => {
    const result = await service.list({ locale: 'en', category: `${rulesSuffix}-active`, currency: 'IRR', minPrice: 150, maxPrice: 150, page: 1, limit: 24, sort: 'price_asc' });
    expect(result.data[0]?.price).toMatchObject({ amountMinor: 150, originalAmountMinor: 200, currency: 'IRR' });
    expect(result.meta.total).toBe(1);
  });

  it('treats SQL-like search syntax and wildcard characters as literal input', async () => {
    for (const q of ["' OR 1=1 --", '%', 'x%; DROP TABLE "Product"; --']) {
      expect((await service.list({ locale: 'en', category: `${rulesSuffix}-active`, q, page: 1, limit: 24, sort: 'newest' })).meta.total, q).toBe(0);
    }
    expect((await service.list({ locale: 'en', category: `${rulesSuffix}-active`, q: '_', page: 1, limit: 24, sort: 'newest' })).data.map((product) => product.id)).toEqual([`${rulesSuffix}-visible`]);
  });
});
