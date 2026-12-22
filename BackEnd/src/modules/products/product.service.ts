import { Prisma, PrismaClient, ProductStatus } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import { promotionalPrice } from '../discounts/promotion.service.js';
import type { ProductListQuery, SupportedLocale } from './product.schemas.js';

export const productInclude = (locale: SupportedLocale) => ({
  category: { include: { translations: { where: { locale } } } },
  translations: { where: { locale } },
  images: { orderBy: { position: 'asc' as const }, include: { mediaAsset: { select: { altTextEn: true, altTextFa: true, altTextDe: true } } } },
  variants: { where: { isActive: true }, orderBy: { name: 'asc' as const } },
  collections: { include: { collection: { select: { slug: true, status: true } } } },
  promotions: { where: { isActive: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }] }, { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] } },
});

type ProductWithRelations = Prisma.ProductGetPayload<{ include: ReturnType<typeof productInclude> }>;

function normaliseSearch(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[‌\s]+/g, ' ')
    .trim()
    .toLocaleLowerCase();
}

export function serialiseProduct(product: ProductWithRelations) {
  const translation = product.translations[0];
  const categoryTranslation = product.category.translations[0];
  return {
    id: product.id,
    slug: product.slug,
    sku: product.sku,
    name: translation?.name ?? null,
    description: translation?.description ?? null,
    material: translation?.material ?? null,
    price: { amountMinor: promotionalPrice(product.basePriceMinor, product.promotions.find((promotion) => promotion.variantId === null) ?? null).finalMinor, originalAmountMinor: product.basePriceMinor, currency: product.currency },
    category: { slug: product.category.slug, name: categoryTranslation?.name ?? null },
    featured: product.isFeatured,
    images: product.images.map((image) => ({ url: image.url, alt: image.alt, altText: image.mediaAsset ? { en: image.mediaAsset.altTextEn, fa: image.mediaAsset.altTextFa, de: image.mediaAsset.altTextDe } : null, position: image.position })),
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      name: variant.name,
      colour: variant.colour,
      price: { amountMinor: promotionalPrice(variant.priceMinor ?? product.basePriceMinor, product.promotions.find((promotion) => promotion.variantId === variant.id) ?? product.promotions.find((promotion) => promotion.variantId === null) ?? null).finalMinor, originalAmountMinor: variant.priceMinor ?? product.basePriceMinor, currency: product.currency },
      availableQuantity: Math.max(0, variant.stockOnHand - variant.stockReserved),
      available: variant.stockOnHand > variant.stockReserved,
    })),
    tryOn: {
      available: product.tryOnAvailable,
      modelUrl: product.tryOnModelUrl,
      modelFormat: product.tryOnModelFormat,
      dimensionsMm: {
        frameWidth: product.frameWidthMm,
        lensWidth: product.lensWidthMm,
        bridgeWidth: product.bridgeWidthMm,
        templeLength: product.templeLengthMm,
      },
      calibration: product.calibration,
    },
  };
}

const facetKeys = ['frameShape', 'frameMaterial', 'frameColour', 'lensColour', 'frameSize'] as const;
type FacetKey = typeof facetKeys[number];
type CatalogFacets = Record<'categories' | 'collections' | FacetKey, Array<{ value: string; count: number }>>;
type CatalogueRow = { id: string };
type CatalogueCountRow = { total: bigint };
type FacetRow = { facet: keyof CatalogFacets; value: string; count: bigint };

const catalogueFacetNames = ['categories', 'collections', ...facetKeys] as const;

function normalisedSql(value: Prisma.Sql) {
  return Prisma.sql`lower(replace(replace(replace(replace(regexp_replace(normalize(${value} COLLATE "und-x-icu", NFD), '[\\u0300-\\u036f]', '', 'g'), 'ي', 'ی'), 'ى', 'ی'), 'ك', 'ک'), '‌', ' '))`;
}

