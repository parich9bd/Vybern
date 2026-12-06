import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, ProductStatus } from '@prisma/client';

const prisma = new PrismaClient();
const suffix = String(Date.now());
let categoryId: string;
let productId: string;
let ownerId: string;
let otherId: string;

describe('Wishlist database integration', () => {
  beforeAll(async () => {
    const category = await prisma.category.create({ data: { slug: `wishlist-category-${suffix}`, translations: { create: { locale: 'en', name: 'Wishlist' } } } });
    categoryId = category.id;
    const product = await prisma.product.create({ data: { slug: `wishlist-product-${suffix}`, sku: `WISHLIST-${suffix}`, categoryId, status: ProductStatus.ACTIVE, basePriceMinor: 10_000, currency: 'EUR', translations: { create: { locale: 'en', name: 'Wishlist frame' } } } });
    productId = product.id;
    ownerId = (await prisma.user.create({ data: { phone: `+4471${suffix.slice(-8)}` } })).id;
    otherId = (await prisma.user.create({ data: { phone: `+4472${suffix.slice(-8)}` } })).id;
  });

  afterAll(async () => {
    await prisma.wishlistItem.deleteMany({ where: { userId: { in: [ownerId, otherId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId] } } });
    await prisma.product.delete({ where: { id: productId } });
    await prisma.category.delete({ where: { id: categoryId } });
    await prisma.$disconnect();
  });

  it('persists one item per customer and isolates customer collections', async () => {
    await prisma.wishlistItem.upsert({ where: { userId_productId: { userId: ownerId, productId } }, update: {}, create: { userId: ownerId, productId } });
    await prisma.wishlistItem.upsert({ where: { userId_productId: { userId: ownerId, productId } }, update: {}, create: { userId: ownerId, productId } });
    expect(await prisma.wishlistItem.count({ where: { userId: ownerId, productId } })).toBe(1);
    expect(await prisma.wishlistItem.findMany({ where: { userId: otherId } })).toEqual([]);
    await prisma.wishlistItem.deleteMany({ where: { userId: otherId, productId } });
    expect(await prisma.wishlistItem.count({ where: { userId: ownerId, productId } })).toBe(1);
  });
});
