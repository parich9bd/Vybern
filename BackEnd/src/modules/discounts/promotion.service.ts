import { DiscountType, PromotionTarget, PrismaClient } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import { roundDiscountDownToWholeToman } from '../../lib/money.js';

export function promotionalPrice(originalMinor: number, promotion: { type: DiscountType; amount: number } | null) {
  if (!promotion) return { originalMinor, finalMinor: originalMinor, discountMinor: 0 };
  const discountMinor = promotion.type === DiscountType.PERCENTAGE ? roundDiscountDownToWholeToman(Math.floor(originalMinor * promotion.amount / 100)) : Math.min(originalMinor, promotion.amount);
  return { originalMinor, finalMinor: originalMinor - discountMinor, discountMinor };
}

export class PromotionService {
  constructor(private readonly prisma: PrismaClient) {}
  async create(input: { productId: string; variantId?: string; type: DiscountType; amount: number; startsAt?: Date | null; expiresAt?: Date | null; isActive?: boolean }) {
    const product = await this.prisma.product.findUnique({ where: { id: input.productId } }); if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    if (input.type === DiscountType.PERCENTAGE && input.amount > 100) throw new AppError(400, 'INVALID_PROMOTION', 'Percentage cannot exceed 100');
    if (input.expiresAt && input.startsAt && input.expiresAt <= input.startsAt) throw new AppError(400, 'INVALID_PROMOTION', 'Expiration must follow start');
    if (input.variantId) { const variant = await this.prisma.productVariant.findFirst({ where: { id: input.variantId, productId: input.productId } }); if (!variant) throw new AppError(400, 'INVALID_VARIANT', 'Variant does not belong to product'); }
    return this.prisma.productPromotion.create({ data: { ...input, target: input.variantId ? PromotionTarget.VARIANT : PromotionTarget.PRODUCT } });
  }
  async list() {
    return this.prisma.productPromotion.findMany({ include: { product: { select: { id: true, slug: true, sku: true } }, variant: { select: { id: true, sku: true, name: true } } }, orderBy: { createdAt: 'desc' } });
  }
  async update(id: string, input: { variantId?: string; type?: DiscountType; amount?: number; startsAt?: Date | null; expiresAt?: Date | null; isActive?: boolean }) {
    if (input.type === DiscountType.PERCENTAGE && typeof input.amount === 'number' && input.amount > 100) throw new AppError(400, 'INVALID_PROMOTION', 'Percentage cannot exceed 100');
    const current = await this.prisma.productPromotion.findUnique({ where: { id } });
    if (!current) throw new AppError(404, 'PROMOTION_NOT_FOUND', 'Promotion not found');
    const startsAt = input.startsAt === null ? null : input.startsAt instanceof Date ? input.startsAt : current.startsAt;
    const expiresAt = input.expiresAt === null ? null : input.expiresAt instanceof Date ? input.expiresAt : current.expiresAt;
    if (startsAt && expiresAt && startsAt >= expiresAt) throw new AppError(400, 'INVALID_PROMOTION', 'Expiration must follow start');
    if (input.variantId) {
      const variant = await this.prisma.productVariant.findFirst({ where: { id: input.variantId, productId: current.productId } });
      if (!variant) throw new AppError(400, 'INVALID_VARIANT', 'Variant does not belong to product');
    }
    return this.prisma.productPromotion.update({ where: { id }, data: { ...input, target: input.variantId === undefined ? undefined : PromotionTarget.VARIANT } });
  }
  async remove(id: string) {
    const removed = await this.prisma.productPromotion.deleteMany({ where: { id } });
    if (!removed.count) throw new AppError(404, 'PROMOTION_NOT_FOUND', 'Promotion not found');
  }
}