function catalogueWhere(query: ProductListQuery, fuzzySearchAvailable: boolean): Prisma.Sql {
  const clauses: Prisma.Sql[] = [
    Prisma.sql`p.status = 'ACTIVE'`,
    Prisma.sql`EXISTS (SELECT 1 FROM "Category" c WHERE c.id = p."categoryId" AND c."isActive")`,
    Prisma.sql`EXISTS (SELECT 1 FROM "ProductImage" image WHERE image."productId" = p.id)`,
    Prisma.sql`EXISTS (SELECT 1 FROM "ProductVariant" variant WHERE variant."productId" = p.id AND variant."isActive")`,
  ];
  if (query.category) clauses.push(Prisma.sql`EXISTS (SELECT 1 FROM "Category" c WHERE c.id = p."categoryId" AND c.slug = ${query.category} AND c."isActive")`);
  if (query.ids?.length) clauses.push(Prisma.sql`p.id IN (${Prisma.join(query.ids)})`);
  if (query.collection?.length) clauses.push(Prisma.sql`EXISTS (SELECT 1 FROM "CollectionProduct" cp JOIN "Collection" c ON c.id = cp."collectionId" WHERE cp."productId" = p.id AND c.status = 'ACTIVE' AND c.slug IN (${Prisma.join(query.collection)}))`);
  if (query.currency) clauses.push(Prisma.sql`p.currency = ${query.currency}`);
  if (query.featured !== undefined) clauses.push(Prisma.sql`p."isFeatured" = ${query.featured}`);
  for (const key of facetKeys) {
    const values = query[key];
    if (values?.length) clauses.push(Prisma.sql`p.specifications ->> ${key} IN (${Prisma.join(values)})`);
  }
  if (query.availability === 'in_stock') clauses.push(Prisma.sql`EXISTS (SELECT 1 FROM "ProductVariant" variant WHERE variant."productId" = p.id AND variant."isActive" AND variant."stockOnHand" > variant."stockReserved")`);
  const promotion = Prisma.sql`EXISTS (SELECT 1 FROM "ProductPromotion" promotion WHERE promotion."productId" = p.id AND promotion."isActive" AND (promotion."startsAt" IS NULL OR promotion."startsAt" <= CURRENT_TIMESTAMP) AND (promotion."expiresAt" IS NULL OR promotion."expiresAt" > CURRENT_TIMESTAMP))`;
  if (query.promotion !== undefined) clauses.push(query.promotion ? promotion : Prisma.sql`NOT (${promotion})`);
  const effectivePrice = Prisma.sql`COALESCE((SELECT CASE WHEN promotion.type = 'PERCENTAGE' THEN p."basePriceMinor" - floor(p."basePriceMinor" * promotion.amount / 100.0)::integer ELSE GREATEST(0, p."basePriceMinor" - promotion.amount) END FROM "ProductPromotion" promotion WHERE promotion."productId" = p.id AND promotion."variantId" IS NULL AND promotion."isActive" AND (promotion."startsAt" IS NULL OR promotion."startsAt" <= CURRENT_TIMESTAMP) AND (promotion."expiresAt" IS NULL OR promotion."expiresAt" > CURRENT_TIMESTAMP) ORDER BY promotion."createdAt" DESC LIMIT 1), p."basePriceMinor")`;
  if (query.minPrice !== undefined) clauses.push(Prisma.sql`${effectivePrice} >= ${query.minPrice}`);
  if (query.maxPrice !== undefined) clauses.push(Prisma.sql`${effectivePrice} <= ${query.maxPrice}`);
  if (query.q) {
    const term = normaliseSearch(query.q);
    const escaped = `%${term.replace(/[\\%_]/g, '\\$&')}%`;
    const exactSku = Prisma.sql`(${normalisedSql(Prisma.sql`p.sku`)} = ${term} OR EXISTS (SELECT 1 FROM "ProductVariant" variant WHERE variant."productId" = p.id AND variant."isActive" AND ${normalisedSql(Prisma.sql`variant.sku`)} = ${term}))`;
    const fuzzyNameMatch = fuzzySearchAvailable
      ? Prisma.sql` OR similarity(${normalisedSql(Prisma.sql`translation.name`)}, ${term}) >= 0.3`
      : Prisma.empty;
    const search = Prisma.sql`(
      ${normalisedSql(Prisma.sql`p.sku`)} LIKE ${escaped} ESCAPE '\\' OR p.sku ILIKE ${escaped} ESCAPE '\\'
      OR EXISTS (SELECT 1 FROM "ProductTranslation" translation WHERE translation."productId" = p.id AND translation.locale = ${query.locale} AND (${normalisedSql(Prisma.sql`translation.name`)} LIKE ${escaped} ESCAPE '\\' OR translation.name COLLATE "und-x-icu" ILIKE ${escaped} ESCAPE '\\' OR ${normalisedSql(Prisma.sql`COALESCE(translation.description, '')`)} LIKE ${escaped} ESCAPE '\\'${fuzzyNameMatch}))
      OR EXISTS (SELECT 1 FROM "ProductVariant" variant WHERE variant."productId" = p.id AND variant."isActive" AND (${normalisedSql(Prisma.sql`variant.sku`)} LIKE ${escaped} ESCAPE '\\' OR variant.sku ILIKE ${escaped} ESCAPE '\\' OR ${normalisedSql(Prisma.sql`variant.name`)} LIKE ${escaped} ESCAPE '\\' OR ${normalisedSql(Prisma.sql`COALESCE(variant.colour, '')`)} LIKE ${escaped} ESCAPE '\\'))
    )`;
    const exactSkuExists = Prisma.sql`EXISTS (SELECT 1 FROM "Product" p WHERE ${Prisma.join(clauses, ' AND ')} AND ${exactSku})`;
    const inactiveSkuExists = Prisma.sql`EXISTS (SELECT 1 FROM "Product" p WHERE ${Prisma.join(clauses, ' AND ')} AND EXISTS (SELECT 1 FROM "ProductVariant" variant WHERE variant."productId" = p.id AND NOT variant."isActive" AND ${normalisedSql(Prisma.sql`variant.sku`)} = ${term}))`;
    clauses.push(Prisma.sql`((${exactSkuExists} AND ${exactSku}) OR (NOT ${exactSkuExists} AND NOT ${inactiveSkuExists} AND ${search}))`);
  }
  return Prisma.join(clauses, ' AND ');
}

