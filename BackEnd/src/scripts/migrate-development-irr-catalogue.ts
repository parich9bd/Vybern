import { PrismaClient } from '@prisma/client';

if (process.env.NODE_ENV === 'production') throw new Error('Development catalogue migration is not available in production');

const prisma = new PrismaClient();
// These records were created manually while developing the catalogue. They are
// deliberately not part of the VYBERN seed and must never be republished by a
// development catalogue migration. Archiving preserves order/cart/history
// relationships while removing them from every public product query.
const legacyFixtureSlugs = ['87', 'fgdfg', 'financial_1794853559453-p', 'financial_1794854403913-p', 'sas'] as const;
// Curated local-development prices in canonical IRR. They are differentiated by
// frame material/positioning and intentionally are not exchange-rate conversions.
const prices: Record<string, number> = {
  aurelio: 28_500_000, valentino: 36_000_000, lorenzo: 31_500_000, serena: 29_800_000, marcello: 34_500_000, vittoria: 32_000_000,
  'aurelia-noir': 38_000_000, 'milano-case': 2_400_000, 'aurea-chain': 1_800_000, 'seta-cloth': 650_000,
};

try {
  const archivedFixtures = await prisma.product.updateMany({
    where: { slug: { in: [...legacyFixtureSlugs] }, status: { not: 'ARCHIVED' } },
    data: { status: 'ARCHIVED' },
  });
  const products = await prisma.product.findMany({ where: { status: 'ACTIVE' }, select: { id: true, slug: true } });
  const unknown = products.filter((product) => prices[product.slug] === undefined);
  if (unknown.length) throw new Error(`No approved development price for active products: ${unknown.map((item) => item.slug).join(', ')}`);
  await prisma.$transaction(products.flatMap((product) => {
    const priceMinor = prices[product.slug];
    return [
      prisma.product.update({ where: { id: product.id }, data: { currency: 'IRR', basePriceMinor: priceMinor } }),
      prisma.productVariant.updateMany({ where: { productId: product.id }, data: { priceMinor } }),
    ];
  }));
  const carts = await prisma.cart.findMany({ where: { currency: { not: 'IRR' }, items: { some: {} } }, include: { items: { include: { variant: { include: { product: { select: { currency: true } } } } } } } });
  const compatibleCarts = carts.filter((cart) => cart.items.every((item) => item.variant.product.currency === 'IRR'));
  if (compatibleCarts.length) await prisma.cart.updateMany({ where: { id: { in: compatibleCarts.map((cart) => cart.id) } }, data: { currency: 'IRR' } });
  const invalid = await prisma.product.findMany({ where: { status: 'ACTIVE', OR: [{ currency: { not: 'IRR' } }, { basePriceMinor: { not: { in: Object.values(prices) } } }] }, select: { slug: true, currency: true, basePriceMinor: true } });
  if (invalid.length) throw new Error(`Migration verification failed: ${JSON.stringify(invalid)}`);
  console.log(`Archived ${archivedFixtures.count} legacy development fixtures; migrated ${products.length} active development products and normalised ${compatibleCarts.length} compatible cart currencies to curated whole-toman IRR prices.`);
} finally { await prisma.$disconnect(); }
