import { Prisma, PrismaClient, ProductStatus } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import { promotionalPrice } from '../discounts/promotion.service.js';
import type { ProductListQuery, SupportedLocale } from './product.schemas.js';

const productInclude = (locale: SupportedLocale) => ({
  category: { include: { translations: { where: { locale } } } },
  translations: { where: { locale } },
  images: { orderBy: { position: 'asc' as const }, include: { mediaAsset: { select: { altTextEn: true, altTextFa: true, altTextDe: true } } } },
  variants: { where: { isActive: true }, orderBy: { name: 'asc' as const } },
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

function levenshtein(left: string, right: string) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let diagonal = previous[0] as number;
    previous[0] = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const above = previous[rightIndex] as number;
      previous[rightIndex] = Math.min(
        (previous[rightIndex - 1] as number) + 1,
        above + 1,
        diagonal + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return previous[right.length] as number;
}

function searchScore(product: ProductWithRelations, query: string) {
  const term = normaliseSearch(query);
  const translation = product.translations[0];
  const category = product.category.translations[0];
  const name = normaliseSearch(translation?.name ?? '');
  const sku = normaliseSearch(product.sku);
  if (name === term) return 1_000;
  if (name.startsWith(term)) return 850;
  if (sku === term || sku.startsWith(term)) return 800;
  const fields = [
    translation?.name,
    translation?.description,
    translation?.material,
    category?.name,
    product.category.slug,
    product.sku,
    ...product.variants.flatMap((variant) => [variant.name, variant.colour]),
  ].filter((value): value is string => Boolean(value)).map(normaliseSearch);
  if (fields.some((value) => value.includes(term))) return 600;
  const words = fields.flatMap((value) => value.split(' ')).filter((value) => value.length >= 4);
  return words.some((word) => levenshtein(term, word) <= (term.length > 6 ? 2 : 1)) ? 250 : 0;
}

function serialiseProduct(product: ProductWithRelations) {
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

export class ProductService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(query: ProductListQuery) {
    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.ACTIVE,
      images: { some: {} },
      variants: { some: { isActive: true } },
      ...(query.category ? { category: { slug: query.category, isActive: true } } : {}),
      ...(query.featured === undefined ? {} : { isFeatured: query.featured }),
    };
    if (query.q) {
      const terms = [...new Set([query.q, normaliseSearch(query.q)])].filter(Boolean);
      const matchingWhere: Prisma.ProductWhereInput = {
        ...where,
        OR: terms.flatMap((term) => [
          { sku: { contains: term, mode: 'insensitive' } },
          { translations: { some: { locale: query.locale, OR: [{ name: { contains: term, mode: 'insensitive' } }, { description: { contains: term, mode: 'insensitive' } }, { material: { contains: term, mode: 'insensitive' } }] } } },
          { category: { translations: { some: { locale: query.locale, name: { contains: term, mode: 'insensitive' } } } } },
          { variants: { some: { OR: [{ name: { contains: term, mode: 'insensitive' } }, { colour: { contains: term, mode: 'insensitive' } }] } } },
        ]),
      };
      let products = await this.prisma.product.findMany({ where: matchingWhere, include: productInclude(query.locale), take: 100 });
      if (!products.length) products = await this.prisma.product.findMany({ where, include: productInclude(query.locale), take: 100 });
      const ranked = products.map((product) => ({ product, score: searchScore(product, query.q ?? '') })).filter((item) => item.score > 0).sort((left, right) => right.score - left.score || right.product.createdAt.getTime() - left.product.createdAt.getTime());
      const start = (query.page - 1) * query.limit;
      return { data: ranked.slice(start, start + query.limit).map((item) => serialiseProduct(item.product)), meta: { page: query.page, limit: query.limit, total: ranked.length, totalPages: Math.ceil(ranked.length / query.limit) } };
    }
    const orderBy: Prisma.ProductOrderByWithRelationInput =
      query.sort === 'price_asc' ? { basePriceMinor: 'asc' } :
      query.sort === 'price_desc' ? { basePriceMinor: 'desc' } : { createdAt: 'desc' };
    const [products, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: productInclude(query.locale),
        orderBy,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { data: products.map(serialiseProduct), meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
  }

  async bySlug(slug: string, locale: SupportedLocale) {
    const product = await this.prisma.product.findFirst({
      where: { slug, status: ProductStatus.ACTIVE, images: { some: {} }, variants: { some: { isActive: true } } },
      include: productInclude(locale),
    });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    return { data: serialiseProduct(product) };
  }

  async categories(locale: SupportedLocale) {
    const categories = await this.prisma.category.findMany({
      where: { isActive: true },
      include: { translations: { where: { locale } } },
      orderBy: { position: 'asc' },
    });
    return { data: categories.map((category) => ({ slug: category.slug, name: category.translations[0]?.name ?? null })) };
  }
}