function catalogueOrder(query: ProductListQuery): Prisma.Sql {
  const exactSku = query.q
    ? Prisma.sql`CASE WHEN ${normalisedSql(Prisma.sql`p.sku`)} = ${normaliseSearch(query.q)} OR EXISTS (SELECT 1 FROM "ProductVariant" variant WHERE variant."productId" = p.id AND variant."isActive" AND ${normalisedSql(Prisma.sql`variant.sku`)} = ${normaliseSearch(query.q)}) THEN 1 ELSE 0 END DESC, `
    : Prisma.empty;
  const price = Prisma.sql`COALESCE((SELECT CASE WHEN promotion.type = 'PERCENTAGE' THEN p."basePriceMinor" - floor(p."basePriceMinor" * promotion.amount / 100.0)::integer ELSE GREATEST(0, p."basePriceMinor" - promotion.amount) END FROM "ProductPromotion" promotion WHERE promotion."productId" = p.id AND promotion."variantId" IS NULL AND promotion."isActive" AND (promotion."startsAt" IS NULL OR promotion."startsAt" <= CURRENT_TIMESTAMP) AND (promotion."expiresAt" IS NULL OR promotion."expiresAt" > CURRENT_TIMESTAMP) ORDER BY promotion."createdAt" DESC LIMIT 1), p."basePriceMinor")`;
  if (query.sort === 'price_asc') return Prisma.sql`${exactSku}p.currency ASC, ${price} ASC, p.slug ASC`;
  if (query.sort === 'price_desc') return Prisma.sql`${exactSku}p.currency ASC, ${price} DESC, p.slug ASC`;
  if (query.sort === 'name_asc') return Prisma.sql`${exactSku}COALESCE((SELECT translation.name FROM "ProductTranslation" translation WHERE translation."productId" = p.id AND translation.locale = ${query.locale} LIMIT 1), p.slug) ASC, p.slug ASC`;
  if (query.sort === 'recommended') return Prisma.sql`${exactSku}p."isFeatured" DESC, p."createdAt" DESC, p.slug ASC`;
  return Prisma.sql`${exactSku}p."createdAt" DESC, p.slug ASC`;
}

export class ProductService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(query: ProductListQuery) {
    const fuzzySearchAvailable = query.q
      ? Boolean((await this.prisma.$queryRaw<Array<{ available: boolean }>>(Prisma.sql`SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') AS available`))[0]?.available)
      : false;
    const whereSql = catalogueWhere(query, fuzzySearchAvailable);
    const orderSql = catalogueOrder(query);
    const offset = (query.page - 1) * query.limit;
    const [countRows, rows] = await this.prisma.$transaction([
      this.prisma.$queryRaw<CatalogueCountRow[]>(Prisma.sql`SELECT count(*) AS total FROM "Product" p WHERE ${whereSql}`),
      this.prisma.$queryRaw<CatalogueRow[]>(Prisma.sql`
      SELECT p.id
      FROM "Product" p
      WHERE ${whereSql}
      ORDER BY ${orderSql}
      LIMIT ${query.limit} OFFSET ${offset}
      `),
    ]);
    const ids = rows.map((row) => row.id);
    const total = Number(countRows[0]?.total ?? 0n);
    const products = ids.length ? await this.prisma.product.findMany({ where: { id: { in: ids } }, include: productInclude(query.locale) }) : [];
    const byId = new Map(products.map((product) => [product.id, product]));
    const facetRows = await this.prisma.$queryRaw<FacetRow[]>(Prisma.sql`
      WITH matching AS (SELECT p.* FROM "Product" AS p WHERE ${whereSql}), facet_values AS (
        SELECT 'categories'::text AS facet, c.slug AS value, p.id FROM matching p JOIN "Category" c ON c.id = p."categoryId"
        UNION ALL SELECT 'collections', c.slug, p.id FROM matching p JOIN "CollectionProduct" cp ON cp."productId" = p.id JOIN "Collection" c ON c.id = cp."collectionId" AND c.status = 'ACTIVE'
        UNION ALL SELECT 'frameShape', p.specifications ->> 'frameShape', p.id FROM matching p WHERE p.specifications ->> 'frameShape' IS NOT NULL
        UNION ALL SELECT 'frameMaterial', p.specifications ->> 'frameMaterial', p.id FROM matching p WHERE p.specifications ->> 'frameMaterial' IS NOT NULL
        UNION ALL SELECT 'frameColour', p.specifications ->> 'frameColour', p.id FROM matching p WHERE p.specifications ->> 'frameColour' IS NOT NULL
        UNION ALL SELECT 'lensColour', p.specifications ->> 'lensColour', p.id FROM matching p WHERE p.specifications ->> 'lensColour' IS NOT NULL
        UNION ALL SELECT 'frameSize', p.specifications ->> 'frameSize', p.id FROM matching p WHERE p.specifications ->> 'frameSize' IS NOT NULL
      ) SELECT facet, value, count(DISTINCT id) AS count FROM facet_values GROUP BY facet, value ORDER BY facet, value
    `);
    const facets = Object.fromEntries(catalogueFacetNames.map((name) => [name, []])) as unknown as CatalogFacets;
    for (const row of facetRows) facets[row.facet].push({ value: row.value, count: Number(row.count) });
    return { data: ids.map((id) => byId.get(id)).filter((product): product is ProductWithRelations => Boolean(product)).map(serialiseProduct), meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit), facets } };

  }

  async bySlug(slug: string, locale: SupportedLocale) {
    const product = await this.prisma.product.findFirst({
      where: { slug, status: ProductStatus.ACTIVE, images: { some: {} }, variants: { some: { isActive: true } } },
      include: productInclude(locale),
    });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    return { data: serialiseProduct(product) };
  }

  async wishlist(userId: string, locale: SupportedLocale) {
    const items = await this.prisma.wishlistItem.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, select: { productId: true } });
    const ids = items.map((item) => item.productId);
    if (!ids.length) return { ids, products: [] };
    const products = await this.prisma.product.findMany({
      where: { id: { in: ids }, status: ProductStatus.ACTIVE, category: { isActive: true }, images: { some: {} }, variants: { some: { isActive: true } } },
      include: productInclude(locale),
    });
    const byId = new Map(products.map((product) => [product.id, product]));
    return { ids, products: ids.flatMap((id) => { const product = byId.get(id); return product ? [serialiseProduct(product)] : []; }) };
  }

  async categories(locale: SupportedLocale) {
    const categories = await this.prisma.category.findMany({
      where: { isActive: true, products: { some: { status: ProductStatus.ACTIVE, images: { some: {} }, variants: { some: { isActive: true } } } } },
      include: { translations: { where: { locale } } },
      orderBy: { position: 'asc' },
    });
    return { data: categories.map((category) => ({ slug: category.slug, name: category.translations[0]?.name ?? null })) };
  }
}
